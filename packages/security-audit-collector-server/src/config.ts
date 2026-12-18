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

const REQUEST_TIMEOUT_SPEC: IntegerEnvSpec = {
  key: "COLLECTOR_REQUEST_TIMEOUT_MS",
  min: 100,
  max: 60_000,
  fallback: 10_000,
};

function configError(message: string): ServerConfigurationError {
  return new ServerConfigurationError(message);
}

function isTrimmedNonEmpty(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0) return false;
  if (value.trim() !== value) return false;
  return !value.includes("\0");
}

function parseHost(env: EnvMap): string {
  const raw = env["COLLECTOR_HOST"];
  if (raw === undefined) return DEFAULT_HOST;
  if (!isTrimmedNonEmpty(raw)) {
    throw configError("COLLECTOR_HOST must be a non-empty host string");
  }
  return raw;
}

function assertIntegerInRange(value: number, spec: IntegerEnvSpec): number {
  const message = `${spec.key} must be an integer between ${spec.min} and ${spec.max}`;
  if (!Number.isSafeInteger(value)) throw configError(message);
  if (value < spec.min) throw configError(message);
  if (value > spec.max) throw configError(message);
  return value;
}

function parseIntegerEnv(env: EnvMap, spec: IntegerEnvSpec): number {
  const raw = env[spec.key];
  if (raw === undefined) return spec.fallback;
  if (!POSITIVE_INTEGER.test(raw)) {
    throw configError(`${spec.key} must be an integer between ${spec.min} and ${spec.max}`);
  }
  return assertIntegerInRange(Number(raw), spec);
}

function isValidOwnerName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.trim().length === 0) return false;
  if (value.length > OWNER_NAME_MAX) return false;
  return !value.includes("\0");
}

function requireOwnerRole(env: EnvMap, key: string, roleLabel: string): string {
  const value = env[key];
  if (!isValidOwnerName(value)) {
    throw configError(`storage owner role ${roleLabel} (${key}) must be named`);
  }
  return value;
}

function parseOwners(env: EnvMap): StorageOwners {
  return {
    dataOwner: requireOwnerRole(env, "COLLECTOR_DATA_OWNER", "dataOwner"),
    retentionAuthority: requireOwnerRole(env, "COLLECTOR_RETENTION_AUTHORITY", "retentionAuthority"),
    keyOwner: requireOwnerRole(env, "COLLECTOR_KEY_OWNER", "keyOwner"),
  };
}

function parseRetentionPart(part: string): StoredRetentionClass {
  const trimmed = part.trim();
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
  const parsed = raw.split(",").map(parseRetentionPart);
  const unique = Array.from(new Set(parsed));
  const [first, ...rest] = unique;
  if (first === undefined) {
    throw configError("COLLECTOR_STORED_RETENTION_CLASSES must name at least one storable retention class");
  }
  return [first, ...rest];
}

function readFromDisk(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
}

function readFromReader(reader: ConfigFileReader, path: string): string {
  try {
    return reader.readFile(path);
  } catch {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
}

function readFromRecord(record: Readonly<Record<string, string>>, path: string): string {
  if (!Object.hasOwn(record, path)) {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
  const content = record[path];
  if (typeof content !== "string") {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
  return content;
}

function readKeysFileText(path: string, files?: ConfigFileSource): string {
  if (files === undefined) return readFromDisk(path);
  if (typeof (files as ConfigFileReader).readFile === "function") {
    return readFromReader(files as ConfigFileReader, path);
  }
  return readFromRecord(files as Readonly<Record<string, string>>, path);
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

function parseJsonObject(rawText: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText) as unknown;
  } catch {
    throw configError("keys.json is not valid JSON");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw configError("keys.json must be a JSON object mapping application names to SHA-256 hex digests");
  }
  return parsed as Record<string, unknown>;
}

function normalizeUniqueHash(hash: string, seenHashes: Set<string>): string {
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
  application: string,
  rawValue: unknown,
  seenHashes: Set<string>,
): ReadonlyArray<ApiKeyHashEntry> {
  if (!isValidApplicationName(application)) {
    throw configError("keys.json contains an invalid application name");
  }
  return extractHashesForApplication(rawValue).map((hash) => ({
    application,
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
  return apps.flatMap((app) => entriesForApplication(app, record[app], seenHashes));
}

function parseApiKeys(env: EnvMap, files?: ConfigFileSource): ReadonlyArray<ApiKeyHashEntry> {
  const path = env["COLLECTOR_API_KEYS_FILE"];
  if (!isTrimmedNonEmpty(path)) {
    throw configError("COLLECTOR_API_KEYS_FILE is required");
  }
  return parseKeysJson(readKeysFileText(path, files));
}

export function loadConfig(env: EnvMap, files?: ConfigFileSource): LoadConfigResult {
  try {
    const dbResult = loadDatabaseConfig(env);
    if (!dbResult.ok) {
      return { ok: false, error: configError(dbResult.error.message) };
    }
    return {
      ok: true,
      value: {
        host: parseHost(env),
        port: parseIntegerEnv(env, PORT_SPEC),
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
