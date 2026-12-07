import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";

import {
  CollectorIngress,
  DIAGNOSTIC_CODES,
  SUPPORTED_CONTRACT_VERSIONS,
  SyntheticFixtureAuthenticator,
  type IngressResult,
  type Submission,
} from "../dist/index.js";
import { EVENT_MAX_BYTES } from "../dist/bounds.js";

// The nine arms (E1–E8 + N0) from the committed #107 plan. Every arm goes
// through the public submit() surface; E2's ordering assertion instruments
// the parse stage and measures runtime invocation, not code shape (F4).

const FIXTURE_TOKEN = "fixture-token-a";
const SECOND_FIXTURE_TOKEN = "fixture-token-b";

const VALID_EVENT = Object.freeze({
  event: {
    id: "00000000-0000-4000-8000-000000000001",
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
  tenant: { scope: "tenant" },
  actor: { type: "service_account" },
  initiator: { type: "service", id: "init-1" },
  resource: { operation_type: "read" },
  correlation: { correlation_id: "c1", operation_id: "op1" },
  data: {
    classification: "internal",
    retention_class: "security_standard",
    field_policy_version: "2.1.0",
  },
});

// The closed counter vocabulary, storage outcomes included (#115).
const EXPECTED_METRIC_KEYS: ReadonlyArray<string> = [
  "accepted",
  "persisted",
  "deduplicated",
  "rejectedAuthentication",
  "rejectedDeduplicationCapacity",
  "rejectedDuplicateConflict",
  "rejectedParse",
  "rejectedSchema",
  "rejectedSize",
  "rejectedVersion",
  "rejectedRetentionDeclined",
  "rejectedStorageScope",
  "rejectedStorageConflict",
  "rejectedStorageWrite",
  "rejectedStorageIndeterminate",
];

function validBody(): string {
  return JSON.stringify(VALID_EVENT);
}

function bodyWithEvent(overrides: Record<string, unknown>): string {
  return JSON.stringify({ ...VALID_EVENT, event: { ...VALID_EVENT.event, ...overrides } });
}

function bodyWithProducer(overrides: Record<string, unknown>): string {
  return JSON.stringify({ ...VALID_EVENT, producer: { ...VALID_EVENT.producer, ...overrides } });
}

function bodyWithCorrelation(overrides: Record<string, unknown>): string {
  return JSON.stringify({ ...VALID_EVENT, correlation: { ...VALID_EVENT.correlation, ...overrides } });
}

function ingressWithCountingParse(): { ingress: CollectorIngress; parseCalls: () => number } {
  let parseCalls = 0;
  const ingress = new CollectorIngress({
    authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]),
    parse: (text: string) => {
      parseCalls += 1;
      return JSON.parse(text) as unknown;
    },
  });
  return { ingress, parseCalls: () => parseCalls };
}

function authenticated(body: string): Submission {
  return { credentials: { credential: FIXTURE_TOKEN }, body };
}

function authenticatedAs(token: string, body: string): Submission {
  return { credentials: { credential: token }, body };
}

function ingressWithClock(now: () => number, tokens = [FIXTURE_TOKEN]): CollectorIngress {
  // The cast lets the behavioral test suite stay RED until the planned clock
  // seam is added to IngressOptions; it is not a production escape hatch.
  return new CollectorIngress({
    authenticator: new SyntheticFixtureAuthenticator(tokens),
    now,
  } as unknown as ConstructorParameters<typeof CollectorIngress>[0]);
}

function expectAdmission(result: IngressResult): asserts result is Extract<IngressResult, { kind: "admitted" }> {
  assert.equal(result.kind, "admitted");
}

test("E1 — authenticated, size-bounded, schema-valid, supported version is admitted", async () => {
  const { ingress } = ingressWithCountingParse();
  const result = await ingress.submit(authenticated(validBody()));
  expectAdmission(result);
  assert.equal(result.eventId, "00000000-0000-4000-8000-000000000001");
  assert.equal(result.senderIdentity, `synthetic:${FIXTURE_TOKEN}`);
  assert.equal(ingress.metrics().accepted, 1);
});

