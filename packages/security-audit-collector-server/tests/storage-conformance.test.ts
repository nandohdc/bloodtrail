// One storage-port conformance suite, run against both backends (task 2.6).
//
// Every case goes through the port's three operations only, so the embedded
// SQLite backend and the PostgreSQL backend cannot diverge on anything the
// collector relies on. PostgreSQL-only cases are those SQLite cannot stage,
// such as a connection severed after a write was sent.

import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { describe, test } from "node:test";

import {
  SUPPORTED_CONTRACT_VERSIONS,
  SqliteStorage,
  type StoragePort,
  type StorageScope,
  type StoredRecord,
} from "@bloodtrail/security-audit-collector";
import pg from "pg";

import { createPostgresStorage } from "../dist/index.js";
import {
  MIGRATOR_ROLE,
  POSTGRES_SKIP,
  WRITER_ROLE,
  createTestDatabase,
  migrateAsMigrator,
  queryAs,
  type TestDatabase,
} from "./support/postgres.js";

interface OpenedBackend {
  readonly port: StoragePort;
  // Closes the backend's own resources, as a deployment would on shutdown.
  closePort(): Promise<void>;
  // Releases everything the test created. Safe after closePort().
  dispose(): Promise<void>;
}

interface BackendOptions {
  readonly supportedVersions?: ReadonlyArray<string>;
}

interface Backend {
  readonly name: string;
  readonly skip: string | false;
  open(options?: BackendOptions): Promise<OpenedBackend>;
}

const SUPPORTED_VERSION = SUPPORTED_CONTRACT_VERSIONS[0] ?? "2.1.0";
const TENANT_ALPHA: StorageScope = { kind: "tenant", tenantId: "tenant_alpha" };
const TENANT_BETA: StorageScope = { kind: "tenant", tenantId: "tenant_beta" };

let sequence = 0;

function record(overrides: Partial<StoredRecord> = {}): StoredRecord {
  sequence += 1;
  const eventId = `00000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`;
  return {
    eventId,
    schemaVersion: SUPPORTED_VERSION,
    retentionClass: "operational_short",
    admittedAt: Date.UTC(2026, 10, 22, 12, 0, 0),
    expiresAt: Date.UTC(2026, 11, 22, 12, 0, 0),
    occurrenceKey: `{"event":{"id":"${eventId}"},"synthetic":true}`,
    body: `{"event":{"id":"${eventId}"},"note":"synthetic é ✓"}`,
    ...overrides,
  };
}

const sqliteBackend: Backend = {
  name: "SqliteStorage",
  skip: false,
  async open(options = {}) {
    const storage = new SqliteStorage({
      location: ":memory:",
      ...(options.supportedVersions ? { supportedVersions: [...options.supportedVersions] } : {}),
    });
    let open = true;
    const closePort = async (): Promise<void> => {
      if (open) storage.close();
      open = false;
    };
    return { port: storage, closePort, dispose: closePort };
  },
};

async function openPostgres(options: BackendOptions = {}): Promise<OpenedBackend & { readonly database: TestDatabase }> {
  const database = await createTestDatabase();
  try {
    await migrateAsMigrator(database);
  } catch (error) {
    await database.drop();
    throw error;
  }
  const storage = createPostgresStorage({
    mode: "local",
    connectionString: database.urlAs(MIGRATOR_ROLE),
    ...(options.supportedVersions ? { supportedVersions: options.supportedVersions } : {}),
  });
  return {
    database,
    port: storage,
    closePort: () => storage.close(),
    async dispose() {
      await storage.close();
      await database.drop();
    },
  };
}

const postgresBackend: Backend = {
  name: "PostgresStorage",
  skip: POSTGRES_SKIP,
  open: openPostgres,
};

async function withBackend(
  backend: Backend,
  run: (port: StoragePort) => Promise<void>,
  options?: BackendOptions,
): Promise<void> {
  const opened = await backend.open(options);
  try {
    await run(opened.port);
  } finally {
    await opened.dispose();
  }
}

