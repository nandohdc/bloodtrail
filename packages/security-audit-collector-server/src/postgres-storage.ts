// PostgreSQL behind the collector's storage port (design D4).
//
// It keeps the SQLite backend's semantics, and one conformance suite holds the
// two together. `put` is an insert-if-absent: when the identity already
// exists, the stored occurrence key decides between duplicate and conflict,
// and the stored record is never touched. Each operation resolves to a member
// of its closed union and never rejects across the port.
//
// Failure mapping. A write is `failed` only when PostgreSQL guarantees it had
// no effect: it was never sent (the pool is closed, or no connection could be
// opened), or the server answered with an error in a class that aborts the
// statement before it commits. Anything else after the write was sent,
// including a connection that drops before the answer, is `indeterminate`.

import {
  SUPPORTED_CONTRACT_VERSIONS,
  isStorageScope,
  isStoredRetentionClass,
  type DeleteExpiredResult,
  type GetResult,
  type PutResult,
  type StoragePort,
  type StorageScope,
  type StoredRecord,
} from "@bloodtrail/security-audit-collector";
import pg from "pg";

export interface PostgresStorageConfig {
  // Local mode: a connection string with a static credential and no TLS, for
  // the CI container and the local PoC only (design D5).
  readonly mode: "local";
  readonly connectionString: string;
  readonly supportedVersions?: ReadonlyArray<string>;
  readonly maxConnections?: number;
  readonly connectionTimeoutMillis?: number;
  readonly queryTimeoutMillis?: number;
  readonly keepAliveInitialDelayMillis?: number;
}

export interface PostgresStorage extends StoragePort {
  close(): Promise<void>;
}

const DEFAULT_CONNECTION_TIMEOUT_MS = 5_000;
const DEFAULT_QUERY_TIMEOUT_MS = 5_000;
const DEFAULT_KEEPALIVE_INITIAL_DELAY_MS = 5_000;

// SQLSTATE `40003` (`statement_completion_unknown`) leaves transaction effect
// unknown despite sitting in class `40`, so it always maps to `indeterminate`.
const INDETERMINATE_SQLSTATES: ReadonlySet<string> = new Set(["40003"]);

// SQLSTATE classes whose errors abort the statement, in autocommit, before
// anything commits (excluding `40003` above): data exceptions, integrity
// violations, invalid transaction state or authorization, rollbacks, syntax
// or access-rule violations, insufficient resources and program limits.
const NO_EFFECT_SQLSTATE_CLASSES: ReadonlySet<string> = new Set(["22", "23", "25", "28", "40", "42", "53", "54"]);

const INSERT =
  "INSERT INTO audit_records (scope_kind, scope_tenant, event_id, schema_version, retention_class, admitted_at, expires_at, occurrence_key, body) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (scope_kind, scope_tenant, event_id) DO NOTHING RETURNING event_id";
const SELECT_OCCURRENCE_KEY =
  "SELECT occurrence_key FROM audit_records WHERE scope_kind = $1 AND scope_tenant = $2 AND event_id = $3";
const SELECT_RECORD =
  "SELECT schema_version, retention_class, admitted_at, expires_at, occurrence_key, body FROM audit_records WHERE scope_kind = $1 AND scope_tenant = $2 AND event_id = $3";
const DELETE_EXPIRED =
  "DELETE FROM audit_records WHERE scope_kind = $1 AND scope_tenant = $2 AND expires_at <= $3::double precision";

interface StoredRow {
  readonly schema_version: string;
  readonly retention_class: string;
  readonly admitted_at: string;
  readonly expires_at: string;
  readonly occurrence_key: string;
  readonly body: string;
}

class ClosedStorageError extends Error {}

export function createPostgresStorage(config: PostgresStorageConfig): PostgresStorage {
  return new PostgresBackend(config);
}

class PostgresBackend implements PostgresStorage {
  readonly #pool: pg.Pool;
  readonly #supportedVersions: ReadonlySet<string>;
  #closed = false;