test("E2 — missing authentication is rejected before the parse stage runs", async () => {
  const { ingress, parseCalls } = ingressWithCountingParse();
  const result = await ingress.submit({ body: validBody() });
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.AUTH_MISSING);
  assert.equal(result.diagnostic.category, "authentication");
  assert.equal(parseCalls(), 0, "parse must not run for an unauthenticated submission");
  assert.equal(ingress.metrics().rejectedAuthentication, 1);
  assert.equal(ingress.metrics().accepted, 0);
});

test("E3 — malformed authentication is rejected before the parse stage runs", async () => {
  const { ingress, parseCalls } = ingressWithCountingParse();
  const result = await ingress.submit({ credentials: 42, body: validBody() });
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.AUTH_MALFORMED);
  assert.equal(parseCalls(), 0, "parse must not run for malformed authentication");
});

test("E4 — well-formed but wrong authentication is rejected before the parse stage runs", async () => {
  const { ingress, parseCalls } = ingressWithCountingParse();
  const result = await ingress.submit({ credentials: { credential: "wrong-token" }, body: validBody() });
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.AUTH_REJECTED);
  assert.equal(parseCalls(), 0, "parse must not run for an invalid credential");
});

test("E5 — a body over the derived event_max_bytes bound is rejected before parse", async () => {
  const { ingress, parseCalls } = ingressWithCountingParse();
  const oversized = "a".repeat(65_537);
  const result = await ingress.submit(authenticated(oversized));
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.SIZE_EXCEEDED);
  assert.equal(result.diagnostic.category, "size");
  assert.equal(parseCalls(), 0, "parse must not run for an oversized body");
  assert.equal(ingress.metrics().rejectedSize, 1);
});

test("E5b — a body exactly at the derived bound passes the size stage", async () => {
  const { ingress } = ingressWithCountingParse();
  const padded = paddedBody(EVENT_MAX_BYTES);
  const result = await ingress.submit(authenticated(padded));
  // The padded fixture is structurally invalid (string max), so this asserts
  // the size stage passed and the schema stage rejected it — the size stage
  // did not reject a body within the derived bound.
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.notEqual(result.diagnostic.code, DIAGNOSTIC_CODES.SIZE_EXCEEDED);
});

test("E6 — schema-invalid body is rejected with the generated validator's bounded diagnostic", async () => {
  const { ingress } = ingressWithCountingParse();
  const invalid = JSON.stringify({ ...VALID_EVENT, event: { ...VALID_EVENT.event, id: "not-a-uuid" } });
  const result = await ingress.submit(authenticated(invalid));
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.SCHEMA_INVALID);
  assert.equal(result.diagnostic.category, "validation");
  assert.ok(result.diagnostic.path.startsWith("#/"), "path must be the generated schema pointer");
  assert.ok(result.diagnostic.path.length <= 128);
  assert.equal(ingress.metrics().rejectedSchema, 1);
  assert.equal(ingress.metrics().accepted, 0);
});

test("E7 — an unsupported contract version is rejected distinctly from a schema rejection", async () => {
  const { ingress } = ingressWithCountingParse();
  const unsupported = JSON.stringify({ ...VALID_EVENT, schema: { name: "security-audit-event", version: "3.0.0" } });
  const result = await ingress.submit(authenticated(unsupported));
  assert.equal(result.kind, "rejected");
  if (result.kind !== "rejected") return;
  assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.VERSION_UNSUPPORTED);
  assert.equal(result.diagnostic.category, "version");
  assert.equal(result.diagnostic.path, "/schema/version");
  assert.notEqual(result.diagnostic.code, DIAGNOSTIC_CODES.SCHEMA_INVALID);
  assert.equal(ingress.metrics().rejectedVersion, 1);
});

