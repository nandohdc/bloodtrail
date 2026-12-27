// End-to-end delivery conformance tests at seam S3 (task 3.3, #981).
//
// Drives the frozen Node binding composition (`createHttpDeliveryHandoff` over
// `createFetchHttpExchange` with `createBoundedDeliveryRetry`) via the shared
// dev-only `deliverSyntheticEvent` module (design D13) against the real HTTP
// server over PostgreSQL 17 (and over SqliteStorage when running locally
// without COLLECTOR_TEST_PG_URL).
//
// Proves:
// - all three live PoC events (`authentication.succeeded`, `authentication.failed`,
//   `session.created`) built by `@bloodtrail/security-audit-sdk-core` as
//   `operational_short` are persisted and acknowledged (`status: "acknowledged"`);
// - retrying an already-stored event is acknowledged (`200` duplicate -> `"acknowledged"`);
// - a storage failure (`failed`) or `indeterminate` write is retryable (`503`)
//   and succeeds once storage recovers, or exhausts the retry budget;
// - every other rejection (authentication 401, retention-declined 422, conflict 409,
//   malformed/invalid 400/422, unresolved scope 422) is permanent (`non_retryable`, zero retries);
// - two server instances sharing one PostgreSQL 17 database store exactly one
//   record for one event: one `persisted` and one duplicate acknowledged `persisted`
//   (both sequentially and concurrently).

import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { describe, test } from "node:test";

import {
  SqliteStorage,
  type PutResult,
  type StoragePort,
  type StorageScope,
} from "@bloodtrail/security-audit-collector";
import type { SecurityAuditEvent } from "@bloodtrail/security-audit-sdk-core";
import {
  createBoundedDeliveryRetry,
  createFetchHttpExchange,
  createHttpDeliveryHandoff,
  nodeTimers,
} from "@bloodtrail/security-audit-sdk-node";

import {
  createPostgresStorage,
  loadConfig,
  startCollectorServer,
  type CollectorServerConfig,
  type CollectorServerHandle,
} from "../dist/index.js";
import {
  buildSyntheticEvent,
  deliverSyntheticEvent,
  type DeliverSyntheticEventOptions,
  type SyntheticLivePocEventKind,
} from "../scripts/deliver-synthetic-event.mjs";
import {
  POSTGRES_SKIP,
  WRITER_ROLE,
  createTestDatabase,
  migrateAsMigrator,
} from "./support/postgres.js";

const KEYS_PATH = "/etc/collector/keys.json";
const API_KEY = randomUUID();
const UNKNOWN_API_KEY = randomUUID();
const API_KEY_HASH = createHash("sha256").update(API_KEY, "utf8").digest("hex");
const SYNTHETIC_TENANT = "tenant_synthetic_conformance";
const THIRTY_DAYS_MS = 30 * 86_400_000;

const LIVE_POC_EVENT_KINDS: ReadonlyArray<SyntheticLivePocEventKind> = [
  "authentication.succeeded",
  "authentication.failed",
  "session.created",
];

function makeConfig(): CollectorServerConfig {
  const loaded = loadConfig(
    {
      COLLECTOR_ENV: "local",
      COLLECTOR_DB_MODE: "local",
      COLLECTOR_DB_URL: "postgres://collector_writer@127.0.0.1:5432/audit",
      COLLECTOR_HOST: "127.0.0.1",
      COLLECTOR_PORT: "0",
      COLLECTOR_METRICS_HOST: "127.0.0.1",
      COLLECTOR_METRICS_PORT: "0",
      COLLECTOR_API_KEYS_FILE: KEYS_PATH,
      COLLECTOR_DATA_OWNER: "conformance-data-owner",
      COLLECTOR_RETENTION_AUTHORITY: "conformance-retention-owner",
      COLLECTOR_KEY_OWNER: "conformance-key-owner",
      COLLECTOR_STORED_RETENTION_CLASSES: "operational_short",
    },
    { [KEYS_PATH]: JSON.stringify({ "business-app": API_KEY_HASH }) },
  );
  assert.equal(loaded.ok, true, loaded.ok ? "" : loaded.error.message);
  return loaded.value;
}

