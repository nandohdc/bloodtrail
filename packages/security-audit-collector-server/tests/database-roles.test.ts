// The migration and the server use separate database identities (design D4).
//
// The migrator owns the table and runs the DDL. The writer, which the server
// logs in as, may only read and insert: it never runs DDL and never deletes.
// Each refusal is checked on a real PostgreSQL 17 server, and a planted grant
// shows that the probe would notice a widened writer.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";

import type pg from "pg";

import { SUPPORTED_CONTRACT_VERSIONS, type StorageScope } from "@bloodtrail/security-audit-collector";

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

const SCOPE: StorageScope = { kind: "tenant", tenantId: "tenant_alpha" };

// Each privileged statement the writer must be refused, run inside a
// transaction that is always rolled back, so the probe changes nothing even
// when a statement is wrongly allowed.
const PRIVILEGED_STATEMENTS: ReadonlyArray<readonly [string, string]> = [
  ["CREATE", "CREATE TABLE writer_probe (id integer)"],
  ["CREATE TEMP TABLE", "CREATE TEMP TABLE writer_temp_probe (id integer)"],
  ["CREATE VIEW", "CREATE VIEW writer_view_probe AS SELECT 1"],
  ["CREATE TEMP VIEW", "CREATE TEMP VIEW writer_temp_view_probe AS SELECT 1"],
  ["CREATE FUNCTION", "CREATE FUNCTION writer_fn_probe() RETURNS integer LANGUAGE sql AS 'SELECT 1'"],
  ["CREATE TEMP FUNCTION", "CREATE FUNCTION pg_temp.writer_temp_fn_probe() RETURNS integer LANGUAGE sql AS 'SELECT 1'"],
  ["DROP", "DROP TABLE audit_records"],
  ["DELETE", "DELETE FROM audit_records"],
  ["TRUNCATE", "TRUNCATE audit_records"],
];

async function permittedFor(client: pg.Client): Promise<ReadonlyArray<string>> {
  const permitted: string[] = [];
  for (const [name, statement] of PRIVILEGED_STATEMENTS) {
    await client.query("BEGIN");
    try {
      await client.query(statement);
      permitted.push(name);
    } catch (error) {
      assert.equal((error as { code?: unknown }).code, "42501", `${name} failed for a reason other than privilege`);
    } finally {
      await client.query("ROLLBACK");
    }
  }
  return permitted;
}

async function withMigratedDatabase(run: (database: TestDatabase) => Promise<void>): Promise<void> {
  const database = await createTestDatabase();
  try {
    await migrateAsMigrator(database);
    await run(database);
  } finally {
    await database.drop();
  }
}