test("E8 — diagnostics and metrics carry no secrets or payloads", async () => {
  const { ingress } = ingressWithCountingParse();
  const marker = "SECRET_MARKER_7f3a";
  const secretEvent = {
    ...VALID_EVENT,
    event: { ...VALID_EVENT.event, outcome_reason: { message: marker } },
    producer: { name: `producer-${marker}`, version: "1.0.0" },
  };
  const submissions: Submission[] = [
    { body: validBody() }, // missing auth
    { credentials: 42, body: validBody() }, // malformed auth
    { credentials: { credential: "wrong" }, body: validBody() }, // invalid auth
    authenticated("a".repeat(65_537)), // oversized
    authenticated("{not json"), // parse failure
    authenticated(JSON.stringify({ ...VALID_EVENT, event: { ...VALID_EVENT.event, id: "bad" } })), // schema
    authenticated(JSON.stringify({ ...VALID_EVENT, schema: { name: "security-audit-event", version: "9.9.9" } })), // version
    authenticated(JSON.stringify(secretEvent)), // accepted but payload-derived strings exist
  ];
  for (const submission of submissions) {
    const result = await ingress.submit(submission);
    if (result.kind === "rejected") {
      const serialized = JSON.stringify(result.diagnostic);
      assert.ok(!serialized.includes(marker), `diagnostic leaked submission material: ${serialized}`);
    }
  }
  const metrics = ingress.metrics();
  assert.equal(metrics.accepted, 1);
  const metricText = JSON.stringify(metrics);
  assert.ok(!metricText.includes(marker), "metric labels or values leaked submission material");
  assert.deepEqual(Object.keys(metrics).sort(), [...EXPECTED_METRIC_KEYS].sort());
});

test("N0 — null control: distinct event identities are both admitted", async () => {
  const { ingress } = ingressWithCountingParse();
  const first = await ingress.submit(authenticated(validBody()));
  const second = await ingress.submit(authenticated(bodyWithEvent({ id: "00000000-0000-4000-8000-000000000002" })));
  expectAdmission(first);
  expectAdmission(second);
  assert.equal(ingress.metrics().accepted, 2);
  assert.equal(ingress.metrics().rejectedAuthentication, 0);
  assert.equal(ingress.metrics().rejectedSize, 0);
  assert.equal(ingress.metrics().rejectedParse, 0);
  assert.equal(ingress.metrics().rejectedSchema, 0);
  assert.equal(ingress.metrics().rejectedVersion, 0);
  assert.deepEqual(Object.keys(ingress.metrics()).sort(), [...EXPECTED_METRIC_KEYS].sort());
});

test("supported contract versions are exactly the derived canonical set", async () => {
  assert.deepEqual(SUPPORTED_CONTRACT_VERSIONS, ["2.1.0"]);
});

test("admission makes no delivery or durability claim", async () => {
  const { ingress } = ingressWithCountingParse();
  const result = await ingress.submit(authenticated(validBody()));
  expectAdmission(result);
  const admission = result;
  assert.deepEqual(
    Object.keys(admission).sort(),
    ["eventId", "kind", "senderIdentity"].sort(),
  );
});

test("D1 — a byte-identical retry from the same sender has a distinct duplicate outcome", async () => {
  const { ingress } = ingressWithCountingParse();
  expectAdmission(await ingress.submit(authenticated(validBody())));
  const duplicate = await ingress.submit(authenticated(validBody()));
  assert.deepEqual(duplicate, {
    kind: "duplicate",
    eventId: "00000000-0000-4000-8000-000000000001",
    senderIdentity: `synthetic:${FIXTURE_TOKEN}`,
    acknowledgment: "admitted",
  });
  assert.equal(ingress.metrics().accepted, 1);
  assert.equal(JSON.stringify(ingress.metrics()).includes('"deduplicated":1'), true);
});

test("D2 — reuse of a live sender/event identity with different bytes is rejected as a conflict", async () => {
  const { ingress } = ingressWithCountingParse();
  expectAdmission(await ingress.submit(authenticated(validBody())));
  const conflict = await ingress.submit(authenticated(bodyWithProducer({ name: "different-producer" })));
  assert.deepEqual(conflict, {
    kind: "rejected",
    diagnostic: {
      code: "COLLECTOR_DUPLICATE_CONFLICT",
      category: "deduplication",
      path: "/event/id",
    },
  });
  assert.equal(ingress.metrics().accepted, 1);
  assert.equal(JSON.stringify(ingress.metrics()).includes('"rejectedDuplicateConflict":1'), true);
});