function failingThenRecoveringStorage(
  failures: ReadonlyArray<PutResult>,
  delegate: StoragePort,
): StoragePort {
  let attempt = 0;
  return {
    async put(scope, record) {
      const next = failures[attempt];
      attempt += 1;
      if (next !== undefined) return next;
      return delegate.put(scope, record);
    },
    get: (scope, eventId) => delegate.get(scope, eventId),
    deleteExpired: (scope, now) => delegate.deleteExpired(scope, now),
  };
}

async function assertPermanentDelivery(options: DeliverSyntheticEventOptions): Promise<void> {
  const scheduled: number[] = [];
  const outcome = await deliverSyntheticEvent({
    ...options,
    maxAttempts: 3,
    baseDelayMs: 1,
    maxDelayMs: 5,
    jitterSource: () => 0,
    onAttemptScheduled: (n) => scheduled.push(n),
  });
  assert.equal(outcome.result.status, "non_retryable");
  assert.equal(outcome.result.code, "http_permanent");
  assert.equal(outcome.result.attempts, 1);
  assert.deepEqual(scheduled, []);
}

async function assertDirectRetryPermanent(
  origin: string,
  event: SecurityAuditEvent,
  corruptBody?: string,
): Promise<void> {
  const scheduled: number[] = [];
  const fetchExchange = createFetchHttpExchange({
    origin,
    timeoutMs: 5_000,
    headers: { authorization: `ApiKey ${API_KEY}` },
  });
  const exchange =
    corruptBody === undefined
      ? fetchExchange
      : (request: Parameters<typeof fetchExchange>[0]) =>
          fetchExchange({
            ...request,
            body: corruptBody,
            headers: {
              ...request.headers,
              "content-length": String(Buffer.byteLength(corruptBody, "utf8")),
            },
          });
  const handoff = createHttpDeliveryHandoff({
    path: "/v1/events",
    exchange,
  });
  const retry = createBoundedDeliveryRetry({
    handoff,
    maxAttempts: 3,
    baseDelayMs: 1,
    maxDelayMs: 5,
    jitterSource: () => 0,
    timers: nodeTimers,
    observability: { onAttemptScheduled: (n) => scheduled.push(n) },
  });
  const result = await retry.deliver(event);
  assert.equal(result.status, "non_retryable");
  assert.equal(result.code, "http_permanent");
  assert.equal(result.attempts, 1);
  assert.deepEqual(scheduled, []);
}

async function assertRecordStored(port: StoragePort, event: Readonly<SecurityAuditEvent>): Promise<void> {
  const scope: StorageScope = { kind: "tenant", tenantId: SYNTHETIC_TENANT };
  const stored = await port.get(scope, event.event.id);
  assert.equal(stored.kind, "found");
  if (stored.kind === "found") {
    assert.equal(stored.record.body, JSON.stringify(event));
  }
}

async function exerciseSharedDatabaseInstances(
  serverA: CollectorServerHandle,
  serverB: CollectorServerHandle,
  verifierStorage: StoragePort,
): Promise<void> {
  const endpointA = `http://${serverA.address.host}:${serverA.address.port}/v1/events`;
  const endpointB = `http://${serverB.address.host}:${serverB.address.port}/v1/events`;

  const sequentialEvent = await buildSyntheticEvent({
    tenant: SYNTHETIC_TENANT,
    eventKind: "authentication.succeeded",
  });
  const resA = await deliverSyntheticEvent({ endpoint: endpointA, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, event: sequentialEvent });
  const resB = await deliverSyntheticEvent({ endpoint: endpointB, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, event: sequentialEvent });
  assert.equal(resA.result.status, "acknowledged");
  assert.equal(resB.result.status, "acknowledged");
  assert.equal(serverA.metrics().persisted, 1);
  assert.equal(serverA.metrics().deduplicated, 0);
  assert.equal(serverB.metrics().persisted, 0);
  assert.equal(serverB.metrics().deduplicated, 1);
  await assertRecordStored(verifierStorage, sequentialEvent);

  const concurrentEvent = await buildSyntheticEvent({
    tenant: SYNTHETIC_TENANT,
    eventKind: "session.created",
  });
  const [concA, concB] = await Promise.all([
    deliverSyntheticEvent({ endpoint: endpointA, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, event: concurrentEvent }),
    deliverSyntheticEvent({ endpoint: endpointB, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, event: concurrentEvent }),
  ]);
  assert.equal(concA.result.status, "acknowledged");
  assert.equal(concB.result.status, "acknowledged");
  assert.equal(serverA.metrics().persisted + serverB.metrics().persisted, 2);
  assert.equal(serverA.metrics().deduplicated + serverB.metrics().deduplicated, 2);
  await assertRecordStored(verifierStorage, concurrentEvent);
}