describe("database roles", { skip: POSTGRES_SKIP }, () => {
  test("D1 the writer is refused CREATE (tables, views, functions, including temp), DROP, DELETE and TRUNCATE", () =>
    withMigratedDatabase(async (database) => {
      assert.deepEqual(await queryAs(database, WRITER_ROLE, permittedFor), []);
    }));

  test("D2 a planted DELETE grant is caught by the same probe (null control)", () =>
    withMigratedDatabase(async (database) => {
      await queryAs(database, MIGRATOR_ROLE, (client) =>
        client.query(`GRANT DELETE ON audit_records TO ${WRITER_ROLE}`),
      );
      assert.deepEqual(await queryAs(database, WRITER_ROLE, permittedFor), ["DELETE"]);
    }));

  test("D3 as the writer, the port writes and reads, and its delete fails with no effect", () =>
    withMigratedDatabase(async (database) => {
      const storage = createPostgresStorage({ mode: "local", connectionString: database.urlAs(WRITER_ROLE) });
      try {
        const eventId = randomUUID();
        const stored = {
          eventId,
          schemaVersion: SUPPORTED_CONTRACT_VERSIONS[0] ?? "2.1.0",
          retentionClass: "operational_short" as const,
          admittedAt: 1_000,
          expiresAt: 2_000,
          occurrenceKey: `{"event":{"id":"${eventId}"}}`,
          body: `{"event":{"id":"${eventId}"}}`,
        };
        assert.deepEqual(await storage.put(SCOPE, stored), { kind: "written" });
        assert.deepEqual(await storage.get(SCOPE, eventId), { kind: "found", record: stored });
        assert.deepEqual(await storage.deleteExpired(SCOPE, 3_000), { kind: "failed" });
        assert.deepEqual(await storage.get(SCOPE, eventId), { kind: "found", record: stored });
      } finally {
        await storage.close();
      }
    }));

  test("D4 running the migration again keeps the data and the writer's grants", () =>
    withMigratedDatabase(async (database) => {
      const storage = createPostgresStorage({ mode: "local", connectionString: database.urlAs(WRITER_ROLE) });
      try {
        const eventId = randomUUID();
        const stored = {
          eventId,
          schemaVersion: SUPPORTED_CONTRACT_VERSIONS[0] ?? "2.1.0",
          retentionClass: "operational_short" as const,
          admittedAt: 1_000,
          expiresAt: 2_000,
          occurrenceKey: `{"event":{"id":"${eventId}"}}`,
          body: `{"event":{"id":"${eventId}"}}`,
        };
        assert.deepEqual(await storage.put(SCOPE, stored), { kind: "written" });
        await queryAs(database, MIGRATOR_ROLE, (client) =>
          client.query(`GRANT DELETE ON audit_records TO ${WRITER_ROLE}`),
        );
        await migrateAsMigrator(database);
        assert.deepEqual(await storage.get(SCOPE, eventId), { kind: "found", record: stored });
        assert.deepEqual(await queryAs(database, WRITER_ROLE, permittedFor), []);
      } finally {
        await storage.close();
      }
    }));

  test("D5 the migration creates a missing writer role and grants it only SELECT and INSERT", () =>
    withMigratedDatabase(async (database) => {
      const writer = `collector_writer_${randomUUID().slice(0, 8)}`;
      await migrateAsMigrator(database, writer);
      const grants = await database.admin(
        "SELECT privilege_type FROM information_schema.role_table_grants WHERE grantee = $1 AND table_name = 'audit_records' ORDER BY privilege_type",
        [writer],
      );
      assert.deepEqual(
        grants.rows.map((row: { privilege_type: string }) => row.privilege_type),
        ["INSERT", "SELECT"],
      );
      await database.admin(`DROP OWNED BY ${writer}`);
      await database.admin(`DROP ROLE ${writer}`);
    }));

  test("D6 a writer role name that is not a plain identifier is refused before any statement runs", () =>
    withMigratedDatabase(async (database) => {
      await assert.rejects(migrateAsMigrator(database, "collector_writer; DROP TABLE audit_records"), /writer role/);
      const rows = await database.admin("SELECT to_regclass('public.audit_records') IS NOT NULL AS present");
      assert.equal(rows.rows[0]?.present, true);
    }));

  test("D7 migrate fails closed when it does not own the database and PUBLIC retains TEMP, and succeeds once admin revokes it", async () => {
    const database = await createTestDatabase({ owner: "admin" });
    try {
      await database.admin(`GRANT USAGE, CREATE ON SCHEMA public TO ${MIGRATOR_ROLE}`);
      await assert.rejects(migrateAsMigrator(database), /disallowed creation privilege.*DATABASE TEMP/);
      const present = await database.admin("SELECT to_regclass('public.audit_records') IS NOT NULL AS present");
      assert.equal(present.rows[0]?.present, false);

      await database.admin(`REVOKE TEMP, CREATE ON DATABASE ${database.name} FROM PUBLIC`);
      await database.admin("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
      await migrateAsMigrator(database);
      assert.deepEqual(await queryAs(database, WRITER_ROLE, permittedFor), []);
    } finally {
      await database.drop();
    }
  });
});