test("D3 — the same event identity is independent for different authenticated senders", async () => {
  const ingress = ingressWithClock(() => 0, [FIXTURE_TOKEN, SECOND_FIXTURE_TOKEN]);
  expectAdmission(await ingress.submit(authenticatedAs(FIXTURE_TOKEN, validBody())));
  const secondSender = await ingress.submit(authenticatedAs(SECOND_FIXTURE_TOKEN, validBody()));
  expectAdmission(secondSender);
  assert.equal(secondSender.senderIdentity, `synthetic:${SECOND_FIXTURE_TOKEN}`);
  assert.equal(ingress.metrics().accepted, 2);
});

test("D4 — every stage before deduplication rejects without reserving identity capacity", async () => {
  const { ingress } = ingressWithCountingParse();
  const failedSubmissions: Submission[] = [
    { body: validBody() },
    { credentials: { credential: "wrong-token" }, body: validBody() },
    authenticated("a".repeat(65_537)),
    authenticated("{not json"),
    authenticated(bodyWithEvent({ outcome: "not-an-enum-value" })),
    authenticated(JSON.stringify({ ...VALID_EVENT, schema: { name: "security-audit-event", version: "3.0.0" } })),
  ];
  for (const submission of failedSubmissions) {
    assert.equal((await ingress.submit(submission)).kind, "rejected");
  }
  assert.equal(JSON.stringify(ingress.metrics()).includes('"deduplicated":0'), true);
  expectAdmission(await ingress.submit(authenticated(validBody())));
  const duplicate = await ingress.submit(authenticated(validBody()));
  assert.equal((duplicate as { readonly kind: string }).kind, "duplicate");
  assert.equal(ingress.metrics().accepted, 1);
});

test("D5 — a re-entrant validation call cannot produce two admissions", async () => {
  let ingress: CollectorIngress;
  let reentered = false;
  let nestedSubmission: Promise<IngressResult> | undefined;
  ingress = new CollectorIngress({
    authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]),
    validate: (value) => {
      if (!reentered) {
        reentered = true;
        nestedSubmission = ingress.submit(authenticated(validBody()));
      }
      return { valid: true, value };
    },
  });
  const outer = await ingress.submit(authenticated(validBody()));
  const nested = await nestedSubmission;
  assert.equal((nested as { readonly kind: string }).kind, "admitted");
  assert.equal((outer as { readonly kind: string }).kind, "duplicate");
  assert.equal(ingress.metrics().accepted, 1);
  assert.equal(JSON.stringify(ingress.metrics()).includes('"deduplicated":1'), true);
});

test("D6 — an exact duplicate remains live before five minutes and is admissible after expiry", async () => {
  let time = 0;
  const ingress = ingressWithClock(() => time);
  expectAdmission(await ingress.submit(authenticated(validBody())));
  time = 299_999;
  const liveDuplicate = await ingress.submit(authenticated(validBody()));
  assert.equal((liveDuplicate as { readonly kind: string }).kind, "duplicate");
  time = 300_000;
  expectAdmission(await ingress.submit(authenticated(validBody())));
  assert.equal(ingress.metrics().accepted, 2);
});

test("D7 — the thirty-third live sender/event record is rejected without evicting a live identity", async () => {
  const ingress = ingressWithClock(() => 0);
  for (let index = 1; index <= 32; index += 1) {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
    expectAdmission(await ingress.submit(authenticated(bodyWithEvent({ id }))));
  }
  const thirtyThird = await ingress.submit(authenticated(bodyWithEvent({ id: "00000000-0000-4000-8000-000000000033" })));
  assert.deepEqual(thirtyThird, {
    kind: "rejected",
    diagnostic: {
      code: "COLLECTOR_DEDUPLICATION_CAPACITY",
      category: "deduplication",
      path: "/event/id",
    },
  });
  const stillLive = await ingress.submit(authenticated(bodyWithEvent({ id: "00000000-0000-4000-8000-000000000001" })));
  assert.equal((stillLive as { readonly kind: string }).kind, "duplicate");
  assert.equal(ingress.metrics().accepted, 32);
  assert.equal(JSON.stringify(ingress.metrics()).includes('"rejectedDeduplicationCapacity":1'), true);
});