for (const backend of [sqliteBackend, postgresBackend]) {
  describe(`storage port conformance: ${backend.name}`, { skip: backend.skip }, () => {
    test("C1 a new identity is written and read back byte-identically", () =>
      withBackend(backend, async (port) => {
        const stored = record();
        assert.deepEqual(await port.put(TENANT_ALPHA, stored), { kind: "written" });
        assert.deepEqual(await port.get(TENANT_ALPHA, stored.eventId), { kind: "found", record: stored });
      }));

    test("C2 an identical redelivery is a duplicate and leaves one record", () =>
      withBackend(backend, async (port) => {
        const stored = record();
        await port.put(TENANT_ALPHA, stored);
        assert.deepEqual(await port.put(TENANT_ALPHA, { ...stored }), { kind: "duplicate" });
        assert.deepEqual(await port.get(TENANT_ALPHA, stored.eventId), { kind: "found", record: stored });
      }));

    test("C3 different content under a stored identity is a conflict and changes nothing", () =>
      withBackend(backend, async (port) => {
        const stored = record();
        await port.put(TENANT_ALPHA, stored);
        const rival = { ...stored, occurrenceKey: `${stored.occurrenceKey} `, body: `${stored.body} ` };
        assert.deepEqual(await port.put(TENANT_ALPHA, rival), { kind: "failed", reason: "conflict" });
        assert.deepEqual(await port.get(TENANT_ALPHA, stored.eventId), { kind: "found", record: stored });
      }));

    test("C4 a read in any other scope finds nothing, and the same identity is separate there", () =>
      withBackend(backend, async (port) => {
        const stored = record();
        await port.put(TENANT_ALPHA, stored);
        const otherScopes: ReadonlyArray<StorageScope> = [
          TENANT_BETA,
          { kind: "cross_tenant", tenantId: "tenant_alpha" },
          { kind: "platform" },
          { kind: "tenantless" },
        ];
        for (const scope of otherScopes) {
          assert.deepEqual(await port.get(scope, stored.eventId), { kind: "absent" }, JSON.stringify(scope));
        }
        assert.deepEqual(await port.put(TENANT_BETA, stored), { kind: "written" });
      }));

    test("C5 an unknown identity is absent", () =>
      withBackend(backend, async (port) => {
        assert.deepEqual(await port.get(TENANT_ALPHA, record().eventId), { kind: "absent" });
      }));

    test("C6 a stored version outside the reader's supported set is distinguishable from absence", () =>
      withBackend(
        backend,
        async (port) => {
          const stored = record({ schemaVersion: "0.0.1" });
          await port.put(TENANT_ALPHA, stored);
          assert.deepEqual(await port.get(TENANT_ALPHA, stored.eventId), {
            kind: "unsupported_version",
            schemaVersion: "0.0.1",
          });
        },
        { supportedVersions: [SUPPORTED_VERSION] },
      ));

    test("C7 expiry deletes whole records at or before now, in one scope only", () =>
      withBackend(backend, async (port) => {
        const early = record({ expiresAt: 1_000 });
        const late = record({ expiresAt: 2_000 });
        const elsewhere = record({ expiresAt: 1_000 });
        await port.put(TENANT_ALPHA, early);
        await port.put(TENANT_ALPHA, late);
        await port.put(TENANT_BETA, elsewhere);
        assert.deepEqual(await port.deleteExpired(TENANT_ALPHA, 1_500), { kind: "deleted", count: 1 });
        assert.deepEqual(await port.get(TENANT_ALPHA, early.eventId), { kind: "absent" });
        assert.deepEqual(await port.get(TENANT_ALPHA, late.eventId), { kind: "found", record: late });
        assert.deepEqual(await port.get(TENANT_BETA, elsewhere.eventId), { kind: "found", record: elsewhere });
        assert.deepEqual(await port.deleteExpired(TENANT_ALPHA, 2_000), { kind: "deleted", count: 1 });
      }));

    test("C8 of concurrent puts of one identity exactly one is written and the rest are duplicates", () =>
      withBackend(backend, async (port) => {
        const stored = record();
        const results = await Promise.all(Array.from({ length: 5 }, () => port.put(TENANT_ALPHA, stored)));
        const kinds = results.map((result) => result.kind).sort((left, right) => left.localeCompare(right));
        assert.deepEqual(kinds, ["duplicate", "duplicate", "duplicate", "duplicate", "written"]);
      }));

    test("C9 a malformed scope writes nothing, reads nothing and deletes nothing", () =>
      withBackend(backend, async (port) => {
        const malformed = { kind: "tenant", tenantId: "" } as StorageScope;
        assert.deepEqual(await port.put(malformed, record()), { kind: "failed", reason: "backend" });
        assert.deepEqual(await port.get(malformed, record().eventId), { kind: "absent" });
        assert.deepEqual(await port.deleteExpired(malformed, 1_000), { kind: "deleted", count: 0 });
        assert.deepEqual(await port.deleteExpired(TENANT_ALPHA, Number.NaN), { kind: "deleted", count: 0 });
      }));

    test("C10 after close every operation fails with no effect, never as a success", async () => {
      const opened = await backend.open();
      try {
        const stored = record();
        await opened.port.put(TENANT_ALPHA, stored);
        await opened.closePort();
        assert.deepEqual(await opened.port.put(TENANT_ALPHA, record()), { kind: "failed", reason: "backend" });
        assert.deepEqual(await opened.port.get(TENANT_ALPHA, stored.eventId), { kind: "failed" });
        assert.deepEqual(await opened.port.deleteExpired(TENANT_ALPHA, 1_000), { kind: "failed" });
      } finally {
        await opened.dispose();
      }
    });
  });
}

