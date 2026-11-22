// The deployable collector service (design D1). Slice 1 ships its storage:
// PostgreSQL behind the collector's port, and the migration that creates it.

export { createPostgresStorage } from "./postgres-storage.js";
export type { PostgresStorage, PostgresStorageConfig } from "./postgres-storage.js";
export { migrate } from "./migrate.js";
export type { MigrationClient, MigrationOptions } from "./migrate.js";
