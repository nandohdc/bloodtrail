// Test-only access to a PostgreSQL 17 server (design D8).
//
// The suites read COLLECTOR_TEST_PG_URL, an administrator connection to a
// throwaway server. CI always provides one, and a CI run without it fails
// closed. A local run without it skips the PostgreSQL suites, and `make`
// prints a "NOT run" notice for them.

import { randomUUID } from "node:crypto";

import pg from "pg";

import { migrate } from "../../dist/index.js";

export const MIGRATOR_ROLE = "collector_migrator";
export const WRITER_ROLE = "collector_writer";

const ADMIN_URL = process.env["COLLECTOR_TEST_PG_URL"];

if (ADMIN_URL === undefined && process.env["CI"] !== undefined) {
  throw new Error("COLLECTOR_TEST_PG_URL is required in CI: the PostgreSQL suites must not be skipped there");
}

// The `skip` option for every PostgreSQL suite: false when a server is
// configured, otherwise the reason the suite did not run.
export const POSTGRES_SKIP: string | false =
  ADMIN_URL === undefined ? "NOT run: COLLECTOR_TEST_PG_URL is not set" : false;

export interface TestDatabase {
  readonly name: string;
  urlAs(role: string): string;
  admin(text: string, values?: ReadonlyArray<unknown>): Promise<pg.QueryResult>;
  drop(): Promise<void>;
}

function requireAdminUrl(): string {
  if (ADMIN_URL === undefined) throw new Error("COLLECTOR_TEST_PG_URL is not set");
  return ADMIN_URL;
}

function urlFor(role: string, database: string): string {
  const url = new URL(requireAdminUrl());
  url.username = role;
  url.pathname = `/${database}`;
  return url.toString();
}

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

// Test files run in parallel processes, so creating the role must tolerate a
// sibling that created it first.
async function ensureMigratorRole(admin: pg.Client): Promise<void> {
  await admin.query(
    `DO $$ BEGIN CREATE ROLE ${MIGRATOR_ROLE} LOGIN CREATEROLE; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$`,
  );
}

export interface CreateTestDatabaseOptions {
  readonly owner?: "migrator" | "admin";
}

// A fresh database owned by the migrator role by default, matching typical
// provisioning; `owner: "admin"` simulates an RDS database owned by the master
// user rather than the migrator.
export async function createTestDatabase(options: CreateTestDatabaseOptions = {}): Promise<TestDatabase> {
  const name = `bt_${randomUUID().replaceAll("-", "")}`;
  const ownerClause = options.owner === "admin" ? "" : ` OWNER ${MIGRATOR_ROLE}`;
  await withClient(requireAdminUrl(), async (admin) => {
    await ensureMigratorRole(admin);
    await admin.query(`CREATE DATABASE ${name}${ownerClause}`);
  });
  const adminUrl = urlFor(new URL(requireAdminUrl()).username, name);
  return {
    name,
    urlAs: (role) => urlFor(role, name),
    admin: (text, values) => withClient(adminUrl, (client) => client.query(text, values ? [...values] : [])),
    drop: () =>
      withClient(requireAdminUrl(), async (admin) => {
        await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      }),
  };
}

// Runs the migration exactly as the Kubernetes Job does: as the migrator role.
export async function migrateAsMigrator(database: TestDatabase, writerRole: string = WRITER_ROLE): Promise<void> {
  await withClient(database.urlAs(MIGRATOR_ROLE), (client) => migrate(client, { writerRole }));
}

export async function queryAs<T>(
  database: TestDatabase,
  role: string,
  run: (client: pg.Client) => Promise<T>,
): Promise<T> {
  return withClient(database.urlAs(role), run);
}