describe("storage port conformance: PostgresStorage only", { skip: POSTGRES_SKIP }, () => {
  test("C11 a connection severed after the write was sent is indeterminate", async () => {
    const opened = await openPostgres();
    const lock = new pg.Client({ connectionString: opened.database.urlAs(MIGRATOR_ROLE) });
    await lock.connect();
    try {
      await lock.query("BEGIN");
      await lock.query("LOCK TABLE audit_records IN ACCESS EXCLUSIVE MODE");
      const pending = opened.port.put(TENANT_ALPHA, record());
      // Polled from separate connections: a transaction keeps one snapshot of
      // pg_stat_activity, so the lock holder itself would never see the write.
      const pid = await waitForBlockedInsert(opened.database);
      await opened.database.admin("SELECT pg_terminate_backend($1)", [pid]);
      assert.deepEqual(await pending, { kind: "indeterminate" });
      await lock.query("ROLLBACK");
    } finally {
      await lock.end();
      await opened.dispose();
    }
  });

  test("C12 a refused database login fails with no effect, never as indeterminate", async () => {
    const opened = await openPostgres();
    const refusedRole = `collector_refused_${String(Date.now()).slice(-8)}`;
    await opened.database.admin(`CREATE ROLE ${refusedRole} NOLOGIN`);
    const refused = createPostgresStorage({
      mode: "local",
      connectionString: opened.database.urlAs(refusedRole),
    });
    try {
      const candidate = record();
      assert.deepEqual(await refused.put(TENANT_ALPHA, candidate), { kind: "failed", reason: "backend" });
      assert.deepEqual(await refused.get(TENANT_ALPHA, candidate.eventId), { kind: "failed" });
      assert.deepEqual(await refused.deleteExpired(TENANT_ALPHA, 1_000), { kind: "failed" });
      assert.deepEqual(await opened.port.get(TENANT_ALPHA, candidate.eventId), { kind: "absent" });
    } finally {
      await refused.close();
      await opened.database.admin(`DROP ROLE ${refusedRole}`);
      await opened.dispose();
    }
  });

  test("C13 query and connection timeouts resolve promptly rather than waiting indefinitely", async () => {
    const opened = await openPostgres();
    const limited = createPostgresStorage({
      mode: "local",
      connectionString: opened.database.urlAs(WRITER_ROLE),
      maxConnections: 1,
      connectionTimeoutMillis: 200,
      queryTimeoutMillis: 500,
    });
    const lock = new pg.Client({ connectionString: opened.database.urlAs(MIGRATOR_ROLE) });
    await lock.connect();
    try {
      await lock.query("BEGIN");
      await lock.query("LOCK TABLE audit_records IN ACCESS EXCLUSIVE MODE");
      const started = Date.now();
      const first = limited.put(TENANT_ALPHA, record());
      await waitForBlockedInsert(opened.database);
      const second = limited.put(TENANT_ALPHA, record());
      const [firstResult, secondResult] = await Promise.all([first, second]);
      const elapsed = Date.now() - started;
      assert.deepEqual(firstResult, { kind: "indeterminate" });
      assert.deepEqual(secondResult, { kind: "failed", reason: "backend" });
      assert.ok(elapsed < 3_000, `timeouts took ${elapsed}ms, expected < 3000ms`);
      await lock.query("ROLLBACK");
    } finally {
      await lock.end();
      await limited.close();
      await opened.dispose();
    }
  });

  test("C14 SQLSTATE 40003 (statement_completion_unknown) maps to indeterminate", async () => {
    const opened = await openPostgres();
    try {
      await queryAs(opened.database, MIGRATOR_ROLE, async (client) => {
        await client.query(`
          CREATE FUNCTION raise_40003() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            RAISE EXCEPTION 'statement completion unknown' USING ERRCODE = '40003';
          END $$
        `);
        await client.query(
          "CREATE TRIGGER fail_40003 BEFORE INSERT ON audit_records FOR EACH ROW EXECUTE FUNCTION raise_40003()",
        );
      });
      assert.deepEqual(await opened.port.put(TENANT_ALPHA, record()), { kind: "indeterminate" });
    } finally {
      await opened.dispose();
    }
  });
});

async function waitForBlockedInsert(database: TestDatabase): Promise<number> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const blocked = await database.admin(
      "SELECT pid FROM pg_stat_activity WHERE datname = $1 AND wait_event_type = 'Lock' AND query ILIKE 'INSERT%'",
      [database.name],
    );
    const pid = (blocked.rows[0] as { pid?: number } | undefined)?.pid;
    if (pid !== undefined) return pid;
    await delay(10);
  }
  throw new Error("the write never reached the server");
}
