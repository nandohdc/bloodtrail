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

interface IntegerBounds {
  readonly min: number;
  readonly max: number;
  readonly fallback: number;
  readonly label: string;
}

type EnvMap = Readonly<Record<string, string | undefined>>;

const DEFAULT_MAX_CONNECTIONS = 4;
const DEFAULT_CONNECTION_TIMEOUT_MS = 5_000;
const DEFAULT_QUERY_TIMEOUT_MS = 5_000;
const DEFAULT_KEEPALIVE_INITIAL_DELAY_MS = 5_000;
const POSITIVE_INTEGER = /^[0-9]+$/;

const PORT_BOUNDS: IntegerBounds = {
  min: 1,
  max: 65_535,
  fallback: 5432,
  label: "COLLECTOR_DB_PORT",
};

const LIFETIME_BOUNDS: IntegerBounds = {
  min: 1,
  max: 899,
  fallback: 600,
  label: "COLLECTOR_DB_MAX_LIFETIME_SECONDS",
};

const VALID_ENVIRONMENTS: ReadonlySet<string> = new Set(["live", "local"]);

const FORBIDDEN_LIVE_ENV_KEYS: ReadonlyArray<string> = [
  "COLLECTOR_DB_URL",
  "COLLECTOR_DB_PASSWORD",
  "PGPASSWORD",
];

const FORBIDDEN_IAM_CONFIG_KEYS: ReadonlyArray<string> = [
  "password",
  "connectionString",
];

const REQUIRED_IAM_FIELDS: ReadonlyArray<readonly [keyof IamPostgresStorageConfig, string]> = [
  ["host", "host"],
  ["database", "database"],
  ["user", "user"],
  ["region", "region"],
];

function configError(message: string): DatabaseConfigurationError {
  return new DatabaseConfigurationError(message);
}

function isNonEmptyValue(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0) return false;
  if (value.trim() !== value) return false;
  return !value.includes("\0");
}

function assertBoundedInteger(value: number, bounds: IntegerBounds): number {
  const message = `${bounds.label} must be an integer between ${bounds.min} and ${bounds.max}`;
  if (!Number.isSafeInteger(value)) throw configError(message);
  if (value < bounds.min) throw configError(message);
  if (value > bounds.max) throw configError(message);
  return value;
}

function parseBoundedInteger(env: EnvMap, bounds: IntegerBounds): number {
  const raw = env[bounds.label];
  if (raw === undefined) return bounds.fallback;
  if (!POSITIVE_INTEGER.test(raw)) {
    throw configError(`${bounds.label} must be an integer between ${bounds.min} and ${bounds.max}`);
  }
  return assertBoundedInteger(Number(raw), bounds);
}

function parseEnvironment(env: EnvMap): CollectorEnvironment {
  const raw = env["COLLECTOR_ENV"];
  if (raw === "live" || raw === "local") return raw;
  throw configError('COLLECTOR_ENV must be "live" or "local"');
}

