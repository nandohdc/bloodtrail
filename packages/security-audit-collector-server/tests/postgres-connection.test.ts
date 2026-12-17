// Database connection layer tests at the storage-port seam (task 2.7, #980).
//
// Proves:
// - client-verified TLS (`verify-full`) against the bundled RDS CA refuses
//   untrusted certificates, mismatched host names, and unencrypted servers
//   before any write or IAM token request;
// - one IAM authentication token is requested per new pooled connection and
//   refreshed when connection lifetime (< 15 minutes) expires;
// - a refused IAM token or signer failure maps to definite failure (`failed`),
//   never `indeterminate`;
// - `COLLECTOR_DB_MODE=local` is refused with `COLLECTOR_ENV=live`, and no
//   database password can enter any configuration path the live environment
//   selects.

import assert from "node:assert/strict";
import { lookup } from "node:dns/promises";
import { setTimeout as delay } from "node:timers/promises";
import { describe, test } from "node:test";

import {
  SUPPORTED_CONTRACT_VERSIONS,
  type StorageScope,
  type StoredRecord,
} from "@bloodtrail/security-audit-collector";

import {
  DatabaseConfigurationError,
  createPostgresStorage,
  loadDatabaseConfig,
  type CollectorEnvironment,
  type PostgresStorageConfig,
  type RdsAuthTokenSigner,
} from "../dist/index.js";
import { createTestPki, startPgTlsServer, type PgTlsServerOptions } from "./support/pg-tls-server.js";
import {
  POSTGRES_SKIP,
  WRITER_ROLE,
  createTestDatabase,
  migrateAsMigrator,
} from "./support/postgres.js";

const SUPPORTED_VERSION = SUPPORTED_CONTRACT_VERSIONS[0] ?? "2.1.0";
const TENANT_ALPHA: StorageScope = { kind: "tenant", tenantId: "tenant_alpha" };

let sequence = 0;

function sampleRecord(): StoredRecord {
  sequence += 1;
  const eventId = `00000000-0000-4000-9000-${String(sequence).padStart(12, "0")}`;
  return {
    eventId,
    schemaVersion: SUPPORTED_VERSION,
    retentionClass: "operational_short",
    admittedAt: Date.UTC(2026, 11, 17, 12, 0, 0),
    expiresAt: Date.UTC(2027, 0, 16, 12, 0, 0),
    occurrenceKey: `{"event":{"id":"${eventId}"},"synthetic":true}`,
    body: `{"event":{"id":"${eventId}"},"note":"synthetic"}`,
  };
}

function countingSigner(prefix = "iam-token"): {
  readonly signer: RdsAuthTokenSigner;
  readonly calls: number;
  readonly issuedTokens: ReadonlyArray<string>;
} {
  const issued: string[] = [];
  return {
    signer: {
      async getAuthToken(): Promise<string> {
        const token = `${prefix}-${issued.length + 1}`;
        issued.push(token);
        return token;
      },
    },
    get calls() {
      return issued.length;
    },
    get issuedTokens() {
      return [...issued];
    },
  };
}

interface TlsRefusalProbe {
  readonly serverOptions: PgTlsServerOptions;
  readonly clientHost?: string;
  readonly environment?: CollectorEnvironment;
  readonly caPem?: string;
  readonly omitSigner?: boolean;
}

async function assertTlsRefusedBeforeWrite(probe: TlsRefusalProbe): Promise<void> {
  const server = await startPgTlsServer(probe.serverOptions);
  const signerState = countingSigner();
  const storage = createPostgresStorage(
    {
      ...(probe.environment !== undefined ? { environment: probe.environment } : {}),
      mode: "iam",
      host: probe.clientHost ?? server.host,
      port: server.port,
      database: "audit",
      user: "collector_writer",
      region: "us-east-1",
      ...(probe.caPem !== undefined ? { caPem: probe.caPem } : {}),
    },
    probe.omitSigner ? undefined : { signer: signerState.signer },
  );
  try {
    assert.deepEqual(await storage.put(TENANT_ALPHA, sampleRecord()), { kind: "failed", reason: "backend" });
    assert.equal(server.sslRequests, 1);
    assert.equal(server.startupMessages, 0, "no startup message may be sent over unverified TLS");
    assert.equal(server.queriesReceived, 0, "no write may be attempted over unverified TLS");
    assert.equal(signerState.calls, 0, "no IAM token may be requested when TLS fails");
  } finally {
    await storage.close();
    await server.close();
  }
}

