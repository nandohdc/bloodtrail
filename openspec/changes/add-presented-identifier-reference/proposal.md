## Why

Stage P run 3 (`openspec/changes/archive/2026-10-22-verify-fraud-evidence-sufficiency/harness/results/p-attr-run-3.json`, SHA-256 `c481726303809c205c251b8f069b86f55a671d188f4f6cdabac1f431665dc67a`) proved that canonical contract `2.1.0` has no field that honestly carries a failed login's target: `criterion_1` failed with `gap_owner: "Bloodtrail contract"`, 25 accepted candidates were evaluated and none qualified, and system ADR 0014 (`#805`) records that synthetic fraud evidence-sufficiency is not met on `2.1.0`.

G33 (`https://github.com/nandohdc/bloodtrail/issues/795#issuecomment-6134522416`) requires closing a proven gap through a separate governed contract minor version, never by redefining an existing field, sequenced after `define-normative-precedence-lifecycle` (`#972`). Workstream F (`#972`) and its companion signature-removal change (`#1004`) are now folded, activated, and archived on `main` (`https://github.com/nandohdc/bloodtrail/issues/863#issuecomment-8084326283`), clearing the Q17 prerequisite so this proposal may open.

The design requirements for this change come from triage decisions Q1–Q17 recorded on `#863` (`https://github.com/nandohdc/bloodtrail/issues/863#issuecomment-7086826824`, 2026-11-22) and the sequencing hold recorded in `decisions-2026-11-29.md` (Claude Code desktop session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`, `2026-11-29T22:30:05Z`, selected `"Accept all (Recommended)"` for `"Eight smaller decisions"`, item 6: `"6. #863's implementation waits for the live PoC change's archive."`). Accordingly, this PR opens the planning proposal only; implementation waits until `add-collector-live-poc-deployment` (`#973`) is archived (step `P11c`).

## What Changes

- **Contract `2.1.0` → `2.2.0` additive minor move (`security-audit-event-contract`).** Add an optional top-level closed object `presented_identifier` with members `{reference, scope_id, key_id}` and fixed `client_claim` trust, never placed inside `authentication.*`. Permit it on exactly `bloodtrail.audit.authentication.failed` and `bloodtrail.audit.authentication.succeeded`, rejecting it structurally and in Core on every other event. Specify `reference` as the canonical 43-character unpadded base64url encoding of the full 32-byte host-computed HMAC-SHA-256 result, `scope_id` and `key_id` as non-secret opaque identifiers of at most 64 characters each, privacy class `restricted`, and field policy not `transform_required` (`conditionally_allowed`).
- **Host-computed keyed reference semantics (Q4, Q5, Q6, Q7, Q8, Q9, Q10).** The host computes the HMAC-SHA-256 reference over a versioned UTF-8 JSON array of `[domain_tag, "authentication", scope_id, identifier_kind, canonicalization_version, key_id, canonical_identifier]` (excluding login surface), using one key per lookup namespace (platform-wide before tenant resolution, or per-tenant when identifiers are tenant-scoped) and the authentication authority's own versioned lookup-canonical form. Known and unknown first-factor identifiers undergo identical computation and presence policy; identifierless flows omit the object; `mfa_failed` and `rate_limited` failures may carry it only when the host still holds the identifier presented in the same login transaction, never computed from stored account identifiers, and still carry no subject, credential reference, or account target.
- **SDK Core `2.2.0` projection and branded constructor (`security-audit-sdk-core`).** Advance SDK Core to contract `2.2.0` (`EXACT_ONE`), add a dedicated `WeakMap`-backed branded `presentedIdentifier()` constructor and `PresentedIdentifierContext` type to the frozen public export surface, integrate `presented_identifier` into `AuditContextFrame`, frame merging, event assembly, generated inputs (for `authentication.failed` and `authentication.succeeded` only), and runtime schema/semantic validation, and keep transformation hooks from re-keying it.
- **Collector multi-version validator registry (`security-audit-collector`).** Preserve the exact frozen `2.1.0` standalone validator alongside the newly generated `2.2.0` validator, dispatch each submission to its declared version's validator across supported set `["2.1.0", "2.2.0"]`, keep deduplication identity and SQLite/PostgreSQL storage schemas unchanged (no migration), and keep `2.1.0` outbox records relaying unchanged without upconversion.
- **Fraud-evidence profile update (`fraud-evidence-profile`).** Amend the profile in this change to permit only the keyed reference in `presented_identifier` on `2.2.0`, keep raw login identifiers prohibited, permit per-target grouping by `(scope_id, key_id, reference)` on `2.2.0`, add key-rotation guidance (rotate on a period longer than the consumer's correlation window; never compare references across different `key_id` values), and keep all `2.1.0` prohibitions scoped to `2.1.0`.
- **Synchronized version pins, CRA fixtures, and fold pin.** Advance every contract version pin listed in `CLAUDE.md` (plus `packages/security-audit-collector-server/` and `RELEASING.md`) in one implementation PR after `P11c`, add `"security-audit@2.2.0"` to both `contract-reuse.schema.json` enums while keeping `2.1.0`, update CRA fixtures, re-verify CRA against a base already carrying `2.2.0`, and recompute the normative-precedence pin set in the separate fold PR.

### Explicit Non-Goals and Deferrals

- Password-reset requests and registration attempts are deferred to `#996` (Q3).
- A credential type for first-factor passkeys is deferred to `#997` (Q6).
- `#817` remains deferred to a future contract major version.
- Criterion 1 and per-target count (criterion 4) synthetic remeasurement runs in a separate OpenSpec change after this change is archived (Q15).
- `@bloodtrail/security-audit-sdk-node`'s frozen public export set stays unchanged (Q13).

## Capabilities

### New Capabilities

None. This change modifies four existing canonical capabilities.

### Modified Capabilities

- `security-audit-event-contract`: additive minor move `2.1.0` → `2.2.0` adding optional top-level closed `presented_identifier` (`reference`, `scope_id`, `key_id`) at fixed `client_claim` trust, structurally and semantically restricted to `authentication.failed` and `authentication.succeeded`, with host-computed HMAC-SHA-256 rules and `2.1.0`-preserving compatibility.
- `security-audit-sdk-core`: updates SDK Core to contract `2.2.0`, adds the branded `presentedIdentifier()` constructor and `PresentedIdentifierContext` type to the frozen public surface, enforces event-name restrictions and non-re-keying, and integrates `presented_identifier` into generated event inputs, frames, and validation.
- `security-audit-collector`: moves from a single-version validator to an explicit multi-version validator registry supporting `["2.1.0", "2.2.0"]` with preserved frozen `2.1.0` validator bytes, version-specific dispatch, and unchanged deduplication and storage without migration.
- `fraud-evidence-profile`: extends profile rules to `2.2.0` permitting only the host-computed keyed reference in `presented_identifier` and per-target grouping by `(scope_id, key_id, reference)`, adding rotation and `mfa_failed`/`rate_limited`/identifierless rules, while retaining all `2.1.0` statements scoped to `2.1.0`.

## Impact

- **This PR (proposal, planning-only):** adds only files under `openspec/changes/add-presented-identifier-reference/`.
- **Implementation PR (after `P11c`):** updates `contracts/security-audit/`, `packages/security-audit-sdk-core/`, `packages/security-audit-sdk-node/` (compatibility manifest, docs, tests; exports unchanged), `packages/security-audit-collector/`, `packages/security-audit-collector-server/` (version pins/docs/tests), `openspec/scripts/contract-reuse/check.mjs`, `openspec/governance/schemas/contract-reuse.schema.json`, `openspec/tests/contract-reuse/`, `.github/scripts/check-contract-version-currency.mjs`, and current-tense version references in `CLAUDE.md`, `README.md`, `SECURITY.md`, and `RELEASING.md`.
- **Fold PR:** folds the four capability deltas into `openspec/specs/` and adds the recomputed `CURRENT` pin set under `openspec/governance/normative-precedence-pins/`.
- **Archive PR:** archives the change under `openspec/changes/archive/<YYYY-MM-DD>-add-presented-identifier-reference/` (`TZ=UTC`), landed via merge commit.

## Authorization and Assurance Limitations

This proposal does not authorize implementation, contract activation, package publication, production deployment, real-user data processing, or delivery infrastructure. AI-produced drafting and AI review are not human approval or assurance. Neither contract validation nor SDK branding attests that a host followed identical known/unknown computation, protected its HMAC keys, or avoided substituting stored account identifiers on `mfa_failed` or `rate_limited` failures; those obligations remain host-side conformance duties verified at the host boundary.
