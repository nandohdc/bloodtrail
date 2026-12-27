# Tasks: `add-presented-identifier-reference`

Task groups complete in order. Do not begin Group 2 until `add-collector-live-poc-deployment` (`#973`) is archived on `main` (step `P11c`). Proposal, implementation, fold, and archive land in separate PRs (Q14).

## 1. Planning and Governance Baseline (PR 1 — Proposal, G7a)

- [x] 1.1 Author proposal (`proposal.md`), design (`design.md`), four capability delta specs (`security-audit-event-contract`, `security-audit-sdk-core`, `security-audit-collector`, `fraud-evidence-profile`), Contract Reuse Assessment (`contract-reuse.json`), and design-pattern assessment (`assessment.source.json` → `assessment.json`) covering `#863` Q1–Q17 (`issuecomment-7086826824`). Evidence: authored under `openspec/changes/add-presented-identifier-reference/` (11 planning files, generated `assessment.json` verified byte-identical via `generate-assessment.mjs --check`).
- [x] 1.2 Verify proposal-only scope and run OpenSpec `1.9.0` strict validation, `generate-assessment.mjs --check`, design-pattern governance assessment and final phases, dual-check, normative-precedence candidate/merge checks, and CRA validation. Evidence: all planning, OpenSpec `1.9.0` (`18/18`), design-pattern governance (assessment + final + dual-check), normative-precedence (candidate + merge), CRA (`CRA-validated pass` for this change, `approved skip` for the other two active changes), currency, package-discovery, and git-state gates exited `0`.
- [ ] 1.3 Confirm `add-collector-live-poc-deployment` (`#973`) is archived on `main` (`P11c`) before opening Group 2 implementation (`decisions-2026-11-29.md`, session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`, selected `"Accept all (Recommended)"`, item 6).

## 2. Contract `2.2.0` Source, Generators, and Preserved `2.1.0` Validator (PR 2 — Implementation, G7b)

- [ ] 2.1 Preserve the exact frozen `2.1.0` standalone validator bytes in `packages/security-audit-collector/src/generated/schema-validator-2.1.0.generated.cjs` (and `.d.cts`) and record its SHA-256 digest in `packages/security-audit-collector/scripts/check-validator-drift.mjs` before regenerating `2.2.0`.
- [ ] 2.2 Update `contracts/security-audit/source/contract.source.json` to `2.2.0` with closed top-level `presented_identifier.{reference,scope_id,key_id}`, `claimed_identity` authority-matrix entry, and contract ADR; update `contracts/security-audit/scripts/generate-artifacts.mjs` with `hmac-sha256-base64url` / `opaque-identifier` patterns, Draft 2020-12 two-event allow-list (`authentication.failed` and `authentication.succeeded`), and positive/negative fixtures; regenerate and pass `npm run validate --prefix contracts/security-audit`.

## 3. SDK Core `2.2.0` Projection, Branded Constructor, and Validation (PR 2 — Implementation, G7b)

- [ ] 3.1 Update `packages/security-audit-sdk-core/scripts/generate-contract.mjs` and regenerate `src/generated/` for `2.2.0`, exposing `presented_identifier?: PresentedIdentifierContext` on `AuthenticationFailedEventInput` and `AuthenticationSucceededEventInput` only.
- [ ] 3.2 Add `presentedIdentifier()` branded constructor, `PresentedIdentifierContext` type, and `"presented_identifier"` `AuditBrandKind` in `src/context.ts`; integrate into `AuditContextFrame`, frame merging, `src/events.ts`, `src/validation/schema.ts`, `src/validation/semantic.ts`, `src/index.ts`, `scripts/check-exports.mjs` (62 values / 93 types), `adr/012-frozen-public-api-surface.md`, and `tests/verification/authority-scope.test.mjs` (36 constructors / 20 brand kinds).
- [ ] 3.3 Write red-first tests at SDK Core's public event methods and generated schema validator covering: deterministic host HMAC vectors (no login surface), lookup-namespace and `key_id` separation, known vs unknown first-factor parity, omitted identifierless flows, `mfa_failed`/`rate_limited` non-target preservation, forged/cloned/duplicate-copy constructor rejection, disallowed-event refusal across all 22 other events (per-call and ambient frame), non-re-keying under transformation hooks, and `risk.model.provenance` `client_claim` floor.

## 4. Collector Version Registry, Synchronized Pins, and Verification (PR 2 — Implementation, G7b)

- [ ] 4.1 Implement the collector multi-version validator registry (`["2.1.0", "2.2.0"]`) in `packages/security-audit-collector/` (`generate-bounds.mjs`, `schema.ts`, `version.ts`, `copy-generated.mjs`, `check-validator-drift.mjs`, `check-package-contents.mjs`, `compatibility.json`) with red-first tests for mixed `2.1.0`/`2.2.0` admission and storage, `2.1.0` rejection of `presented_identifier`, `2.2.0` disallowed-event rejection, cross-version conflict detection under the same `(scope, event.id)`, restart deduplication, unchanged `2.1.0` row readability without SQLite migration, and packed-tarball availability of both validators.
- [ ] 4.2 Advance every contract version pin in `CLAUDE.md`'s table and all seven workspaces atomically (`sdk-core` coherence, compatibility, immutability, changed-paths, provenance, lifecycle; `sdk-node` `compatibility.json` with unchanged exports and `2.1.0` outbox relay test; `collector-server` README, script, and test pins; `openspec/scripts/contract-reuse/check.mjs`; `openspec/governance/schemas/contract-reuse.schema.json` adding `security-audit@2.2.0` to both enums while keeping `2.1.0`; `openspec/tests/contract-reuse/` seed and fixtures; `contract-reuse.json`; `.github/scripts/check-contract-version-currency.mjs` and current-tense docs across packages, `CLAUDE.md`, `README.md`, `SECURITY.md`, and `RELEASING.md`).
- [ ] 4.3 Verify all workspaces (`check:generated` before `validate`, `make governance-gates`, `check-contract-version-currency.mjs`, `check-package-discovery.mjs`, OpenSpec `1.9.0` strict, governance checks) and verify `openspec/scripts/contract-reuse/check.mjs` in a disposable clone against a base commit that already carries `2.2.0` (`#426`).

## 5. Canonical Fold and Normative-Precedence Pin (PR 3 — Fold, G7c)

- [ ] 5.1 Fold the four delta specs (`security-audit-event-contract`, `security-audit-sdk-core`, `security-audit-collector`, `fraud-evidence-profile`) into `openspec/specs/` and add the recomputed immutable `CURRENT` pin set under `openspec/governance/normative-precedence-pins/`.
- [ ] 5.2 Run fold verification gates (`openspec@1.9.0 validate --all --strict`, `check-design-pattern-governance.mjs --phase final`, `run-governance-dual-check.mjs`, `check-normative-precedence.mjs --stage candidate` and `--stage merge`, CRA checks, and `check-contract-version-currency.mjs`).

## 6. Governed Archive (PR 4 — Archive, G7d)

- [ ] 6.1 Archive with `TZ=UTC npx -y @fission-ai/openspec@1.9.0 archive add-presented-identifier-reference`, staging both sides of the move, and land via merge commit; open Criterion 1 / Criterion 4 synthetic remeasurement as a separate post-archive OpenSpec change (Q15).