function registerConformanceCases(
  suiteName: string,
  skip: string | false,
  openStorage: () => Promise<{ readonly port: StoragePort; dispose(): Promise<void> }>,
): void {
  describe(`D11 delivery conformance (${suiteName})`, { skip }, () => {
    test("DC1 all three live PoC events as operational_short are stored and acknowledged, and retries are acknowledged", async () => {
      const opened = await openStorage();
      const server = await startCollectorServer(makeConfig(), { storage: opened.port });
      const endpoint = `http://${server.address.host}:${server.address.port}/v1/events`;
      const scope: StorageScope = { kind: "tenant", tenantId: SYNTHETIC_TENANT };

      try {
        for (const eventKind of LIVE_POC_EVENT_KINDS) {
          const delivered = await deliverSyntheticEvent({
            endpoint,
            apiKey: API_KEY,
            tenant: SYNTHETIC_TENANT,
            eventKind,
            maxAttempts: 3,
            baseDelayMs: 5,
            maxDelayMs: 20,
            jitterSource: () => 0,
          });
          assert.equal(delivered.result.status, "acknowledged", `${eventKind} must be acknowledged`);
          assert.equal(delivered.result.code, "acknowledged");
          assert.equal(delivered.result.attempts, 1);
          assert.equal(delivered.event.data.retention_class, "operational_short");

          const stored = await opened.port.get(scope, delivered.event.event.id);
          assert.equal(stored.kind, "found", `${eventKind} must be stored`);
          if (stored.kind === "found") {
            assert.equal(stored.record.retentionClass, "operational_short");
            assert.equal(stored.record.expiresAt - stored.record.admittedAt, THIRTY_DAYS_MS);
            assert.equal(stored.record.body, JSON.stringify(delivered.event));
          }

          const retried = await deliverSyntheticEvent({
            endpoint,
            apiKey: API_KEY,
            tenant: SYNTHETIC_TENANT,
            event: delivered.event,
            maxAttempts: 3,
            baseDelayMs: 5,
            maxDelayMs: 20,
            jitterSource: () => 0,
          });
          assert.equal(retried.result.status, "acknowledged", `retry of ${eventKind} must be acknowledged`);
          assert.equal(retried.result.attempts, 1);
        }

        const metrics = server.metrics();
        assert.equal(metrics.persisted, 3);
        assert.equal(metrics.deduplicated, 3);
      } finally {
        await server.close();
        await opened.dispose();
      }
    });

    test("DC2 storage failure and indeterminate write are retryable and recover cleanly on retry", async () => {
      const opened = await openStorage();
      const flaky = failingThenRecoveringStorage(
        [{ kind: "failed", reason: "backend" }, { kind: "indeterminate" }],
        opened.port,
      );
      const server = await startCollectorServer(makeConfig(), { storage: flaky });
      const endpoint = `http://${server.address.host}:${server.address.port}/v1/events`;
      const scheduled: number[] = [];

      try {
        const delivered = await deliverSyntheticEvent({
          endpoint,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          eventKind: "authentication.succeeded",
          maxAttempts: 4,
          baseDelayMs: 5,
          maxDelayMs: 20,
          jitterSource: () => 0.5,
          onAttemptScheduled: (nextAttempt) => scheduled.push(nextAttempt),
        });
        assert.equal(delivered.result.status, "acknowledged");
        assert.equal(delivered.result.attempts, 3);
        assert.deepEqual(scheduled, [1, 2]);
        await assertRecordStored(opened.port, delivered.event);
      } finally {
        await server.close();
        await opened.dispose();
      }
    });

    test("DC3 persistent storage failure exhausts retry budget as retryable", async () => {
      const opened = await openStorage();
      const alwaysFailed = failingThenRecoveringStorage(
        [{ kind: "failed", reason: "backend" }, { kind: "indeterminate" }],
        opened.port,
      );
      const server = await startCollectorServer(makeConfig(), { storage: alwaysFailed });
      const endpoint = `http://${server.address.host}:${server.address.port}/v1/events`;

      try {
        const delivered = await deliverSyntheticEvent({
          endpoint,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          maxAttempts: 2,
          baseDelayMs: 1,
          maxDelayMs: 5,
          jitterSource: () => 0,
        });
        assert.equal(delivered.result.status, "exhausted");
        assert.equal(delivered.result.code, "retry_exhausted");
        assert.equal(delivered.result.attempts, 2);
      } finally {
        await server.close();
        await opened.dispose();
      }
    });

    test("DC4 every non-storage rejection (auth, retention, conflict, invalid schema, scope, malformed) is permanent with zero retries", async () => {
      const opened = await openStorage();
      const server = await startCollectorServer(makeConfig(), { storage: opened.port });
      const origin = `http://${server.address.host}:${server.address.port}`;
      const endpoint = `${origin}/v1/events`;

      try {
        await assertPermanentDelivery({ endpoint, apiKey: UNKNOWN_API_KEY, tenant: SYNTHETIC_TENANT });
        await assertPermanentDelivery({ endpoint, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, retentionClass: "security_standard" });

        const firstEvent = await buildSyntheticEvent({ tenant: SYNTHETIC_TENANT });
        const storedFirst = await deliverSyntheticEvent({ endpoint, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, event: firstEvent });
        assert.equal(storedFirst.result.status, "acknowledged");

        const conflictingEvent = {
          ...firstEvent,
          service: { ...firstEvent.service, name: "conflicting-service-name" },
        } as unknown as SecurityAuditEvent;
        await assertPermanentDelivery({ endpoint, apiKey: API_KEY, tenant: SYNTHETIC_TENANT, event: conflictingEvent });

        const invalidVersionEvent = {
          ...firstEvent,
          event: { ...firstEvent.event, id: "00000000-0000-4000-8000-000000000499" },
          schema: { name: "security-audit-event", version: "9.9.9" },
        } as unknown as SecurityAuditEvent;
        await assertDirectRetryPermanent(origin, invalidVersionEvent);

        const unresolvedScopeEvent = {
          ...firstEvent,
          event: { ...firstEvent.event, id: "00000000-0000-4000-8000-000000000498" },
          tenant: { scope: "tenant" },
        } as unknown as SecurityAuditEvent;
        await assertDirectRetryPermanent(origin, unresolvedScopeEvent);

        // Malformed body (400) through the real fetch exchange, handoff, and bounded retry
        await assertDirectRetryPermanent(origin, firstEvent, "{not-valid-json");
      } finally {
        await server.close();
        await opened.dispose();
      }
    });
  });
}