test("D8 — duplicate outcomes, diagnostics, and metrics do not disclose payload markers", async () => {
  const { ingress } = ingressWithCountingParse();
  const marker = "SECRET_MARKER_9d18";
  const secretBody = bodyWithProducer({ name: `producer-${marker}` });
  expectAdmission(await ingress.submit(authenticated(validBody())));
  const duplicate = await ingress.submit(authenticated(validBody()));
  const conflict = await ingress.submit(authenticated(secretBody));
  const publicText = JSON.stringify({ duplicate, conflict, metrics: ingress.metrics() });
  assert.ok(!publicText.includes(marker), `public duplicate state leaked submission material: ${publicText}`);
  assert.ok(!publicText.includes("producer-fixture"), "public duplicate state leaked a retained body field");
});

test("D9 — a body that differs only in its correlation.retry_attempt is a conflict, not a duplicate (#577)", async () => {
  const { ingress } = ingressWithCountingParse();
  expectAdmission(await ingress.submit(authenticated(validBody())));
  const differing = await ingress.submit(authenticated(bodyWithCorrelation({ retry_attempt: 1 })));
  assert.deepEqual(differing, {
    kind: "rejected",
    diagnostic: {
      code: "COLLECTOR_DUPLICATE_CONFLICT",
      category: "deduplication",
      path: "/event/id",
    },
  });
  assert.equal(ingress.metrics().accepted, 1);
  assert.equal(JSON.stringify(ingress.metrics()).includes('"rejectedDuplicateConflict":1'), true);

  // Null control: an identical redelivery of the retained occurrence is still a duplicate.
  const redelivery = await ingress.submit(authenticated(validBody()));
  assert.equal((redelivery as { readonly kind: string }).kind, "duplicate");
});

test("D10 — a re-execution, with its own event ID, is admitted independently of the original (#577)", async () => {
  const { ingress } = ingressWithCountingParse();
  expectAdmission(await ingress.submit(authenticated(validBody())));
  const reExecution = JSON.stringify({
    ...VALID_EVENT,
    event: { ...VALID_EVENT.event, id: "00000000-0000-4000-8000-000000000002" },
    correlation: { ...VALID_EVENT.correlation, retry_attempt: 1, original_event_id: VALID_EVENT.event.id },
  });
  expectAdmission(await ingress.submit(authenticated(reExecution)));
  assert.equal(ingress.metrics().accepted, 2);

  // The original's retained record is unchanged, so its identical redelivery is still a duplicate.
  const redelivery = await ingress.submit(authenticated(validBody()));
  assert.equal((redelivery as { readonly kind: string }).kind, "duplicate");
});

// The asynchronous ingress (#976; add-collector-live-poc-deployment task 2.1). submit() always returns a
// promise, with or without storage, so every caller learns one interface.
test("A1 — without storage, submit() returns a promise that resolves to the admission", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const pending: unknown = ingress.submit(authenticated(validBody()));
  assert.ok(pending instanceof Promise, "submit() must return a promise without storage");
  assert.deepEqual(await pending, {
    kind: "admitted",
    eventId: VALID_EVENT.event.id,
    senderIdentity: `synthetic:${FIXTURE_TOKEN}`,
  });
});

// Stream bodies (#978; add-collector-live-poc-deployment task 2.1, the stream items). A byte stream that
// records how far the ingress read it: whether it was opened, how many chunks were pulled, and whether the
// ingress released it early. Once its chunks run out it repeats `endless` forever, if given.
function instrumentedStream(
  chunks: ReadonlyArray<Uint8Array>,
  endless?: Uint8Array,
): { readonly body: AsyncIterable<Uint8Array>; opened(): boolean; pulled(): number; released(): boolean } {
  let opened = false;
  let pulled = 0;
  let released = false;
  const body: AsyncIterable<Uint8Array> = {
    [Symbol.asyncIterator]() {
      opened = true;
      let index = 0;
      return {
        next(): Promise<IteratorResult<Uint8Array>> {
          pulled += 1;
          const chunk = index < chunks.length ? chunks[index++] : endless;
          return Promise.resolve(chunk === undefined ? { done: true, value: undefined } : { done: false, value: chunk });
        },
        return(): Promise<IteratorResult<Uint8Array>> {
          released = true;
          return Promise.resolve({ done: true, value: undefined });
        },
      };
    },
  };
  return { body, opened: () => opened, pulled: () => pulled, released: () => released };
}

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

