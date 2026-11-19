import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { setImmediate as nextMacrotask } from "node:timers/promises";

import {
  CollectorIngress,
  DIAGNOSTIC_CODES,
  RETENTION_MILLISECONDS,
  SUPPORTED_CONTRACT_VERSIONS,
  SqliteStorage,
  StorageConfigurationError,
  SyntheticFixtureAuthenticator,
  type IngressResult,
  type PutResult,
  type StorageConfiguration,
  type StorageOwners,
  type StoragePort,
  type StorageScope,
  type StoredRecord,
} from "../dist/index.js";

// Storage arms for #115. Each ratified collector-storage-semantics scenario
// (#114) is exercised through the public await submit() surface or the port itself,
// against the selected SQLite backend unless the arm needs a failing port.

const TOKEN = "fixture-token-a";
const SENDER = `synthetic:${TOKEN}`;
const EVENT_ID = "00000000-0000-4000-8000-000000000001";
const ADMITTED_AT = Date.UTC(2026, 8, 10, 12, 0, 0);
const OWNERS: StorageOwners = Object.freeze({
  dataOwner: "synthetic-data-owner",
  retentionAuthority: "synthetic-retention-authority",
  keyOwner: "synthetic-key-owner",
});
const TENANT_ALPHA: StorageScope = { kind: "tenant", tenantId: "tenant_alpha" };

const suiteRoot = mkdtempSync(resolve(tmpdir(), "bloodtrail-collector-storage-"));
test.after(() => rmSync(suiteRoot, { recursive: true, force: true }));

function event(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    event: {
      id: EVENT_ID,
      name: "bloodtrail.audit.authentication.succeeded",
      category: "authentication",
      action: "authenticate",
      lifecycle_phase: "completed",
      outcome: "success",
      timestamp: "2026-09-06T12:00:00.000Z",
      observed_at: "2026-09-06T12:00:00.000Z",
      delivery_class: "security_significant",
    },
    schema: { name: "security-audit-event", version: "2.1.0" },
    producer: { name: "producer-fixture", version: "1.0.0" },
    environment: { name: "synthetic" },
    service: { name: "svc" },
    tenant: { scope: "tenant", effective_tenant_id: "tenant_alpha" },
    actor: { type: "service_account" },
    initiator: { type: "service", id: "init-1" },
    resource: { operation_type: "read" },
    correlation: { correlation_id: "c1", operation_id: "op1" },
    data: { classification: "internal", retention_class: "security_standard", field_policy_version: "2.1.0" },
    ...overrides,
  };
}

function body(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify(event(overrides));
}

function submit(ingress: CollectorIngress, text: string): Promise<IngressResult> {
  return ingress.submit({ credentials: { credential: TOKEN }, body: text });
}

// `storedRetentionClasses` is untyped so tests can pass deliberately invalid declarations (#977).
function persistingIngress(
  port: StoragePort,
  now: () => number = () => ADMITTED_AT,
  storedRetentionClasses?: unknown,
): CollectorIngress {
  const storage = { port, owners: OWNERS, storedRetentionClasses } as unknown as StorageConfiguration;
  return new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([TOKEN]), now, storage });
}

function memoryStorage(): SqliteStorage {
  return new SqliteStorage({ location: ":memory:" });
}

// A port that answers with a fixed result and records what reached it.
function scriptedPort(result: PutResult | (() => PutResult)): StoragePort & { readonly puts: StoredRecord[] } {
  const puts: StoredRecord[] = [];
  return {
    puts,
    put(_scope, record) {
      puts.push(record);
      // A scripted throw stays synchronous; every result resolves like a real port's.
      const outcome = typeof result === "function" ? result() : result;
      return Promise.resolve(outcome);
    },
    get: () => Promise.resolve({ kind: "absent" }),
    deleteExpired: () => Promise.resolve({ kind: "deleted", count: 0 }),
  };
}

