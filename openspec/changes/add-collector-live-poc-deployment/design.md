# Design

## Context

See proposal.md for why. Today:

- **Ingress.** `CollectorIngress.submit()` is a synchronous function call. No package starts a server.
- **Authentication.** The only authenticator is `SyntheticFixtureAuthenticator`.
- **Storage port.** `StoragePort.put/get/deleteExpired` return their result unions synchronously, because
  `node:sqlite` is synchronous.
- **Gates.** The collector's dependency and scope gates allow one built-in, `node:sqlite`, confined to
  `src/sqlite-storage.ts`, and no third-party runtime dependency.
- **Retention.** Retention durations are package constants derived from each record's
  `data.retention_class`. The ratified rule says a deployment may decline a class but never shorten one.
- **Owners.** Storage refuses to start unless the data owner, the retention and deletion authority, and
  the key owner are named.

The decisions below were settled with the owner in a grilling session on 2026-11-18. That session
covered:

- where the data lands (RDS for PostgreSQL rather than S3);
- the cluster (EKS, two replicas, RDS private, IAM database login);
- sender authentication (per-application API keys in a Kubernetes Secret);
- retention (store only the 30-day class);
- owner roles (the owner holds all three);
- the slice plan, and LocalStack for the local PoC.

A 2026-11-19 planning amendment revised this design before any implementation commit. It added D12 (CI pushes
the image the local PoC proved), D13 (the server's module and test seams) and D14 (the local PoC on LocalStack).
It also refined D4 (separate database roles, PostgreSQL 17), D7 (key loading) and D8 (two ServiceAccounts, a
placeholder-only live overlay, PostgreSQL in the fast loop).

A 2026-11-22 planning amendment stress-tested the plan against LocalStack's documentation, still before any
implementation commit. It refined D13 (one synthetic-delivery module) and D14 (EKS or kind, enforced IAM with
two controls, a static policy lint), and added D15 (the go-live smoke event and the wider go-live checklist)
and D16 (what stays outside this change).

## Goals / Non-Goals

**Goals:**

- A local PoC on LocalStack with synthetic events, then a live PoC on AWS with real authentication
  events, both running the same image and manifests.
- The collector library keeps its outcome semantics, its single SQLite backend, and zero runtime
  dependencies.
- Every slice leaves required CI green and needs no license.

**Non-Goals:**

- **The retention deletion job.** Tracked as a separate issue and a go-live blocker; nothing here
  calls `deleteExpired` on a schedule.
- **Any read API for stored events.** The demo reads them with a read-only database role (see Risks).
- **Exporters, SIEM integration, analytics, alerting, cryptographic chaining, or multi-region.**
- **Provisioning AWS accounts, EKS clusters, RDS instances, or KMS keys.** The repository carries
  manifests and a documented checklist; the owner provisions.
- **Changing the frozen contract or any SDK package.**

## Decisions

### D1. A sixth workspace holds everything deployable

The new `packages/security-audit-collector-server` depends on the collector library through a `file:`
reference and holds:
- the HTTP server;
- the API-key authenticator;
- `PostgresStorage`;
- the database migration entry point;
- the Dockerfile and the Kustomize manifests.

*Alternative rejected:* building all of this into `security-audit-collector` and loosening its
zero-dependency and scope gates. That would turn the audited library into a network service, and the
gates that keep it narrow would have to go. A separate workspace keeps every new dependency and
privilege reviewable in one place.

### D2. The storage port becomes async, and `submit()` always returns a promise and reads a stream

`put`, `get` and `deleteExpired` return promises of the same closed unions. `submit()` always returns a
promise, with or without storage, so callers learn one interface. The ingress awaits `put` inside the
persist stage. The stage order is unchanged, and so is the outcome type.

The submission's `body` is either a `string` or an `AsyncIterable<Uint8Array>`. The ingress
authenticates first, and only then reads the stream, stopping once it exceeds `event_max_bytes`. This
keeps "authenticate before reading" and the size limit in the one module that already owns them, with
their tests. The HTTP server stays a thin adapter that hands over the request stream.

*Alternative rejected:* the server checking the key itself before reading, with `submit()` checking it
again. The ordering rule would then live in two places, and the library could no longer prove it.
- `SqliteStorage` wraps its synchronous calls in resolved promises, so its behaviour, including the
  `secure_delete` probe, is unchanged.
- A rejected promise is handled exactly as a thrown call is today: indeterminate.

*Alternatives rejected:*
- **A synchronous facade over a worker thread with `Atomics.wait`.** It would block the event loop of
  an HTTP server.
- **A second async port beside the sync one.** It would leave two persistence paths, each with its own
  duplicate semantics.

Stream handling, minor choices made under #978:
- **Malformed bodies.** A body that is neither text nor a byte stream, a chunk that is not bytes, or bytes
  that are not UTF-8 is a malformed body, rejected at the parse stage.
- **Byte-order mark.** A leading byte-order mark is kept, as it is in a text body, so both forms of the
  same bytes reach the parser identically.
- **A failing stream.** A stream that fails while it is read rejects the `submit()` promise with the
  stream's own error and counts nothing. No whole submission arrived, and the caller owns the transport
  failure, such as a client abort.
- **Text stays synchronous.** A text body is received without awaiting, so its stage order, and the
  order of re-entrant submissions, is exactly that of the synchronous ingress.

### D3. A deployment may declare the retention classes it stores

`storage.storedRetentionClasses` is an optional non-empty subset of `operational_short`,
`security_standard` and `security_elevated`. A record of any other class gets the existing
`COLLECTOR_RETENTION_CLASS_DECLINED` diagnostic before the port is called. The live PoC sets
`["operational_short"]`, which keeps everything for exactly 30 days.

Validation, a minor choice made under #977: an empty declaration, a value that is not an array, a hole in
a sparse array, or any class outside the three fails construction with `StorageConfigurationError`, whose
message names no declared value. A repeated class is accepted and counted once, since it cannot widen or
shorten what is stored.

*Alternative rejected:* a retention ceiling that shortens every class to 30 days. It breaks the ratified
"never shorten" rule, and a record would silently claim a class it is not kept for. The owner chose
declining.

### D4. PostgreSQL mirrors the SQLite schema and port semantics

There is one table, `audit_records`:
- **Columns:** the SQLite backend's columns.
- **Primary key:** `(scope_kind, scope_tenant, event_id)`.
- **Indexes:** no secondary index, so no index holds a copy of any non-key column.

`put` works in two steps:
1. Run `INSERT … ON CONFLICT DO NOTHING RETURNING event_id`.
2. When that returns no row, select the stored `occurrence_key` and return `duplicate` if it matches,
   or `failed`/`conflict` if it does not.

Results map to the port's unions as follows:
- **`failed`:** errors PostgreSQL guarantees had no effect, such as a refused login or a constraint
  violation before the commit.
- **`indeterminate`:** everything else, including a socket that closes after the query was sent.

One shared conformance suite runs every port scenario against both backends (`:memory:` SQLite and a
PostgreSQL container).

The schema is created by a Kubernetes `Job` that runs the server image's migrate entry point before the
`Deployment` rolls out. Two replicas running DDL at startup could race on `CREATE TABLE IF NOT EXISTS`,
which is why the replicas don't create it themselves.

**Database roles.** The migration `Job` and the server log in as different IAM database users, each through
its own ServiceAccount and IRSA role:
- `collector_migrator` owns the table and runs the DDL;
- `collector_writer` is granted `SELECT` and `INSERT` only, because the server never runs DDL and never calls
  `deleteExpired`.

The retention deletion job, a separate issue, gets its own role. Tests on the CI database prove that the writer
is refused `CREATE`, `DROP`, `DELETE` and `TRUNCATE`, with a planted `DELETE` grant as the null control.

**Version.** PostgreSQL 17 everywhere: the CI service container, the local test container, LocalStack's
emulated RDS and the live RDS instance. With one major version, a conformance result in CI says something
about live.

PostgreSQL storage and migration, minor choices made under #979:
- **Pool timeouts:** `PostgresStorageConfig` configures `pg.Pool` with `connectionTimeoutMillis`,
  `queryTimeoutMillis` (`query_timeout`), and `keepAliveInitialDelayMillis` (each defaulting to `5_000` ms)
  together with `keepAlive: true`. A query timeout after send maps to `indeterminate`; an acquire or connect
  timeout before send maps to `failed` (`backend`).
- **SQLSTATE failure mapping:** `put()` maps SQLSTATE classes `22`, `23`, `25`, `28`, `40`, `42`, `53`, and
  `54` to `failed` (`backend`), explicitly excluding `40003` (`statement_completion_unknown`), which maps to
  `indeterminate`.
- **Fail-closed privilege verification:** `migrate()` revokes `CREATE` on `public` and `TEMP`/`CREATE` on the
  current database from `PUBLIC` and the writer role, then checks `has_database_privilege` and
  `has_schema_privilege` before committing so a silent non-owner `REVOKE` warning rolls back the migration
  instead of leaving temporary-object creation open. When the RDS master user owns the database rather than
  `collector_migrator`, the one-off RDS bootstrap revokes `TEMP` and `CREATE` on the database from `PUBLIC`.

### D5. IAM database login with client-enforced TLS

- **IAM login.** Each new pool connection gets a fresh token from `@aws-sdk/rds-signer`, using the
  pod's IRSA role. Connection lifetime is capped below the token's 15-minute validity.
- **TLS.** `pg` connects with `ssl: { rejectUnauthorized: true, ca: <bundled RDS global CA> }` and
  checks the host name.
- **Local-only mode.** `COLLECTOR_DB_MODE=local` allows a static password and no TLS, for the CI
  container and LocalStack. Startup refuses `COLLECTOR_DB_MODE=local` together with
  `COLLECTOR_ENV=live`.

Database connection layer, minor choices made under #980:
- **Environment variables (`loadDatabaseConfig(env)`):** pure loader returning a closed result union. Reads
  `COLLECTOR_ENV` (`"live"` or `"local"`, required) and `COLLECTOR_DB_MODE` (`"iam"` or `"local"`, defaults to
  `"iam"`). In `"iam"` mode it reads `COLLECTOR_DB_HOST`, `COLLECTOR_DB_PORT` (default `5432`), `COLLECTOR_DB_NAME`,
  `COLLECTOR_DB_USER`, `COLLECTOR_AWS_REGION` (falling back to `AWS_REGION`), and `COLLECTOR_DB_MAX_LIFETIME_SECONDS`
  (integer `1..899`, default `600` seconds). In `"local"` mode (accepted only when `COLLECTOR_ENV="local"`) it reads
  `COLLECTOR_DB_URL` (`postgres:` or `postgresql:`).
- **Live-environment password and CA guards:** `loadDatabaseConfig` refuses `COLLECTOR_DB_URL`,
  `COLLECTOR_DB_PASSWORD`, and `PGPASSWORD` whenever `COLLECTOR_ENV="live"` or `COLLECTOR_DB_MODE="iam"`.
  `createPostgresStorage` enforces the same invariants directly: it refuses `environment: "live"` with
  `mode: "local"`, refuses `password` or `connectionString` properties on IAM configs, and refuses custom `caPem`
  overrides when `environment: "live"`. Error messages never echo credential values.
- **Bundled RDS global CA and TLS parameters:** `packages/security-audit-collector-server/certs/rds-global-bundle.pem`
  is the verbatim AWS RDS global CA bundle downloaded from
  `https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem` (`SHA-256`
  `90a6f1a7978a1b1b096dca6c57511ca48d3b8cf052f8e704baf358f34ea2f21b`, download pre-approved on `2026-11-29T22:37:55Z`
  in Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`, selected `"Pre-approve it (Recommended)"`) and
  shipped in the package tarball. IAM connections pass explicit `ssl: { rejectUnauthorized: true, ca, minVersion:
  "TLSv1.2" }` and `sslnegotiation: "postgres"` to `pg.Pool`, overriding any `PGSSLMODE` or `PGPASSWORD` environment
  variables, and request a fresh IAM token via `@aws-sdk/rds-signer` (`Signer.getAuthToken()`) per new connection.
- **Server built-in allowlist:** `scripts/gate-policy.mjs` widens `APPROVED_BUILTINS` to `["node:fs", "node:url"]`
  for loading the bundled PEM file and validating local connection URLs; `APPROVED_HOST_GLOBALS` remains empty.

*Alternative rejected:* a password in a Secret. It is a long-lived credential, and the owner chose IAM.

### D6. HTTP ingress on plain `node:http`, speaking the Node binding's protocol

The ingress is one endpoint, `POST /v1/events`, plus `GET /healthz`. The request stream goes straight
to `submit()` (D2).

The Node binding's response classifier (`http-response-classification.ts`) is the specification here.
A 2xx counts as delivered only with exactly
`{"acknowledgments":[{"event_id":"<event.id>","outcome":"accepted"}]}`. 5xx, 408, 425 and 429 are
retryable, and every other 4xx is permanent. Outcomes therefore map as follows:

| Ingress outcome | HTTP status | Body |
|---|---|---|
| `persisted` | 201 | the acknowledgment |
| duplicate (always acknowledged `persisted`, D10) | 200 | the acknowledgment |
| authentication | 401 | bounded diagnostic |
| size | 413 | bounded diagnostic |
| parse (malformed body) | 400 | bounded diagnostic |
| schema validation, version | 422 | bounded diagnostic |
| retention-declined, scope-unresolved | 422 | bounded diagnostic |
| conflict | 409 | bounded diagnostic |
| deduplication capacity (unreachable with storage) | 429 | bounded diagnostic |
| storage failure, indeterminate | 503 | bounded diagnostic |
| unexpected server error | 500 | fixed `internal_error` |

**Prior art.** The Node binding's evaluation receiver already wraps `CollectorIngress` in `node:http`
for the non-production evaluation kit. It answers with the same acknowledgment body, and maps
authentication to 401, size to 413, parse to 400, validation and version to 422, conflict to 409 and
deduplication capacity to 429. The table above keeps every one of those statuses, so the SDK, its
evaluation kit and the server agree on what each status means. The server adds 201 for a fresh store,
the storage statuses and the retention and scope statuses.

The receiver calls `submit()` synchronously, so slice 1 updates it to await the promise. Its string-anchored
receiver controls must keep matching, and the evaluation kit checks must keep passing.

Answering a duplicate 2xx is what lets the producer's retry after a lost response finish as
`acknowledged`. Without it, a retried event would look rejected.

The conformance tests run the Node binding's public `createHttpDeliveryHandoff` and
`createFetchHttpExchange` against a real server, as a dev dependency. A change on either side then
fails a test, not the PoC.

**Network.** TLS from senders terminates at an **internal** AWS load balancer with an ACM certificate.
Only backends inside the VPC can reach it, because front ends never talk to the collector: the browser
evidence package makes no network request, and the host application forwards evidence to its own
backend. From the load balancer to the pod, traffic stays inside the VPC (see Risks).

*Alternatives rejected:*
- **A response format of the server's own.** The Node binding would classify every success as
  `malformed_acknowledgment`.
- **An HTTP framework.** It is one route, and every dependency is attack surface the owner limited to
  two packages.

HTTP ingress and configuration, minor choices made under #981:
- **Response payloads and headers:** `GET /healthz` returns `200` with `{"status":"ok"}` and `Cache-Control: no-store`.
  Ingress rejections return `{"error":{"code","category","path"}}` from the closed `CollectorIngress` diagnostic
  vocabulary; unsupported routes return `404` (`{"error":"not_found"}`); unsupported methods on `/v1/events` or
  `/healthz` return `405` (`{"error":"method_not_allowed"}`) with `Allow`. Authentication (`401`) and size (`413`)
  rejections pause the request stream and respond with `Connection: close` and an explicit `Content-Length` without
  draining remaining request bytes; clients that continue writing multi-megabyte bodies after early refusal may see a
  TCP reset (`EPIPE`/`ECONNRESET`) before reading the reply (the Node binding refuses bodies above `65,536` bytes
  before sending).
- **Request stream handoff and timeout:** `POST /v1/events` passes `req.iterator({ destroyOnReturn: false })` to
  `CollectorIngress.submit()` so early termination after `event_max_bytes` detaches without tearing down the
  response socket. Duplicate `Authorization` headers in `req.rawHeaders` map to `COLLECTOR_AUTH_MALFORMED` (`401`).
  `createServer` receives `requestTimeout`, `headersTimeout` (both set to `COLLECTOR_REQUEST_TIMEOUT_MS`), and
  `connectionsCheckingInterval: Math.min(1000, requestTimeoutMs)` so stalled requests time out promptly (`408`).
  Client aborts mid-body (`!req.complete` or reset errors) destroy the response without emitting a `500`, while
  unexpected server errors after body completion return `500` `{"error":"internal_error"}` and invoke the log hook.
- **Environment variables (`loadConfig(env, files)`):** composes `loadDatabaseConfig(env)` (D5) with
  `COLLECTOR_HOST` (default `"0.0.0.0"`), `COLLECTOR_PORT` (integer `0..65535`, default `8080`),
  `COLLECTOR_REQUEST_TIMEOUT_MS` (integer `100..60000`, default `10000`), `COLLECTOR_API_KEYS_FILE` (required),
  `COLLECTOR_DATA_OWNER`, `COLLECTOR_RETENTION_AUTHORITY`, `COLLECTOR_KEY_OWNER` (all three required, 1..128
  non-blank characters), and `COLLECTOR_STORED_RETENTION_CLASSES` (comma-separated non-empty subset of the three
  storable classes, defaulting to `operational_short`).
- **Server built-in allowlist:** `scripts/gate-policy.mjs` widens `APPROVED_BUILTINS` to
  `["node:crypto", "node:fs", "node:http", "node:url"]`; `APPROVED_HOST_GLOBALS` remains empty.

### D9. Counters and content-free request logs

- **Counters.** The collector's existing `metrics()` counters are served in Prometheus text format on
  a separate port. The `Service` behind the load balancer doesn't expose that port; in-cluster scrapers
  reach it through a second, cluster-internal `Service`.
- **Logs.** One JSON line per request: the outcome code, the HTTP status and the latency in
  milliseconds. Nothing else.
- **What these are not.** They are operational signals, not analytics or detection, which stay
  unauthorized.

Metrics port and request logging, minor choices made under #982:
- **Environment variables:** `COLLECTOR_METRICS_HOST` (default `"0.0.0.0"`, non-empty trimmed host string) and
  `COLLECTOR_METRICS_PORT` (integer `0..65535`, default `9090`). When `COLLECTOR_PORT` is non-zero,
  `COLLECTOR_METRICS_PORT` must differ from `COLLECTOR_PORT`; both `loadConfig` and `startCollectorServer` reject
  identical non-zero ports before opening either socket, and a failure binding the metrics listener closes the
  already-bound ingress listener before rejecting.
- **Metrics endpoint and Prometheus text format:** the metrics listener serves only `GET /metrics` with
  `Content-Type: text/plain; version=0.0.4; charset=utf-8` and `Cache-Control: no-store`. Non-`/metrics` paths return
  `404` (`{"error":"not_found"}`) and non-`GET` methods on `/metrics` return `405` (`{"error":"method_not_allowed"}`,
  `Allow: GET`), both with `Connection: close`. All 15 `IngressMetrics` counters are emitted 1:1 as label-free
  `counter` series (`bloodtrail_collector_accepted_total`, `bloodtrail_collector_persisted_total`,
  `bloodtrail_collector_deduplicated_total`, and one `bloodtrail_collector_rejected_*_total` counter per rejection
  key) with `# HELP` and `# TYPE` lines. The ingress port returns `404` for `/metrics`.
- **Per-request JSON log line:** `formatRequestLogLine` and the optional `writeLogLine` dependency emit one LF-terminated
  JSON line per request with strictly three keys: `{"outcome":"<code_or_outcome>","status":<integer>,"latency_ms":<non_negative_integer>}\n`.
  `outcome` is checked against a closed set (`persisted`, `duplicate`, every `DIAGNOSTIC_CODES` value, `healthz`,
  `metrics`, `not_found`, `method_not_allowed`, `request_timeout`, `header_fields_too_large`, `expectation_failed`,
  `bad_request`, `client_abort`, `internal_error`; anything else maps to `unknown`). Both HTTP servers run with
  `requireHostHeader: false` and validate single `Host` headers on HTTP/1.1+ inside the request handlers (`400`
  `bad_request`) so missing- or duplicate-`Host` requests are always logged; `checkExpectation` (`417`
  `expectation_failed`) and `CONNECT` (`405` `method_not_allowed`, with a socket `'error'` listener attached on
  connection so client resets cannot raise unhandled `'error'` events) are also handled and logged, while no `upgrade`
  listener is registered so requests carrying `Upgrade` headers (such as `Upgrade: h2c`) execute through normal route
  handling. In `clientError`, timeouts (`ERR_HTTP_REQUEST_TIMEOUT` / `ERR_HTTP_HEADERS_TIMEOUT`) return `408`
  (`request_timeout`), header overflows (`HPE_HEADER_OVERFLOW`) return `431` (`header_fields_too_large`), and other
  parse errors return `400` (`bad_request`), each flushing its status line and destroying the socket
  (`socket.end(..., () => socket.destroy())` with a 250 ms fallback timer) so half-open peers cannot hold stalled
  connections open. Routes answered without draining a declared request body (`GET /healthz`, `GET /metrics`, and
  refusals) send `Connection: close` and schedule socket teardown so trailing unread body bytes cannot trigger a
  second timeout log line. Each in-flight `RequestContext` owns its own start timestamp and `logged` flag (preserving
  one log line per request across HTTP/1.1 pipelined requests), while per-socket state tracks connection timestamps
  and accounted bytes read so pre-request parse errors log actual elapsed milliseconds (`0` on reused keep-alive
  sockets), post-body client disconnects and TCP resets still log their completed ingress outcome, and mid-header or
  mid-body client aborts on fresh or reused connections log `{"outcome":"client_abort","status":499,"latency_ms":...}`
  once. Throwing `log` or `writeLogLine` callbacks are caught so logging faults never disrupt request handling.

### D11. The producer side composes the frozen delivery primitives

- **Events.** The business application builds `authentication.succeeded`, `authentication.failed` and
  `session.created` with the SDK core, setting `data.retention_class: "operational_short"` in the
  frame data. The SDK reads it at `events.ts`, where it otherwise defaults to the catalog's
  `security_standard`.
- **Delivery.** It composes `createHttpDeliveryHandoff` over `createFetchHttpExchange`, aimed at the
  internal load balancer with an `Authorization: ApiKey <key>` header, with
  `createBoundedDeliveryRetry`, `createBoundedDeliveryBackpressure` and `createDeliveryShutdown`.
  Retries are safe because the server acknowledges duplicates (D6).
- **Distribution.** It gets both SDK packages as `npm pack` tarballs built from one commit recorded on
  the tracking issue.

*Alternatives rejected:*
- **`createHttpAuditSink`.** It makes one attempt, so every 503 loses a login event.
- **The `transaction_critical` events.** Their commit gate would have to be wired into the
  application's transactions.
- **A registry or git dependency.** The packages are never published, and npm can't install a git
  subdirectory cleanly.

### D10. No storage, no server

The server's configuration loader requires storage and the three named owners, and exits before
listening otherwise. To the Node binding a 2xx means durable, so an ingress that only admits events
must never sit behind this endpoint.

### D7. API keys are stored as hashes in a mounted Secret

- **The Secret** mounts `keys.json`, which maps each application name to the SHA-256 of its key.
- **Checking a key.** The authenticator hashes the presented `Authorization: ApiKey <key>` value and
  compares it with `timingSafeEqual` against every entry. A match yields the application name as the
  sender identity.
- **Where the raw key lives.** It goes to the business application only. The cluster never holds it,
  so reading the Secret doesn't leak a usable key.
- **Loading and rotation.** The server reads `keys.json` once, at startup. Rotating a key therefore restarts
  the pods: add the new hash and run `kubectl rollout restart`, switch the application to the new key, then
  remove the old hash and restart again. Two replicas and the `PodDisruptionBudget` keep each restart free
  of downtime.

API-key file format and verification, minor choices made under #981:
- **`keys.json` schema:** a non-empty JSON object mapping each application name (`/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/`)
  to either a single 64-character hex SHA-256 digest or a non-empty array of 64-character hex SHA-256 digests (so an
  application can hold old and new hashes simultaneously during rotation). Duplicate hashes across entries are rejected
  at startup.
- **Authorization header:** `Authorization: ApiKey <key>` matches the scheme case-insensitively (`apikey`), requires a
  non-empty key of at most 4,096 characters with no whitespace or control characters, hashes the UTF-8 key with SHA-256,
  and compares the 32-byte digest with `crypto.timingSafeEqual` against every configured entry without short-circuiting.

### D8. Packaging, manifests and CI

- **Image.** A multi-stage Dockerfile that runs on a distroless Node 24 base as a non-root user, with
  a read-only root filesystem and the RDS CA bundle copied in.
- **Manifests.** A Kustomize `base`, with `overlays/local` (LocalStack) and `overlays/live`:
  - a `Deployment` with 2 replicas, a `PodDisruptionBudget`, a `Service` and an `Ingress`;
  - two `ServiceAccount`s with IRSA annotations, one for the server and one for the migration `Job` (D4);
  - a `NetworkPolicy` restricting egress to RDS and DNS;
  - the migration `Job`.
- **Required CI.** The server joins the existing per-concern jobs through the declared package list
  (ci-topology). Its tests use a `postgres` service container.
- **The mandatory check set.** CI topology requires every declared package to have build, typecheck,
  runtime tests, a production-only packed install, at least one deterministic mutation control, and
  enforced line and branch coverage thresholds. The server gets all of them. Its mutation control
  plants a forbidden runtime dependency and a forbidden built-in, and proves the dependency and scope
  gates fail. The packed install proves the production closure is exactly the collector plus `pg`
  and `@aws-sdk/rds-signer`. `sonar-project.properties` gains the server's sources, tests, tsconfig
  and coverage report, because the quality gate analyses every declared package.
- **The `localstack` job.**
  - Uses `LOCALSTACK_AUTH_TOKEN` and runs the local PoC (D14) with synthetic events.
  - Is never required, and its `if:` renders a skip when the secret is absent.
  - Runs on a GitHub-hosted runner, never the declared self-hosted label, and cleans its Docker volumes
    on exit, given earlier out-of-disk failures from Docker volume leaks on the kind runners.
- **The live overlay holds placeholders only.** The repository is public, so `overlays/live` names no
  person, AWS account, region, role or certificate ARN, or subnet. The owner applies it through a private
  overlay, kept outside the repository, that uses it as its base. `test:manifests` renders both overlays
  and asserts this section's properties against the placeholders.
- **PostgreSQL in the fast loop.** The PostgreSQL suites read `COLLECTOR_TEST_PG_URL`. CI provides a
  `postgres:17` service and fails closed when the URL is missing. `make governance-gates` starts a
  throwaway container (`--rm`, data on tmpfs, so no anonymous volume is left behind) and removes it on exit.
  Bare `make` skips these suites and prints a "NOT run" notice naming them.

### D12. CI pushes only the image the local PoC proved

The live image reaches the owner's private ECR repository from CI, through
`.github/workflows/live-poc-image.yml`:
1. **Build** the image once, and save it as a workflow artifact.
2. **Prove** it: run the local PoC (D14) on that exact archive.
3. **Push** it: load the same archive, check that its digest equals the proven one, and push it tagged with
   the full commit SHA. The digest goes to the job summary, and the owner's private overlay pins the image
   by digest.

The push is fenced:
- **Trigger.** `workflow_dispatch` from `main` only. No push, pull request, fork or Dependabot event can reach
  the push job.
- **Approval.** The push job runs in the protected GitHub Environment `live-poc`, which requires the owner's
  approval on every run.
- **Credentials.** GitHub OIDC to an IAM role whose trust policy accepts only this repository's `live-poc`
  environment, and whose permissions allow pushing to one ECR repository with immutable tags and scan on
  push. The role ARN and repository URI are environment secrets, so they never appear in the repository or
  in logs.
- **Third-party code.** The only third-party action in the job is `aws-actions/configure-aws-credentials`,
  pinned by full commit SHA. ECR login uses the runner's own AWS CLI.
- **Not required.** The workflow is never a required context.

This is not publication: the image goes to one private repository in the owner's account, and no package goes
to any registry.

*Alternative rejected:* building and pushing the image by hand from a recorded commit. CI is chosen so that the
pushed bytes are exactly the bytes the local PoC exercised.

### D13. Module and test seams in the server workspace

- **Two deep modules.**
  - `createPostgresStorage(config, { signer })` returns the storage port plus `close()`. The pool, IAM
    tokens, TLS and connection lifetime stay internal, and the signer is the only injected dependency.
  - `startCollectorServer(config, { storage, log, writeLogLine })` returns `{ address, metricsAddress, metrics(), close() }`
    (`address` is the ingress listener, `metricsAddress` is the separate Prometheus metrics listener, and `metrics()`
    exposes the collector's read-only counters).
  - A pure `loadConfig(env, files)` composes `loadDatabaseConfig(env)` (the database sub-loader added in #980), returns
    a closed result union, and never exits. `main.ts` (wired with the container entrypoint in slice 3 after task 3.4)
    is the only code that exits.
- **One synthetic-delivery module.** A dev-only `deliverSyntheticEvent({ endpoint, apiKey, tenant })` in
  `scripts/deliver-synthetic-event.mjs` builds one synthetic event with the SDK core as `operational_short` (using
  `dataPolicyContext({ retention_class })`), delivers it through the Node binding's handoff, fetch exchange and bounded
  retry, and returns `{ result, event }`. It imports both SDK packages by package name, so three callers share it: the
  server conformance tests (task 3.3), the local PoC (task 4.3) and the tarball proof (task 4.6), which then exercises
  the same code against the packed packages.
- **Tests live at five seams only:**
  - the collector's `submit()`;
  - the storage port, through one conformance suite over both backends;
  - the server module, over a real socket, driven by the Node binding's public delivery handoff;
  - the deployment artifacts: the rendered overlays, the image, the static IAM policy lint (required CI), the
    local PoC and its enforced IAM checks;
  - the gates, through mutation controls.

  Stored records are checked through the port's `get`, never through SQL. The retention job's residue probe
  (a separate issue) is the one agreed exception.
- **Red proof.** Each slice is built in red-to-green cycles. Before its PR, the slice's new tests run against
  the merge base's implementation, and the PR body records that every one of them fails there.

### D14. The local PoC on LocalStack

- **Pinned emulator.** `deploy/localstack/.lstk/config.toml` in the server workspace pins an exact LocalStack
  image tag and a minimal service list. The `make` target drives it with `lstk --non-interactive --timeout`.
- **What the emulator can and cannot show.** LocalStack's documentation (read 2026-11-22) says:
  - RDS PostgreSQL 17 is supported, but IAM database tokens are accepted without validation;
  - TLS is offered as `sslmode=require` only, with no `verify-ca` or `verify-full`;
  - `rds.force_ssl` is accepted and not enforced.

  The local PoC therefore runs the server in the D5 local database mode. The real IAM token, IRSA and verified
  TLS meet for the first time on AWS, in the go-live smoke event (D15).
- **Kubernetes: EKS or kind.** LocalStack emulates EKS only on its Ultimate tier. With that tier, the target
  creates an emulated EKS cluster. Without it, the target runs a local kind cluster, and LocalStack keeps RDS,
  ECR and IAM. Either way the image goes through emulated ECR. If kind cannot pull from it, the target loads
  the identical digest with `kind load`. The spike records which path applies.
- **Same path as live.** The migration `Job` and the server run under their own ServiceAccounts. The target
  delivers one synthetic event with `deliverSyntheticEvent` (D13), then reads it back through
  `PostgresStorage.get` in its scope.
- **IAM, in two layers.**
  - *Static lint, in required CI.* `test:manifests` checks every policy in `deploy/iam/` against the role
    table (D4, D12): one action family per role, on that role's resource, with no wildcard action or
    resource. A planted wildcard is its red proof.
  - *Enforced on the emulator, in the `localstack` job.* With IAM enforcement on, the push principal pushes to
    its own repository (null control) and is denied a second repository. The same denied push succeeds with
    enforcement off, which shows that the policy, and not a missing resource, produced the denial. The writer
    and migrator principals are denied RDS management calls. This covers only services the spike shows
    LocalStack enforces. It is a check on an emulator, not proof on AWS. Trust policies stay documented unless
    the spike shows IRSA emulated.
- **Diagnostics.** On failure the target prints `lstk logs -v -n 200` filtered to request-status and error
  lines, `lstk status`, the Kubernetes events, and the pod and `Job` logs. All are content-free by design.
  `DEBUG` is never set in CI, because debug logs can echo request parameters into a world-readable log.
- **Cleanup.** The target always deletes the cluster, stops the emulator and removes only its own labelled
  volumes. In CI it also clears the emulator volume. `LOCAL_POC_KEEP=1` leaves the emulator running for
  iteration. There are no snapshots or Cloud Pods, because EKS persistence is limited and Cloud Pods live on
  LocalStack's servers. No emulator state leaves the machine.
- **CI runner.** The `localstack` job runs on a GitHub-hosted runner (`ubuntu-latest`), never on a self-hosted
  label, because it needs Docker and the repository is public.
- **The spike** is a throwaway prototype, run before the manifests are written. It settles the license tier,
  IRSA, which services IAM enforcement covers, the soft-mode flag, EKS creation time and memory,
  pod-to-database networking, the ECR pull and RDS TLS behaviour. Its scripts live on a never-merged
  `prototype/984-localstack-spike` branch, and its findings are recorded here.

### D15. Go-live: a synthetic smoke event, and a wider checklist

- **The smoke event.** Before any real event, the business application sends one synthetic event, under its
  own key and into a synthetic tenant, and it must be acknowledged `persisted`. That is the first time the real
  IAM token, IRSA, verified TLS, the internal load balancer and the NetworkPolicy work together, with no real
  data at stake. The record expires with `operational_short` and is deleted by the retention job. The owner's
  authorization names this event.
- **The wider checklist.** It aligns with the tracking issue's acceptance criteria. It adds 1-day backups with no
  manual snapshot, encryption with the PoC's KMS key, an internal load balancer with no public address, and a
  Sonar analysis of the server workspace with no open vulnerability or security hotspot. The Sonar item makes
  the SonarQube Cloud migration (#963) a go-live prerequisite.
- **The evidence tool.** A read-only script in the server workspace that the owner runs against AWS. For each
  item it runs the read-only check where one exists, such as `describe-db-instances`, the token-refusal
  check and the Sonar project status. It asks the owner to confirm the rest, and prints an evidence block
  for the tracking issue. It holds no identifiers and never records an item as met.

### D16. What stays outside this change

- **Live infrastructure.** The owner provisions AWS. The owner's Terraform lives in a private repository
  outside this one, rehearsed against LocalStack. Its state is in an S3 bucket in the owner's account, and it
  creates a dedicated EKS cluster. Nothing in this repository depends on it.
- **No Cloudflare.** No Cloudflare product holds infrastructure state, spike output, evidence or emulator
  state, which extends the data-path exclusion in the risks below.
- **Review.** Under the owner's 2026-11-29 decisions in Claude Code session
  `fbc06a8f-dff5-40e6-b365-2567f93ccc26` — selected `"Drop Codex"` (22:35:17Z), selected `"A different model
  (Recommended)"` (22:35:17Z), and selected `"Separate conversation (Recommended)"` (22:30:05Z) — each pull
  request is reviewed by a different model in a separate conversation (Claude Opus 5.5 in the current plan).
  Each review is recorded as an AI review, never an approval, and merging stays the owner's (selected `"You
  merge all (Recommended)"`, 22:29:00Z).
- **The retention job (#987)** is proposed as its own change while slice 3 is in review. It is implemented
  only after this change archives, so no server file is owned by two active changes.

## Risks / Trade-offs

- **Real login events become personal data at rest, and nothing deletes them yet.** Mitigation: the
  deletion job is a go-live blocker. Until it lands, the live PoC receives no real traffic.
- **RDS backups and snapshots keep deleted records beyond the collector's reach.** Mitigations:
  - set automated backup retention to 1 day;
  - take no manual snapshots;
  - document the residue.

  The storage semantics bind the collector, not the platform's backups.
- **PostgreSQL keeps deleted rows on disk until VACUUM.** Old row versions and index entries survive a
  `DELETE`, so the SQLite `secure_delete` guarantee doesn't carry over. Mitigation: the deletion job
  (separate issue) runs `VACUUM` after each purge, and the gap is recorded in the server README.
- **LocalStack doesn't validate IAM tokens or verify TLS.** Mitigations: before real traffic, a go-live check
  on AWS shows a wrong or expired token is refused, `rds.force_ssl=1` is set, and the synthetic smoke event
  (D15) is `persisted` through the real path.
- **The emulator's license may not include EKS.** Mitigation: the local PoC falls back to a kind cluster (D14).
- **Traffic from the load balancer to the pod is unencrypted inside the VPC.** Mitigations: a
  NetworkPolicy and security groups limit who can reach the pod port. End-to-end TLS stays open for
  after the PoC.
- **The legal basis for processing login data is outside this change.** By the owner's decision of
  2026-11-18, recording it isn't a go-live item, and nothing here establishes one.
- **The demo reads data with SQL, outside the port's tenant scoping.** Mitigation: a dedicated
  read-only IAM database role for the owner only, reached through AWS Systems Manager port forwarding, so the
  data never leaves AWS. The port's no-cross-tenant guarantee covers the
  collector, not a human holding that role.
- **`submit()` becoming async breaks callers.** Mitigation: the callers are the collector's own tests,
  its package probe, and the Node binding's evaluation receiver with its receiver controls, all updated
  in slice 1.
- **The new dependencies bring a transitive tree that `npm audit` can flag.** A finding there blocks
  required checks. Mitigation: the server's lockfile is audited when the workspace is created. A
  finding at or above the CI threshold stops the work for an owner decision, and is never silenced with
  an override.
- **The LocalStack job uses CI credits on every run.** Mitigation: it runs on `main`, on manual
  dispatch, and on server-touching PRs only.

- **CI holds a credential to the owner's AWS account.** Mitigations: dispatch-only runs, the owner's approval
  on every run, an OIDC role limited to one ECR repository, one SHA-pinned third-party action, and pushing
  only the proven image (D12).
- **A third party in the data path.** Cloudflare was considered on 2026-11-19 and rejected for the ingress,
  the database connection, the deletion schedule, copies and DNS, because each would add a processor of real
  login data outside this authorization. The business backend runs in the PoC's VPC, or reaches it through
  AWS-native peering or PrivateLink, and the endpoint's name lives in a private Route 53 zone.

## Migration Plan

1. **Slice 1:** async port, stored retention classes, and the new workspace with `PostgresStorage` and
   its conformance suite against a CI container.
2. **Slice 2:** the HTTP endpoint and the API-key authenticator.
3. **Slice 3:** the image, the Kustomize manifests, the migration Job, the `localstack` job, and the
   local PoC.
4. **Live PoC:** the owner provisions AWS, works through the go-live checklist, and applies
   `overlays/live`.

**Rollback:** scale the `Deployment` to zero; the business application's events then fail at its own
delivery layer. Reverting slices 1 to 3 restores the synchronous library. No stored data needs
migrating back, because the live PoC store is discarded with the PoC.

## Open Questions

- AWS region, RDS instance size and EKS node size. These are deferrable provisioning choices and don't
  affect the specs or the tasks.