async function withEnvOverrides(
  overrides: Readonly<Record<string, string>>,
  run: () => Promise<void>,
): Promise<void> {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    process.env[key] = value;
  }
  try {
    await run();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const VALID_LIVE_ENV: Readonly<Record<string, string>> = {
  COLLECTOR_ENV: "live",
  COLLECTOR_DB_HOST: "collector.example.rds.amazonaws.com",
  COLLECTOR_DB_PORT: "5432",
  COLLECTOR_DB_NAME: "bloodtrail_audit",
  COLLECTOR_DB_USER: "collector_writer",
  AWS_REGION: "us-east-1",
};

describe("database configuration and live/local mode guards", () => {
  test("T1 live environment refuses COLLECTOR_DB_MODE=local in both loadDatabaseConfig and createPostgresStorage", () => {
    const secretSentinel = "super-secret-local-password-sentinel";
    const loaded = loadDatabaseConfig({
      COLLECTOR_ENV: "live",
      COLLECTOR_DB_MODE: "local",
      COLLECTOR_DB_URL: `postgres://collector_writer:${secretSentinel}@127.0.0.1:5432/audit`,
    });
    assert.equal(loaded.ok, false);
    assert.ok(loaded.error instanceof DatabaseConfigurationError);
    assert.match(loaded.error.message, /local/i);
    assert.ok(!loaded.error.message.includes(secretSentinel), "error must not leak credentials");

    assert.throws(
      () =>
        createPostgresStorage({
          environment: "live",
          mode: "local",
          connectionString: `postgres://collector_writer:${secretSentinel}@127.0.0.1:5432/audit`,
        }),
      (error: unknown) => {
        assert.ok(error instanceof DatabaseConfigurationError);
        assert.ok(!error.message.includes(secretSentinel), "error must not leak credentials");
        return true;
      },
    );
  });

  test("T2 live environment accepts only IAM configuration with no password path", () => {
    const loaded = loadDatabaseConfig(VALID_LIVE_ENV);
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;
    assert.deepEqual(loaded.value, {
      environment: "live",
      mode: "iam",
      host: "collector.example.rds.amazonaws.com",
      port: 5432,
      database: "bloodtrail_audit",
      user: "collector_writer",
      region: "us-east-1",
      maxLifetimeSeconds: 600,
    });
    assert.equal("password" in loaded.value, false);
    assert.equal("connectionString" in loaded.value, false);
    assert.equal("caPem" in loaded.value, false);

    for (const forbidden of [
      { COLLECTOR_DB_URL: "postgres://u:secret-pw@host:5432/db" },
      { COLLECTOR_DB_PASSWORD: "secret-password-sentinel" },
      { PGPASSWORD: "secret-pgpassword-sentinel" },
    ]) {
      const rejected = loadDatabaseConfig({ ...VALID_LIVE_ENV, ...forbidden });
      assert.equal(rejected.ok, false, `expected rejection for ${Object.keys(forbidden).join(",")}`);
      if (!rejected.ok) {
        assert.ok(rejected.error instanceof DatabaseConfigurationError);
        for (const value of Object.values(forbidden)) {
          assert.ok(!rejected.error.message.includes(value), "error must not echo secret values");
        }
      }
    }

    const baseIam: PostgresStorageConfig = {
      environment: "live",
      mode: "iam",
      host: "collector.example.rds.amazonaws.com",
      port: 5432,
      database: "bloodtrail_audit",
      user: "collector_writer",
      region: "us-east-1",
    };
    assert.throws(
      () => createPostgresStorage({ ...baseIam, password: "leaked" } as unknown as PostgresStorageConfig),
      DatabaseConfigurationError,
    );
    assert.throws(
      () => createPostgresStorage({ ...baseIam, connectionString: "postgres://u:p@h/d" } as unknown as PostgresStorageConfig),
      DatabaseConfigurationError,
    );
    assert.throws(
      () => createPostgresStorage({ ...baseIam, caPem: "-----BEGIN CERTIFICATE-----\nX\n-----END CERTIFICATE-----" }),
      DatabaseConfigurationError,
    );
  });

  test("T3 local environment allows COLLECTOR_DB_MODE=local and validates required fields and bounds", () => {
    const localLoaded = loadDatabaseConfig({
      COLLECTOR_ENV: "local",
      COLLECTOR_DB_MODE: "local",
      COLLECTOR_DB_URL: "postgres://collector_writer@127.0.0.1:5432/audit",
    });
    assert.equal(localLoaded.ok, true);
    if (localLoaded.ok) {
      assert.deepEqual(localLoaded.value, {
        environment: "local",
        mode: "local",
        connectionString: "postgres://collector_writer@127.0.0.1:5432/audit",
      });
    }

    const withRegionOverride = loadDatabaseConfig({
      ...VALID_LIVE_ENV,
      COLLECTOR_DB_MODE: "iam",
      COLLECTOR_AWS_REGION: "eu-west-1",
      COLLECTOR_DB_MAX_LIFETIME_SECONDS: "480",
    });
    assert.equal(withRegionOverride.ok, true);
    if (withRegionOverride.ok && withRegionOverride.value.mode === "iam") {
      assert.equal(withRegionOverride.value.region, "eu-west-1");
      assert.equal(withRegionOverride.value.maxLifetimeSeconds, 480);
    }

    const invalidCases: ReadonlyArray<Readonly<Record<string, string | undefined>>> = [
      { COLLECTOR_DB_MODE: "local", COLLECTOR_DB_URL: "postgres://u@127.0.0.1/d" },
      { ...VALID_LIVE_ENV, COLLECTOR_ENV: "staging" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_MODE: "password" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_MAX_LIFETIME_SECONDS: "900" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_MAX_LIFETIME_SECONDS: "0" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_MAX_LIFETIME_SECONDS: "-10" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_MAX_LIFETIME_SECONDS: "12.5" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_PORT: "0" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_PORT: "70000" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_HOST: "" },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_NAME: " " },
      { ...VALID_LIVE_ENV, COLLECTOR_DB_USER: "" },
      { ...VALID_LIVE_ENV, AWS_REGION: "" },
      { COLLECTOR_ENV: "local", COLLECTOR_DB_MODE: "local", COLLECTOR_DB_URL: "http://127.0.0.1/db" },
      { COLLECTOR_ENV: "local", COLLECTOR_DB_MODE: "local", COLLECTOR_DB_URL: "not a url" },
      { COLLECTOR_ENV: "local", COLLECTOR_DB_MODE: "local" },
    ];
    for (const env of invalidCases) {
      assert.equal(loadDatabaseConfig(env).ok, false, `expected invalid env to fail: ${JSON.stringify(env)}`);
    }

    const invalidConfigs: ReadonlyArray<PostgresStorageConfig> = [
      { mode: "iam", host: "127.0.0.1", port: 5432, database: "audit", user: "collector_writer", region: "us-east-1", maxLifetimeSeconds: 900 },
      { mode: "iam", host: "127.0.0.1", port: 5432, database: "audit", user: "collector_writer", region: "us-east-1", maxLifetimeSeconds: 0 },
      { mode: "iam", host: "127.0.0.1", port: 5432, database: "audit", user: "collector_writer", region: "us-east-1", caPem: "not-a-certificate" },
      { mode: "iam", host: "", port: 5432, database: "audit", user: "collector_writer", region: "us-east-1" },
      { mode: "iam", host: "127.0.0.1", port: 5432, database: "", user: "collector_writer", region: "us-east-1" },
      { mode: "iam", host: "127.0.0.1", port: 5432, database: "audit", user: "", region: "us-east-1" },
      { mode: "iam", host: "127.0.0.1", port: 5432, database: "audit", user: "collector_writer", region: "" },
      { mode: "iam", host: "127.0.0.1", port: 0, database: "audit", user: "collector_writer", region: "us-east-1" },
      { mode: "local", connectionString: "http://127.0.0.1/db" },
      { environment: "staging", mode: "local", connectionString: "postgres://u@127.0.0.1/db" } as unknown as PostgresStorageConfig,
      { mode: "plaintext", connectionString: "postgres://u@127.0.0.1/db" } as unknown as PostgresStorageConfig,
    ];
    for (const bad of invalidConfigs) {
      assert.throws(() => createPostgresStorage(bad), DatabaseConfigurationError);
    }
  });
});

