# @bloodtrail/security-audit-collector-server

The deployable collector service for the local PoC and live PoC tracked in #973 and governed by the OpenSpec change
`add-collector-live-poc-deployment`. It is private and `UNLICENSED`, and nothing publishes it.

This workspace holds what the collector library deliberately does not: the plain `node:http` ingress endpoint, the
per-application API-key authenticator, PostgreSQL 17 storage with IAM login and client-verified TLS, and the schema
migration. The collector library (`@bloodtrail/security-audit-collector`) stays dependency-free, and this workspace's
third-party runtime dependencies are capped at `pg` and `@aws-sdk/rds-signer`.

## Endpoints

- **`POST /v1/events`** — accepts one contract 2.1.0 security audit event as JSON. Requires an
  `Authorization: ApiKey <key>` header. Passes the credential and the raw request byte stream directly to
  `CollectorIngress.submit()`, so authentication runs before any body byte is read and bodies larger than
  `65,536` bytes (`event_max_bytes`) are rejected without buffering past the cap. On early `401` or `413`
  rejections the server pauses the stream and replies with `Connection: close` without draining unread body
  bytes; clients that keep writing multi-megabyte bodies over TCP may observe a socket reset (`EPIPE` /
  `ECONNRESET`) before reading the error reply (the Node SDK delivery handoff rejects events over `65,536`
  bytes client-side before sending).
- **`GET /healthz`** — liveness check only. Responds `200` with `{"status":"ok"}` and `Cache-Control: no-store`.
  Discloses no configuration, owner names, credentials, counts, or stored data.
- Any other path on the ingress port (including `/metrics`) returns `404` (`{"error":"not_found"}`). Any other HTTP
  method on `/v1/events` or `/healthz` returns `405` (`{"error":"method_not_allowed"}`) with an `Allow` header.
- **`GET /metrics` (separate metrics port)** — served exclusively on `COLLECTOR_METRICS_HOST:COLLECTOR_METRICS_PORT`
  (default `0.0.0.0:9090`, required to differ from `COLLECTOR_PORT` when non-zero). Exposes the collector's 15
  bounded `IngressMetrics` counters in label-free Prometheus text exposition format 0.0.4
  (`text/plain; version=0.0.4; charset=utf-8`, `Cache-Control: no-store`). The load-balanced Kubernetes `Service` does
  not expose this port; in-cluster scrapers reach it through a separate cluster-internal `Service`. Any other path on
  the metrics port returns `404` (`{"error":"not_found"}`), and any non-`GET` method on `/metrics` returns `405`
  (`{"error":"method_not_allowed"}`) with `Allow: GET`.

## HTTP Statuses and Node SDK Acknowledgment Protocol

Responses follow `@bloodtrail/security-audit-sdk-node`'s response classifier (`http-response-classification.ts`) and
never echo payload fields, API keys, sender identities, or tenant identifiers:

| Ingress outcome | HTTP status | Response body | Node SDK classification |
|---|---|---|---|
| `persisted` (new record stored) | `201` | `{"acknowledgments":[{"event_id":"<event.id>","outcome":"accepted"}]}` | `acknowledged` |
| `duplicate` (already stored, acknowledged `persisted`) | `200` | `{"acknowledgments":[{"event_id":"<event.id>","outcome":"accepted"}]}` | `acknowledged` |
| Authentication missing, malformed, or unknown | `401` | `{"error":{"code":"COLLECTOR_AUTH_*","category":"authentication","path":"/credentials"}}` | `non_retryable` (`http_permanent`) |
| Body exceeds `65,536` bytes | `413` | `{"error":{"code":"COLLECTOR_SIZE_EXCEEDED","category":"size","path":"/"}}` | `non_retryable` (`http_permanent`) |
| Malformed JSON or invalid UTF-8 body | `400` | `{"error":{"code":"COLLECTOR_PARSE_INVALID","category":"parse","path":"/"}}` | `non_retryable` (`http_permanent`) |
| Schema validation failure | `422` | `{"error":{"code":"COLLECTOR_SCHEMA_INVALID","category":"validation","path":"<schemaPath>"}}` | `non_retryable` (`http_permanent`) |
| Unsupported schema version | `422` | `{"error":{"code":"COLLECTOR_VERSION_UNSUPPORTED","category":"version","path":"/schema/version"}}` | `non_retryable` (`http_permanent`) |
| Retention class declined | `422` | `{"error":{"code":"COLLECTOR_RETENTION_CLASS_DECLINED","category":"storage","path":"/data/retention_class"}}` | `non_retryable` (`http_permanent`) |
| Storage tenant scope unresolved | `422` | `{"error":{"code":"COLLECTOR_STORAGE_SCOPE_UNRESOLVED","category":"storage","path":"/tenant"}}` | `non_retryable` (`http_permanent`) |
| Event identity conflict (same `event.id`, different content) | `409` | `{"error":{"code":"COLLECTOR_STORAGE_CONFLICT","category":"storage","path":"/event/id"}}` | `non_retryable` (`http_permanent`) |
| Deduplication capacity (unreachable when storage is enabled) | `429` | `{"error":{"code":"COLLECTOR_DEDUPLICATION_CAPACITY","category":"deduplication","path":"/event/id"}}` | `retryable` (`http_retryable`) |
| Storage write failed or indeterminate | `503` | `{"error":{"code":"COLLECTOR_STORAGE_WRITE_*","category":"storage","path":"/"}}` | `retryable` (`http_retryable`) |
| Request or header read timeout (`COLLECTOR_REQUEST_TIMEOUT_MS`) | `408` | Empty body (`Connection: close`, socket destroyed) | `retryable` (`http_retryable`) |
| Request headers exceed Node's header size cap (`HPE_HEADER_OVERFLOW`) | `431` | Empty body (`Connection: close`, socket destroyed) | `non_retryable` (`http_permanent`) |
| Malformed HTTP frame or missing/duplicate HTTP/1.1 `Host` header | `400` | Empty body (parse error) or `{"error":"bad_request"}` (`Host` check) | `non_retryable` (`http_permanent`) |
| HTTP `CONNECT` tunnel request | `405` | Empty body (`Connection: close`, socket destroyed) | `non_retryable` (`http_permanent`) |
| Unsupported `Expect` header (`checkExpectation`) | `417` | `{"error":"expectation_failed"}` | `non_retryable` (`http_permanent`) |
| Unexpected server error | `500` | `{"error":"internal_error"}` | `retryable` (`http_retryable`) |