  constructor(config: PostgresStorageConfig) {
    this.#pool = new pg.Pool({
      connectionString: config.connectionString,
      max: config.maxConnections ?? 4,
      connectionTimeoutMillis: config.connectionTimeoutMillis ?? DEFAULT_CONNECTION_TIMEOUT_MS,
      query_timeout: config.queryTimeoutMillis ?? DEFAULT_QUERY_TIMEOUT_MS,
      keepAlive: true,
      keepAliveInitialDelayMillis: config.keepAliveInitialDelayMillis ?? DEFAULT_KEEPALIVE_INITIAL_DELAY_MS,
    });
    // An idle connection the server drops is reported by the next operation
    // that uses it; it must not end the process.
    this.#pool.on("error", ignore);
    this.#supportedVersions = new Set(config.supportedVersions ?? SUPPORTED_CONTRACT_VERSIONS);
  }

  async put(scope: StorageScope, record: StoredRecord): Promise<PutResult> {
    if (!isStorageScope(scope)) return { kind: "failed", reason: "backend" };
    let client: pg.PoolClient;
    try {
      client = await this.#acquire();
    } catch {
      return { kind: "failed", reason: "backend" };
    }
    let broken = false;
    try {
      const inserted = await client.query(INSERT, [...scopeKey(scope), ...recordValues(record)]);
      if (inserted.rowCount === 1) return { kind: "written" };
      return await resolveExisting(client, scope, record);
    } catch (error) {
      broken = true;
      return writeFailure(error);
    } finally {
      release(client, broken);
    }
  }

  async get(scope: StorageScope, eventId: string): Promise<GetResult> {
    if (!isStorageScope(scope) || typeof eventId !== "string") return { kind: "absent" };
    let rows: ReadonlyArray<StoredRow>;
    try {
      rows = (await this.#query<StoredRow>(SELECT_RECORD, [...scopeKey(scope), eventId])).rows;
    } catch {
      return { kind: "failed" };
    }
    const row = rows[0];
    if (row === undefined) return { kind: "absent" };
    return this.#toGetResult(eventId, row);
  }

  async deleteExpired(scope: StorageScope, now: number): Promise<DeleteExpiredResult> {
    if (!isStorageScope(scope) || !Number.isFinite(now)) return { kind: "deleted", count: 0 };
    try {
      const result = await this.#query(DELETE_EXPIRED, [...scopeKey(scope), now]);
      return { kind: "deleted", count: result.rowCount ?? 0 };
    } catch {
      return { kind: "failed" };
    }
  }

  // Lifecycle only; not a port operation. Safe to call more than once.
  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    await this.#pool.end();
  }

  async #acquire(): Promise<pg.PoolClient> {
    if (this.#closed) throw new ClosedStorageError();
    const client = await this.#pool.connect();
    // A checked-out connection that drops reports through the query it was
    // running; the event itself must not end the process.
    client.on("error", ignore);
    return client;
  }

  async #query<Row extends pg.QueryResultRow>(text: string, values: unknown[]): Promise<pg.QueryResult<Row>> {
    const client = await this.#acquire();
    let broken = false;
    try {
      return await client.query<Row>(text, values);
    } catch (error) {
      broken = true;
      throw error;
    } finally {
      release(client, broken);
    }
  }

  #toGetResult(eventId: string, row: StoredRow): GetResult {
    if (!this.#supportedVersions.has(row.schema_version)) {
      return { kind: "unsupported_version", schemaVersion: row.schema_version };
    }
    const admittedAt = Number(row.admitted_at);
    const expiresAt = Number(row.expires_at);
    if (!isStoredRetentionClass(row.retention_class)) return { kind: "failed" };
    if (!Number.isSafeInteger(admittedAt)) return { kind: "failed" };
    if (!Number.isSafeInteger(expiresAt)) return { kind: "failed" };
    return {
      kind: "found",
      record: {
        eventId,
        schemaVersion: row.schema_version,
        retentionClass: row.retention_class,
        admittedAt,
        expiresAt,
        occurrenceKey: row.occurrence_key,
        body: row.body,
      },
    };
  }
}

// A row already holds this identity. The same occurrence is a duplicate;
// different content under the same identity is a conflict. If the row has
// gone by the time it is read, the outcome is unknown.
async function resolveExisting(client: pg.PoolClient, scope: StorageScope, record: StoredRecord): Promise<PutResult> {
  let existing: ReadonlyArray<{ readonly occurrence_key: string }>;
  try {
    existing = (await client.query<{ occurrence_key: string }>(SELECT_OCCURRENCE_KEY, [...scopeKey(scope), record.eventId]))
      .rows;
  } catch {
    // The insert definitely changed nothing, so nothing was written.
    return { kind: "failed", reason: "backend" };
  }
  const stored = existing[0];
  if (stored === undefined) return { kind: "indeterminate" };
  if (stored.occurrence_key === record.occurrenceKey) return { kind: "duplicate" };
  return { kind: "failed", reason: "conflict" };
}

function writeFailure(error: unknown): PutResult {
  const code = (error as { readonly code?: unknown } | null)?.code;
  if (typeof code !== "string") return { kind: "indeterminate" };
  if (code.length !== 5) return { kind: "indeterminate" };
  if (INDETERMINATE_SQLSTATES.has(code)) return { kind: "indeterminate" };
  if (NO_EFFECT_SQLSTATE_CLASSES.has(code.slice(0, 2))) {
    return { kind: "failed", reason: "backend" };
  }
  return { kind: "indeterminate" };
}

function recordValues(record: StoredRecord): unknown[] {
  return [
    record.eventId,
    record.schemaVersion,
    record.retentionClass,
    record.admittedAt,
    record.expiresAt,
    record.occurrenceKey,
    record.body,
  ];
}

function scopeKey(scope: StorageScope): [string, string] {
  if (scope.kind === "tenant" || scope.kind === "cross_tenant") return [scope.kind, scope.tenantId];
  return [scope.kind, ""];
}

function release(client: pg.PoolClient, broken: boolean): void {
  client.off("error", ignore);
  client.release(broken);
}

function ignore(): void {}