test("T1 — a stream body is opened only after authentication succeeds", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const unauthenticated = [
    { credentials: undefined, code: "COLLECTOR_AUTH_MISSING" },
    { credentials: 42, code: "COLLECTOR_AUTH_MALFORMED" },
    { credentials: { credential: "wrong-token" }, code: "COLLECTOR_AUTH_REJECTED" },
  ];
  for (const { credentials, code } of unauthenticated) {
    const stream = instrumentedStream([utf8(validBody())]);
    const result = await ingress.submit({ credentials, body: stream.body });
    assert.equal(result.kind, "rejected");
    assert.equal((result as Extract<IngressResult, { kind: "rejected" }>).diagnostic.code, code);
    assert.equal(stream.opened(), false, "an unauthenticated stream must never be opened");
  }

  // Null control: an authenticated stream is read and admitted.
  const stream = instrumentedStream([utf8(validBody())]);
  expectAdmission(await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: stream.body }));
  assert.equal(stream.opened(), true);
});

// A body of exactly `bytes` UTF-8 bytes: the valid fixture padded inside its retention class, which makes it
// structurally invalid, so it passes the size stage and is rejected at the schema stage.
function paddedBody(bytes: number): string {
  const padding = bytes - utf8(validBody()).byteLength;
  assert.ok(padding > 0, "fixture must be smaller than the requested size");
  return validBody().replace("security_standard", `security_standard${"x".repeat(padding)}`);
}

test("T2 — an oversized stream is read only until it crosses the size limit, then released without draining", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const chunkBytes = 16_384;
  const endless = instrumentedStream([], new Uint8Array(chunkBytes).fill(0x20));
  assert.deepEqual(await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: endless.body }), {
    kind: "rejected",
    diagnostic: { code: DIAGNOSTIC_CODES.SIZE_EXCEEDED, category: "size", path: "/" },
  });
  assert.equal(endless.pulled(), Math.floor(EVENT_MAX_BYTES / chunkBytes) + 1, "the crossing chunk is the last one read");
  assert.equal(endless.released(), true, "the stream is released, never drained");
  assert.equal(ingress.metrics().rejectedSize, 1);

  // Null control: a stream of exactly the limit is read whole, passes the size stage and is not released early.
  const exact = instrumentedStream([utf8(paddedBody(EVENT_MAX_BYTES))]);
  const result = await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: exact.body });
  assert.equal(result.kind, "rejected");
  assert.equal((result as Extract<IngressResult, { kind: "rejected" }>).diagnostic.category, "validation");
  assert.equal(exact.released(), false);
});

// Splits bytes into chunks of `size`, so multi-byte characters straddle chunk boundaries.
function chunked(bytes: Uint8Array, size: number): Uint8Array[] {
  const chunks: Uint8Array[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += size) {
    chunks.push(bytes.subarray(offset, offset + size));
  }
  return chunks;
}

test("T3 — a text body and a stream of the same bytes give the same outcome", async () => {
  const multibyte = JSON.stringify({
    ...VALID_EVENT,
    event: { ...VALID_EVENT.event, outcome_reason: { message: "café — naïve 💥 ünïcödé" } },
  });
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["valid event", validBody()],
    ["multi-byte characters", multibyte],
    ["malformed JSON", "{not json"],
    ["schema-invalid event", bodyWithEvent({ id: "bad" })],
    ["unsupported version", JSON.stringify({ ...VALID_EVENT, schema: { name: "security-audit-event", version: "9.9.9" } })],
    ["exactly the size limit", paddedBody(EVENT_MAX_BYTES)],
    ["one byte past the size limit", paddedBody(EVENT_MAX_BYTES + 1)],
    ["leading byte-order mark", `﻿${validBody()}`],
    ["empty body", ""],
  ];
  for (const [label, text] of cases) {
    for (const chunkBytes of [1, 7, 65_537]) {
      if (chunkBytes === 1 && text.length > 4_096) continue;
      const textIngress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
      const streamIngress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
      const fromText = await textIngress.submit(authenticated(text));
      const stream = instrumentedStream(chunked(utf8(text), chunkBytes));
      const fromStream = await streamIngress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: stream.body });
      assert.deepEqual(fromStream, fromText, `${label}, ${chunkBytes}-byte chunks`);
      assert.deepEqual(streamIngress.metrics(), textIngress.metrics(), `${label} metrics, ${chunkBytes}-byte chunks`);
    }
  }
});