registerConformanceCases("SqliteStorage", false, async () => {
  const storage = new SqliteStorage({ location: ":memory:" });
  return {
    port: storage,
    dispose: async () => storage.close(),
  };
});

registerConformanceCases("PostgresStorage", POSTGRES_SKIP, async () => {
  const db = await createTestDatabase();
  await migrateAsMigrator(db);
  const storage = createPostgresStorage({
    mode: "local",
    environment: "local",
    connectionString: db.urlAs(WRITER_ROLE),
  });
  return {
    port: storage,
    dispose: async () => {
      await storage.close();
      await db.drop();
    },
  };
});

describe("Two server instances sharing one PostgreSQL 17 database (task 3.3)", { skip: POSTGRES_SKIP }, () => {
  test("DC5 two instances on one database give one persisted and one duplicate acknowledged persisted", async () => {
    const db = await createTestDatabase();
    await migrateAsMigrator(db);
    const storageA = createPostgresStorage({ mode: "local", environment: "local", connectionString: db.urlAs(WRITER_ROLE) });
    const storageB = createPostgresStorage({ mode: "local", environment: "local", connectionString: db.urlAs(WRITER_ROLE) });
    const serverA = await startCollectorServer(makeConfig(), { storage: storageA });
    const serverB = await startCollectorServer(makeConfig(), { storage: storageB });
    try {
      await exerciseSharedDatabaseInstances(serverA, serverB, storageB);
    } finally {
      await serverA.close();
      await serverB.close();
      await storageA.close();
      await storageB.close();
      await db.drop();
    }
  });
});
