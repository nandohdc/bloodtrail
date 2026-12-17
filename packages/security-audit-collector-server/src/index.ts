// The deployable collector service (design D1). Slice 1 ships its storage:
// PostgreSQL behind the collector's port, IAM/TLS database connections, and
// the migration that creates the schema.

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