## Metrics and Request Logs

- **Prometheus counters (`GET /metrics` on the metrics port):** every `IngressMetrics` counter is exported as a
  label-free `counter` with `# HELP` and `# TYPE` lines (`bloodtrail_collector_accepted_total`,
  `bloodtrail_collector_persisted_total`, `bloodtrail_collector_deduplicated_total`, and one
  `bloodtrail_collector_rejected_*_total` counter per rejection reason). Zero labels are emitted, so no body content,
  API key, sender identity, or tenant can appear in metrics.
- **Per-request JSON log lines:** every received request emits one JSON line containing strictly three keys —
  `{"outcome":"<code_or_outcome>","status":<http_status>,"latency_ms":<non_negative_integer>}\n` — drawn from a closed
  outcome vocabulary (`persisted`, `duplicate`, `COLLECTOR_*`, `healthz`, `metrics`, `not_found`, `method_not_allowed`,
  `request_timeout`, `header_fields_too_large`, `expectation_failed`, `bad_request`, `client_abort`, `internal_error`).
  Requests whose client disconnects after the body was received still log their completed ingress outcome (such as
  `persisted` `201`), while connections aborted by the client mid-headers or mid-body before any HTTP response is sent
  log `{"outcome":"client_abort","status":499,"latency_ms":...}`. No request body, payload field, API key, sender
  identity, tenant, URL path, or error message is logged.

## API Keys and Key Rotation

Senders authenticate with `Authorization: ApiKey <key>`. The server never stores raw API keys: `COLLECTOR_API_KEYS_FILE`
points to a read-only mounted `keys.json` mapping each backend application name to either a single 64-character hex
SHA-256 digest or a non-empty array of SHA-256 hex digests:

```json
{
  "business-app": [
    "<current-key-sha256-hex>",
    "<next-key-sha256-hex>"
  ]
}
```

- The authenticator hashes the presented key with SHA-256 and compares the 32-byte digest with `crypto.timingSafeEqual`
  against every configured entry without short-circuiting.
- A matching entry resolves `senderIdentity` to the application name, never the key or its hash.
- A duplicate hash across entries, an empty key file, an invalid application name, or a non-SHA-256 digest fails startup.
- **Zero-downtime rotation:** `keys.json` is read once at startup. To rotate an application's key:
  1. Add the new key's SHA-256 hex digest to that application's array in the Secret and run `kubectl rollout restart`
     on the collector `Deployment` (two replicas and the `PodDisruptionBudget` keep traffic served during rollout).
  2. Switch the backend application to send the new raw key.
  3. Remove the old digest from the Secret and run `kubectl rollout restart` again.

## Configuration

`loadConfig(env, files)` reads the variables below and fails closed before the server opens its listening port whenever
storage configuration, `keys.json`, or any of the three storage owner roles is missing or invalid (design D10):

