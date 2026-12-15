# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A contract-bound security audit event system: one canonical event contract (`contracts/security-audit/`, version `2.1.0`, frozen) plus a framework-independent TypeScript SDK core (`packages/security-audit-sdk-core/`) whose types, constants, catalog, and schema validator are **generated** from the contract.

The contract is the product; the SDK is a projection of it. Two boundaries govern everything:

- **Authorization boundary.** The SDK is an isolated technical candidate. Production deployment, real-user data, framework instrumentation, transports, exporters, collectors, queues, outboxes, storage, SIEM integration, analytics, detection, browser telemetry, and cryptographic audit-log chaining are all **unauthorized**, except for the bounded local PoC and live PoC scope governed by OpenSpec change `add-collector-live-poc-deployment` (#973; real traffic remains gated on the #988 go-live checklist). Only a transport-neutral sink interface and non-production test sinks exist elsewhere. None of these may be added incidentally alongside another change — each needs its own OpenSpec change and explicit authorization. `test:scope` enforces this mechanically.
- **Canonical boundary.** Bloodtrail is canonical. OCSF 1.8.0 is export-only, OpenTelemetry 1.59.0 / SemConv 1.43.0 are transport-only, CloudEvents 1.0.2 is optional-envelope-only. No external standard may redefine event identity, actor, tenancy, resource ownership, authorization decision, outcome, delivery class, or schema version.

## Workspaces and commands

**There is no root `package.json`.** Every workspace is standalone — use the root `Makefile` (`make` runs the fast product loop), or run npm commands with `--prefix`.

| Workspace | Node engines | Purpose |
|---|---|---|
| `packages/security-audit-sdk-core/` | `>=24 <25 \|\| >=26 <27` | the platform-neutral SDK core (`@bloodtrail/security-audit-sdk-core`, private, `UNLICENSED`, never published) |
| `packages/security-audit-sdk-node/` | `>=24 <25 \|\| >=26 <27` | the Node binding and delivery primitives; public API frozen (#111), widened only through a governed change |
| `packages/client-evidence-browser/` | `>=24 <25 \|\| >=26 <27` | non-production browser evidence collection (#117, #124) |
| `packages/security-audit-collector/` | `>=24 <25 \|\| >=26 <27` | the collector library; asynchronous storage port with `SqliteStorage` as its single embedded backend |
| `packages/security-audit-collector-server/` | `>=24 <25 \|\| >=26 <27` | the deployable collector service for the #973 PoC (`PostgresStorage`, migration, and server gates) |
| `contracts/security-audit/` | `>=26.5.0` | the canonical contract, frozen at `2.1.0` |
| `research/browser-telemetry/` | `>=26.5.0` | isolated investigation, not shipping code |

**Seven workspaces, and `make` runs all seven.** `.github/scripts/check-package-discovery.mjs` asserts
both that the declared package list matches what is on disk and that every covering `make` target
actually invokes each one — added after `make` reported green across "all four workspaces" while
never running the collector (#412). Bare `make` skips the server's PostgreSQL suites with a `"NOT run"`
notice when `COLLECTOR_TEST_PG_URL` is unset; `make governance-gates` starts a throwaway `postgres:17`
container when `COLLECTOR_TEST_PG_URL` is unset and runs them.

```bash
# Fast product development loop (~45s local) — use during active development
make                                                            # Bare invocation runs the product loop across every declared workspace
# or via direct workspace commands:
npm run test:matrix --prefix packages/security-audit-sdk-core  # SDK core product loop (~25s local)
npm run validate --prefix packages/security-audit-sdk-node     # Node binding: typecheck, build, tests, scope, exports, deps, package (~12s local)
npm run validate --prefix packages/client-evidence-browser     # Browser evidence: typecheck, build, tests, scope, deps, package
npm run validate --prefix packages/security-audit-collector    # Collector: generated-artifact drift, tests, scope, deps, package (~13s local)
npm run validate --prefix packages/security-audit-collector-server  # Collector server: typecheck, build, tests, scope, deps, package (PostgreSQL suites read COLLECTOR_TEST_PG_URL)
npm run validate --prefix contracts/security-audit             # Contract validation (~1s local)
npm run lint --prefix research/browser-telemetry && npm test --prefix research/browser-telemetry  # Research harness (~3s local)

# Full gate chains — run before pushing
make governance-gates                                           # Runs full validation across every declared workspace (~13-20min local; states cost upfront)
# or via direct workspace commands:
# sdk-core validate (~12-20min on its own): 94-95% of it is test:verification (governance gate mutation testing, proving gates fail closed, not product test assertions)
npm run validate --prefix packages/security-audit-sdk-core
npm run validate --prefix packages/security-audit-sdk-node
npm run validate --prefix packages/client-evidence-browser
npm run validate --prefix packages/security-audit-collector
npm run validate --prefix packages/security-audit-collector-server
npm run validate --prefix contracts/security-audit

# Matrix-safe subset (no git/package/coherence gates) — also used when running across Node majors
npm run test:matrix --prefix packages/security-audit-sdk-core

# Canonical verification: wipes node_modules, npm ci, every gate, plus strict OpenSpec validation.
# Heavier than `validate` and needs the `openspec` CLI on PATH.
npm run verify --prefix packages/security-audit-sdk-core
```

**Every figure above is a measurement, not a threshold.** The local ones were taken on 2026-09-10
with `time make <target>` on an Apple Silicon workstation (Darwin arm64, node v26.8.1, npm 11.19.0),
warm, with dependencies installed. Re-derive a local figure the same way. Re-derive a CI figure from
the interval between one npm script's banner and the next in the job log — the job's own step timing
also covers checkout, `npm ci` and the matrix legs, which is why the `sdk` job total and the step
total disagree so widely.

The spread is large and is not noise to average away. `test:verification` measured 258s, 301s, 321s,
344s, 681s, 1022s and 1234s across seven consecutive green `main` runs of unchanged code (runs
`34478007327`, `34436080971`, `34440060205`, `34437677579`, `34430899289`, `34426872820`,
`34479556234`), and 700s to 1164s locally in one afternoon. The cause is runner shape — the scanner
reports `Available processors: 2` — and it is #306, not the code under test. Use these numbers to
decide whether to run a chain before pushing. Never as a service level, and never to estimate CI
wall-clock from a local run.

There is **no ESLint or Prettier** anywhere. `lint` exists only in `research/browser-telemetry` and is a syntax check. Strict `tsc`, SonarQube, and CodeScene serve the linter's role.

### Running one test

```bash
cd packages/security-audit-sdk-core

# Runtime tests: TypeScript in tests/*.test.ts, compiled into dist-tests/ before running
npm run build && npx tsc -p tsconfig.test.json
node --test dist-tests/f08-retention.test.js

# Verification tests: plain .mjs, run directly from source
node --test tests/verification/f08-mutations.test.mjs

# Type tests are compile-only (positive and negative assertions)
npm run test:types
```

Verification tests **must operate on a disposable clone** via `tests/verification/disposable-git.mjs`, never on the live tree. Sibling test files snapshot the live package in parallel, so a write to the working tree corrupts *other* test files, not just the one doing the writing.

### Targeted gates (all `--prefix packages/security-audit-sdk-core`)

| Script | Enforces |
|---|---|
| `check:generated` | `src/generated/` matches the contract byte-for-byte; regenerate with `npm run generate` |
| `test:scope` | the authorization boundary — forbidden filenames, imports, exports, and undeclared platform coupling |
| `test:contract-immutability` | the frozen contract was not mutated |
| `test:compatibility` | `compatibility.json` still holds, including the pinned toolchain |
| `test:coherence` | package identity, version, engines, event counts, and consumer docs all agree |
| `test:changed-paths` | lifecycle-aware staged scope (see below) |
| `test:git` | whitespace, final newlines, and an empty Git index |
| `test:verification` | the mutation/evidence suite in `tests/verification/` (~12-20min local, 94-95% of the `validate` chain; proves governance gates fail closed, not product assertions) |

## Architecture

### Generation pipeline

```
contracts/security-audit/source/contract.source.json      ← single source of truth
  ├─ scripts/generate-artifacts.mjs → catalog/ registries/ policies/ docs/ adr/ schema/
  └─ packages/security-audit-sdk-core/scripts/generate-contract.mjs
       ├─ src/generated/contract.generated.ts          types, EVENT_CATALOG, EVENT_METHODS,
       │                                               FIELD_POLICY, REGISTRIES, error codes
       └─ src/generated/schema-validator.generated.cjs standalone Ajv 2020 validator (CJS)
```

**Never hand-edit generated output.** The fix is always in the generator, never in its output. `check:generated` compares byte-for-byte, and generation must stay deterministic and locale-independent (the generators sort by code point deliberately, not `localeCompare`).

### SDK runtime flow

`src/sdk.ts` exposes 24 named event methods, one per catalog entry, all funnelling into `#emitNamed`:

1. **Lifecycle guard** — the SDK is `ready` / `shutting_down` / `shut_down`; anything but `ready` fails immediately.
2. **Operation resolution** (`src/operations.ts`) — an `AuditOperationHandle` is an opaque frozen object; its real state lives in a module-private `WeakMap` keyed by handle identity, so a cast or hand-rolled object cannot forge one. Handles carry commit-state transitions (`markCommitted`, `markCompensated`, …) and a reserve/complete/release protocol that makes duplicate terminal-success emission impossible.
3. **Event construction** (`src/events.ts`) — merges the configured authoritative context, the ambient `AsyncLocalStorage` frame, and per-call input; derives name/category/action/lifecycle/outcome/commit-state/delivery-class from the catalog definition; applies registered field-transformation hooks; validates; deep-freezes.
4. **Validation** (`src/validation/`) — normalize (`structuredClone` + JSON round-trip, rejecting non-plain prototypes, getters, cycles, functions, symbols, BigInt) → prohibited-data scan → generated-Ajv structural check → semantic check (tenant-scope policy, causality, authority rules) → post-transformation rescan.
5. **Sink handoff** (`src/sink.ts`) — a bare `emit`/`flush?`/`shutdown?` interface. In-flight promises are tracked so `shutdown()` can drain them under a timeout.

### Invariants to preserve when editing

- **Results, not exceptions.** The public API returns `AuditResult<T>` (`{ ok: true, value }` | `{ ok: false, error }`) and never throws across the boundary. The single exception is configuration: `createSecurityAuditSdk` throws `SecurityAuditSdkError` at construction. Errors are safe by construction — code, category, and a bounded path only, never caller data.
- **Unforgeable authority.** `src/context.ts` brands values (`authoritativeActor`, `claimedTenant`, `sessionEvidence`, …) through a module-private `WeakMap` registry, not symbols — `structuredClone` silently drops non-enumerable symbols, which is why the earlier approach was abandoned. Only the constructors in that file can insert registry entries. Client-supplied claims must stay type-distinguishable from server-authoritative values.
- **No premature success.** Terminal commit states may only originate from a real operation snapshot; a caller cannot pass `event.commit_state: "committed"` without having transitioned a handle.
- **Zero runtime dependencies.** `node:async_hooks` and `node:crypto` are the only permitted non-relative imports in `src/`. `dependencies`, `peerDependencies`, and `optionalDependencies` must stay empty.

## Gates that will bite you

**`test:changed-paths` is lifecycle-aware.** It reads `packages/security-audit-sdk-core/verification-lifecycle.json`, which names the governed OpenSpec change, its `proposalBaseline` commit, and protected prefixes. Mode auto-resolves to `active` when the change directory exists and `archived` when exactly one dated archive does; override with `SDK_VERIFICATION_MODE` / `SDK_VERIFICATION_CHANGE` or `--mode` / `--change`. Consequences:

- Writes to `contracts/security-audit/`, `openspec/specs/security-audit-event-contract/`, or the archived contract change are rejected outright.
- `openspec/specs/security-audit-sdk-core/` may change only in `archived` mode — that is, through archiving, not by hand.
- **A new, uncommitted file under `src/` fails the gate** unless its exact path is listed in `ownership.reviewedNewSdkSourcePaths` in `verification-lifecycle.json`.

**`test:git` requires an empty Git index.** Verification runs *before* `git add`, not after. It also rejects a missing final newline, any CR byte, and any trailing whitespace in every file changed since the baseline — including new Markdown, YAML, and JSON. A stray trailing space fails CI.

**`validate` runs `generate` first**, which rewrites `src/generated/` and would mask committed drift. Run `check:generated` *before* `validate` to catch it, exactly as CI does.

**A contract version move must advance every pin at once.** The canonical version appears in more
places than `npm run generate` reaches, and `1.0.0 → 1.1.0` (#95) left three of them behind — each
failed *after* the move landed rather than in the change that made it. The full set, none of which
regeneration updates:

| Pin | Where |
|---|---|
| `metadata.schema_version`, `catalog_version`, `field_policy_version`, `schema_id`, `catalog_id` | `contracts/security-audit/source/contract.source.json` — everything else under `contracts/` and `src/generated/` follows from `npm run generate` |
| `expected.contractVersion` | `packages/security-audit-sdk-core/scripts/check-coherence.mjs` |
| `contractVersion` | `packages/security-audit-sdk-core/scripts/check-compatibility.mjs` |
| the approved-version guard | `packages/security-audit-sdk-core/scripts/check-contract-immutability.mjs` |
| the lifecycle contract-version assertion | `packages/security-audit-sdk-core/scripts/check-changed-paths.mjs` |
| `contractVersion`, `supportedContractVersions`, and the range minimum and maximum | `packages/security-audit-sdk-core/compatibility.json` |
| `contractVersion` | `packages/security-audit-sdk-core/contract-provenance.json` |
| `contract.version` | `packages/security-audit-sdk-core/verification-lifecycle.json` |
| `contractVersion` | `packages/security-audit-sdk-node/compatibility.json` |
| `SUPPORTED_CONTRACT_VERSIONS` and the packed probe fixture | `packages/security-audit-collector/scripts/check-package-contents.mjs` |
| `collector.supportedContractVersions` — asserted against the generated set by storage arm S21 | `packages/security-audit-collector/compatibility.json` |
| `REQUIRED_CONTRACT` | `openspec/scripts/contract-reuse/check.mjs` |
| both `contract` enums — **add** the new version and **keep** the old, or archived CRA records stop being structurally valid | `openspec/governance/schemas/contract-reuse.schema.json` |
| the fixture seed and the eight CRA fixtures | `openspec/tests/contract-reuse/` |
| every current-tense statement naming the contract version, gated by `.github/scripts/check-contract-version-currency.mjs` — the coherence rule `adr-contract` asserts only that the new version appears *somewhere* across all ADRs, never that the old one is absent | `packages/security-audit-sdk-core/{API,MIGRATION,README,SECURITY}.md`, its `adr/`, both bindings' `src/`, the collector's `README.md`, and `CLAUDE.md`, `README.md` and `SECURITY.md` |

**The CRA pin fails open exactly once.** `check.mjs` validates the *reviewed range baseline*, not the
working tree, precisely so a version transition cannot invalidate its own assessment. That means it
passes for the version-move PR itself — whose base still carries the old version — and fails for
every PR opened after the merge (#426). Verify a version move against a base that already carries
the new version, not only against its own PR.

**`test:coherence` pins constants** — package name and version, Node engines, TypeScript range, catalog counts, task counts. Changing one of them means updating `compatibility.json` and `verification-lifecycle.json` in the same change.

**CodeScene cannot see `readonly` parameters.** CLI 1.0.37 silently skips any function whose parameter list uses the `readonly` type modifier (`tags: readonly string[]`), so such a function is never scored and never reaches the gate regardless of its complexity. `ReadonlyArray<T>` is analysed normally, and `readonly` inside an interface is unaffected. SonarQube does flag this code — treat the two analysers as complementary. Do not read a green `codescene delta` as proof a function is healthy.

## Workflow

**Changes go through OpenSpec, not straight to code.** Use the `openspec-*` skills rather than editing change directories by hand: `openspec-propose` / `openspec-new-change` to start, `openspec-continue-change` / `openspec-update-change` / `openspec-apply-change` to work it, `openspec-verify-change` before commit, `openspec-archive-change` / `openspec-sync-specs` to land it. `openspec/specs/<capability>/spec.md` states what the system must do; a change's `specs/` entries are **deltas**, not replacements.

Task groups in an active change must complete in order — `check-coherence` rejects starting a later group early, and merge/archive tasks must remain unchecked while the change is active.

The skill directories `.claude/skills/`, `.agents/skills/`, and `.hermes/skills/` are per-tool copies generated by the `openspec` CLI. Regenerate with `openspec update`; do not hand-edit them.

**Batch routine documentation updates.** `CLAUDE.md`, `AGENTS.md`, `.hermes.md`, and `CONTRIBUTING.md` are `governance_core` paths. Modifying them triggers `governance_core_path` and forces a full assessment with 15-dimension security justifications. Never touch them incidentally alongside an unrelated bounded change (such as an SDK bugfix or test helper). Defer routine documentation edits to dedicated batched documentation changes.

**Commits.** Conventional Commits, validated on the PR title *and every commit subject* in the PR. Allowed types: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `security`, `style`, `test`. Use separate commits for proposal, implementation, and archive — never mixed. Stage an explicit allowlist; leave unrelated untracked files alone. Run read-only semantic verification *before* committing, and do not regenerate, reformat, or rerun tests on an already-verified candidate.

**Branches.** Rebase, never `git merge main` into a PR branch — a `Merge branch 'main' into …` subject has no exemption from the conventional-commits check and blocks the PR. The exception is a branch under concurrent automation, where rebasing rewrites history beneath the other writer; prefer pausing the automation and rebasing once idle. For stacked PRs, retarget B onto `main` **before** merging or deleting A's branch: squash-merging A and deleting its branch closes B outright rather than retargeting it. Never `git push -u` from the primary checkout while a worker is running; use `git push origin HEAD:<branch>` (no `-u`, no config write) or push from a worktree.

`main` is protected, but only by required status checks: there is no CODEOWNERS file and
`required_pull_request_reviews` is null, so `reviewDecision` is empty on every PR and GitHub
supplies no approval gate. `enforce_admins` is false, so PRs land with `gh pr merge --admin`.
That flag bypasses nothing but the checks' blocking effect — never treat it as a substitute for
the checks themselves being green. Review is a human and process obligation that GitHub does not
enforce here. **AI review is not approval**; bind formal reviews to the exact reviewed commit hash.

## CI

`.github/workflows/ci.yml` runs on pushes to `main` and on every PR. Branch protection requires **ten** contexts to merge: `ci / lint`, `ci / test`, `ci / audit` (research), `sdk`, `contract`, `coverage`, `sonar`, `conventional-commits`, `codescene delta`, and `design-pattern-governance`. Not required: the CodeScene App's own Check Run (its context name varies by base branch) and `release-please`. Count the reported contexts against that ten rather than trusting an empty pending list: `gh pr checks --required` lists only contexts that have reported, so a check that never started is invisible there.

A red `sonar` is more often the self-hosted server than the code — the job already retries once after a 30s wait, and its "Explain quality gate failure" step prints the failing conditions so triage does not need the dashboard.

Releases are managed by Release Please from Conventional Commits. A release versions `version.txt` and a `vX.Y.Z` tag only: **no package is ever published**, no `package.json` version moves, and a tag does not lift the authorization boundary. See `RELEASING.md`.

## Related documents

`README.md` (boundaries, gates, CI) · `CONTRIBUTING.md` (workflow, commits, branch mechanics) · `RELEASING.md` · `SECURITY.md` · `packages/security-audit-sdk-core/{API,SECURITY,MIGRATION}.md` · `.hermes.md` (the agent working agreement this file overlaps — keep the two consistent).

## Agent skills

### Issue tracker

Engineering work is tracked in **GitHub Issues**. Hermes Kanban is retained for fleet
runs but is not authoritative for execution state — do not read the board to decide
what is done. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles are GitHub labels of the same name — `needs-triage`,
`needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See
`docs/agents/triage-labels.md`.

### Domain docs

Domain documentation uses a multi-context layout with a root `CONTEXT-MAP.md`, per-context `CONTEXT.md` files, and scoped ADR directories. See `docs/agents/domain.md`.