function parseDatabaseMode(env: EnvMap): DatabaseMode {
  const raw = env["COLLECTOR_DB_MODE"];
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

function assertNoForbiddenLiveEnv(env: EnvMap): void {
  for (const key of FORBIDDEN_LIVE_ENV_KEYS) {
    if (env[key] !== undefined) {
      throw configError(`${key} is forbidden when COLLECTOR_ENV is "live" or COLLECTOR_DB_MODE is "iam"`);
    }
  }
}

function requireEnvField(env: EnvMap, key: string): string {
  const value = env[key];
  if (!isNonEmptyValue(value)) {
    throw configError(`${key} is required for IAM database login`);
  }
  return value;
}

function resolveRegionFromEnv(env: EnvMap): string {
  const region = env["COLLECTOR_AWS_REGION"] ?? env["AWS_REGION"];
  if (!isNonEmptyValue(region)) {
    throw configError("COLLECTOR_AWS_REGION or AWS_REGION is required for IAM database login");
  }
  return region;
}

function loadIamConfig(env: EnvMap, environment: CollectorEnvironment): IamPostgresStorageConfig {
  assertNoForbiddenLiveEnv(env);
  return {
    environment,
    mode: "iam",
    host: requireEnvField(env, "COLLECTOR_DB_HOST"),
    port: parseBoundedInteger(env, PORT_BOUNDS),
    database: requireEnvField(env, "COLLECTOR_DB_NAME"),
    user: requireEnvField(env, "COLLECTOR_DB_USER"),
    region: resolveRegionFromEnv(env),
    maxLifetimeSeconds: parseBoundedInteger(env, LIFETIME_BOUNDS),
  };
}

function loadLocalConfig(env: EnvMap, environment: CollectorEnvironment): LocalPostgresStorageConfig {
  if (environment === "live") {
    throw configError('COLLECTOR_DB_MODE="local" is refused when COLLECTOR_ENV="live"');
  }
  return {
    environment,
    mode: "local",
    connectionString: assertValidPostgresUrl(env["COLLECTOR_DB_URL"]),
  };
}

export function loadDatabaseConfig(env: EnvMap): LoadDatabaseConfigResult {
  try {
    const environment = parseEnvironment(env);
    const mode = parseDatabaseMode(env);
    const value = mode === "local" ? loadLocalConfig(env, environment) : loadIamConfig(env, environment);
    return { ok: true, value };
  } catch (error) {
    const configErr =
      error instanceof DatabaseConfigurationError ? error : configError("invalid database configuration");
    return { ok: false, error: configErr };
  }
}

function assertValidEnvironment(config: PostgresStorageConfig): void {
  if (config.environment === undefined) return;
  if (!VALID_ENVIRONMENTS.has(config.environment)) {
    throw configError('environment must be "live" or "local"');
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

function assertRequiredIamFields(config: IamPostgresStorageConfig): void {
  for (const [field, label] of REQUIRED_IAM_FIELDS) {
    if (!isNonEmptyValue(config[field])) {
      throw configError(`IAM database configuration requires a non-empty ${label}`);
    }
  }
}

function resolveCaPem(config: IamPostgresStorageConfig): string {
  if (config.caPem === undefined) return loadBundledRdsCaPem();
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

function createTokenPasswordProvider(tokenSigner: RdsAuthTokenSigner): () => Promise<string> {
  return async () => {
    const token = await tokenSigner.getAuthToken();
    if (typeof token !== "string" || token.length === 0) {
      throw new Error("RDS IAM signer returned an empty authentication token");
    }
    return token;
  };
}

function buildIamPoolConfig(
  config: IamPostgresStorageConfig,
  common: pg.PoolConfig,
  dependencies?: PostgresStorageDependencies,
): pg.PoolConfig {
  assertNoForbiddenIamKeys(config);
  assertRequiredIamFields(config);
  const port = assertBoundedInteger(config.port, PORT_BOUNDS);
  const maxLifetimeSeconds = assertBoundedInteger(
    config.maxLifetimeSeconds ?? LIFETIME_BOUNDS.fallback,
    LIFETIME_BOUNDS,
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
    password: createTokenPasswordProvider(tokenSigner),
  };
}

function buildCommonPoolConfig(config: PostgresStorageConfig): pg.PoolConfig {
  return {
    max: config.maxConnections ?? DEFAULT_MAX_CONNECTIONS,
    connectionTimeoutMillis: config.connectionTimeoutMillis ?? DEFAULT_CONNECTION_TIMEOUT_MS,
    query_timeout: config.queryTimeoutMillis ?? DEFAULT_QUERY_TIMEOUT_MS,
    keepAlive: true,
    keepAliveInitialDelayMillis: config.keepAliveInitialDelayMillis ?? DEFAULT_KEEPALIVE_INITIAL_DELAY_MS,
  };
}

export function buildPoolConfig(
  config: PostgresStorageConfig,
  dependencies?: PostgresStorageDependencies,
): pg.PoolConfig {
  assertValidEnvironment(config);
  const common = buildCommonPoolConfig(config);
  if (config.mode === "local") {
    if (config.environment === "live") {
      throw configError('local database mode is refused when environment is "live"');
    }
    return { ...common, connectionString: assertValidPostgresUrl(config.connectionString) };
  }
  if (config.mode !== "iam") {
    throw configError('database mode must be "iam" or "local"');
  }
  return buildIamPoolConfig(config, common, dependencies);
}
