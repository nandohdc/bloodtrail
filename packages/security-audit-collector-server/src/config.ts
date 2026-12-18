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

type EnvMap = Readonly<Record<string, string | undefined>>;

const DEFAULT_HOST = "0.0.0.0";
const DEFAULT_PORT = 8080;
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const MIN_REQUEST_TIMEOUT_MS = 100;
const MAX_REQUEST_TIMEOUT_MS = 60_000;
const POSITIVE_INTEGER = /^[0-9]+$/;

function configError(message: string): ServerConfigurationError {
  return new ServerConfigurationError(message);
}

function isNonEmptyHost(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value && !value.includes("\0");
}

function parseHost(env: EnvMap): string {
  const raw = env["COLLECTOR_HOST"];
  if (raw === undefined) return DEFAULT_HOST;
  if (!isNonEmptyHost(raw)) {
    throw configError("COLLECTOR_HOST must be a non-empty host string");
  }
  return raw;
}

function parseIntegerEnv(
  env: EnvMap,
  key: string,
  min: number,
  max: number,
  fallback: number,
): number {
  const raw = env[key];
  if (raw === undefined) return fallback;
  if (!POSITIVE_INTEGER.test(raw)) {
    throw configError(`${key} must be an integer between ${min} and ${max}`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw configError(`${key} must be an integer between ${min} and ${max}`);
  }
  return value;
}

const OWNER_NAME_MAX = 128;

function requireOwnerRole(env: EnvMap, key: string, roleLabel: string): string {
  const value = env[key];
  if (typeof value !== "string" || value.trim().length === 0 || value.length > OWNER_NAME_MAX || value.includes("\0")) {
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

function parseStoredRetentionClasses(env: EnvMap): NonEmptyStoredRetentionClasses {
  const raw = env["COLLECTOR_STORED_RETENTION_CLASSES"];
  if (raw === undefined) {
    return ["operational_short"];
  }
  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length === 0 || parts.some((part) => part.length === 0)) {
    throw configError("COLLECTOR_STORED_RETENTION_CLASSES must name at least one storable retention class");
  }
  const classes: StoredRetentionClass[] = [];
  const seen = new Set<StoredRetentionClass>();
  for (const part of parts) {
    if (!isStoredRetentionClass(part)) {
      throw configError("COLLECTOR_STORED_RETENTION_CLASSES may name only storable retention classes");
    }
    if (!seen.has(part)) {
      seen.add(part);
      classes.push(part);
    }
  }
  const first = classes[0];
  if (first === undefined) {
    throw configError("COLLECTOR_STORED_RETENTION_CLASSES must name at least one storable retention class");
  }
  return [first, ...classes.slice(1)];
}

function readKeysFileText(path: string, files?: ConfigFileSource): string {
  if (files === undefined) {
    try {
      return readFileSync(path, "utf8");
    } catch {
      throw configError("COLLECTOR_API_KEYS_FILE could not be read");
    }
  }
  if (typeof (files as ConfigFileReader).readFile === "function") {
    try {
      return (files as ConfigFileReader).readFile(path);
    } catch {
      throw configError("COLLECTOR_API_KEYS_FILE could not be read");
    }
  }
  const record = files as Readonly<Record<string, string>>;
  if (!Object.hasOwn(record, path)) {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
  const content = record[path];
  if (typeof content !== "string") {
    throw configError("COLLECTOR_API_KEYS_FILE could not be read");
  }
  return content;
}

function extractHashesForApplication(rawValue: unknown): ReadonlyArray<string> {
  if (typeof rawValue === "string") return [rawValue];
  if (!Array.isArray(rawValue) || rawValue.length === 0) {
    throw configError("each application in keys.json must map to a SHA-256 hex digest or non-empty array of digests");
  }
  const values: string[] = [];
  for (const item of Array.from(rawValue)) {
    if (typeof item !== "string") {
      throw configError("each API key hash in keys.json must be a 64-character hex SHA-256 digest");
    }
    values.push(item);
  }
  return values;
}

function parseKeysJson(rawText: string): ReadonlyArray<ApiKeyHashEntry> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText) as unknown;
  } catch {
    throw configError("keys.json is not valid JSON");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw configError("keys.json must be a JSON object mapping application names to SHA-256 hex digests");
  }
  const record = parsed as Record<string, unknown>;
  const apps = Object.keys(record);
  if (apps.length === 0) {
    throw configError("keys.json must configure at least one application key");
  }
  const entries: ApiKeyHashEntry[] = [];
  const seenHashes = new Set<string>();
  for (const application of apps) {
    if (!isValidApplicationName(application)) {
      throw configError("keys.json contains an invalid application name");
    }
    for (const hash of extractHashesForApplication(record[application])) {
      if (!isValidSha256Hex(hash)) {
        throw configError("keys.json contains an invalid SHA-256 hex digest");
      }
      const normalized = hash.toLowerCase();
      if (seenHashes.has(normalized)) {
        throw configError("keys.json contains a duplicate SHA-256 digest");
      }
      seenHashes.add(normalized);
      entries.push({ application, sha256Hex: normalized });
    }
  }
  return entries;
}

function parseApiKeys(env: EnvMap, files?: ConfigFileSource): ReadonlyArray<ApiKeyHashEntry> {
  const path = env["COLLECTOR_API_KEYS_FILE"];
  if (!isNonEmptyHost(path)) {
    throw configError("COLLECTOR_API_KEYS_FILE is required");
  }
  const text = readKeysFileText(path, files);
  return parseKeysJson(text);
}

export function loadConfig(env: EnvMap, files?: ConfigFileSource): LoadConfigResult {
  try {
    const dbResult = loadDatabaseConfig(env);
    if (!dbResult.ok) {
      return { ok: false, error: configError(dbResult.error.message) };
    }
    const host = parseHost(env);
    const port = parseIntegerEnv(env, "COLLECTOR_PORT", 0, 65_535, DEFAULT_PORT);
    const requestTimeoutMs = parseIntegerEnv(
      env,
      "COLLECTOR_REQUEST_TIMEOUT_MS",
      MIN_REQUEST_TIMEOUT_MS,
      MAX_REQUEST_TIMEOUT_MS,
      DEFAULT_REQUEST_TIMEOUT_MS,
    );
    const owners = parseOwners(env);
    const storedRetentionClasses = parseStoredRetentionClasses(env);
    const apiKeys = parseApiKeys(env, files);
    return {
      ok: true,
      value: {
        host,
        port,
        requestTimeoutMs,
        database: dbResult.value,
        owners,
        storedRetentionClasses,
        apiKeys,
      },
    };
  } catch (error) {
    const configErr =
      error instanceof ServerConfigurationError ? error : configError("invalid server configuration");
    return { ok: false, error: configErr };
  }
}
