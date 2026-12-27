// Pure server configuration loader (design D5, D7, D10, D13).
//
// `loadConfig(env, files)` validates every server configuration input and
// returns a closed result union without exiting. It requires database storage
// configuration, all three named owner roles (D10), and a mounted `keys.json`
// mapping application names to SHA-256 hex digests (D7). Error messages never
// echo credentials, API keys, or key hashes.

import { readFileSync } from "node:fs";

import {
  isStoredRetentionClass,
  type StorageOwners,
  type StoredRetentionClass,
} from "@bloodtrail/security-audit-collector";

import {
  isValidApplicationName,
  isValidSha256Hex,
  type ApiKeyHashEntry,
} from "./api-key-authenticator.js";
import { loadDatabaseConfig, type PostgresStorageConfig } from "./postgres-connection.js";

export type NonEmptyStoredRetentionClasses = readonly [StoredRetentionClass, ...StoredRetentionClass[]];

export interface CollectorServerConfig {
  readonly host: string;
  readonly port: number;
  readonly metricsHost: string;
  readonly metricsPort: number;
  readonly requestTimeoutMs: number;
  readonly database: PostgresStorageConfig;
  readonly owners: StorageOwners;
  readonly storedRetentionClasses: NonEmptyStoredRetentionClasses;
  readonly apiKeys: ReadonlyArray<ApiKeyHashEntry>;
}

export interface ConfigFileReader {
  readFile(path: string): string;
}

export type ConfigFileSource = Readonly<Record<string, string>> | ConfigFileReader;

export class ServerConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServerConfigurationError";
  }
}

export type LoadConfigResult =
  | { readonly ok: true; readonly value: CollectorServerConfig }
  | { readonly ok: false; readonly error: ServerConfigurationError };

interface IntegerEnvSpec {
  readonly key: string;
  readonly min: number;
  readonly max: number;
  readonly fallback: number;
}

interface OwnerRoleSpec {
  readonly key: string;
  readonly label: string;
}

interface KeysFileInput {
  readonly filePath: string;
  readonly files: ConfigFileSource | undefined;
}

interface RawAppEntry {
  readonly application: string;
  readonly rawValue: unknown;
}

type EnvMap = Readonly<Record<string, string | undefined>>;

const DEFAULT_HOST = "0.0.0.0";
const OWNER_NAME_MAX = 128;
const POSITIVE_INTEGER = /^[0-9]+$/;

const PORT_SPEC: IntegerEnvSpec = {
  key: "COLLECTOR_PORT",
  min: 0,
  max: 65_535,
  fallback: 8080,
};

const METRICS_PORT_SPEC: IntegerEnvSpec = {
  key: "COLLECTOR_METRICS_PORT",
  min: 0,
  max: 65_535,
  fallback: 9090,
};

const REQUEST_TIMEOUT_SPEC: IntegerEnvSpec = {
  key: "COLLECTOR_REQUEST_TIMEOUT_MS",
  min: 100,
  max: 60_000,
  fallback: 10_000,
};

const DATA_OWNER_ROLE: OwnerRoleSpec = { key: "COLLECTOR_DATA_OWNER", label: "dataOwner" };
const RETENTION_OWNER_ROLE: OwnerRoleSpec = { key: "COLLECTOR_RETENTION_AUTHORITY", label: "retentionAuthority" };
const KEY_OWNER_ROLE: OwnerRoleSpec = { key: "COLLECTOR_KEY_OWNER", label: "keyOwner" };

function configError(message: string): ServerConfigurationError {
  return new ServerConfigurationError(message);
}

function isTrimmedNonEmpty(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0) return false;
  if (value.trim() !== value) return false;
  return !value.includes("\0");
}

function parseHostEnv(env: EnvMap, key: string): string {
  const raw = env[key];
  if (raw === undefined) return DEFAULT_HOST;
  if (!isTrimmedNonEmpty(raw)) {
    throw configError(`${key} must be a non-empty host string`);
  }
  return raw;
}

function assertDistinctPorts(port: number, metricsPort: number): void {
  if (port !== 0 && port === metricsPort) {
    throw configError("COLLECTOR_METRICS_PORT must differ from COLLECTOR_PORT");
  }
}

function isIntegerInRange(value: unknown, spec: IntegerEnvSpec): value is number {
  if (typeof value !== "number") return false;
  if (!Number.isSafeInteger(value)) return false;
  if (value < spec.min) return false;
  return value <= spec.max;
}

function parseIntegerEnv(env: EnvMap, spec: IntegerEnvSpec): number {
  const raw = env[spec.key];
  if (raw === undefined) return spec.fallback;
  const message = `${spec.key} must be an integer between ${spec.min} and ${spec.max}`;
  if (!POSITIVE_INTEGER.test(raw)) throw configError(message);
  const value = Number(raw);
  if (!isIntegerInRange(value, spec)) throw configError(message);
  return value;
}

function isValidOwnerName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.trim().length === 0) return false;
  if (value.length > OWNER_NAME_MAX) return false;
  return !value.includes("\0");
}

function requireOwnerRole(env: EnvMap, role: OwnerRoleSpec): string {
  const value = env[role.key];
  if (!isValidOwnerName(value)) {
    throw configError(`storage owner role ${role.label} (${role.key}) must be named`);
  }
  return value;
}

function parseOwners(env: EnvMap): StorageOwners {
  return {
    dataOwner: requireOwnerRole(env, DATA_OWNER_ROLE),
    retentionAuthority: requireOwnerRole(env, RETENTION_OWNER_ROLE),
    keyOwner: requireOwnerRole(env, KEY_OWNER_ROLE),
  };
}

