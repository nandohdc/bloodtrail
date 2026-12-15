// The schema migration (design D4). The Kubernetes Job runs it once, as the
// migrator role, before the server's replicas roll out, so two replicas never
// race on DDL.
//
// The migrator owns `audit_records`. The writer, the role the server logs in
// as, gets SELECT and INSERT and nothing else: every run revokes whatever else
// it holds, so a stray grant does not survive a redeploy. The migration
// creates the writer role when it is missing. On RDS the owner's one-off
// bootstrap creates both roles with `rds_iam` first, because only the master
// user may grant `rds_iam`, and revokes `TEMP` and `CREATE` on the database
// from `PUBLIC` when the master user owns the database rather than the
// migrator. Before committing, the migration checks PostgreSQL's effective
// privileges so a silent non-owner `REVOKE` warning fails closed.
//
// The table mirrors the SQLite backend: the same columns, and a primary key of
// scope and event identity with no secondary index, so no index holds a copy
// of a non-key column.

export interface MigrationClient {
  query(
    text: string,
    values?: unknown[],
  ): Promise<{ readonly rowCount: number | null; readonly rows?: ReadonlyArray<Record<string, unknown>> }>;
}

export interface MigrationOptions {
  readonly writerRole: string;
}

// Role names are interpolated into DDL, which cannot take parameters, so only
// a plain lower-case identifier is accepted.
const PLAIN_IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/;

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS audit_records (
  scope_kind text NOT NULL,
  scope_tenant text NOT NULL,
  event_id text NOT NULL,
  schema_version text NOT NULL,
  retention_class text NOT NULL,
  admitted_at bigint NOT NULL,
  expires_at bigint NOT NULL,
  occurrence_key text NOT NULL,
  body text NOT NULL,
  PRIMARY KEY (scope_kind, scope_tenant, event_id)
)`;

const PRIVILEGE_CHECK = `SELECT
  has_database_privilege($1, current_database(), 'TEMP') AS db_temp,
  has_database_privilege($1, current_database(), 'CREATE') AS db_create,
  has_schema_privilege($1, 'public', 'CREATE') AS schema_create`;

const DISALLOWED_PRIVILEGES: ReadonlyArray<readonly [string, string]> = [
  ["db_temp", "DATABASE TEMP"],
  ["db_create", "DATABASE CREATE"],
  ["schema_create", "SCHEMA public CREATE"],
];

export async function migrate(client: MigrationClient, options: MigrationOptions): Promise<void> {
  const writer = options.writerRole;
  if (!PLAIN_IDENTIFIER.test(writer)) {
    throw new Error("the writer role must be a plain lower-case identifier");
  }
  await client.query("BEGIN");
  try {
    await client.query(CREATE_TABLE);
    await client.query("REVOKE ALL ON TABLE audit_records FROM PUBLIC");
    await ensureLoginRole(client, writer);
    await revokeSchemaAndTempPrivileges(client, writer);
    await assertWriterCannotCreateObjects(client, writer);
    await client.query(`REVOKE ALL ON TABLE audit_records FROM ${writer}`);
    await client.query(`GRANT SELECT, INSERT ON TABLE audit_records TO ${writer}`);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

function heldPrivileges(row: Record<string, unknown>): string[] {
  const held: string[] = [];
  for (const [column, label] of DISALLOWED_PRIVILEGES) {
    if (row[column] !== false) held.push(label);
  }
  return held;
}

async function assertWriterCannotCreateObjects(client: MigrationClient, writer: string): Promise<void> {
  const result = await client.query(PRIVILEGE_CHECK, [writer]);
  const row = result.rows?.[0];
  if (!row) {
    throw new Error(`could not verify creation privileges for writer role ${writer}`);
  }
  const held = heldPrivileges(row);
  if (held.length > 0) {
    throw new Error(`writer role ${writer} still holds disallowed creation privilege(s): ${held.join(", ")}`);
  }
}

async function revokeSchemaAndTempPrivileges(client: MigrationClient, writer: string): Promise<void> {
  await client.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
  await client.query(`REVOKE CREATE ON SCHEMA public FROM ${writer}`);
  await client.query(
    `DO $$ BEGIN EXECUTE format('REVOKE TEMP, CREATE ON DATABASE %I FROM PUBLIC', current_database()); EXECUTE format('REVOKE TEMP, CREATE ON DATABASE %I FROM %I', current_database(), '${writer}'); END $$`,
  );
}

// One statement, so two migrations racing on a fresh cluster both succeed:
// whichever creates the role second finds it there and carries on.
async function ensureLoginRole(client: MigrationClient, role: string): Promise<void> {
  await client.query(
    `DO $$ BEGIN CREATE ROLE ${role} LOGIN; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$`,
  );
}
