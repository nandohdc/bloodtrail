// PostgreSQL connection configuration and pool builder (design D5, D13).
//
// Two explicit modes exist:
// - `iam`: authenticates each new pooled connection with a short-lived RDS IAM
//   token from `@aws-sdk/rds-signer`, caps connection lifetime strictly below
//   the token's 15-minute (900-second) validity, and enforces `verify-full` TLS
//   against the bundled RDS global CA bundle.
// - `local`: accepts a static connection string without TLS for the CI
//   container and the local PoC only. Refused whenever `COLLECTOR_ENV=live`.

import { URL } from "node:url";

import { Signer } from "@aws-sdk/rds-signer";
import type pg from "pg";

import { isValidCaPem, loadBundledRdsCaPem } from "./rds-ca.js";

export type CollectorEnvironment = "local" | "live";
export type DatabaseMode = "iam" | "local";

export interface RdsAuthTokenSigner {
  getAuthToken(): Promise<string>;
}

export interface PostgresStorageDependencies {
  readonly signer?: RdsAuthTokenSigner;
}

interface PostgresStorageCommonConfig {
  readonly environment?: CollectorEnvironment;
  readonly supportedVersions?: ReadonlyArray<string>;
  readonly maxConnections?: number;
  readonly connectionTimeoutMillis?: number;
  readonly queryTimeoutMillis?: number;
  readonly keepAliveInitialDelayMillis?: number;
}

export interface LocalPostgresStorageConfig extends PostgresStorageCommonConfig {
  readonly mode: "local";
  readonly connectionString: string;
}

export interface IamPostgresStorageConfig extends PostgresStorageCommonConfig {
  readonly mode: "iam";
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly user: string;
  readonly region: string;
  // Capped strictly below the RDS IAM token's 15-minute (900s) validity.
  readonly maxLifetimeSeconds?: number;
  // Test-only CA override; refused when `environment` is `"live"`.
  readonly caPem?: string;
}

export type PostgresStorageConfig = LocalPostgresStorageConfig | IamPostgresStorageConfig;

export class DatabaseConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigurationError";
  }
}

export type LoadDatabaseConfigResult =
  | { readonly ok: true; readonly value: PostgresStorageConfig }
  | { readonly ok: false; readonly error: DatabaseConfigurationError };

const DEFAULT_MAX_CONNECTIONS = 4;
const DEFAULT_CONNECTION_TIMEOUT_MS = 5_000;
const DEFAULT_QUERY_TIMEOUT_MS = 5_000;
const DEFAULT_KEEPALIVE_INITIAL_DELAY_MS = 5_000;
const DEFAULT_PG_PORT = 5432;
const DEFAULT_IAM_MAX_LIFETIME_SECONDS = 600;
const IAM_TOKEN_VALIDITY_SECONDS = 900;
const POSITIVE_INTEGER = /^[0-9]+$/;

const FORBIDDEN_LIVE_ENV_KEYS: ReadonlyArray<string> = [
  "COLLECTOR_DB_URL",
  "COLLECTOR_DB_PASSWORD",
  "PGPASSWORD",
];

const FORBIDDEN_IAM_CONFIG_KEYS: ReadonlyArray<string> = [
  "password",
  "connectionString",
];

function configError(message: string): DatabaseConfigurationError {
  return new DatabaseConfigurationError(message);
}

function isNonEmptyValue(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.trim() === value && !value.includes("\0");
}

