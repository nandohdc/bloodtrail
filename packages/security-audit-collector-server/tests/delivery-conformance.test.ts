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
//   malformed/invalid 400/422) is permanent (`non_retryable`, zero retries);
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
} from "../dist/index.js";
import {
  buildSyntheticEvent,
  deliverSyntheticEvent,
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

          // Retry the exact same event after a simulated lost response: must be acknowledged as duplicate.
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
      const scope: StorageScope = { kind: "tenant", tenantId: SYNTHETIC_TENANT };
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

        const stored = await opened.port.get(scope, delivered.event.event.id);
        assert.equal(stored.kind, "found");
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

    test("DC4 every non-storage rejection (auth, retention, conflict, invalid schema) is permanent with zero retries", async () => {
      const opened = await openStorage();
      const server = await startCollectorServer(makeConfig(), { storage: opened.port });
      const origin = `http://${server.address.host}:${server.address.port}`;
      const endpoint = `${origin}/v1/events`;

      try {
        // 1. Unknown API key -> 401 -> non_retryable
        const authScheduled: number[] = [];
        const badAuth = await deliverSyntheticEvent({
          endpoint,
          apiKey: UNKNOWN_API_KEY,
          tenant: SYNTHETIC_TENANT,
          maxAttempts: 3,
          baseDelayMs: 1,
          maxDelayMs: 5,
          jitterSource: () => 0,
          onAttemptScheduled: (n) => authScheduled.push(n),
        });
        assert.equal(badAuth.result.status, "non_retryable");
        assert.equal(badAuth.result.code, "http_permanent");
        assert.equal(badAuth.result.attempts, 1);
        assert.deepEqual(authScheduled, []);

        // 2. Undeclared retention class (security_standard) -> 422 -> non_retryable
        const retScheduled: number[] = [];
        const declinedRetention = await deliverSyntheticEvent({
          endpoint,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          retentionClass: "security_standard",
          maxAttempts: 3,
          baseDelayMs: 1,
          maxDelayMs: 5,
          jitterSource: () => 0,
          onAttemptScheduled: (n) => retScheduled.push(n),
        });
        assert.equal(declinedRetention.result.status, "non_retryable");
        assert.equal(declinedRetention.result.code, "http_permanent");
        assert.equal(declinedRetention.result.attempts, 1);
        assert.deepEqual(retScheduled, []);

        // 3. Conflict (same event.id with different payload) -> 409 -> non_retryable
        const firstEvent = await buildSyntheticEvent({ tenant: SYNTHETIC_TENANT });
        const storedFirst = await deliverSyntheticEvent({
          endpoint,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          event: firstEvent,
          maxAttempts: 2,
          baseDelayMs: 1,
          maxDelayMs: 5,
          jitterSource: () => 0,
        });
        assert.equal(storedFirst.result.status, "acknowledged");

        const conflictingEvent = {
          ...firstEvent,
          service: { ...firstEvent.service, name: "conflicting-service-name" },
        } as unknown as SecurityAuditEvent;
        const conflictScheduled: number[] = [];
        const conflict = await deliverSyntheticEvent({
          endpoint,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          event: conflictingEvent,
          maxAttempts: 3,
          baseDelayMs: 1,
          maxDelayMs: 5,
          jitterSource: () => 0,
          onAttemptScheduled: (n) => conflictScheduled.push(n),
        });
        assert.equal(conflict.result.status, "non_retryable");
        assert.equal(conflict.result.code, "http_permanent");
        assert.equal(conflict.result.attempts, 1);
        assert.deepEqual(conflictScheduled, []);

        // 4. Schema-invalid event -> 422 -> non_retryable via handoff+fetch+retry directly
        const invalidEvent = {
          ...firstEvent,
          event: { ...firstEvent.event, id: "00000000-0000-4000-8000-000000000499" },
          schema: { name: "security-audit-event", version: "9.9.9" },
        } as unknown as SecurityAuditEvent;
        const invalidScheduled: number[] = [];
        const handoff = createHttpDeliveryHandoff({
          path: "/v1/events",
          exchange: createFetchHttpExchange({
            origin,
            timeoutMs: 5_000,
            headers: { authorization: `ApiKey ${API_KEY}` },
          }),
        });
        const retry = createBoundedDeliveryRetry({
          handoff,
          maxAttempts: 3,
          baseDelayMs: 1,
          maxDelayMs: 5,
          jitterSource: () => 0,
          timers: nodeTimers,
          observability: { onAttemptScheduled: (n) => invalidScheduled.push(n) },
        });
        const invalidResult = await retry.deliver(invalidEvent);
        assert.equal(invalidResult.status, "non_retryable");
        assert.equal(invalidResult.code, "http_permanent");
        assert.equal(invalidResult.attempts, 1);
        assert.deepEqual(invalidScheduled, []);

        // 5. Unresolved tenant scope -> 422 -> non_retryable
        const unresolvedScopeEvent = {
          ...firstEvent,
          event: { ...firstEvent.event, id: "00000000-0000-4000-8000-000000000498" },
          tenant: { scope: "tenant" },
        } as unknown as SecurityAuditEvent;
        const scopeResult = await retry.deliver(unresolvedScopeEvent);
        assert.equal(scopeResult.status, "non_retryable");
        assert.equal(scopeResult.code, "http_permanent");
        assert.equal(scopeResult.attempts, 1);
        assert.deepEqual(invalidScheduled, []);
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
    const storageA = createPostgresStorage({
      mode: "local",
      environment: "local",
      connectionString: db.urlAs(WRITER_ROLE),
    });
    const storageB = createPostgresStorage({
      mode: "local",
      environment: "local",
      connectionString: db.urlAs(WRITER_ROLE),
    });
    const serverA = await startCollectorServer(makeConfig(), { storage: storageA });
    const serverB = await startCollectorServer(makeConfig(), { storage: storageB });
    const endpointA = `http://${serverA.address.host}:${serverA.address.port}/v1/events`;
    const endpointB = `http://${serverB.address.host}:${serverB.address.port}/v1/events`;
    const scope: StorageScope = { kind: "tenant", tenantId: SYNTHETIC_TENANT };

    try {
      // Sequential delivery of one event to instance A then instance B
      const sequentialEvent = await buildSyntheticEvent({
        tenant: SYNTHETIC_TENANT,
        eventKind: "authentication.succeeded",
      });
      const resA = await deliverSyntheticEvent({
        endpoint: endpointA,
        apiKey: API_KEY,
        tenant: SYNTHETIC_TENANT,
        event: sequentialEvent,
      });
      const resB = await deliverSyntheticEvent({
        endpoint: endpointB,
        apiKey: API_KEY,
        tenant: SYNTHETIC_TENANT,
        event: sequentialEvent,
      });
      assert.equal(resA.result.status, "acknowledged");
      assert.equal(resB.result.status, "acknowledged");
      assert.equal(serverA.metrics().persisted, 1);
      assert.equal(serverA.metrics().deduplicated, 0);
      assert.equal(serverB.metrics().persisted, 0);
      assert.equal(serverB.metrics().deduplicated, 1);

      const storedSequential = await storageB.get(scope, sequentialEvent.event.id);
      assert.equal(storedSequential.kind, "found");
      if (storedSequential.kind === "found") {
        assert.equal(storedSequential.record.body, JSON.stringify(sequentialEvent));
      }

      // Concurrent delivery of one event to instance A and instance B simultaneously
      const concurrentEvent = await buildSyntheticEvent({
        tenant: SYNTHETIC_TENANT,
        eventKind: "session.created",
      });
      const [concA, concB] = await Promise.all([
        deliverSyntheticEvent({
          endpoint: endpointA,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          event: concurrentEvent,
        }),
        deliverSyntheticEvent({
          endpoint: endpointB,
          apiKey: API_KEY,
          tenant: SYNTHETIC_TENANT,
          event: concurrentEvent,
        }),
      ]);
      assert.equal(concA.result.status, "acknowledged");
      assert.equal(concB.result.status, "acknowledged");

      const totalPersisted = serverA.metrics().persisted + serverB.metrics().persisted;
      const totalDeduplicated = serverA.metrics().deduplicated + serverB.metrics().deduplicated;
      assert.equal(totalPersisted, 2, "across both events, exactly 2 persisted total");
      assert.equal(totalDeduplicated, 2, "across both events, exactly 2 deduplicated total");

      const storedConcurrent = await storageA.get(scope, concurrentEvent.event.id);
      assert.equal(storedConcurrent.kind, "found");
      if (storedConcurrent.kind === "found") {
        assert.equal(storedConcurrent.record.body, JSON.stringify(concurrentEvent));
      }
    } finally {
      await serverA.close();
      await serverB.close();
      await storageA.close();
      await storageB.close();
      await db.drop();
    }
  });
});
