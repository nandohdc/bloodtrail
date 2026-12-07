// The collector ingress: the fixed stage order
//   authenticate → size → parse → schema → version → deduplicate → [persist] → accept
// where every stage fails closed. A rejection at any stage terminates before
// any later stage runs, before admission, and before any capacity is
// consumed. Without storage, the in-memory ledger decides duplicates and
// acceptance is admission only: the occurrence enters `admitted` with its
// event identity and the sender identity recorded at the authentication
// boundary, and no durability claim is made (delivery conformance contract,
// #102). With storage configured, the storage port decides duplicates within
// the persist stage, and the only acknowledgment is `persisted`, issued after
// the port confirms the write and never ahead of it (collector-storage-
// semantics, #114; #478).

import type { Authenticator } from "./auth.js";
import { EVENT_MAX_BYTES } from "./bounds.js";
import { DeduplicationLedger, type Acknowledgment, type Now } from "./deduplication.js";
import {
  DIAGNOSTIC_CODES,
  type DiagnosticCategory,
  type IngressDiagnostic,
} from "./diagnostics.js";
import { MetricsRecorder, type IngressMetrics, type MetricKey } from "./metrics.js";
import { validateStructural, type StructuralResult } from "./schema.js";
import {
  RETENTION_MILLISECONDS,
  assertStorageOwners,
  isStorageScope,
  isStoredRetentionClass,
  type PutResult,
  type StorageConfiguration,
  type StoragePort,
  type StorageScope,
  type StoredRecord,
  type StoredRetentionClass,
  storedRetentionClassesOf,
} from "./storage.js";
import { isSupportedVersion, schemaVersionOf } from "./version.js";

// A body is either the submission's text or its bytes as a stream (#978). A
// stream is opened only after authentication and read only up to the
// contract's event size limit, so a network server can hand over a request
// stream without buffering it first. The same bytes give the same outcome
// either way.
export type SubmissionBody = string | AsyncIterable<Uint8Array>;

export interface Submission {
  readonly credentials?: unknown;
  readonly body: SubmissionBody;
}

export interface Admission {
  readonly kind: "admitted";
  readonly eventId: string;
  readonly senderIdentity: string;
}

export interface PersistedAdmission {
  readonly kind: "persisted";
  readonly eventId: string;
  readonly senderIdentity: string;
}

interface DeduplicationInput {
  readonly senderIdentity: string;
  readonly eventId: string;
  readonly dedupKey: string;
}

export interface DuplicateAdmission {
  readonly kind: "duplicate";
  readonly eventId: string;
  readonly senderIdentity: string;
  // What the retained first-seen occurrence was acknowledged with; a
  // duplicate never claims more durability than that.
  readonly acknowledgment: Acknowledgment;
}

export interface IngressRejection {
  readonly kind: "rejected";
  readonly diagnostic: IngressDiagnostic;
}

export type IngressResult = Admission | PersistedAdmission | DuplicateAdmission | IngressRejection;

export type ParseFunction = (text: string) => unknown;
export type ValidateFunction = (value: unknown) => StructuralResult;

export interface IngressOptions {
  readonly authenticator: Authenticator;
  // Test-only deterministic-provider injections (SDK context pattern): the
  // E2 ordering arm instruments the parse stage by wrapping JSON.parse.
  readonly parse?: ParseFunction;
  readonly validate?: ValidateFunction;
  // Deterministic synthetic-clock injection for expiry controls. It does not
  // create a scheduler, persistence mechanism, or production configuration.
  readonly now?: Now;
  // Enables the persist stage. Construction fails unless all three owner
  // roles are named: an unnamed role blocks storage.
  readonly storage?: StorageConfiguration;
}

type Authentication =
  | { readonly kind: "verified"; readonly identity: string }
  | { readonly kind: "rejected"; readonly diagnostic: IngressDiagnostic };
type ReceivedBody =
  | { readonly kind: "received"; readonly text: string }
  | { readonly kind: "rejected"; readonly diagnostic: IngressDiagnostic };
type ParsedBody =
  | { readonly kind: "parsed"; readonly value: unknown }
  | { readonly kind: "rejected"; readonly diagnostic: IngressDiagnostic };