| Variable | Required / Default | Allowed values and notes |
|---|---|---|
| `COLLECTOR_ENV` | Required | `live` or `local`. |
| `COLLECTOR_DB_MODE` | Default `iam` | `iam` or `local`. `local` is refused whenever `COLLECTOR_ENV=live`. |
| `COLLECTOR_DB_HOST` | Required in `iam` mode | RDS PostgreSQL hostname (verified against the server certificate). |
| `COLLECTOR_DB_PORT` | Default `5432` (`iam` mode) | Integer `1..65535`. |
| `COLLECTOR_DB_NAME` | Required in `iam` mode | Target PostgreSQL database name. |
| `COLLECTOR_DB_USER` | Required in `iam` mode | IAM database user (e.g. `collector_writer`). |
| `COLLECTOR_AWS_REGION` | Required in `iam` mode unless `AWS_REGION` is set | AWS region for `@aws-sdk/rds-signer`. |
| `AWS_REGION` | Fallback for `COLLECTOR_AWS_REGION` | Standard AWS SDK region environment variable. |
| `COLLECTOR_DB_MAX_LIFETIME_SECONDS` | Default `600` (`iam` mode) | Integer `1..899` (strictly below the 15-minute IAM token lifetime). |
| `COLLECTOR_DB_URL` | Required in `local` mode | `postgres:` or `postgresql:` URL for local/CI databases; forbidden when `COLLECTOR_ENV=live` or `COLLECTOR_DB_MODE=iam`. |
| `COLLECTOR_DB_PASSWORD` | Forbidden in `live` / `iam` mode | Explicitly checked and refused whenever `COLLECTOR_ENV=live` or `COLLECTOR_DB_MODE=iam`. |
| `PGPASSWORD` | Forbidden in `live` / `iam` mode | Explicitly checked and refused whenever `COLLECTOR_ENV=live` or `COLLECTOR_DB_MODE=iam`. |
| `COLLECTOR_HOST` | Default `0.0.0.0` | Non-empty bind host for the HTTP ingress server. |
| `COLLECTOR_PORT` | Default `8080` | Integer `0..65535` for the HTTP ingress port. |
| `COLLECTOR_METRICS_HOST` | Default `0.0.0.0` | Non-empty bind host for the internal-only Prometheus metrics server. |
| `COLLECTOR_METRICS_PORT` | Default `9090` | Integer `0..65535` for the internal-only metrics port; must differ from `COLLECTOR_PORT` when non-zero. |
| `COLLECTOR_API_KEYS_FILE` | Required | Path to the mounted read-only `keys.json` hash file. |
| `COLLECTOR_DATA_OWNER` | Required | Named data owner role (1..128 non-blank characters). |
| `COLLECTOR_RETENTION_AUTHORITY` | Required | Named retention and deletion authority role (1..128 non-blank characters). |
| `COLLECTOR_KEY_OWNER` | Required | Named key owner role (1..128 non-blank characters). |
| `COLLECTOR_STORED_RETENTION_CLASSES` | Default `operational_short` | Comma-separated non-empty subset of `operational_short`, `security_standard`, `security_elevated`. Undeclared classes are declined with `422` (`COLLECTOR_RETENTION_CLASS_DECLINED`), never shortened. |
| `COLLECTOR_REQUEST_TIMEOUT_MS` | Default `10000` | Integer `100..60000` bounding per-request stream read duration. |

## Storage

`createPostgresStorage(config, dependencies)` returns the collector's storage port over PostgreSQL 17, plus `close()`.
It keeps the embedded SQLite backend's semantics, and one conformance suite runs every port case against both backends.

- A write is `failed` only when PostgreSQL guarantees it had no effect. Anything else after the write was sent,
  including a dropped connection or SQLSTATE `40003`, is `indeterminate`.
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

## Known Limits

- **VACUUM residue:** PostgreSQL retains dead row versions on disk after `DELETE` until `VACUUM` / `VACUUM FULL`
  reclaims them; SQLite's `secure_delete` guarantee does not carry over. The separate retention deletion job (#987)
  handles scheduled deletion and post-purge reclamation.
- **RDS backups and snapshots:** Automated RDS backups (bounded to 1-day retention) and any manual snapshot hold copies
  outside the collector's storage port and beyond `deleteExpired`. No manual snapshots are taken for the PoC.
- **Traffic from the load balancer to the pod:** TLS from backend senders terminates at the internal AWS load balancer
  with an ACM certificate; traffic from the load balancer to the collector pod is unencrypted inside the VPC, restricted
  by Kubernetes `NetworkPolicy` and security groups. End-to-end pod TLS stays open for after the PoC.
- **Backend-only senders:** The ingress endpoint is internal-only and reachable only by backend services inside the
  deployment network. No API key is ever issued to a browser, mobile, or other front-end client.

## Checks

```bash
npm run validate --prefix packages/security-audit-collector-server
```

The PostgreSQL suites read `COLLECTOR_TEST_PG_URL`, an administrator connection to a throwaway PostgreSQL 17
server. Without it, a local run skips them with a "NOT run" notice. In CI they fail closed.