// The real SQLite backend behind a port whose writes settle only when the test releases them, so a test
// can observe what the ingress reports while a write is still in flight. Each released write is decided
// by SqliteStorage itself.
function deferredPort(storage: SqliteStorage = memoryStorage()): {
  readonly port: StoragePort;
  inFlight(): number;
  releaseAll(): void;
} {
  const waiting: Array<() => void> = [];
  const port: StoragePort = {
    put(scope, record) {
      return new Promise<PutResult>((settle) => {
        waiting.push(() => settle(storage.put(scope, record)));
      });
    },
    get: (scope, eventId) => storage.get(scope, eventId),
    deleteExpired: (scope, now) => storage.deleteExpired(scope, now),
  };
  return {
    port,
    inFlight: () => waiting.length,
    releaseAll: () => {
      for (const settleWrite of waiting.splice(0)) settleWrite();
    },
  };
}

function expectRejection(result: IngressResult, code: string): void {
  assert.equal(result.kind, "rejected", `expected a rejection, got ${JSON.stringify(result)}`);
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, code);
  assert.equal(result.diagnostic.category, "storage");
}

test("S1 — a canonical valid record is persisted and retrieved byte-identically", async () => {
  const storage = memoryStorage();
  const ingress = persistingIngress(storage);
  const text = body();
  assert.deepEqual(await submit(ingress, text), { kind: "persisted", eventId: EVENT_ID, senderIdentity: SENDER });
  const stored = await storage.get(TENANT_ALPHA, EVENT_ID);
  assert.equal(stored.kind, "found");
  if (stored.kind !== "found") return;
  assert.equal(stored.record.body, text);
  assert.equal(stored.record.schemaVersion, "2.1.0");
  assert.equal(stored.record.retentionClass, "security_standard");
  assert.equal(ingress.metrics().persisted, 1);
  assert.equal(ingress.metrics().accepted, 0, "a persisted occurrence is not also reported as bare admission");
  storage.close();
});

test("S2 — without storage an admitted occurrence makes no durability claim", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([TOKEN]) });
  assert.equal((await submit(ingress, body())).kind, "admitted");
  assert.equal(ingress.metrics().persisted, 0);
});

