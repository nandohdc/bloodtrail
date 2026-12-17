# @bloodtrail/security-audit-collector-server

The deployable collector service for the live PoC tracked in #973 and governed by the OpenSpec change
`add-collector-live-poc-deployment`. It is private and `UNLICENSED`, and nothing publishes it.

This workspace holds what the collector library deliberately does not: storage on PostgreSQL, and later the HTTP
ingress, the API-key authenticator, the image and the manifests. The library stays dependency-free.

## Storage

`createPostgresStorage(config, dependencies)` returns the collector's storage port over PostgreSQL 17, plus `close()`.
It keeps the embedded SQLite backend's semantics, and one conformance suite runs every port case against both backends.

- A write is `failed` only when PostgreSQL guarantees it had no effect. Anything else after the write was sent,
  including a dropped connection, is `indeterminate`.
- **IAM mode (`mode: "iam"`):** authenticates each new pooled connection with a short-lived IAM token from
  `@aws-sdk/rds-signer`, caps pooled connection lifetime strictly below the token's 15-minute (900-second) validity
  (default `600` seconds), and verifies the server certificate and host name (`verify-full`, TLS 1.2+) against the
  bundled AWS RDS global CA (`certs/rds-global-bundle.pem`).
- **Local mode (`mode: "local"`):** takes a connection string with a static credential and no TLS for the CI container
  and the local PoC only. `loadDatabaseConfig(env)` and `createPostgresStorage(config)` refuse local mode whenever
  `COLLECTOR_ENV=live`, and no database password or connection URL is accepted in any live configuration path.

`migrate(client, { writerRole })` creates `audit_records` and grants the writer role `SELECT` and `INSERT` only,
revoking anything else on every run. The Kubernetes Job runs it once as the migrator role, before the server
starts. On RDS, the owner's one-off bootstrap creates both roles with `rds_iam` first.

## Checks

```bash
npm run validate --prefix packages/security-audit-collector-server
```

The PostgreSQL suites read `COLLECTOR_TEST_PG_URL`, an administrator connection to a throwaway PostgreSQL 17
server. Without it, a local run skips them with a "NOT run" notice. In CI they fail closed.