describe("database TLS verification and IAM token lifecycle", () => {
  const pki = createTestPki();
  test.after(() => pki.dispose());

  test("T4 bundled RDS CA refuses a non-RDS certificate before any write or token request", () =>
    assertTlsRefusedBeforeWrite({ serverOptions: { tls: pki.validIpCert }, environment: "live" }));

  test("T5a untrusted CA is refused before any write or token request", () =>
    assertTlsRefusedBeforeWrite({ serverOptions: { tls: pki.untrustedCert }, caPem: pki.trustedCaPem }));

  test("T5b mismatched DNS host name is refused before any write or token request", async () => {
    const localhostAddr = (await lookup("localhost")).address;
    await assertTlsRefusedBeforeWrite({
      serverOptions: { host: localhostAddr, tls: pki.mismatchedHostCert },
      clientHost: "localhost",
      caPem: pki.trustedCaPem,
    });
  });

  test("T5c mismatched IP address is refused before any write or token request", () =>
    assertTlsRefusedBeforeWrite({ serverOptions: { tls: pki.mismatchedHostCert }, caPem: pki.trustedCaPem }));

  test("T5d unencrypted server is refused even when PGSSLMODE=disable and PGPASSWORD are set", () =>
    withEnvOverrides({ PGSSLMODE: "disable", PGPASSWORD: "leaked-env-password" }, () =>
      assertTlsRefusedBeforeWrite({ serverOptions: { tls: "refuse" }, caPem: pki.trustedCaPem }),
    ));

  test("T5e default @aws-sdk/rds-signer wiring enforces bundled RDS CA before any write", () =>
    assertTlsRefusedBeforeWrite({ serverOptions: { tls: pki.validIpCert }, environment: "live", omitSigner: true }));

  test("T6 one fresh IAM token is requested per new connection, reused while pooled, and refreshed after lifetime expiry", async () => {
    const localhostAddr = (await lookup("localhost")).address;
    let releaseFirstQuery: (() => void) | undefined;
    let queryCount = 0;
    const server = await startPgTlsServer({
      host: localhostAddr,
      tls: pki.validLocalhostCert,
      async beforeQuery() {
        queryCount += 1;
        if (queryCount === 1) {
          await new Promise<void>((resolveWait) => {
            releaseFirstQuery = resolveWait;
          });
        } else if (queryCount === 2 && releaseFirstQuery) {
          releaseFirstQuery();
        }
      },
    });
    const signerState = countingSigner("rds-iam-token");
    const storage = createPostgresStorage(
      {
        mode: "iam",
        host: "localhost",
        port: server.port,
        database: "audit",
        user: "collector_writer",
        region: "us-east-1",
        maxConnections: 2,
        maxLifetimeSeconds: 1,
        caPem: pki.trustedCaPem,
      },
      { signer: signerState.signer },
    );
    try {
      const [first, second] = await Promise.all([
        storage.put(TENANT_ALPHA, sampleRecord()),
        storage.put(TENANT_ALPHA, sampleRecord()),
      ]);
      assert.deepEqual(first, { kind: "written" });
      assert.deepEqual(second, { kind: "written" });
      assert.equal(signerState.calls, 2);
      assert.deepEqual(server.receivedTokens, ["rds-iam-token-1", "rds-iam-token-2"]);

      assert.deepEqual(await storage.put(TENANT_ALPHA, sampleRecord()), { kind: "written" });
      assert.equal(signerState.calls, 2);

      await delay(1_200);
      assert.deepEqual(await storage.put(TENANT_ALPHA, sampleRecord()), { kind: "written" });
      assert.equal(signerState.calls, 3);
      assert.equal(server.receivedTokens[2], "rds-iam-token-3");
    } finally {
      releaseFirstQuery?.();
      await storage.close();
      await server.close();
    }
  });

  test("T7a a refused IAM token reports definite failure, never indeterminate", async () => {
    const server = await startPgTlsServer({ tls: pki.validIpCert, acceptToken: () => false });
    const signerState = countingSigner("rejected-token");
    const storage = createPostgresStorage(
      {
        mode: "iam",
        host: server.host,
        port: server.port,
        database: "audit",
        user: "collector_writer",
        region: "us-east-1",
        caPem: pki.trustedCaPem,
      },
      { signer: signerState.signer },
    );
    try {
      assert.deepEqual(await storage.put(TENANT_ALPHA, sampleRecord()), { kind: "failed", reason: "backend" });
      assert.equal(signerState.calls, 1);
      assert.equal(server.queriesReceived, 0);
    } finally {
      await storage.close();
      await server.close();
    }
  });

  test("T7b a throwing or empty-token signer reports definite failure, never indeterminate", async () => {
    const server = await startPgTlsServer({ tls: pki.validIpCert });
    const base = {
      mode: "iam" as const,
      host: server.host,
      port: server.port,
      database: "audit",
      user: "collector_writer",
      region: "us-east-1",
      caPem: pki.trustedCaPem,
    };
    const throwingStorage = createPostgresStorage(base, {
      signer: { getAuthToken: async () => { throw new Error("irsa credential fetch failed"); } },
    });
    const emptyStorage = createPostgresStorage(base, {
      signer: { getAuthToken: async () => "" },
    });
    try {
      assert.deepEqual(await throwingStorage.put(TENANT_ALPHA, sampleRecord()), { kind: "failed", reason: "backend" });
      assert.deepEqual(await emptyStorage.put(TENANT_ALPHA, sampleRecord()), { kind: "failed", reason: "backend" });
      assert.equal(server.queriesReceived, 0);
    } finally {
      await throwingStorage.close();
      await emptyStorage.close();
      await server.close();
    }
  });

  test("T8 end-to-end IAM + verify-full TLS storage-port put and get against PostgreSQL 17", { skip: POSTGRES_SKIP }, async () => {
    const database = await createTestDatabase();
    let proxy: Awaited<ReturnType<typeof startPgTlsServer>> | undefined;
    let storage: ReturnType<typeof createPostgresStorage> | undefined;
    try {
      await migrateAsMigrator(database);
      const signerState = countingSigner("pg17-iam-token");
      proxy = await startPgTlsServer({
        tls: pki.validIpCert,
        upstreamUrl: database.urlAs(WRITER_ROLE),
        acceptToken: (token) => token.startsWith("pg17-iam-token-"),
      });
      storage = createPostgresStorage(
        {
          mode: "iam",
          host: proxy.host,
          port: proxy.port,
          database: database.name,
          user: WRITER_ROLE,
          region: "us-east-1",
          maxConnections: 1,
          caPem: pki.trustedCaPem,
        },
        { signer: signerState.signer },
      );
      const stored = sampleRecord();
      assert.deepEqual(await storage.put(TENANT_ALPHA, stored), { kind: "written" });
      assert.deepEqual(await storage.get(TENANT_ALPHA, stored.eventId), { kind: "found", record: stored });
      assert.equal(proxy.tlsHandshakesSucceeded, 1);
      assert.equal(signerState.calls, 1);
      assert.deepEqual(proxy.receivedTokens, ["pg17-iam-token-1"]);
    } finally {
      await storage?.close();
      await proxy?.close();
      await database.drop();
    }
  });
});
