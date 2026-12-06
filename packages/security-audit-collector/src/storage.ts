// The collector storage port (#115), implementing the ratified
// collector-storage-semantics capability (#114).
//
// Exactly three operations, each resolving to a member of a closed union and
// never rejecting across the port. They are asynchronous so that a network
// backend fits the same port as the embedded one (#976). `put` is idempotent
// on (scope, event identity) and atomic for it: calls may now overlap, so of
// any concurrent puts of one identity exactly one resolves `written`, and
// every other resolves `duplicate` or `conflict`, never a backend failure. No operation accepts more than one scope, so cross-tenant
// retrieval has no expressible form. No operation accepts, returns, or logs
// key material: encryption at rest is the volume's, under a key owner the
// collector never sees.

export type StorageScope =
  | { readonly kind: "tenant"; readonly tenantId: string }
  | { readonly kind: "cross_tenant"; readonly tenantId: string }
  | { readonly kind: "platform" }
  | { readonly kind: "tenantless" };

export type StoredRetentionClass = keyof typeof RETENTION_MILLISECONDS;

export interface StoredRecord {
  readonly eventId: string;
  readonly schemaVersion: string;
  readonly retentionClass: StoredRetentionClass;
  readonly admittedAt: number;
  readonly expiresAt: number;
  // The canonical deduplication key: the whole submission, key-sorted. An
  // identical redelivery shares it, and any other content under the same
  // identity is a conflict. It is compared exactly and never hashed.
  readonly occurrenceKey: string;
  readonly body: string;
}

export type PutResult =
  | { readonly kind: "written" }
  | { readonly kind: "duplicate" }
  | { readonly kind: "failed"; readonly reason: "backend" | "conflict" }
  | { readonly kind: "indeterminate" };

export type GetResult =
  | { readonly kind: "found"; readonly record: StoredRecord }
  | { readonly kind: "absent" }
  | { readonly kind: "unsupported_version"; readonly schemaVersion: string }
  | { readonly kind: "failed" };

export type DeleteExpiredResult =
  | { readonly kind: "deleted"; readonly count: number }
  | { readonly kind: "failed" };

export interface StoragePort {
  put(scope: StorageScope, record: StoredRecord): Promise<PutResult>;
  get(scope: StorageScope, eventId: string): Promise<GetResult>;
  deleteExpired(scope: StorageScope, now: number): Promise<DeleteExpiredResult>;
}

// The three roles a deployment fills before storage is enabled. Naming them
// is an owner act; the collector only refuses to enable storage without them.
export interface StorageOwners {
  readonly dataOwner: string;
  readonly retentionAuthority: string;
  readonly keyOwner: string;
}

export interface StorageConfiguration {
  readonly port: StoragePort;
  readonly owners: StorageOwners;
  // The storable retention classes this deployment keeps (#977). Omitted, all
  // three are stored. A record of any other class is declined before the port
  // is reached and is never stored with a shorter retention: a deployment may
  // decline a class, never shorten one.
  readonly storedRetentionClasses?: readonly [StoredRetentionClass, ...StoredRetentionClass[]];
}

const DAY_MILLISECONDS = 86_400_000;

// Retention derives from the record's own `data.retention_class` and from
// nothing a deployment supplies. These are non-production candidate durations
// fixed in code, so two deployments handed one record retain it identically;
// changing one is a governed decision, not a configuration. They are not a
// legal retention policy. `policy_governed` is absent on purpose: its
// retention is set by a policy outside the record, which the collector cannot
// evaluate, so the collector declines to store it rather than guess.
export const RETENTION_MILLISECONDS = Object.freeze({
  operational_short: 30 * DAY_MILLISECONDS,
  security_standard: 365 * DAY_MILLISECONDS,
  security_elevated: 7 * 365 * DAY_MILLISECONDS,
});

const OWNER_ROLES = ["dataOwner", "retentionAuthority", "keyOwner"] as const;
const OWNER_NAME_MAX = 128;

export class StorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

// Fails construction when any role is unfilled, blank, or unbounded, so an
// unnamed role blocks storage rather than defaulting to the operator.
export function assertStorageOwners(owners: unknown): asserts owners is StorageOwners {
  if (typeof owners !== "object" || owners === null) {
    throw new StorageConfigurationError("storage requires named data, retention, and key owners");
  }
  const record = owners as Record<string, unknown>;
  for (const role of OWNER_ROLES) {
    const name = record[role];
    if (typeof name !== "string" || name.trim().length === 0 || name.length > OWNER_NAME_MAX) {
      throw new StorageConfigurationError(`storage owner role ${role} must be named`);
    }
  }
}

// Resolves a deployment's declared retention classes. An empty declaration, or
// any class outside the storable three, fails construction, so a misconfigured
// deployment never starts storing a set it did not mean. A hole in a sparse
// array counts as an unknown class. A repeated class is accepted and counted
// once. The message names no declared value.
export function storedRetentionClassesOf(declared: unknown): ReadonlySet<StoredRetentionClass> {
  if (declared === undefined) {
    return new Set(Object.keys(RETENTION_MILLISECONDS).filter(isStoredRetentionClass));
  }
  if (!Array.isArray(declared) || declared.length === 0) {
    throw new StorageConfigurationError("storedRetentionClasses must name at least one storable retention class");
  }
  // Array.from turns holes into undefined, which `every` would otherwise skip.
  const classes: ReadonlyArray<unknown> = Array.from(declared);
  if (!classes.every(isStoredRetentionClass)) {
    throw new StorageConfigurationError("storedRetentionClasses may name only storable retention classes");
  }
  return new Set(classes.filter(isStoredRetentionClass));
}

export function isStorageScope(value: unknown): value is StorageScope {
  if (typeof value !== "object" || value === null) return false;
  const scope = value as { readonly kind?: unknown; readonly tenantId?: unknown };
  if (scope.kind === "platform" || scope.kind === "tenantless") return true;
  if (scope.kind !== "tenant" && scope.kind !== "cross_tenant") return false;
  return typeof scope.tenantId === "string" && scope.tenantId.length > 0;
}

export function isStoredRetentionClass(value: unknown): value is StoredRetentionClass {
  return typeof value === "string" && Object.hasOwn(RETENTION_MILLISECONDS, value);
}