// The storage a deployment configured: its port, and the retention classes it
// keeps (#977).
interface ConfiguredStorage {
  readonly port: StoragePort;
  readonly storedClasses: ReadonlySet<StoredRetentionClass>;
}
interface PreparedRecordInput {
  readonly value: unknown;
  readonly identity: DeduplicationInput;
  readonly body: string;
  readonly admittedAt: number;
  readonly storedClasses: ReadonlySet<StoredRetentionClass>;
}
type PreparedRecord =
  | { readonly kind: "prepared"; readonly scope: StorageScope; readonly record: StoredRecord }
  | { readonly kind: "rejected"; readonly diagnostic: IngressDiagnostic; readonly metric: MetricKey };

const METRIC_BY_CATEGORY: Readonly<Record<DiagnosticCategory, MetricKey>> = Object.freeze({
  authentication: "rejectedAuthentication",
  size: "rejectedSize",
  parse: "rejectedParse",
  validation: "rejectedSchema",
  version: "rejectedVersion",
  deduplication: "rejectedDuplicateConflict",
  storage: "rejectedStorageWrite",
});

export class CollectorIngress {
  readonly #authenticator: Authenticator;
  readonly #parse: ParseFunction;
  readonly #validate: ValidateFunction;
  readonly #deduplication: DeduplicationLedger;
  readonly #now: Now;
  readonly #storage: ConfiguredStorage | null;
  readonly #metrics = new MetricsRecorder();

  constructor(options: IngressOptions) {
    this.#authenticator = options.authenticator;
    this.#parse = options.parse ?? defaultParse;
    this.#validate = options.validate ?? validateStructural;
    this.#now = options.now ?? Date.now;
    this.#deduplication = new DeduplicationLedger(this.#now);
    this.#storage = configuredStorageOf(options.storage);
  }