function parseIntegerInRange(raw: string | undefined, fallback: number, min: number, max: number, label: string): number {
  if (raw === undefined) return fallback;
  if (!POSITIVE_INTEGER.test(raw)) {
    throw configError(`${label} must be an integer between ${min} and ${max}`);
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw configError(`${label} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}

function assertIntegerInRange(value: number, min: number, max: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw configError(`${label} must be an integer between ${min} and ${max}`);
  }
  return value;
}

function parseEnvironment(raw: string | undefined): CollectorEnvironment {
  if (raw === "live" || raw === "local") return raw;
  throw configError('COLLECTOR_ENV must be "live" or "local"');
}

function parseDatabaseMode(raw: string | undefined): DatabaseMode {
  if (raw === undefined || raw === "iam") return "iam";
  if (raw === "local") return "local";
  throw configError('COLLECTOR_DB_MODE must be "iam" or "local"');
}

function assertValidPostgresUrl(value: unknown): string {
  if (!isNonEmptyValue(value)) {
    throw configError("local database mode requires a non-empty postgres connection URL");
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw configError("local database connection URL is malformed");
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw configError("local database connection URL must use postgres: or postgresql:");
  }
  return value;
}

function assertNoForbiddenLiveEnv(env: Readonly<Record<string, string | undefined>>): void {
  for (const key of FORBIDDEN_LIVE_ENV_KEYS) {
    if (env[key] !== undefined) {
      throw configError(`${key} is forbidden when COLLECTOR_ENV is "live" or COLLECTOR_DB_MODE is "iam"`);
    }
  }
}

function requireEnvField(env: Readonly<Record<string, string | undefined>>, key: string): string {
  const value = env[key];
  if (!isNonEmptyValue(value)) {
    throw configError(`${key} is required for IAM database login`);
  }
  return value;
}

function loadIamConfig(
  env: Readonly<Record<string, string | undefined>>,
  environment: CollectorEnvironment,
): IamPostgresStorageConfig {
  assertNoForbiddenLiveEnv(env);
  const host = requireEnvField(env, "COLLECTOR_DB_HOST");
  const port = parseIntegerInRange(env["COLLECTOR_DB_PORT"], DEFAULT_PG_PORT, 1, 65_535, "COLLECTOR_DB_PORT");
  const database = requireEnvField(env, "COLLECTOR_DB_NAME");
  const user = requireEnvField(env, "COLLECTOR_DB_USER");
  const region = env["COLLECTOR_AWS_REGION"] ?? env["AWS_REGION"];
  if (!isNonEmptyValue(region)) {
    throw configError("COLLECTOR_AWS_REGION or AWS_REGION is required for IAM database login");
  }
  const maxLifetimeSeconds = parseIntegerInRange(
    env["COLLECTOR_DB_MAX_LIFETIME_SECONDS"],
    DEFAULT_IAM_MAX_LIFETIME_SECONDS,
    1,
    IAM_TOKEN_VALIDITY_SECONDS - 1,
    "COLLECTOR_DB_MAX_LIFETIME_SECONDS",
  );
  return { environment, mode: "iam", host, port, database, user, region, maxLifetimeSeconds };
}

export function loadDatabaseConfig(env: Readonly<Record<string, string | undefined>>): LoadDatabaseConfigResult {
  try {
    const environment = parseEnvironment(env["COLLECTOR_ENV"]);
    const mode = parseDatabaseMode(env["COLLECTOR_DB_MODE"]);
    if (mode === "local") {
      if (environment === "live") {
        throw configError('COLLECTOR_DB_MODE="local" is refused when COLLECTOR_ENV="live"');
      }
      const connectionString = assertValidPostgresUrl(env["COLLECTOR_DB_URL"]);
      return { ok: true, value: { environment, mode: "local", connectionString } };
    }
    return { ok: true, value: loadIamConfig(env, environment) };
  } catch (error) {
    const configErr =
      error instanceof DatabaseConfigurationError ? error : configError("invalid database configuration");
    return { ok: false, error: configErr };
  }
}

function assertNoForbiddenIamKeys(config: IamPostgresStorageConfig): void {
  const record = config as unknown as Record<string, unknown>;
  for (const key of FORBIDDEN_IAM_CONFIG_KEYS) {
    if (record[key] !== undefined) {
      throw configError(`IAM database configuration must not include "${key}"`);
    }
  }
}

function resolveCaPem(config: IamPostgresStorageConfig): string {
  if (config.caPem === undefined) {
    return loadBundledRdsCaPem();
  }
  if (config.environment === "live") {
    throw configError('custom caPem is refused when environment is "live"; the bundled RDS CA is required');
  }
  if (!isValidCaPem(config.caPem)) {
    throw configError("caPem must be a non-empty PEM certificate bundle");
  }
  return config.caPem;
}

function resolveSigner(config: IamPostgresStorageConfig, dependencies?: PostgresStorageDependencies): RdsAuthTokenSigner {
  if (dependencies?.signer !== undefined) return dependencies.signer;
  return new Signer({
    hostname: config.host,
    port: config.port,
    username: config.user,
    region: config.region,
  });
}

function buildIamPoolConfig(
  config: IamPostgresStorageConfig,
  common: pg.PoolConfig,
  dependencies?: PostgresStorageDependencies,
): pg.PoolConfig {
  assertNoForbiddenIamKeys(config);
  if (!isNonEmptyValue(config.host)) throw configError("IAM database configuration requires a non-empty host");
  if (!isNonEmptyValue(config.database)) throw configError("IAM database configuration requires a non-empty database");
  if (!isNonEmptyValue(config.user)) throw configError("IAM database configuration requires a non-empty user");
  if (!isNonEmptyValue(config.region)) throw configError("IAM database configuration requires a non-empty region");
  const port = assertIntegerInRange(config.port, 1, 65_535, "port");
  const maxLifetimeSeconds = assertIntegerInRange(
    config.maxLifetimeSeconds ?? DEFAULT_IAM_MAX_LIFETIME_SECONDS,
    1,
    IAM_TOKEN_VALIDITY_SECONDS - 1,
    "maxLifetimeSeconds",
  );
  const ca = resolveCaPem(config);
  const tokenSigner = resolveSigner(config, dependencies);

  return {
    ...common,
    host: config.host,
    port,
    database: config.database,
    user: config.user,
    maxLifetimeSeconds,
    sslnegotiation: "postgres",
    ssl: {
      rejectUnauthorized: true,
      ca,
      minVersion: "TLSv1.2",
    },
    password: async () => {
      const token = await tokenSigner.getAuthToken();
      if (typeof token !== "string" || token.length === 0) {
        throw new Error("RDS IAM signer returned an empty authentication token");
      }
      return token;
    },
  };
}

function assertValidEnvironment(environment: CollectorEnvironment | undefined): void {
  if (environment !== undefined && environment !== "live" && environment !== "local") {
    throw configError('environment must be "live" or "local"');
  }
}

export function buildPoolConfig(
  config: PostgresStorageConfig,
  dependencies?: PostgresStorageDependencies,
): pg.PoolConfig {
  assertValidEnvironment(config.environment);
  const common: pg.PoolConfig = {
    max: config.maxConnections ?? DEFAULT_MAX_CONNECTIONS,
    connectionTimeoutMillis: config.connectionTimeoutMillis ?? DEFAULT_CONNECTION_TIMEOUT_MS,
    query_timeout: config.queryTimeoutMillis ?? DEFAULT_QUERY_TIMEOUT_MS,
    keepAlive: true,
    keepAliveInitialDelayMillis: config.keepAliveInitialDelayMillis ?? DEFAULT_KEEPALIVE_INITIAL_DELAY_MS,
  };
  if (config.mode === "local") {
    if (config.environment === "live") {
      throw configError('local database mode is refused when environment is "live"');
    }
    const connectionString = assertValidPostgresUrl(config.connectionString);
    return { ...common, connectionString };
  }
  if (config.mode !== "iam") {
    throw configError('database mode must be "iam" or "local"');
  }
  return buildIamPoolConfig(config, common, dependencies);
}