test("T4 — a stream that is not UTF-8 bytes is a malformed body, rejected at the parse stage", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const malformedBodies: ReadonlyArray<readonly [string, unknown]> = [
    ["invalid UTF-8", instrumentedStream([utf8('{"a":"'), new Uint8Array([0xff, 0xfe]), utf8('"}')]).body],
    ["a chunk that is not bytes", instrumentedStream([utf8("{"), "}" as unknown as Uint8Array]).body],
    ["neither text nor a stream", { not: "a stream" }],
    ["non-callable asyncIterator", { [Symbol.asyncIterator]: 42 }],
  ];
  for (const [label, body] of malformedBodies) {
    const result = await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: body as Submission["body"] });
    assert.deepEqual(
      result,
      { kind: "rejected", diagnostic: { code: DIAGNOSTIC_CODES.PARSE_INVALID, category: "parse", path: "/" } },
      label,
    );
  }
  assert.equal(ingress.metrics().rejectedParse, malformedBodies.length);

  // Positive control: well-formed multi-byte UTF-8 in a stream is admitted, so the rejections above come from
  // the bytes, not from streams being unreadable.
  const wellFormed = JSON.stringify({ ...VALID_EVENT, event: { ...VALID_EVENT.event, outcome_reason: { message: "naïve 💥" } } });
  const stream = instrumentedStream(chunked(utf8(wellFormed), 3));
  expectAdmission(await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: stream.body }));
});

test("T5 — a stream that fails mid-read rejects the submission with its own error and counts nothing", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const aborted = new Error("client aborted the request");
  const failing: AsyncIterable<Uint8Array> = {
    async *[Symbol.asyncIterator]() {
      yield utf8("{");
      throw aborted;
    },
  };
  await assert.rejects(ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: failing }), aborted);
  const counters = ingress.metrics();
  for (const [key, count] of Object.entries(counters)) {
    assert.equal(count, 0, `${key} must not count a submission that never fully arrived`);
  }
});

test("T7 — a stream that fails to close still gets the outcome already decided", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const filler = new Uint8Array(16_384).fill(0x20);
  const unclosable: AsyncIterable<Uint8Array> = {
    [Symbol.asyncIterator]() {
      return {
        next: () => Promise.resolve({ done: false, value: filler }),
        return: () => Promise.reject(new Error("the stream failed to close")),
      };
    },
  };
  assert.deepEqual(await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: unclosable }), {
    kind: "rejected",
    diagnostic: { code: DIAGNOSTIC_CODES.SIZE_EXCEEDED, category: "size", path: "/" },
  });
  assert.equal(ingress.metrics().rejectedSize, 1);
});

test("T8 — byte chunks from another realm, and Node Buffers, are read as bytes", async () => {
  const ingress = new CollectorIngress({ authenticator: new SyntheticFixtureAuthenticator([FIXTURE_TOKEN]) });
  const bytes = utf8(validBody());
  const foreign = runInNewContext("new Uint8Array(length)", { length: bytes.byteLength }) as Uint8Array;
  foreign.set(bytes);
  assert.equal(foreign instanceof Uint8Array, false, "the control chunk really comes from another realm");
  expectAdmission(await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: instrumentedStream([foreign]).body }));

  const fromBuffers = instrumentedStream([Buffer.from(bodyWithEvent({ id: "00000000-0000-4000-8000-000000000002" }))]);
  expectAdmission(await ingress.submit({ credentials: { credential: FIXTURE_TOKEN }, body: fromBuffers.body }));
});
