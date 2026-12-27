// The deployable collector service (design D1): PostgreSQL storage with IAM/TLS
// connections, schema migration, API-key authentication, configuration loading,
// and the HTTP ingress endpoint.

export { createPostgresStorage } from "./postgres-storage.js";
export type {
  CollectorEnvironment,
  DatabaseMode,
  IamPostgresStorageConfig,
  LocalPostgresStorageConfig,
  PostgresStorage,
  PostgresStorageConfig,
  PostgresStorageDependencies,
  RdsAuthTokenSigner,
} from "./postgres-storage.js";
export { DatabaseConfigurationError, loadDatabaseConfig } from "./postgres-connection.js";
export type { LoadDatabaseConfigResult } from "./postgres-connection.js";
export { migrate } from "./migrate.js";
export type { MigrationClient, MigrationOptions } from "./migrate.js";
export { createApiKeyAuthenticator } from "./api-key-authenticator.js";
export type { ApiKeyHashEntry } from "./api-key-authenticator.js";
export { ServerConfigurationError, loadConfig } from "./config.js";
export type {
  CollectorServerConfig,
  ConfigFileReader,
  ConfigFileSource,
  LoadConfigResult,
  NonEmptyStoredRetentionClasses,
} from "./config.js";
export { startCollectorServer } from "./http-server.js";
export type {
  CollectorServerAddress,
  CollectorServerDependencies,
  CollectorServerHandle,
} from "./http-server.js";
export { PROMETHEUS_CONTENT_TYPE, formatPrometheusMetrics } from "./prometheus-metrics.js";
export { formatRequestLogLine } from "./request-log.js";
export type { RequestLogEntry, SerializedRequestLog } from "./request-log.js";