  // Always a promise, with or without storage, so callers learn one interface
  // whichever backend sits behind the port (#976).
  async submit(submission: Submission): Promise<IngressResult> {
    const authentication = authenticate(this.#authenticator, submission.credentials);
    if (authentication.kind === "rejected") {
      return reject(authentication.diagnostic, this.#metrics);
    }

    // A text body is received without awaiting, so its stage order, and the
    // order of re-entrant submissions, is exactly that of the synchronous
    // ingress. Only a stream is awaited.
    const body = submission.body;
    const received = typeof body === "string" ? receiveText(body) : await receiveStream(body);
    if (received.kind === "rejected") {
      return reject(received.diagnostic, this.#metrics);
    }

    return this.#processReceived(authentication.identity, received.text);
  }

  // Runs parse → schema → version → [persist | deduplicate → accept] on a
  // received text body. Called synchronously from submit() for string bodies
  // so their stage and re-entrant submission order is unchanged.
  #processReceived(senderIdentity: string, text: string): IngressResult | Promise<IngressResult> {
    const parsed = parseBody(this.#parse, text);
    if (parsed.kind === "rejected") {
      return reject(parsed.diagnostic, this.#metrics);
    }

    const structural = this.#validate(parsed.value);
    if (!structural.valid) {
      return reject(schemaDiagnostic(structural), this.#metrics);
    }

    const unsupported = version(parsed.value);
    if (unsupported !== null) {
      return reject(unsupported, this.#metrics);
    }

    const identity: DeduplicationInput = {
      senderIdentity,
      eventId: eventIdOf(parsed.value),
      dedupKey: deduplicationKeyOf(parsed.value),
    };
    // With storage configured the port is the deduplication authority: it is
    // durable, idempotent on the record's scope and identity, and conflict-
    // detecting, so the in-memory ledger would add only its capacity cap (#478).
    if (this.#storage !== null) {
      return this.#persist(this.#storage, parsed.value, identity, text);
    }

    const deduplicated = this.#deduplicate(identity);
    if (deduplicated !== null) {
      return deduplicated;
    }

    const admission = accept(parsed.value, senderIdentity);
    this.#metrics.increment("accepted");
    return admission;
  }

  // The persist stage, which with storage configured is also the deduplicate
  // stage. `persisted` is returned only for a write the port has confirmed; a
  // port duplicate is the distinct duplicate outcome, acknowledged `persisted`
  // because the record is durable; every other outcome rejects and leaves
  // nothing behind, so a retry reaches the port again.
  async #persist(
    storage: ConfiguredStorage,
    value: unknown,
    identity: DeduplicationInput,
    body: string,
  ): Promise<IngressResult> {
    const prepared = prepareRecord({
      value,
      identity,
      body,
      admittedAt: this.#now(),
      storedClasses: storage.storedClasses,
    });
    if (prepared.kind === "rejected") {
      return reject(prepared.diagnostic, this.#metrics, prepared.metric);
    }
    const written = await putWithoutThrowing(storage.port, prepared.scope, prepared.record);
    if (written.kind === "written") {
      this.#metrics.increment("persisted");
      return { kind: "persisted", eventId: identity.eventId, senderIdentity: identity.senderIdentity };
    }
    if (written.kind === "duplicate") {
      this.#metrics.increment("deduplicated");
      return { kind: "duplicate", eventId: identity.eventId, senderIdentity: identity.senderIdentity, acknowledgment: "persisted" };
    }
    const failure = writeFailure(written);
    return reject(failure.diagnostic, this.#metrics, failure.metric);
  }

  // Maps one ledger decision to a bounded public outcome. Returns null on a
  // first-seen reservation so the caller proceeds to admission; every other
  // decision terminates the submission without consuming admission capacity.
  #deduplicate(input: DeduplicationInput): IngressResult | null {
    const decision = this.#deduplication.decide(input.senderIdentity, input.eventId, input.dedupKey);
    if (decision === "first") {
      return null;
    }
    if (decision === "duplicate") {
      this.#metrics.increment("deduplicated");
      return {
        kind: "duplicate",
        eventId: input.eventId,
        senderIdentity: input.senderIdentity,
        // Only reachable without storage, so the first-seen occurrence was admitted, never persisted.
        acknowledgment: "admitted",
      };
    }
    if (decision === "conflict") {
      return reject(
        { code: DIAGNOSTIC_CODES.DUPLICATE_CONFLICT, category: "deduplication", path: "/event/id" },
        this.#metrics,
      );
    }
    return reject(
      { code: DIAGNOSTIC_CODES.DEDUPLICATION_CAPACITY, category: "deduplication", path: "/event/id" },
      this.#metrics,
      "rejectedDeduplicationCapacity",
    );
  }

  metrics(): Readonly<IngressMetrics> {
    return this.#metrics.snapshot();
  }
}

function authenticate(authenticator: Authenticator, credentials: unknown): Authentication {
  const result = authenticator.verify(credentials);
  if (result.kind === "verified") {
    return { kind: "verified", identity: result.identity };
  }
  const codes = {
    missing: DIAGNOSTIC_CODES.AUTH_MISSING,
    malformed: DIAGNOSTIC_CODES.AUTH_MALFORMED,
    invalid: DIAGNOSTIC_CODES.AUTH_REJECTED,
  } as const;
  return {
    kind: "rejected",
    diagnostic: {
      code: codes[result.reason],
      category: "authentication",
      path: "/credentials",
    },
  };
}

// Fresh objects, like every other rejection's diagnostic.
function sizeExceeded(): IngressDiagnostic {
  return { code: DIAGNOSTIC_CODES.SIZE_EXCEEDED, category: "size", path: "/" };
}

function parseInvalid(): IngressDiagnostic {
  return { code: DIAGNOSTIC_CODES.PARSE_INVALID, category: "parse", path: "/" };
}

// Fatal on any byte sequence that is not UTF-8, and keeping a leading
// byte-order mark as text does. Without the `stream` option every `decode` is
// independent, so one decoder serves every submission.
const UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function receiveText(body: string): ReceivedBody {
  if (new TextEncoder().encode(body).byteLength > EVENT_MAX_BYTES) {
    return { kind: "rejected", diagnostic: sizeExceeded() };
  }
  return { kind: "received", text: body };
}

// Reads a stream body only up to the size limit, then decodes it as UTF-8.
// Anything that is not a byte stream, a chunk that is not bytes, or bytes that
// are not UTF-8 is a malformed body, rejected at the parse stage. A leading
// byte-order mark is kept, as it is in a text body, so both forms of the same
// bytes reach the parser identically. A stream that fails while being read
// rejects the submission with its own error: no whole body arrived, so there
// is no ingress outcome to report, and the caller owns the transport failure.
// The ingress sets no read deadline; the caller bounds how long a stream may
// take, as an HTTP server's request timeout does.
async function receiveStream(body: unknown): Promise<ReceivedBody> {
  if (!isByteStream(body)) return { kind: "rejected", diagnostic: parseInvalid() };
  const read = await readBounded(body[Symbol.asyncIterator]());
  if (read.kind === "rejected") return read;
  try {
    return { kind: "received", text: UTF8.decode(read.bytes) };
  } catch {
    return { kind: "rejected", diagnostic: parseInvalid() };
  }
}

function isByteStream(value: unknown): value is AsyncIterable<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { readonly [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator] === "function"
  );
}

// A chunk must be a Uint8Array. The type tag, unlike `instanceof`, also accepts
// one from another realm, and Node's Buffer, while rejecting text and every
// other view.
function isByteChunk(value: unknown): value is Uint8Array {
  return ArrayBuffer.isView(value) && Object.prototype.toString.call(value) === "[object Uint8Array]";
}

// Stops at the first chunk that crosses the limit, or that is not bytes, and
// releases the stream without draining it, so an oversized body is never
// buffered past the limit.
async function readBounded(
  iterator: AsyncIterator<unknown>,
): Promise<{ readonly kind: "read"; readonly bytes: Uint8Array } | Extract<ReceivedBody, { kind: "rejected" }>> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (let step = await iterator.next(); step.done !== true; step = await iterator.next()) {
    const chunk: unknown = step.value;
    if (!isByteChunk(chunk)) return releaseEarly(iterator, parseInvalid());
    length += chunk.byteLength;
    if (length > EVENT_MAX_BYTES) return releaseEarly(iterator, sizeExceeded());
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { kind: "read", bytes };
}

// The outcome is decided before the stream is released, so a stream that fails
// to close does not change it.
async function releaseEarly(
  iterator: AsyncIterator<unknown>,
  diagnostic: IngressDiagnostic,
): Promise<Extract<ReceivedBody, { kind: "rejected" }>> {
  try {
    await iterator.return?.();
  } catch {
    // Already decided: see above.
  }
  return { kind: "rejected", diagnostic };
}

function parseBody(parse: ParseFunction, body: string): ParsedBody {
  try {
    return { kind: "parsed", value: parse(body) };
  } catch {
    return { kind: "rejected", diagnostic: parseInvalid() };
  }
}

function schemaDiagnostic(structural: Extract<StructuralResult, { valid: false }>): IngressDiagnostic {
  return {
    code: DIAGNOSTIC_CODES.SCHEMA_INVALID,
    category: "validation",
    path: structural.failure.schemaPath,
  };
}

function version(parsed: unknown): IngressDiagnostic | null {
  if (isSupportedVersion(schemaVersionOf(parsed))) return null;
  return { code: DIAGNOSTIC_CODES.VERSION_UNSUPPORTED, category: "version", path: "/schema/version" };
}

function accept(parsed: unknown, senderIdentity: string): Admission {
  return { kind: "admitted", eventId: eventIdOf(parsed), senderIdentity };
}

function configuredStorageOf(storage: StorageConfiguration | undefined): ConfiguredStorage | null {
  if (storage === undefined) return null;
  assertStorageOwners(storage.owners);
  return { port: storage.port, storedClasses: storedRetentionClassesOf(storage.storedRetentionClasses) };
}

// Builds the stored record from an event the schema and version stages have
// already validated, keeping the submitted bytes exactly as received.
// Retention comes from the record's own retention class, and the scope from
// its own tenancy; neither is supplied by the deployment. The deployment only
// declares which classes it keeps: any other is declined, never shortened.
function prepareRecord(input: PreparedRecordInput): PreparedRecord {
  const { value, identity, body, admittedAt, storedClasses } = input;
  const record = value as {
    readonly data?: { readonly retention_class?: unknown };
    readonly tenant?: { readonly scope?: unknown; readonly effective_tenant_id?: unknown };
  };
  const retentionClass = record.data?.retention_class;
  if (!isStoredRetentionClass(retentionClass) || !storedClasses.has(retentionClass)) {
    return {
      kind: "rejected",
      diagnostic: { code: DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED, category: "storage", path: "/data/retention_class" },
      metric: "rejectedRetentionDeclined",
    };
  }
  const schemaVersion = schemaVersionOf(value);
  const scope = storageScopeOf(record.tenant);
  if (scope === null || typeof schemaVersion !== "string") {
    return {
      kind: "rejected",
      diagnostic: { code: DIAGNOSTIC_CODES.STORAGE_SCOPE_UNRESOLVED, category: "storage", path: "/tenant" },
      metric: "rejectedStorageScope",
    };
  }
  return {
    kind: "prepared",
    scope,
    record: {
      eventId: identity.eventId,
      schemaVersion,
      retentionClass,
      admittedAt,
      expiresAt: admittedAt + RETENTION_MILLISECONDS[retentionClass],
      occurrenceKey: identity.dedupKey,
      body,
    },
  };
}

// Tenant-less kinds carry no identifier; `tenant` and `cross_tenant` are only
// a scope with their effective tenant identifier, and isStorageScope rejects
// either without one.
function storageScopeOf(
  tenant: { readonly scope?: unknown; readonly effective_tenant_id?: unknown } | undefined,
): StorageScope | null {
  const kind = tenant?.scope;
  const candidate = kind === "platform" || kind === "tenantless" ? { kind } : { kind, tenantId: tenant?.effective_tenant_id };
  return isStorageScope(candidate) ? candidate : null;
}

// The port contract forbids exceptions and rejections, but the ingress does
// not rely on a port honouring it: a throw, a rejected promise, or an
// unrecognised result leaves the write's outcome unknown, and unknown is never
// persisted.
async function putWithoutThrowing(port: StoragePort, scope: StorageScope, record: StoredRecord): Promise<PutResult> {
  try {
    const result: unknown = await port.put(scope, record);
    return isPutResult(result) ? result : { kind: "indeterminate" };
  } catch {
    return { kind: "indeterminate" };
  }
}

function isPutResult(value: unknown): value is PutResult {
  if (typeof value !== "object" || value === null) return false;
  const kind = (value as { readonly kind?: unknown }).kind;
  return kind === "written" || kind === "duplicate" || kind === "failed" || kind === "indeterminate";
}

function writeFailure(result: Exclude<PutResult, { kind: "written" | "duplicate" }>): {
  readonly diagnostic: IngressDiagnostic;
  readonly metric: MetricKey;
} {
  if (result.kind === "indeterminate") {
    return {
      diagnostic: { code: DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE, category: "storage", path: "/" },
      metric: "rejectedStorageIndeterminate",
    };
  }
  if (result.reason === "conflict") {
    return {
      diagnostic: { code: DIAGNOSTIC_CODES.STORAGE_CONFLICT, category: "storage", path: "/event/id" },
      metric: "rejectedStorageConflict",
    };
  }
  return {
    diagnostic: { code: DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED, category: "storage", path: "/" },
    metric: "rejectedStorageWrite",
  };
}

function eventIdOf(value: unknown): string {
  if (typeof value !== "object" || value === null) return "";
  const event = (value as { readonly event?: unknown }).event;
  if (typeof event !== "object" || event === null) return "";
  const id = (event as { readonly id?: unknown }).id;
  return typeof id === "string" ? id : "";
}

// Delivery conformance contract §Attempt identity: every delivery attempt of
// one occurrence sends identical bytes, so the key covers the whole submission
// and no field is excluded, correlation.retry_attempt included (#577).
// Comparing every field exactly (rather than a fingerprint) keeps a genuinely
// different payload under the same identity distinguishable as a conflict.
function deduplicationKeyOf(value: unknown): string {
  return canonicalStringify(value);
}

// Deterministic, key-sorted serialization so the comparison does not depend
// on incidental property insertion order — a structural equality check, not
// a hash, so it carries no collision risk.
function canonicalStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalStringify).join(",")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .sort(compareCodePointOrder)
      .map((key) => `${JSON.stringify(key)}:${canonicalStringify(record[key])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

// Deliberately code-point order, not localeCompare: this key must be
// identical across locales, not merely alphabetically pleasing.
function compareCodePointOrder(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function defaultParse(text: string): unknown {
  return JSON.parse(text) as unknown;
}

function reject(
  diagnostic: IngressDiagnostic,
  metrics: MetricsRecorder,
  metricKey: MetricKey = METRIC_BY_CATEGORY[diagnostic.category],
): IngressRejection {
  metrics.increment(metricKey);
  return { kind: "rejected", diagnostic };
}