test("S3 — an outright write failure rejects without a persisted acknowledgment", async () => {
  const ingress = persistingIngress(scriptedPort({ kind: "failed", reason: "backend" }));
  expectRejection(await submit(ingress, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED);
  assert.equal(ingress.metrics().persisted, 0);
  assert.equal(ingress.metrics().rejectedStorageWrite, 1);
});

test("S4 — an indeterminate write is rejected distinctly and treated as not persisted", async () => {
  const indeterminate = persistingIngress(scriptedPort({ kind: "indeterminate" }));
  expectRejection(await submit(indeterminate, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE);
  const throwing = persistingIngress(
    scriptedPort(() => {
      throw new Error("connection severed after the request was issued");
    }),
  );
  expectRejection(await submit(throwing, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE);
  const unrecognised = persistingIngress(scriptedPort({ kind: "maybe" } as unknown as PutResult));
  expectRejection(await submit(unrecognised, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE);
  assert.notEqual(DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE, DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED);
});

test("S5 — a retry after an indeterminate write leaves one record and is then persisted", async () => {
  const storage = memoryStorage();
  let reportIndeterminate = true;
  // The write lands, but the port cannot confirm it the first time.
  const lossy: StoragePort = {
    async put(scope, record) {
      const outcome = await storage.put(scope, record);
      if (!reportIndeterminate) return outcome;
      reportIndeterminate = false;
      return { kind: "indeterminate" };
    },
    get: (scope, eventId) => storage.get(scope, eventId),
    deleteExpired: (scope, now) => storage.deleteExpired(scope, now),
  };
  const ingress = persistingIngress(lossy);
  expectRejection(await submit(ingress, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE);
  // A redelivery sends the identical occurrence.
  const retry = await submit(ingress, body());
  // The first write landed, so the retry finds it: the port's duplicate, acknowledged persisted.
  assert.deepEqual(retry, { kind: "duplicate", eventId: EVENT_ID, senderIdentity: SENDER, acknowledgment: "persisted" });
  assert.equal((await storage.put(TENANT_ALPHA, recordFor(body()))).kind, "duplicate", "exactly one record exists");
  storage.close();
});

test("S6 — a byte-identical retry is the port's duplicate outcome, acknowledged as persisted", async () => {
  const storage = memoryStorage();
  const ingress = persistingIngress(storage);
  assert.equal((await submit(ingress, body())).kind, "persisted");
  const expected = { kind: "duplicate", eventId: EVENT_ID, senderIdentity: SENDER, acknowledgment: "persisted" };
  assert.deepEqual(await submit(ingress, body()), expected);
  assert.equal(ingress.metrics().persisted, 1);
  assert.equal(ingress.metrics().deduplicated, 1);
  storage.close();
});

test("S7 — repeated writes of one identity are idempotent at the port", async () => {
  const storage = memoryStorage();
  const record = recordFor(body());
  assert.equal((await storage.put(TENANT_ALPHA, record)).kind, "written");
  assert.equal((await storage.put(TENANT_ALPHA, record)).kind, "duplicate");
  // A record that differs only in its retry attempt has another occurrence key.
  const differing = recordFor(body({ correlation: { correlation_id: "c1", operation_id: "op1", retry_attempt: 2 } }));
  assert.deepEqual(await storage.put(TENANT_ALPHA, differing), { kind: "failed", reason: "conflict" });
  const found = await storage.get(TENANT_ALPHA, EVENT_ID);
  assert.equal(found.kind === "found" && found.record.body, record.body, "the first record is left untouched");
  storage.close();
});

test("S8 — different content under a stored identity, a different retry attempt included, is a conflict and changes nothing", async () => {
  const storage = memoryStorage();
  const first = persistingIngress(storage);
  assert.equal((await submit(first, body())).kind, "persisted");
  // A second collector instance has no ledger entry, so the port decides.
  const second = persistingIngress(storage);
  const conflicting = body({ service: { name: "different-service" } });
  expectRejection(await submit(second, conflicting), DIAGNOSTIC_CODES.STORAGE_CONFLICT);
  const differentRetryAttempt = body({ correlation: { correlation_id: "c1", operation_id: "op1", retry_attempt: 1 } });
  expectRejection(await submit(second, differentRetryAttempt), DIAGNOSTIC_CODES.STORAGE_CONFLICT);
  const found = await storage.get(TENANT_ALPHA, EVENT_ID);
  assert.equal(found.kind === "found" && found.record.body, body());
  storage.close();
});

test("S9 — retention derives from the record's class, identically in two deployments", async () => {
  const first = memoryStorage();
  const second = memoryStorage();
  for (const storage of [first, second]) {
    assert.equal((await submit(persistingIngress(storage), body())).kind, "persisted");
  }
  const expected = ADMITTED_AT + RETENTION_MILLISECONDS.security_standard;
  for (const storage of [first, second]) {
    const found = await storage.get(TENANT_ALPHA, EVENT_ID);
    assert.equal(found.kind === "found" && found.record.expiresAt, expected);
    storage.close();
  }
});

test("S10 — a declined retention class is an explicit rejection, never a shorter retention", async () => {
  const storage = memoryStorage();
  const ingress = persistingIngress(storage);
  const declined = body({ data: { classification: "internal", retention_class: "policy_governed", field_policy_version: "2.1.0" } });
  const result = await submit(ingress, declined);
  expectRejection(result, DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED);
  assert.equal(result.kind === "rejected" && result.diagnostic.path, "/data/retention_class");
  assert.equal((await storage.get(TENANT_ALPHA, EVENT_ID)).kind, "absent");
  assert.equal(ingress.metrics().rejectedRetentionDeclined, 1);
  storage.close();
});

test("S11 — expiry deletes whole records, and nothing before expiry", async () => {
  const storage = memoryStorage();
  const record = recordFor(body());
  assert.equal((await storage.put(TENANT_ALPHA, record)).kind, "written");
  assert.deepEqual(await storage.deleteExpired(TENANT_ALPHA, record.expiresAt - 1), { kind: "deleted", count: 0 });
  const retained = await storage.get(TENANT_ALPHA, EVENT_ID);
  assert.equal(retained.kind === "found" && retained.record.body, record.body, "no field is mutated in place");
  assert.deepEqual(await storage.deleteExpired(TENANT_ALPHA, record.expiresAt), { kind: "deleted", count: 1 });
  assert.equal((await storage.get(TENANT_ALPHA, EVENT_ID)).kind, "absent");
  storage.close();
});

test("S12 — a deleted record leaves no readable copy in the database file", async () => {
  const location = resolve(suiteRoot, "secure-delete.db");
  const marker = "RESIDUE_MARKER_5c1e9d";
  const storage = new SqliteStorage({ location });
  const record = recordFor(body({ service: { name: marker } }));
  assert.equal((await storage.put(TENANT_ALPHA, record)).kind, "written");
  assert.equal((await storage.deleteExpired(TENANT_ALPHA, record.expiresAt)).kind, "deleted");
  storage.close();
  assert.equal(readFileSync(location).includes(marker), false, "deleted content survives in the file");
  // Null control: the same marker is present while the record is retained.
  const controlLocation = resolve(suiteRoot, "secure-delete-control.db");
  const control = new SqliteStorage({ location: controlLocation });
  assert.equal((await control.put(TENANT_ALPHA, record)).kind, "written");
  control.close();
  assert.equal(readFileSync(controlLocation).includes(marker), true, "the residue probe cannot see stored content");
});

test("S13 — tenant scope is enforced on read, and a read without a scope returns nothing", async () => {
  const storage = memoryStorage();
  assert.equal((await submit(persistingIngress(storage), body())).kind, "persisted");
  assert.equal((await storage.get({ kind: "tenant", tenantId: "tenant_beta" }, EVENT_ID)).kind, "absent");
  assert.equal((await storage.get({ kind: "cross_tenant", tenantId: "tenant_alpha" }, EVENT_ID)).kind, "absent");
  assert.equal((await storage.get(undefined as unknown as StorageScope, EVENT_ID)).kind, "absent");
  assert.equal((await storage.get({ kind: "tenant" } as unknown as StorageScope, EVENT_ID)).kind, "absent");
  assert.deepEqual(await storage.deleteExpired({ kind: "tenant", tenantId: "tenant_beta" }, Number.MAX_SAFE_INTEGER), {
    kind: "deleted",
    count: 0,
  });
  assert.equal((await storage.get(TENANT_ALPHA, EVENT_ID)).kind, "found", "another tenant's expiry cannot reach this record");
  storage.close();
});

test("S14 — the port offers exactly three operations, none spanning scopes or carrying keys", async () => {
  const operations = Object.getOwnPropertyNames(SqliteStorage.prototype).filter((name) => name !== "constructor");
  assert.deepEqual(operations.sort(), ["close", "deleteExpired", "get", "put"]);
  const storage = memoryStorage();
  assert.equal(storage.put.length, 2);
  assert.equal(storage.get.length, 2);
  assert.equal(storage.deleteExpired.length, 2);
  storage.close();
});

test("S15 — an unnamed, blank, or missing owner role blocks storage", async () => {
  const port = scriptedPort({ kind: "written" });
  const authenticator = new SyntheticFixtureAuthenticator([TOKEN]);
  const invalidOwners: unknown[] = [
    undefined,
    { dataOwner: "d", retentionAuthority: "r" },
    { ...OWNERS, keyOwner: "   " },
    { ...OWNERS, retentionAuthority: 7 },
    { ...OWNERS, dataOwner: "x".repeat(129) },
  ];
  for (const owners of invalidOwners) {
    assert.throws(
      () => new CollectorIngress({ authenticator, storage: { port, owners: owners as StorageOwners } }),
      StorageConfigurationError,
    );
  }
  assert.doesNotThrow(() => new CollectorIngress({ authenticator, storage: { port, owners: OWNERS } }));
});

test("S16 — a stored record outside the reader's supported set is distinguishable from absence", async () => {
  const location = resolve(suiteRoot, "migration.db");
  const writer = new SqliteStorage({ location });
  assert.equal((await writer.put(TENANT_ALPHA, recordFor(body()))).kind, "written");
  writer.close();
  const reader = new SqliteStorage({ location, supportedVersions: ["9.9.9"] });
  assert.deepEqual(await reader.get(TENANT_ALPHA, EVENT_ID), { kind: "unsupported_version", schemaVersion: "2.1.0" });
  assert.equal((await reader.get(TENANT_ALPHA, "00000000-0000-4000-8000-000000000999")).kind, "absent");
  reader.close();
});

test("S17 — a locked database is a definite backend failure, never a persisted acknowledgment", async () => {
  const location = resolve(suiteRoot, "outage.db");
  const storage = new SqliteStorage({ location });
  const holder = new DatabaseSync(location);
  holder.exec("BEGIN EXCLUSIVE");
  try {
    assert.deepEqual(await storage.put(TENANT_ALPHA, recordFor(body())), { kind: "failed", reason: "backend" });
    const ingress = persistingIngress(storage);
    expectRejection(await submit(ingress, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED);
  } finally {
    holder.exec("ROLLBACK");
    holder.close();
  }
  // Recovery: once the lock is gone the same submission persists.
  assert.equal((await submit(persistingIngress(storage), body())).kind, "persisted");
  storage.close();
  const closed = new SqliteStorage({ location: ":memory:" });
  closed.close();
  assert.deepEqual(await closed.put(TENANT_ALPHA, recordFor(body())), { kind: "failed", reason: "backend" });
  assert.deepEqual(await closed.get(TENANT_ALPHA, EVENT_ID), { kind: "failed" });
  assert.deepEqual(await closed.deleteExpired(TENANT_ALPHA, ADMITTED_AT), { kind: "failed" });
});

test("S18 — an unresolvable tenant scope is declined before any write", async () => {
  const port = scriptedPort({ kind: "written" });
  const ingress = persistingIngress(port);
  expectRejection(await submit(ingress, body({ tenant: { scope: "tenant" } })), DIAGNOSTIC_CODES.STORAGE_SCOPE_UNRESOLVED);
  assert.equal(port.puts.length, 0);
  const platform = persistingIngress(memoryStorage());
  assert.equal((await submit(platform, body({ tenant: { scope: "platform" } }))).kind, "persisted");
});

test("S19 — storage failures carry no secret, payload, or tenant material", async () => {
  const marker = "SECRET_MARKER_91b0";
  const failures: PutResult[] = [
    { kind: "failed", reason: "backend" },
    { kind: "failed", reason: "conflict" },
    { kind: "indeterminate" },
  ];
  for (const failure of failures) {
    const ingress = persistingIngress(scriptedPort(failure));
    const result = await submit(ingress, body({ service: { name: marker } }));
    assert.equal(result.kind, "rejected");
    const serialized = `${JSON.stringify(result)}${JSON.stringify(ingress.metrics())}`;
    for (const secret of [marker, TOKEN, "tenant_alpha"]) {
      assert.equal(serialized.includes(secret), false, `storage failure leaked ${secret}: ${serialized}`);
    }
  }
});

test("S20 — a failed write releases its reservation, so the retry is written rather than deduplicated", async () => {
  let failNext = true;
  const storage = memoryStorage();
  const flaky: StoragePort = {
    put(scope, record) {
      if (!failNext) return storage.put(scope, record);
      failNext = false;
      return Promise.resolve({ kind: "failed", reason: "backend" });
    },
    get: (scope, eventId) => storage.get(scope, eventId),
    deleteExpired: (scope, now) => storage.deleteExpired(scope, now),
  };
  const ingress = persistingIngress(flaky);
  expectRejection(await submit(ingress, body()), DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED);
  assert.equal((await submit(ingress, body())).kind, "persisted");
  assert.equal(ingress.metrics().deduplicated, 0);
  storage.close();
});

function recordFor(text: string): StoredRecord {
  return {
    eventId: EVENT_ID,
    schemaVersion: "2.1.0",
    retentionClass: "security_standard",
    admittedAt: ADMITTED_AT,
    expiresAt: ADMITTED_AT + RETENTION_MILLISECONDS.security_standard,
    occurrenceKey: canonical(JSON.parse(text)),
    body: text,
  };
}

// Mirrors the ingress's canonical deduplication key: key-sorted, code-point order.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

test("S21 — the compatibility manifest states the shipped version set and stage order", async () => {
  const manifestPath = resolve(dirname(fileURLToPath(import.meta.url)), "..", "compatibility.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    readonly collector: { readonly supportedContractVersions: string[]; readonly ingressOrder: string[] };
  };
  // Hand-maintained and previously stale (it read ["1.0.0"] after the 1.1.0 move).
  assert.deepEqual(manifest.collector.supportedContractVersions, [...SUPPORTED_CONTRACT_VERSIONS]);
  assert.deepEqual(manifest.collector.ingressOrder, [
    "authenticate",
    "size",
    "parse",
    "schema",
    "version",
    "deduplicate",
    "persist",
    "accept",
  ]);
});

test("S22 — storage-backed deduplication is not bounded by the in-memory ledger's capacity (#478)", async () => {
  const storage = memoryStorage();
  const ingress = persistingIngress(storage);
  const distinct = 200;
  for (let index = 0; index < distinct; index += 1) {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
    const result = await submit(ingress, body({ event: { ...(event().event as Record<string, unknown>), id } }));
    assert.equal(result.kind, "persisted", `identity ${index} was not persisted: ${JSON.stringify(result)}`);
  }
  assert.equal(ingress.metrics().persisted, distinct);
  assert.equal(ingress.metrics().rejectedDeduplicationCapacity, 0);
  // Null control: without storage the ledger's 32-identity capacity still rejects.
  const admissionOnly = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([TOKEN]), now: () => ADMITTED_AT });
  const kinds = new Set<string>();
  for (let index = 0; index < 33; index += 1) {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
    kinds.add((await submit(admissionOnly, body({ event: { ...(event().event as Record<string, unknown>), id } }))).kind);
  }
  assert.deepEqual([...kinds].sort(), ["admitted", "rejected"]);
  assert.equal(admissionOnly.metrics().rejectedDeduplicationCapacity, 1);
  storage.close();
});

test("S23 — with storage the identity is the record's scope and event id, whichever sender submits it", async () => {
  const storage = memoryStorage();
  const ingress = new CollectorIngress({
    authenticator: new SyntheticFixtureAuthenticator([TOKEN, "fixture-token-b"]),
    now: () => ADMITTED_AT,
    storage: { port: storage, owners: OWNERS },
  });
  assert.equal((await submit(ingress, body())).kind, "persisted");
  const sameOccurrence = await ingress.submit({ credentials: { credential: "fixture-token-b" }, body: body() });
  assert.deepEqual(sameOccurrence, {
    kind: "duplicate",
    eventId: EVENT_ID,
    senderIdentity: "synthetic:fixture-token-b",
    acknowledgment: "persisted",
  });
  const differentContent = await ingress.submit({
    credentials: { credential: "fixture-token-b" },
    body: body({ service: { name: "other-service" } }),
  });
  expectRejection(differentContent, DIAGNOSTIC_CODES.STORAGE_CONFLICT);
  storage.close();
});

// The asynchronous storage port (#976; add-collector-live-poc-deployment task 2.1).
test("A2 — with storage, submit() returns a promise whose outcome waits for the write to settle", async () => {
  const deferred = deferredPort();
  const ingress = persistingIngress(deferred.port);
  const pending: unknown = ingress.submit({ credentials: { credential: TOKEN }, body: body() });
  assert.ok(pending instanceof Promise, "submit() must return a promise with storage");
  let settled: IngressResult | undefined;
  void (pending as Promise<IngressResult>).then((result) => {
    settled = result;
  });
  await nextMacrotask();
  assert.equal(settled, undefined, "no outcome may be reported while the write is in flight");
  assert.equal(deferred.inFlight(), 1);
  deferred.releaseAll();
  assert.deepEqual(await pending, { kind: "persisted", eventId: EVENT_ID, senderIdentity: SENDER });
});

test("A3 — a write that rejects or throws after it was issued is indeterminate, and only once it settles", async () => {
  const severed = new Error("connection severed after the request was issued");
  const failingWrites: ReadonlyArray<(released: Promise<void>) => Promise<PutResult>> = [
    (released) => released.then(() => Promise.reject(severed)),
    async (released) => {
      await released;
      throw severed;
    },
  ];
  for (const failingWrite of failingWrites) {
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const ingress = persistingIngress({ ...scriptedPort({ kind: "written" }), put: () => failingWrite(released) });
    const pending = ingress.submit({ credentials: { credential: TOKEN }, body: body() });
    let settled: IngressResult | undefined;
    void Promise.resolve(pending).then((result) => {
      settled = result;
    });
    await nextMacrotask();
    assert.equal(settled, undefined, "no outcome may be reported before the failing write settles");
    release();
    expectRejection(await pending, DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE);
    assert.equal(ingress.metrics().persisted, 0);
    assert.equal(ingress.metrics().rejectedStorageIndeterminate, 1);
  }
});

test("A4 — two concurrent submissions of one identity give one persisted and one duplicate acknowledged persisted", async () => {
  const deferred = deferredPort();
  const ingress = persistingIngress(deferred.port);
  const first = ingress.submit({ credentials: { credential: TOKEN }, body: body() });
  const second = ingress.submit({ credentials: { credential: TOKEN }, body: body() });
  await nextMacrotask();
  assert.equal(deferred.inFlight(), 2, "both writes are in flight before either settles");
  deferred.releaseAll();
  const outcomes = await Promise.all([first, second]);
  assert.deepEqual(
    outcomes.map((outcome) => outcome.kind).sort(),
    ["duplicate", "persisted"],
  );
  const duplicate = outcomes.find((outcome) => outcome.kind === "duplicate");
  assert.deepEqual(duplicate, {
    kind: "duplicate",
    eventId: EVENT_ID,
    senderIdentity: SENDER,
    acknowledgment: "persisted",
  });
  assert.equal(ingress.metrics().persisted, 1);
  assert.equal(ingress.metrics().deduplicated, 1);
});

test("A5 — the SQLite backend answers every port operation with a promise", async () => {
  const storage = memoryStorage();
  const record = recordFor(body());
  const operations: ReadonlyArray<unknown> = [
    storage.put(TENANT_ALPHA, record),
    storage.get(TENANT_ALPHA, EVENT_ID),
    storage.deleteExpired(TENANT_ALPHA, record.expiresAt - 1),
  ];
  for (const operation of operations) {
    assert.ok(operation instanceof Promise, "every port operation must resolve asynchronously");
  }
  assert.deepEqual(await Promise.all(operations), [
    { kind: "written" },
    { kind: "found", record },
    { kind: "deleted", count: 0 },
  ]);
  storage.close();
});

// Stored retention classes (#977; add-collector-live-poc-deployment task 2.3). A deployment may declare the
// storable classes it keeps; the durations stay package constants.
function ingressStoring(port: StoragePort, storedRetentionClasses: unknown): CollectorIngress {
  return persistingIngress(port, () => ADMITTED_AT, storedRetentionClasses);
}

function bodyWithRetention(retentionClass: string): string {
  return body({ data: { classification: "internal", retention_class: retentionClass, field_policy_version: "2.1.0" } });
}

test("R1 — a record of an undeclared retention class is declined before the port is called, never shortened", async () => {
  const port = scriptedPort({ kind: "written" });
  const ingress = ingressStoring(port, ["operational_short"]);
  assert.deepEqual(await submit(ingress, bodyWithRetention("security_standard")), {
    kind: "rejected",
    diagnostic: { code: DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED, category: "storage", path: "/data/retention_class" },
  });
  assert.equal(port.puts.length, 0, "the port is never called for an undeclared class");
  assert.equal(ingress.metrics().rejectedRetentionDeclined, 1);

  // Null control: the declared class is stored with its own fixed retention.
  assert.equal((await submit(ingress, bodyWithRetention("operational_short"))).kind, "persisted");
  assert.equal(port.puts.length, 1);
  assert.equal(port.puts[0]?.expiresAt, ADMITTED_AT + RETENTION_MILLISECONDS.operational_short);
});

const FIXED_DECLARATION_ERRORS: ReadonlyArray<string> = [
  "storedRetentionClasses must name at least one storable retention class",
  "storedRetentionClasses may name only storable retention classes",
];

test("R2 — an empty or unknown declared retention class fails construction with a storage configuration error", () => {
  // A hole in a sparse array must fail like an unknown class.
  const sparse: unknown[] = new Array<unknown>(2);
  sparse[1] = "operational_short";
  const invalidDeclarations: ReadonlyArray<unknown> = [
    [],
    sparse,
    new Array(1),
    ["policy_governed"],
    ["forever"],
    ["operational_short", "forever"],
    ["operational_short", 42],
    "operational_short",
    null,
  ];
  for (const declared of invalidDeclarations) {
    assert.throws(
      () => ingressStoring(scriptedPort({ kind: "written" }), declared),
      (error: unknown) => {
        assert.ok(error instanceof StorageConfigurationError, `declared ${JSON.stringify(declared)}`);
        // A fixed message carries no declared value.
        assert.ok(FIXED_DECLARATION_ERRORS.includes(error.message), `unexpected message: ${error.message}`);
        return true;
      },
    );
  }
});

test("R3 — with no declaration, every storable retention class is stored with its own fixed retention", async () => {
  const storableClasses = Object.keys(RETENTION_MILLISECONDS) as ReadonlyArray<keyof typeof RETENTION_MILLISECONDS>;
  assert.deepEqual([...storableClasses].sort(), ["operational_short", "security_elevated", "security_standard"]);
  for (const declared of [undefined, [...storableClasses]]) {
    for (const retentionClass of storableClasses) {
      const port = scriptedPort({ kind: "written" });
      const ingress = ingressStoring(port, declared);
      assert.equal((await submit(ingress, bodyWithRetention(retentionClass))).kind, "persisted", retentionClass);
      assert.equal(port.puts[0]?.expiresAt, ADMITTED_AT + RETENTION_MILLISECONDS[retentionClass]);
    }
  }
});

test("R4 — a declaration does not change how policy_governed is declined", async () => {
  const port = scriptedPort({ kind: "written" });
  const ingress = ingressStoring(port, ["operational_short", "security_standard"]);
  assert.deepEqual(await submit(ingress, bodyWithRetention("policy_governed")), {
    kind: "rejected",
    diagnostic: { code: DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED, category: "storage", path: "/data/retention_class" },
  });
  assert.equal(port.puts.length, 0, "the port is never called");
  assert.equal(ingress.metrics().rejectedRetentionDeclined, 1);
});

test("T6 — a stream body is persisted and read back byte-identically to the text it carried", async () => {
  const storage = memoryStorage();
  const ingress = persistingIngress(storage);
  const text = body({ event: { ...(event().event as Record<string, unknown>), outcome_reason: { message: "café 💥" } } });
  const bytes = new TextEncoder().encode(text);
  const stream: AsyncIterable<Uint8Array> = {
    async *[Symbol.asyncIterator]() {
      for (let offset = 0; offset < bytes.byteLength; offset += 5) yield bytes.subarray(offset, offset + 5);
    },
  };
  assert.deepEqual(await ingress.submit({ credentials: { credential: TOKEN }, body: stream }), {
    kind: "persisted",
    eventId: EVENT_ID,
    senderIdentity: SENDER,
  });
  const stored = await storage.get(TENANT_ALPHA, EVENT_ID);
  assert.equal(stored.kind, "found");
  if (stored.kind !== "found") return;
  assert.equal(stored.record.body, text);

  // A text redelivery of the same bytes is the same occurrence: a duplicate, not a conflict.
  assert.equal((await submit(ingress, text)).kind, "duplicate");
  storage.close();
});