function parseRetentionPart(part: unknown): StoredRetentionClass {
  const trimmed = typeof part === "string" ? part.trim() : "";
  if (trimmed.length === 0) {
    throw configError("COLLECTOR_STORED_RETENTION_CLASSES must name at least one storable retention class");
  }
  if (!isStoredRetentionClass(trimmed)) {
    throw configError("COLLECTOR_STORED_RETENTION_CLASSES may name only storable retention classes");
  }
  return trimmed;
}

function parseStoredRetentionClasses(env: EnvMap): NonEmptyStoredRetentionClasses {
  const raw = env["COLLECTOR_STORED_RETENTION_CLASSES"];
  if (raw === undefined) return ["operational_short"];
  const unique = Array.from(new Set(raw.split(",").map(parseRetentionPart)));
  const [first, ...rest] = unique;
  if (first === undefined) {
    throw configError("COLLECTOR_STORED_RETENTION_CLASSES must name at least one storable retention class");
  }
  return [first, ...rest];
}

function readFromDisk(input: KeysFileInput): string {
  try {
    return readFileSync(input.filePath, "utf8");
  } catch {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
}

function readFromReader(reader: ConfigFileReader, input: KeysFileInput): string {
  try {
    return reader.readFile(input.filePath);
  } catch {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
}

function readFromRecord(record: Readonly<Record<string, string>>, input: KeysFileInput): string {
  if (!Object.hasOwn(record, input.filePath)) {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
  const content = record[input.filePath];
  if (typeof content !== "string") {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
  return content;
}

function readKeysFileText(input: KeysFileInput): string {
  if (input.files === undefined) return readFromDisk(input);
  if (typeof (input.files as ConfigFileReader).readFile === "function") {
    return readFromReader(input.files as ConfigFileReader, input);
  }
  return readFromRecord(input.files as Readonly<Record<string, string>>, input);
}

function extractHashesForApplication(rawValue: unknown): ReadonlyArray<string> {
  if (typeof rawValue === "string") return [rawValue];
  if (!Array.isArray(rawValue) || rawValue.length === 0) {
    throw configError("each application in keys.json must map to a SHA-256 hex digest or non-empty array of digests");
  }
  return Array.from(rawValue).map((item) => {
    if (typeof item !== "string") {
      throw configError("each API key hash in keys.json must be a 64-character hex SHA-256 digest");
    }
    return item;
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object") return false;
  if (value === null) return false;
  return !Array.isArray(value);
}

function parseJsonObject(rawText: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText) as unknown;
  } catch {
    throw configError("keys.json is not valid JSON");
  }
  if (!isPlainObject(parsed)) {
    throw configError("keys.json must be a JSON object mapping application names to SHA-256 hex digests");
  }
  return parsed;
}

function normalizeUniqueHash(hash: unknown, seenHashes: Set<string>): string {
  if (!isValidSha256Hex(hash)) {
    throw configError("keys.json contains an invalid SHA-256 hex digest");
  }
  const normalized = hash.toLowerCase();
  if (seenHashes.has(normalized)) {
    throw configError("keys.json contains a duplicate SHA-256 digest");
  }
  seenHashes.add(normalized);
  return normalized;
}

function entriesForApplication(
  entry: RawAppEntry,
  seenHashes: Set<string>,
): ReadonlyArray<ApiKeyHashEntry> {
  if (!isValidApplicationName(entry.application)) {
    throw configError("keys.json contains an invalid application name");
  }
  return extractHashesForApplication(entry.rawValue).map((hash) => ({
    application: entry.application,
    sha256Hex: normalizeUniqueHash(hash, seenHashes),
  }));
}

function parseKeysJson(rawText: string): ReadonlyArray<ApiKeyHashEntry> {
  const record = parseJsonObject(rawText);
  const apps = Object.keys(record);
  if (apps.length === 0) {
    throw configError("keys.json must configure at least one application key");
  }
  const seenHashes = new Set<string>();
  return apps.flatMap((application) =>
    entriesForApplication({ application, rawValue: record[application] }, seenHashes),
  );
}

function parseApiKeys(env: EnvMap, files?: ConfigFileSource): ReadonlyArray<ApiKeyHashEntry> {
  const filePath = env["COLLECTOR_API_KEYS_FILE"];
  if (!isTrimmedNonEmpty(filePath)) {
    throw configError("COLLECTOR_API_KEYS_FILE is required");
  }
  return parseKeysJson(readKeysFileText({ filePath, files }));
}

export function loadConfig(env: EnvMap, files?: ConfigFileSource): LoadConfigResult {
  try {
    const dbResult = loadDatabaseConfig(env);
    if (!dbResult.ok) {
      return { ok: false, error: configError(dbResult.error.message) };
    }
    const port = parseIntegerEnv(env, PORT_SPEC);
    const metricsPort = parseIntegerEnv(env, METRICS_PORT_SPEC);
    assertDistinctPorts(port, metricsPort);
    return {
      ok: true,
      value: {
        host: parseHostEnv(env, "COLLECTOR_HOST"),
        port,
        metricsHost: parseHostEnv(env, "COLLECTOR_METRICS_HOST"),
        metricsPort,
        requestTimeoutMs: parseIntegerEnv(env, REQUEST_TIMEOUT_SPEC),
        database: dbResult.value,
        owners: parseOwners(env),
        storedRetentionClasses: parseStoredRetentionClasses(env),
        apiKeys: parseApiKeys(env, files),
      },
    };
  } catch (error) {
    const configErr =
      error instanceof ServerConfigurationError ? error : configError("invalid server configuration");
    return { ok: false, error: configErr };
  }
}
