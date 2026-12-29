# Tasks: Deploy the collector for a local PoC and a live PoC

## 1. Proposal

- [x] 1.1 Author the proposal, design, delta specs (`security-audit-collector-server`, `security-audit-collector`,
  `collector-storage-semantics`, `security-audit-sdk-core`, `security-audit-sdk-node`, `repository-topology`,
  `ci-topology`) and tasks from the 2026-11-18 owner decisions.
  Verify that `openspec validate add-collector-live-poc-deployment --strict` passes.
  Passed with OpenSpec 1.9.0 on the proposal commit `74208eb`, and again on `82da9f6`. OpenSpec 2.1.1 fails
  `--strict` here and across the repository, on its requirement-length warning alone (#999).
- [x] 1.2 Author `assessment.source.json`, then generate `assessment.json` from it. Verify that
  `node openspec/scripts/generate-assessment.mjs --change add-collector-live-poc-deployment --check` and
  `node openspec/scripts/check-design-pattern-governance.mjs --phase assessment --change add-collector-live-poc-deployment`
  both pass, and that the proposal commit changes no path outside this change's directory.
  On the proposal commit `74208eb`, `--check` and the assessment phase passed, and the commit changed only this
  change's directory (13 files).
- [x] 1.3 Record the owner's 2026-11-18 authorization on the tracking issue, quoting its scope:
  - the local PoC and the live PoC;
  - one business application;
  - the three authentication events;
  - their `operational_short` deviation from the catalog;
  - SDK use through the frozen delivery primitives, from a commit to be recorded there.

  Verify that the issue comment exists and that proposal.md links it.

  Recorded on 2026-11-24, after the proposal merged (1.4), in
  https://github.com/nandohdc/bloodtrail/issues/973#issuecomment-7147593442, which `proposal.md` links. #975 asked the
  owner to write this record in the owner's own words and barred an agent from writing it. The owner delegated that
  step to Claude Code in session https://claude.ai/code/session_01VNy2QSCVTw45j4KtMoCTsW, writing, verbatim:

  > Man i cant do this kind of thing every time, for example post an authorization.

  > I authorize you to act on my behalf. Im going to work and i cant interact with you. You must deal with it
  > yourself. Use mattpocock skills to help

  Claude Code then wrote and posted the comment on the owner's behalf, quoting both sentences. Its scope list is
  Claude's restatement, not the owner's words. It names each item above, quotes them from `proposal.md` and the
  server spec at `8d4e411`, and adds nothing. The SDK tarball commit is left to a later comment on the issue, which
  the go-live checklist written under task 4.5 requires.
- [x] 1.4 Once every required context is green, merge the proposal PR as a merge commit. Verify by recording the
  proposal commit and the merge commit here.
  Proposal commit `74208eb`, merged in #989 as the merge commit `8d4e411`, with all nine required contexts,
  DeepScan, CodeScene and Codecov green, and `sonar` skipped (paused, #963).
- [x] 1.5 Record the owner's D12/D15 authorization on the tracking issue (`#973`), quoting the verbatim wording
  selected on 2026-11-29 (`"Use this wording"`) and naming its session:
  - the CI push of the proven server image to the owner's private ECR repository (design D12);
  - one synthetic go-live smoke event from the business application into a synthetic tenant (design D15).

  Verify that the issue comment exists and that `proposal.md` links it.

  Recorded on 2026-11-29 in https://github.com/nandohdc/bloodtrail/issues/973#issuecomment-7264611407, which
  `proposal.md` links. Posted by Antigravity under the owner's selected option `"Antigravity posts them
  (Recommended)"` (`2026-11-29T22:37:14Z`) in Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`. The
  record quotes verbatim the D12/D15 authorization wording selected by the owner (`"Use this wording"`) at
  `2026-11-29T22:31:45Z` in that same session:

  > I authorize the CI push of the collector server image to my private ECR repository, and one synthetic go-live
  > smoke event from the business application into a synthetic tenant.

## 2. Slice 1: asynchronous port, stored retention classes, PostgreSQL backend

- [x] 2.1 Add tests to the collector library that pin the asynchronous ingress. They should show that:
  - `submit()` returns a promise with and without storage;
  - a pending `put` holds back the outcome;
  - a rejected `put` is indeterminate;
  - two concurrent submissions of one identity give one `persisted` and one duplicate acknowledged `persisted`;
  - a stream body that fails authentication is never read;
  - an oversized stream stops being read once it passes `event_max_bytes`;
  - string and stream bodies of the same bytes give the same outcome.

  Verify that they fail on the synchronous ingress.

  P1 (#976) progress (commits `c584f6ac8bbc` and `38f634fc82c8`): tests `A1`
  (`packages/security-audit-collector/tests/ingress.test.ts`) and `A2`–`A5`
  (`packages/security-audit-collector/tests/storage.test.ts`) pin the asynchronous `submit()` and `StoragePort`
  items above, and all five fail on merge base `origin/main` (`1ed47ce445b4`).
  Completed in P3 (#978, commits `64c48c05c8b2` and `b9939e73e063`): tests `T1`–`T5`, `T7`, `T8`
  (`packages/security-audit-collector/tests/ingress.test.ts`) and `T6`
  (`packages/security-audit-collector/tests/storage.test.ts`) pin authenticate-before-read for missing,
  malformed, and invalid credentials (`T1`), bounded read and early release without draining at
  `event_max_bytes` (`T2`), text/stream outcome and counter equivalence across chunk sizes (`T3`), malformed
  stream/chunk/UTF-8 rejection (`T4`), mid-read stream errors (`T5`), byte-identical storage persistence and
  text duplicate recognition (`T6`), failed-close preservation (`T7`), and cross-realm `Uint8Array`/Node
  `Buffer` chunks (`T8`). All eight (`T1`–`T8`) fail on merge base `origin/main` (`05d37d8a7cf5`, `pass 0`,
  `fail 8`) and pass on the P3 branch.
- [x] 2.2 Make `StoragePort` asynchronous, make `submit()` always return a promise and accept a `string` or
  `AsyncIterable<Uint8Array>` body, and adapt `SqliteStorage`, the storage and ingress tests, and the
  package-contents probe. Update the Node binding's evaluation receiver to await `submit()`, keeping its
  statuses and its string-anchored receiver controls intact. Verify that:
  - `npm run validate --prefix packages/security-audit-collector` passes;
  - the `secure_delete` residue probe still passes;
  - `npm run validate --prefix packages/security-audit-sdk-node` passes, including the evaluation kit and
    receiver controls.

  P1 (#976) progress (commits `c584f6ac8bbc` and `38f634fc82c8`): `StoragePort` and `CollectorIngress.submit()`
  are asynchronous, with `SqliteStorage`, the collector tests, `check-package-contents.mjs`, and the Node
  binding's `examples/evaluation-receiver.ts` migrated; `npm run validate --prefix
  packages/security-audit-collector`, the `secure_delete` residue probe (`S12`), and `npm run validate --prefix
  packages/security-audit-sdk-node` (including the evaluation kit and receiver controls) pass.
  Completed in P3 (#978, commits `64c48c05c8b2` and `b9939e73e063`): `SubmissionBody = string |
  AsyncIterable<Uint8Array>` is exported from `packages/security-audit-collector/src/index.ts`, and
  `CollectorIngress.submit()` authenticates first, reads stream bodies up to `event_max_bytes` via
  `receiveStream()`/`readBounded()`, releases early without draining, and decodes strict UTF-8 (retaining any
  leading BOM). `npm run validate --prefix packages/security-audit-collector` (109 runtime tests, including
  `S12` `secure_delete` residue probe) and `npm run validate --prefix packages/security-audit-sdk-node`
  (including evaluation kit and receiver controls) pass.
- [x] 2.3 Add `storage.storedRetentionClasses`, with tests that:
  - an undeclared class is declined with `COLLECTOR_RETENTION_CLASS_DECLINED` before the port is called;
  - an empty or unknown class fails construction;
  - leaving it unset stores all three classes.

  Verify that the tests fail before the change and pass after.

  Completed in P2 (#977, commit `85fe6ece798b`): `StorageConfiguration.storedRetentionClasses` and
  `storedRetentionClassesOf()` in `packages/security-audit-collector/src/storage.ts` and `src/ingress.ts`, with
  validation choices recorded in `design.md` (D3). Tests `R1`–`R4` in
  `packages/security-audit-collector/tests/storage.test.ts` cover undeclared-class rejection before the port is
  called (`R1`), construction failure on empty/non-array/sparse/unknown declarations (`R2`), all three storable
  classes when unset (`R3`), and unchanged `policy_governed` rejection (`R4`). Against merge base `origin/main`
  (`be2faf0c8884`), `R1` and `R2` fail while `R3` and `R4` are null controls that pass by construction; all four
  pass after the change.
- [x] 2.4 Update the collector README (async usage, stored classes) and `CONTEXT.md` (add **live PoC** and
  **local PoC**). Verify that the README examples type-check under `npm run build`.

  P2 (#977) progress (commit `85fe6ece798b`): `packages/security-audit-collector/README.md` documents
  `storage.storedRetentionClasses`, its interaction with the fixed candidate durations, and an updated Storage
  example that type-checks against the built package.
  Completed in P3 (#978, commit `64c48c05c8b2`): `packages/security-audit-collector/README.md` documents
  `AsyncIterable<Uint8Array>` stream usage and its limits with an `IncomingMessage` example, and
  `packages/security-audit-collector/CONTEXT.md` adds **Live PoC** and **Local PoC**; all three TypeScript
  examples in `README.md` type-check (`tsc --noEmit --strict`) against the built package.
- [x] 2.5 Scaffold `packages/security-audit-collector-server`: a private, UNLICENSED, standalone `package.json` with
  the collector library by `file:` reference, `pg` and `@aws-sdk/rds-signer`, plus its dependency and scope gates.
  Give it the mandatory check set:
  - build, typecheck and runtime tests;
  - a production-only packed install whose closure is exactly the collector, `pg` and `@aws-sdk/rds-signer`;
  - a deterministic mutation control that plants a forbidden dependency and a forbidden built-in;
  - enforced line and branch coverage thresholds.

  Add it to `DECLARED_PACKAGES` and its test, the `Makefile` targets, the per-concern CI jobs,
  `sonar-project.properties`, and the `RELEASING.md` version table. Bare `make` skips the PostgreSQL suites
  with a "NOT run" notice, while `make governance-gates` and CI run them (design D8). Run
  `npm audit --omit=dev` on its lockfile. If anything is at or above the CI threshold, stop and report it for
  an owner decision; never add an override. Verify that:
  - `node .github/scripts/check-package-discovery.mjs` and its test pass with the server declared;
  - the mutation control fails the dependency and scope gates on its plants;
  - the packed install passes;
  - the coverage thresholds are enforced.

  Completed in P4 (#979, commits `ab9f046`, `41ae84e`, `365d2af`, `754d575`, `b8aa157`, `4e9c740`): private
  `UNLICENSED` workspace `packages/security-audit-collector-server` depending on
  `@bloodtrail/security-audit-collector` (`file:`), `pg` (`8.23.1`), and `@aws-sdk/rds-signer` (`3.1175.0`),
  registered in `DECLARED_PACKAGES` (7th workspace), `Makefile`, `.github/workflows/ci.yml` (`postgres:17`
  service in `sdk` and `coverage`, plus `sonar`), `sonar-project.properties`, and `RELEASING.md`. `npm audit
  --omit=dev` and `--audit-level=low` report `0` vulnerabilities; `check-package-discovery.mjs` and
  `.github/scripts/*.test.mjs` (192/192) pass; AST-based gate mutation controls `G0`–`G10` pass (dynamic
  `import()`, `require()`, non-literal specifiers, `getBuiltinModule` loader properties, lexical-scope
  `LANGUAGE_GLOBALS`/`APPROVED_HOST_GLOBALS` allowlist blocking computed-property, `Reflect`, and `global`
  evasion, plus `G6` storage-token restriction); packed production-only install passes; `test:coverage` passes
  (`97.57%` lines >= 90%, `87.91%` branches >= 80%, `95.24%` funcs).
- [x] 2.6 Extract the storage-port conformance suite so it runs against both `SqliteStorage` and `PostgresStorage`,
  and implement `PostgresStorage` with the design D4 schema and result mapping. Verify that the suite passes against
  a `postgres` service container in CI, and that a severed-connection test reports `indeterminate`. Create the
  migrator and writer roles in the migration (design D4), and verify that the writer is refused `CREATE`,
  `DROP`, `DELETE` and `TRUNCATE`, and that a planted `DELETE` grant makes that test fail.

  Completed in P4 (#979, commits `ab9f046`, `365d2af`, `8fb1e57`, `b8aa157`, `4e9c740`): `PostgresStorage`
  (`src/postgres-storage.ts`) and `migrate()` (`src/migrate.ts`) create `audit_records` (no secondary index),
  `collector_migrator`, and `collector_writer` (`SELECT`, `INSERT` only, revoking `CREATE` on `public` schema,
  `TEMP`/`CREATE` on the database, and stray table grants on every run, then verifying via
  `has_database_privilege` and `has_schema_privilege` before committing so non-owner `REVOKE` warnings fail
  closed), with explicit `pg.Pool` connection, query, and keepalive timeouts (`5_000` ms defaults) and
  SQLSTATE `40003` (`statement_completion_unknown`) mapped to `indeterminate`. Shared conformance suite
  `C1`–`C10` passes against both `SqliteStorage` (`:memory:`) and `PostgresStorage` (`postgres:17`), plus
  PostgreSQL-only `C11` (severed connection -> `indeterminate`), `C12` (refused login -> `failed`), `C13`
  (connect/query timeouts), and `C14` (`40003` -> `indeterminate`), and role suite `D1`–`D7` (refused
  `CREATE` tables/views/functions including `pg_temp`, `DROP`, `DELETE`, `TRUNCATE`, planted `DELETE` grant
  caught by `D2`, `StoragePort`-only verification in `D4`, and fail-closed verification on non-owner DBs in
  `D7`), 42/42 passing on `postgres:17`.
- [x] 2.7 Add the database connection layer: IAM tokens through `@aws-sdk/rds-signer` with connection lifetime under
  15 minutes, `verify-full` TLS against the bundled RDS CA, and the `COLLECTOR_DB_MODE=local` switch. Verify with
  tests that an untrusted certificate is refused, that a token is requested once per new connection, and that
  startup refuses local mode together with `COLLECTOR_ENV=live`.

  Completed in P5 (#980): added `src/rds-ca.ts`, `src/postgres-connection.ts`, and the bundled AWS RDS global CA
  (`certs/rds-global-bundle.pem`, downloaded from `https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem`,
  `SHA-256` `90a6f1a7978a1b1b096dca6c57511ca48d3b8cf052f8e704baf358f34ea2f21b`), wired `createPostgresStorage(config,
  dependencies)` to `@aws-sdk/rds-signer` per new connection with `maxLifetimeSeconds` capped strictly below 900s
  (default `600`s) and `verify-full` TLS 1.2+ (`rejectUnauthorized: true`, explicit `ca`), and added pure
  `loadDatabaseConfig(env)` refusing `COLLECTOR_DB_MODE=local` with `COLLECTOR_ENV=live` and rejecting password-bearing
  env/config paths in live/IAM mode (minor choices recorded in `design.md` D5). Tests `T1`–`T8` (`T1`–`T3`, `T4`,
  `T5a`–`T5e`, `T6`, `T7a`–`T7b`, `T8`) in `tests/postgres-connection.test.ts` fail against merge base `origin/main`
  (`8c0a01230bab`) and pass on the P5 branch (55/55 runtime tests on `postgres:17`, `98.55%` lines / `92.82%` branches /
  `97.87%` funcs; packed-install consumer loads the bundled RDS CA; `npm audit --omit=dev` reports `0`
  vulnerabilities).
- [x] 2.8 Update `CLAUDE.md`, `AGENTS.md`, `.hermes.md`, `README.md` and `SECURITY.md` wherever they state the workspace count, the
  collector's storage boundary, or that no real-user data is processed. Verify that `test:coherence` and the package-discovery check both pass.

  Completed in P4 (#979): updated `CLAUDE.md`, `AGENTS.md`, `.hermes.md`, `README.md`, `SECURITY.md`, and
  `CONTEXT-MAP.md` for the seven declared workspaces and the bounded `#973` (`add-collector-live-poc-deployment`)
  PoC scope (with real traffic gated on `#988`), verified by `test:coherence`, `check-package-discovery.mjs`,
  and `check-contract-version-currency.mjs`.

## 3. Slice 2: HTTP endpoint and API-key authenticator

- [x] 3.1 Implement the API-key authenticator over a mounted `keys.json` of application name to SHA-256 hash, using
  `timingSafeEqual`. Verify with tests that a missing, malformed or unknown key is rejected before the body is read,
  that the sender identity is the application name, and that no key value appears in any output, log or metric.

  Completed in P6 (#981): added `src/api-key-authenticator.ts` (`createApiKeyAuthenticator`) and `keys.json` loading in
  `src/config.ts` (`loadConfig`), comparing SHA-256 digests with `crypto.timingSafeEqual` across every configured entry
  without short-circuiting and resolving `senderIdentity` to the configured application name. Tests `A1`–`A6` in
  `tests/api-key-authenticator.test.ts` (seams S1 and S3) fail against merge base `4849b47` and pass on the P6
  branch, proving zero body bytes are read on missing/malformed/unknown keys, dual-hash key rotation preserves sender
  identity, and no API key sentinel or hash appears in any outcome, diagnostic, or metric.
- [x] 3.2 Implement `POST /v1/events` and `GET /healthz` on `node:http`, handing the request stream to `submit()`
  with the design D6 status and acknowledgment mapping. Make startup fail before listening when storage or any owner
  role is missing (D10). Verify with tests over a real socket that:
  - every ingress outcome gets its fixed status and body;
  - an oversized body is not buffered past the cap;
  - health discloses nothing;
  - the server never listens without storage.

  Completed in P6 (#981): added `src/http-server.ts` (`startCollectorServer`) and `src/config.ts` (`loadConfig`),
  passing `req.iterator({ destroyOnReturn: false })` straight to `CollectorIngress.submit()` with the design D6 status
  and acknowledgment map, bounded `requestTimeout`/`headersTimeout`/`connectionsCheckingInterval`, and D10 pre-listen
  refusal when storage or any owner role is missing. Real-socket tests `H1`–`H7`, `H9`, and `H10` in
  `tests/http-server.test.ts` fail against merge base `4849b47` and pass on the P6 branch, proving every reachable D6
  status/body (`201`, `200`, `401`, `413`, `400`, `422` schema/version/retention/scope, `409`, `503`
  failed/indeterminate, `500` internal error with log entry; `429` deduplication capacity is unreachable with storage
  enabled per D6), early `413` termination past `65,536` bytes, zero-body-byte `401` rejection, content-free
  `GET /healthz`, client-abort recovery, stalled-stream request timeout (`408`), and closed-port verification on
  missing storage or owners.
- [x] 3.3 Add `deliverSyntheticEvent` (design D13), then conformance tests that use it to drive the D11 composition
  (`createHttpDeliveryHandoff` over `createFetchHttpExchange` with `createBoundedDeliveryRetry`), as dev
  dependencies, against the real server over `PostgresStorage` on the CI container. The tests send the three live
  PoC events built by the SDK core as `operational_short`. Verify that:
  - a stored event and its retry are both `acknowledged`;
  - a storage failure is retryable;
  - every other rejection is permanent;
  - with two server instances sharing one database, one event gives one `persisted` and one duplicate acknowledged
    `persisted`.

  Completed in P6 (#981): added `@bloodtrail/security-audit-sdk-core` and `@bloodtrail/security-audit-sdk-node` as
  local `file:` devDependencies, added the shared dev-only `scripts/deliver-synthetic-event.mjs` (importing both SDKs
  by package name only), and added conformance suite `DC1`–`DC5` in `tests/delivery-conformance.test.ts` (failing on
  merge base `4849b47` and passing across 80/80 server tests on PostgreSQL 17 with `96.88%` lines / `89.24%`
  branches / `97.71%` funcs; `npm audit --omit=dev` and `--audit-level=low` report `0` vulnerabilities). Proves all
  three live PoC events (`authentication.succeeded`, `authentication.failed`, `session.created`) as
  `operational_short` and their retries are `acknowledged`, storage failures/indeterminate writes retry and recover or
  exhaust, non-storage rejections (`400`, `401`, `409`, `422`) are `non_retryable` with zero retries, and two server instances
  sharing one PostgreSQL 17 database produce one `persisted` and one duplicate acknowledged `persisted` sequentially
  and concurrently.
- [ ] 3.4 Add the metrics port and the per-request log line (D9). Verify with sentinel values in the body, key,
  sender and tenant that no sentinel appears in any log line or metric, and that the metrics port is not on the
  load-balanced `Service`.

  P7 (#982) progress: added `src/prometheus-metrics.ts` (`formatPrometheusMetrics`, `PROMETHEUS_CONTENT_TYPE`),
  `src/request-log.ts` (`formatRequestLogLine`, closed outcome vocabulary), `COLLECTOR_METRICS_HOST` /
  `COLLECTOR_METRICS_PORT` configuration with distinct-port validation in `src/config.ts`, separate metrics HTTP
  listener (`metricsAddress`, `GET /metrics` only) and per-request JSON line logging (`writeLogLine`, covering
  pipelined requests, post-body disconnects and TCP resets, `Upgrade: h2c` requests, `CONNECT` refusals with socket
  error protection, `499` mid-header and mid-body client aborts on fresh and reused sockets, missing/duplicate
  HTTP/1.1 `Host` headers, `408` timeouts, `431` header overflows, and `400` parse errors with prompt socket
  destruction) in `src/http-server.ts`, updated `README.md`, and recorded minor choices in `design.md` (D9, D13).
  Real-socket tests `M1`–`M6` in `tests/metrics-and-logs.test.ts` and `M7`–`M12` in `tests/request-log-lifecycle.test.ts`
  (seam S3) prove all 15 `IngressMetrics` counters
  are served label-free on a separate port, `/metrics` is `404` on the ingress port, half-open stalled connections are
  destroyed promptly, `CONNECT` and `Upgrade` resets never crash the server, `Upgrade: h2c` requests succeed normally,
  pipelined requests and edge-case disconnects emit one JSON line per request with strictly `outcome`, `status`, and
  accurate `latency_ms`, oversized headers return `431`, and no sentinel in the body, API key (or hash), sender,
  tenant, owner names, URL path, or error message appears in any response, log line, or metric (12/12 fail against
  merge base `2715f47612f7`, 12/12 pass on the P7 branch). The task box stays open until P8 (#983, task 4.2) creates
  the Kustomize `Service` manifests and verifies in `test:manifests` that the metrics port is absent from the
  load-balanced `Service` and exposed only on the cluster-internal metrics `Service`.
- [x] 3.5 Write the server README: endpoints, statuses, key rotation, configuration, and the known limits (VACUUM
  residue, backups, traffic from the load balancer to the pod, backend-only senders). Verify that each documented configuration variable
  is one the server reads.

  Completed in P6 (#981): documented endpoints, D6 status/Node SDK acknowledgment table, `keys.json` format and
  zero-downtime key rotation, all 20 configuration variables read by `loadConfig`/`loadDatabaseConfig`, storage
  semantics, and all four known limits in `packages/security-audit-collector-server/README.md`. Test `H8` in
  `tests/http-server.test.ts` parses the README Configuration table and verifies via an `env` Proxy passed to
  `loadConfig` that every documented variable is read by the server.

## 4. Slice 3: image, manifests, local PoC

- [ ] 4.1 Add the multi-stage Dockerfile (distroless Node 24, non-root, read-only root filesystem, RDS CA bundled)
  and the migrate entry point. Verify that the image builds, runs as non-root, and passes `/healthz`.
- [ ] 4.2 Add the Kustomize `base` and the `overlays/local` and `overlays/live` overlays, as in design D8. Verify
  that `kubectl kustomize` renders both overlays, and that the live overlay contains no database password, sets
  2 replicas, binds separate ServiceAccounts for the server and the migration `Job`, and carries placeholders
  only (design D8). Also verify that `test:manifests` lints every policy in `deploy/iam/` against the role table
  (design D14), and that a planted wildcard action fails it.
- [ ] 4.3 Add a `make` target for the local PoC, as design D14 describes. It starts LocalStack with the pinned
  configuration, creates RDS and a cluster (emulated EKS, or kind when the license lacks EKS), pushes the image
  through emulated ECR, applies `overlays/local`, runs the migration Job, and delivers a synthetic event with
  `deliverSyntheticEvent`. It also runs the enforced IAM checks with both controls, and prints diagnostics and
  cleans up on every exit. Verify that:
  - it reports `persisted` and reads the event back through the storage port;
  - each enforced denial passes with its null control and its enforcement-off control;
  - nothing it created is left behind unless `LOCAL_POC_KEEP=1`;
  - the documentation states that the emulator neither validates IAM tokens nor verifies TLS.

  The spike's findings are recorded in design D14 first.
- [ ] 4.4 Add the non-required `localstack` CI job on a GitHub-hosted runner, gated on `LOCALSTACK_AUTH_TOKEN` and
  running the 4.3 target without `DEBUG`. Verify that it renders as a skip when the secret is absent, that it is
  not in branch protection's required set, and that it clears the emulator volume when it ends.
- [ ] 4.5 Write the go-live checklist into the server README, naming each item's evidence:
  - the owner roles are named;
  - the deletion job has landed (separate issue);
  - an AWS check shows a wrong or expired token is refused;
  - `rds.force_ssl=1` is set;
  - automated backups are kept for 1 day, with no manual snapshot;
  - database storage is encrypted with the PoC's KMS key;
  - the load balancer is internal, with no public address;
  - Sonar has analysed the server workspace with no open vulnerability or security hotspot;
  - the business application tags `operational_short`;
  - the SDK tarball commit is recorded on the tracking issue;
  - the go-live smoke event (design D15) is acknowledged `persisted`.

  Add the read-only go-live evidence tool (design D15). Verify that every go-live item in the spec has a checklist
  line naming its evidence, that the tool's AWS calls are read-only, and that it holds no identifiers.

- [ ] 4.6 Document the producer integration in the server README: the D11 composition, the `operational_short`
  override, the go-live smoke event, and the `npm pack` commands for both SDK packages from a recorded commit.
  Verify that the packed tarballs install into a scratch project outside the repository, and that
  `deliverSyntheticEvent`, run against them, delivers a synthetic event to the local PoC as `persisted`.

- [ ] 4.7 Add `.github/workflows/live-poc-image.yml` as design D12 describes: build once, prove the archive with
  the 4.3 target, then push the same bytes from the `live-poc` environment. Verify that:
  - the workflow renders;
  - no push, pull request, fork or Dependabot event can reach the push job;
  - the push job is bound to the `live-poc` environment and checks the digest before pushing;
  - its only third-party action is pinned by full commit SHA;
  - it is not among branch protection's required contexts.

  The owner's first approved run records the pushed digest on the tracking issue.

## 5. Verification

- [ ] 5.1 Run `make governance-gates` on the final technical commit and record the result. Verify that every
  workspace, including the server, passes.
- [ ] 5.2 Run `openspec validate add-collector-live-poc-deployment --strict` and
  `check-design-pattern-governance --phase final`. Verify that both pass on the final technical commit.

## Workflow follow-up

- Fold the delta specs into `openspec/specs/` in their own PR, then archive the change in a separate PR with a merge
  commit.
- Each pull request is reviewed by a different model in a separate conversation (design D16; under 2026-11-29
  decisions in Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`: selected `"Drop Codex"` at
  22:35:17Z, selected `"A different model (Recommended)"` at 22:35:17Z, and selected `"Separate conversation
  (Recommended)"` at 22:30:05Z). Each review is recorded as an AI review, never as an approval.
- The live PoC opens to real traffic only after every go-live checklist item is recorded as met.
