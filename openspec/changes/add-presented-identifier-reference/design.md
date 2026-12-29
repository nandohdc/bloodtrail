# Design: `add-presented-identifier-reference` (Contract `2.2.0`)

## Context and Inputs

- **Problem proven in Stage P (`#863`, `#805`, ADR 0014):** Contract `2.1.0` has no field that honestly carries a failed login's target without violating authority semantics or disclosing account existence (`p-attr-run-3.json`, SHA-256 `c481726303809c205c251b8f069b86f55a671d188f4f6cdabac1f431665dc67a`).
- **Triage decisions (`#863`):** Q1–Q17 recorded on `#863` at `https://github.com/nandohdc/bloodtrail/issues/863#issuecomment-7086826824` (2026-11-22; 18 items in total because `Q6` is numbered twice — `Q6 (G18)` for identifierless flows and `Q6` for deferring first-factor passkey credential typing to `#997` — referred to as Q1–Q18 in `PLAN.md`), starting from §3 of `docs/plans/open-issues-implementation-plan.md` under G33 (`https://github.com/nandohdc/bloodtrail/issues/795#issuecomment-6134522416`).
- **Prerequisite cleared (`#972` / Q17):** Workstream F and `#1004` are folded, activated, and archived on `main` (`https://github.com/nandohdc/bloodtrail/issues/863#issuecomment-8084326283`).
- **Implementation hold (`decisions-2026-11-29.md`):** In Claude Code desktop session `fbc06a8f-dff5-40e6-b365-2567f93ccc26` (`2026-11-29T22:30:05Z`), the selected option `"Accept all (Recommended)"` for `"Eight smaller decisions"` includes item 6: `"6. #863's implementation waits for the live PoC change's archive."` This design therefore opens in a planning-only proposal PR while implementation waits for step `P11c` (archive of `add-collector-live-poc-deployment`).

### Boundary Between Recorded Triage Decisions and Writer Design Choices

Items marked **(Q#)** below implement the exact recorded triage decisions on `#863` (`issuecomment-7086826824`). Items marked **(writer design choice — for review)** select concrete representation details not specified verbatim in `#863` or `decisions-2026-11-29.md` and carry no owner decision.

## Design Decisions

### D1. Top-level closed `presented_identifier` object in Contract `2.2.0` (Q1, Q11)

Add an optional top-level object `presented_identifier` to `contracts/security-audit/source/contract.source.json` as an additive minor move from `2.1.0` to `2.2.0`.

- **Exact closed member set (Q1):** `{ reference, scope_id, key_id }`, each `r: "required"` with `required_with: "presented_identifier"`, so the object is optional as a whole and all three members are required whenever it is present. Generated Draft 2020-12 JSON Schema sets `additionalProperties: false` and `unevaluatedProperties: false`.
- **Not inside `authentication.*` (Q1):** `authentication.*` remains reserved for authentication-authority facts (`authenticated_identity` row in `authority_matrix`). `presented_identifier.*` is added to the existing `claimed_identity` row in `authority_matrix`.
- **Fixed `client_claim` trust without a nested `provenance` object (Q1; writer design choice — for review):** All three fields carry `a: "claimed_identity"` and `trust: "client_claim"` in `fields[]`, matching existing `client_claim` fields such as `tenant.claimed_tenant_id`, `source.client_reported.*`, and `request.user_agent`. Keeping the closed 3-member shape from Q1 avoids introducing a second in-event provenance carrier (which would re-open `derived-field-trust-semantics`'s single-carrier closure rule) while ensuring that any `risk.model.provenance.derived_from` listing `presented_identifier.reference`, `presented_identifier.scope_id`, or `presented_identifier.key_id` is floored at `client_claim` automatically.
- **Privacy, policy, retention, compatibility (Q11; writer design choice — for review):**
  - `privacy`: `"restricted"` on all three members (conservative uniform `"restricted"` classification across the object so `scope_id`/`key_id` cannot leak namespace/epoch metadata into lower-privilege exports).
  - `policy`: `"allowed"` on all three members (not `"transform_required"` and not `"conditionally_allowed"`). In `packages/security-audit-sdk-core/src/internal.ts`, `isTransformableFieldPath` permits transformation hooks on both `transform_required` and `conditionally_allowed` paths and rejects `allowed` paths (matching 9 existing `restricted` + `allowed` fields in the contract). Using `"allowed"` guarantees that SDK Core rejects any transformation hook registered on `presented_identifier.*` at construction and never re-keys the host-computed reference. Event-level restriction to `authentication.failed` and `authentication.succeeded` is enforced structurally by Draft 2020-12 `allOf` and semantically in Core (D3).
  - `retention`: `"security_standard"` (matching `authentication.failed` and `authentication.succeeded`).
  - `compat`: `"additive"`.
- **No new `contract.source.json` top-level sections:** Uses existing `source_shape` keys in `openspec/governance/normative-source-precedence.json` (`metadata`, `authority_matrix`, `fields`, `adrs`), appending `"presented_identifier.*"` at the tail of `authority_matrix[4].fields` (`claimed_identity`), the three `presented_identifier.*` rows at the tail of `fields` (`142`..`144`), and the new ADR at the tail of `adrs` (`9`) so existing array indices do not shift.

### D2. Concrete Formats and Character Bounds (Q11; writer design choice — for review)

Extend `SCHEMA_PATTERNS` in `contracts/security-audit/scripts/generate-artifacts.mjs` (and matching checks in `validate-contract.mjs` and SDK Core):

- `presented_identifier.reference`: `t: "string"`, `fmt: "hmac-sha256-base64url"`, `minLength: 43`, `maxLength: 43`, pattern:
  `^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$`
  *Rationale:* A 32-byte (256-bit) HMAC-SHA-256 digest encoded in canonical unpadded RFC 4648 §5 base64url is always 43 characters whose final 2 bits are zero (`index % 4 === 0`). Restricting the 43rd character to `[AEIMQUYcgkosw048]` rejects non-canonical bit encodings rather than silently accepting two encodings of the same digest.
- `presented_identifier.scope_id` and `presented_identifier.key_id`: `t: "string"`, `fmt: "opaque-identifier"`, `minLength: 1`, `maxLength: 64`, pattern:
  `^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$`
  *Rationale:* Bounded ASCII opaque identifier set that accepts namespaces and epochs such as `platform`, `tenant:alpha`, or `auth-id-2026-12` while rejecting whitespace, control characters, path separators, quotes, and leading punctuation.

### D3. Event Allow-List Enforced Structurally and in Core (Q2)

`presented_identifier` is allowed on **exactly** two catalog events:
- `bloodtrail.audit.authentication.failed`
- `bloodtrail.audit.authentication.succeeded`

Every other catalog event (the remaining 22 events, including `account.password_reset.requested` and `account.registration.attempted`, which are deferred to `#996` per Q3) MUST reject `presented_identifier`:

1. **Structural JSON Schema (Draft 2020-12):** `generate-artifacts.mjs` emits a root-level `allOf` conditional in `security-audit-event.schema.json`:
   ```json
   {
     "if": { "required": ["presented_identifier"] },
     "then": {
       "properties": {
         "event": {
           "properties": {
             "name": {
               "enum": [
                 "bloodtrail.audit.authentication.failed",
                 "bloodtrail.audit.authentication.succeeded"
               ]
             }
           }
         }
       }
     }
   }
   ```
   Because `event` and `presented_identifier` are declared in root `properties`, this coexists cleanly with `additionalProperties: false` and `unevaluatedProperties: false` in Ajv 2020-12 and runs identically in SDK Core and in the collector's `2.2.0` standalone validator.
2. **Compile-time Core input types:** `packages/security-audit-sdk-core/scripts/generate-contract.mjs` emits `readonly presented_identifier?: PresentedIdentifierContext;` **only** on `AuthenticationFailedEventInput` and `AuthenticationSucceededEventInput`, omitting it from the other 22 `*EventInput` interfaces.
3. **Runtime Core semantic validation:** `packages/security-audit-sdk-core/src/validation/semantic.ts` enforces the same two-event allow-list independently of the schema runtime, so a custom `AuditSchemaRuntime` or an ambient `AsyncLocalStorage` `AuditContextFrame` carrying `presented_identifier` cannot slip `presented_identifier` onto any non-authentication event via named methods, `emit()`, `redeliver()`, or `validateSecurityAuditEvent()`.

### D4. Host-Side Keyed HMAC-SHA-256 Input Specification (Q4, Q7, Q8, Q9)

Core never holds HMAC keys, raw presented identifiers, or normalization logic. The host computes `reference` before constructing the branded Core value:

- **Key scoping (Q7):** One HMAC key per **lookup namespace** — platform-wide when identifiers are resolved globally or before a tenant is resolved, or one tenant key when identifiers are tenant-scoped. `scope_id` names that lookup namespace.
- **HMAC input (Q7; domain tag string is a writer design choice — for review):**
  `HMAC-SHA-256(key, UTF8(JSON.stringify([domain_tag, "authentication", scope_id, identifier_kind, canonicalization_version, key_id, canonical_identifier])))`
  - `domain_tag`: `"bloodtrail.presented_identifier.v1"` (writer design choice — versioned domain separator).
  - Purpose element: `"authentication"` (literal).
  - `scope_id`: non-empty namespace identifier matching `presented_identifier.scope_id`.
  - `identifier_kind`: host-defined kind (e.g., `"email"`, `"username"`, `"phone"`).
  - `canonicalization_version`: host-defined version identifier for the lookup-canonical form.
  - `key_id`: non-empty key epoch identifier matching `presented_identifier.key_id`.
  - `canonical_identifier`: the authentication authority's own lookup-canonical form (Q8; Bloodtrail publishes no normalization algorithm).
  - **Login surface excluded (Q7):** Login surface is explicitly NOT part of the HMAC input (revising the earlier 2026-10-26 draft in `docs/plans/open-issues-implementation-plan.md` §3).
  - `reference` is the unpadded base64url encoding of all 32 bytes of the HMAC-SHA-256 digest.
- **Single epoch, no dual emission (Q9):** `key_id` is required and names the key epoch; each object carries exactly one reference with no dual emission. Rotation is host policy; the `fraud-evidence-profile` states guidance to rotate on a period longer than the consumer's correlation window and never compare references across different `key_id` values.

### D5. Disclosure and Edge-Case Flows (Q5, Q6, Q10)

- **Known vs unknown first-factor parity and namespace independence (Q5):** First-factor authentication failures for matched and unmatched identifiers follow identical computation, identical presence policy, and **account-existence-independent lookup-namespace (`scope_id`) selection**: the host MUST determine `scope_id` solely from the request's lookup boundary (tenant route when tenant-scoped, platform namespace when global or before tenant resolution) and MUST NOT choose a tenant `scope_id` for a matched identifier and a platform `scope_id` for an unmatched identifier. Tests prove identical output structure, computation behavior, and namespace selection across known and unknown first-factor inputs.
- **Identifierless flows (Q6):** Discoverable passkeys, SSO assertions, and other flows that collect no presented identifier omit `presented_identifier` entirely. Flows that collect a typed identifier follow the normal rule. First-factor passkey `credential_types` stays deferred to `#997`.
- **Second-factor and per-account lockout failures (Q10):** `mfa_failed` and `rate_limited` failures may carry `presented_identifier` only when the host still holds the identifier presented in the same login transaction. Hosts MUST NEVER compute `presented_identifier` from the resolved account's stored identifiers, and these failures still carry no `subject`, `credential.reference`, or account target (preserving the existing failed-authentication target-refusal rule in Core).

### D6. SDK Core Branded Constructor, Context Integration, and Frozen Public Surface (Q4, Q11)

- **`src/context.ts`:**
  - Add `"presented_identifier"` to `AuditBrandKind` (19 → 20 members).
  - Export `PresentedIdentifierContext = Brand<ContextValue<"presented_identifier">, "presented_identifier">`.
  - Export `presentedIdentifier(input: ContextValue<"presented_identifier">): PresentedIdentifierContext` (35 → 36 exported constructors), inserted exclusively into the module-private `brandRegistry` `WeakMap`.
  - Constructor validates input through `normalizeCanonicalInputOrThrow(input, "/presented_identifier")`, rejects non-objects, unknown/extra keys, missing keys, invalid `reference` (must match `hmac-sha256-base64url`), or invalid `scope_id`/`key_id` (must match `opaque-identifier`), and never echoes caller values in `SecurityAuditSdkError`.
  - Add `readonly presented_identifier?: PresentedIdentifierContext` to `AuditContextFrame` and `["presented_identifier", ["presented_identifier"]]` to `FRAME_BRAND_FIELDS`; propagate through `normalizeFrameUnsafe`, `mergeAuditContextFrames`, `pickFrameInput`, and `buildNamedAuditEvent`.
  - Forged plain objects, TypeScript casts, or `structuredClone` copies fail with `AUTHORITY_ESCALATION`; values branded by a duplicate installed Core copy fail with `DUPLICATE_AUTHORITY`.
- **Error-code mapping (writer design choice — for review):**
  - In `src/validation/schema.ts`, failures under `/presented_identifier` map consistently with `/client_evidence`: unknown/extra properties → `UNKNOWN_CATALOG_VALUE`, format/length/missing member → `FIELD_LIMIT_EXCEEDED`, and root `allOf` / disallowed-event rejection → `SDK_SEMANTIC_VALIDATION_FAILED` (with path `/presented_identifier`) so diagnostics are bounded, deterministic, and require no new contract error code.
  - In `src/validation/semantic.ts`, if `event.presented_identifier !== undefined` and `event.event.name` is neither `bloodtrail.audit.authentication.failed` nor `bloodtrail.audit.authentication.succeeded`, return `failure("SDK_SEMANTIC_VALIDATION_FAILED", "validation", "/presented_identifier")`.
- **Hook non-transformability (Q11):** Because all three `presented_identifier.*` fields carry `policy: "allowed"`, `isTransformableFieldPath` rejects them and SDK construction refuses any hook registered for `presented_identifier.reference`, `presented_identifier.scope_id`, or `presented_identifier.key_id`.
- **Frozen public surface and spec updates:**
  - `packages/security-audit-sdk-core/src/index.ts` exports `presentedIdentifier` and `PresentedIdentifierContext`.
  - `packages/security-audit-sdk-core/scripts/check-exports.mjs` updates `FROZEN_VALUE_EXPORTS` (61 → 62) and `FROZEN_TYPE_EXPORTS` (92 → 93).
  - `packages/security-audit-sdk-core/adr/012-frozen-public-api-surface.md` updates the documented counts.
  - `packages/security-audit-sdk-core/tests/verification/authority-scope.test.mjs` updates the constructor/brand enumeration (35 → 36, 19 → 20), matching the `MODIFIED` requirements in `specs/security-audit-sdk-core/spec.md`.
- **Node binding exports unchanged (Q13):** `packages/security-audit-sdk-node/src/index.ts` and its frozen export list do NOT change.

### D7. Collector Multi-Version Validator Registry and Storage Compatibility (Q13)

- **Preserve exact `2.1.0` validator before regeneration:** Copy the frozen `2.1.0` `schema-validator.generated.cjs` (and `.d.cts`) to `packages/security-audit-collector/src/generated/schema-validator-2.1.0.generated.cjs` (and `.d.cts`) before regenerating `2.2.0`, recording its exact SHA-256 digest in `scripts/check-validator-drift.mjs`.
- **Generate and vendor `2.2.0` validator:** Keep `packages/security-audit-collector/src/generated/schema-validator.generated.cjs` as the byte-identical vendored copy of SDK Core's `2.2.0` validator, checked by `scripts/check-validator-drift.mjs`.
- **Version-dispatched validation registry (`src/schema.ts`; writer design choice — for review):**
  - Maintain a closed map `VALIDATORS_BY_VERSION = { "2.1.0": validate210, "2.2.0": validate220 }`.
  - Read `schemaVersionOf(value)` inside `validateStructural(value)`:
    - `"2.1.0"` → run the preserved `2.1.0` validator (so a `2.1.0` event carrying `presented_identifier` fails closed at `schema`).
    - `"2.2.0"` → run the generated `2.2.0` validator (so `presented_identifier` is accepted on `authentication.failed`/`authentication.succeeded` and rejected on all other events).
    - Any other value (unsupported version such as `"3.0.0"`, or missing/non-string `schema.version`) → run the current (`2.2.0`) validator so structurally malformed bodies still reject at `schema` (`COLLECTOR_SCHEMA_INVALID`), while structurally valid bodies with unsupported versions reach the `version` stage and reject distinctly with `COLLECTOR_VERSION_UNSUPPORTED`. This preserves the fixed stage order `authenticate → size → parse → schema → version → deduplicate → [persist] → accept` and existing ingress tests E6/E7.
- **Supported set & packaging:**
  - `generate-bounds.mjs` emits `SUPPORTED_CONTRACT_VERSIONS = ["2.1.0", "2.2.0"]` (derived from the preserved `2.1.0` baseline + current contract source version).
  - `compatibility.json` updates `collector.supportedContractVersions` to `["2.1.0", "2.2.0"]`.
  - `copy-generated.mjs` copies both `schema-validator-2.1.0.generated.{cjs,d.cts}` and `schema-validator.generated.{cjs,d.cts}` into `dist/generated/`.
  - `check-package-contents.mjs` verifies clean offline install and validates both `2.1.0` and `2.2.0` submissions in its consumer probe.
- **Deduplication and storage unchanged (Q13):**
  - `deduplicationKeyOf(parsed)` still canonically serializes the whole submission: resubmitting the same `(scope, event.id)` with a changed `schema.version`, `reference`, `scope_id`, or `key_id` is rejected as a conflict.
  - `SqliteStorage` and `PostgresStorage` schemas require no migration; previously stored `2.1.0` rows remain readable unchanged because `"2.1.0"` stays in `SUPPORTED_CONTRACT_VERSIONS`.
  - Existing `2.1.0` outbox records relay unchanged through the Node delivery handoff without upconversion.

### D8. Synchronized Version Pins, Package Version Steps, and CRA Pin Follow-Up (Q13, Q14)

#### Implementation PR (`G7b`, after `P11c`)

Advance the contract, package versions, and every pin that validates against the `2.1.0` → `2.2.0` transition together:

1. **Contract source and generated artifacts:** `contracts/security-audit/source/contract.source.json` (`metadata.*` → `2.2.0`) and `npm run generate --prefix contracts/security-audit`.
2. **SDK Core (`0.4.0` → `0.5.0`, per canonical `EXACT_ONE` compatibility-major requirement and ADR-SDK-009):** `packages/security-audit-sdk-core/` `package.json`, `package-lock.json`, `src/generated/` (`npm run generate`), `compatibility.json`, `contract-provenance.json`, `verification-lifecycle.json`, `scripts/check-coherence.mjs`, `scripts/check-compatibility.mjs`, `scripts/check-contract-immutability.mjs`, `scripts/check-changed-paths.mjs`, `adr/009-package-contract-compatibility.md`, `adr/012-frozen-public-api-surface.md`, and consumer docs (`README.md`, `API.md`, `MIGRATION.md`, `SECURITY.md`).
3. **SDK Node (`0.4.0` → `0.5.0`, matching the `2.1.0` move `74ccbcf`; frozen public export set unchanged per Q13):** `packages/security-audit-sdk-node/` `package.json`, `package-lock.json`, `compatibility.json`, `README.md`, and `2.1.0` outbox relay test.
4. **Collector (`0.1.0`, unchanged package version under asymmetric `EXPLICIT_SET`):** `packages/security-audit-collector/` `compatibility.json` (`["2.1.0", "2.2.0"]`), `scripts/generate-bounds.mjs`, `scripts/check-validator-drift.mjs`, `scripts/copy-generated.mjs`, `scripts/check-package-contents.mjs`, `src/generated/*`, `README.md`.
5. **Collector Server (`0.1.0`, unchanged package version):** `packages/security-audit-collector-server/README.md`, `scripts/deliver-synthetic-event.mjs`, and server tests carrying `"2.1.0"` literals.
6. **CRA schema enum and enum-assertion test (keeps `G7b` green at `73/73` against `2.1.0` base):** `openspec/governance/schemas/contract-reuse.schema.json` adds `"security-audit@2.2.0"` to **both** `assessment` and `exemption` `contract` enums while keeping `1.0.0`, `1.1.0`, `2.0.0`, `2.1.0` (satisfying `.github/scripts/check-contract-version-currency.mjs` immediately on `G7b`), and `openspec/tests/contract-reuse/schema.test.mjs:87-88` updates its two hardcoded enum assertions in the same commit so the required CRA test suite passes `73/73` on `G7b`.
7. **Governance test suite updates (keeps the required `design-pattern-governance` suite `496/496` and `68/68` mutants green on `G7b` and `G7b-cra` without departing from Q14's separate fold PR; writer design choice — for review):**
   - `openspec/tests/design-pattern-governance/owner-decision-quote.test.mjs` (`NC-OD-008`, line 860): update hardcoded `contract_version: "2.1.0"` to `"2.2.0"` (or read from `contract.source.json`); keep lines `346` (`schema_version: "2.1.0"`) and `362` (`contract: "security-audit@2.1.0"`) in `makeCraExemptionFixture` (`NC-OD-007`/`NC-OD-009`) at `2.1.0` on `G7b` because `REQUIRED_CONTRACT` stays at `2.1.0` until `G7b-cra`.
   - `openspec/tests/design-pattern-governance/mutation-assurance.test.mjs` and `openspec/tests/design-pattern-governance/normative-precedence-debt-retirement-controls.mjs` — permanent historical-anchor fixes for the three tests that implicitly assumed `base` (`49ab0c25`, `2.1.0`) was still the live contract source:
     - `R3-T035` (`mutation-assurance.test.mjs:369`): when `define-normative-precedence-lifecycle` is archived (`resolveGovernedChange(root, policy.change_id).archived === true`), check `git diff --name-only 49ab0c25..6f4093dc59ee1e6e92a269befc13fd3781b0c2be` (the G6f archive merge commit) rather than unbounded `49ab0c25..HEAD`, so Revision 3's own non-contract scope stays proven without blocking later governed contract moves.
     - `R3-T037` (`withHistoricalContractConflict`, `mutation-assurance.test.mjs:133`) and `CB018-T001` (`withHistoricalConflict`, `normative-precedence-debt-retirement-controls.mjs:251`): restore `contracts/security-audit/source/contract.source.json` from `base` (`49ab0c25`) alongside `security-audit-event-contract/spec.md` and `delivery-conformance-contract/spec.md` so the historical `2.1.0` vs pre-CB018 conflict pair matches `current-pre-fold-revision-3.json`'s `source_blob` (`981da9e3...`), preserving `CB018-T001`'s kill of `MUT-CB018-001`.
   - `mutation-assurance.test.mjs` (`R3-T018`, `R3-T020`) and `normative-precedence-debt-retirement-controls.mjs` (`withArchivedLiveClone`, `G6C-T001`–`G6C-T004`) — fail-closed pre-fold transition-window handling:
     - Between `G7b` and `G7c`, `contract.source.json` is at `2.2.0` while canonical `openspec/specs/security-audit-event-contract/spec.md` still declares `2.1.0` as the current canonical schema version and no `2.2.0` `CURRENT` pin set exists yet. Define one narrow predicate `activePreFoldContractTransition(repoRoot, policy)` that holds **only** when an active change `openspec/changes/<id>/compatibility-decision.json` declares `from_version` → `to_version`, live `contract.source.json` equals `to_version`, and canonical `openspec/specs/security-audit-event-contract/spec.md` still contains the exact current-version sentence ``The current canonical schema version SHALL be `<from_version>`.`` (not bare `` `<from_version>` ``, which still appears historically after fold).
     - When `selectCurrentPinSet` returns `selected: null` and `activePreFoldContractTransition` holds, `R3-T018` and `R3-T020` load the `CURRENT` pin set whose pinned `source` matches `from_version` (`current-folded-define-normative-precedence-lifecycle.json`) with `recomputePinnedEvidence(root, policy, pin.value.repository_state)` (preserving kills of `MUT-R3-004`, `MUT-R3-006`, `MUT-R3-007`), and `withArchivedLiveClone` restores `contract.source.json` in its disposable clone from that `CURRENT` pin set's `source.object` and commits it before recording `archivedHead` while running live `openspec/scripts/` checker code.
     - Once `G7c` folds `openspec/specs/security-audit-event-contract/spec.md` so that sentence reads ``The current canonical schema version SHALL be `2.2.0`.``, `activePreFoldContractTransition` becomes `false` automatically, so all six tests run directly against live `2.2.0` `HEAD` and fail closed unless `G7c` supplies a valid `2.2.0` `CURRENT` pin set.
8. **Contract-version currency, release version table, and fraud-evidence docs:** `.github/scripts/check-contract-version-currency.mjs` (recorded historical references as needed), `CLAUDE.md`, `README.md`, `SECURITY.md`, `RELEASING.md` (canonical version `2.2.0` + 7-row release table updating `security-audit-sdk-core` and `security-audit-sdk-node` to `0.5.0` for `check-package-discovery.mjs`), and `docs/fraud-evidence/{consumer-integration-profile,CONTEXT}.md` (updating `2.1.0`-only statements to cover `2.2.0` `presented_identifier` alongside preserved `2.1.0` rules).

#### Dedicated CRA Pin Follow-Up PR (`G7b-cra`, immediately after `G7b` merges, before `G7c` Fold; writer design choice — departs from `PLAN.md` G7 "advance every pin at once" for `REQUIRED_CONTRACT` alone, for review)

`openspec/scripts/contract-reuse/check.mjs` reads `contracts/security-audit/source/contract.source.json` at the **reviewed range baseline** (`origin/main`) and requires that baseline to equal `REQUIRED_CONTRACT`. Advancing `REQUIRED_CONTRACT` to `security-audit@2.2.0` inside `G7b` (whose `origin/main` base is still `2.1.0`) therefore fails the required `design-pattern-governance` check in both combinations:
- `REQUIRED_CONTRACT = 2.2.0`, `contract-reuse.json = 2.2.0` → exit `1` (`cra-contract-source-unavailable`);
- `REQUIRED_CONTRACT = 2.2.0`, `contract-reuse.json = 2.1.0` → exit `1` (`cra-contract-unsupported`).

Following the exact `2.0.0` → `2.1.0` precedent (`74ccbcf` + `795f4c8`, `#426`) without weakening the CRA checker's fail-closed baseline verification:
- `G7b` keeps `REQUIRED_CONTRACT = "security-audit@2.1.0"` and `add-presented-identifier-reference/contract-reuse.json` at `"security-audit@2.1.0"` (passing `contract-reuse/check.mjs` against `origin/main`'s `2.1.0` baseline).
- Immediately after `G7b` merges (so `origin/main` now carries `2.2.0`), `G7b-cra` advances `REQUIRED_CONTRACT` in `openspec/scripts/contract-reuse/check.mjs`, the disposable-repo seed, 8 fixtures, and `checker.test.mjs` candidate-transition arm (`2.2.0` → `2.3.0` so it stays non-vacuous, as `795f4c8` did; `schema.test.mjs:87-88` already moved in `G7b`), the CRA exemption fixture in `openspec/tests/design-pattern-governance/owner-decision-quote.test.mjs` (line `346` `schema_version: "2.2.0"` and line `362` `contract: "security-audit@2.2.0"` for `NC-OD-007`/`NC-OD-009`, added in `#1004` after `795f4c8`), and `openspec/changes/add-presented-identifier-reference/contract-reuse.json` to `security-audit@2.2.0`, and verifies `contract-reuse/check.mjs` directly against the `2.2.0` `origin/main` base and on a synthetic subsequent contract-touching change.

### D9. Delivery Sequence, Normative-Precedence Inputs, and Lifecycle (Q14, Q15, Q17)

1. **PR 1 — Proposal (`G7a`, this PR):** planning artifacts only under `openspec/changes/add-presented-identifier-reference/`.
2. **Wait for `P11c`:** do not begin implementation until `add-collector-live-poc-deployment` is archived on `main`.
3. **PR 2 — Implementation (`G7b`):**
   - **Normative-precedence inputs required before modifying `contract.source.json`:**
     - Add an unsigned dedicated single-path `IMPLEMENT` authorization record under `openspec/changes/add-presented-identifier-reference/authorizations/` carrying a valid `owner_decision` quote + link (preventing `source-semantic-change-unauthorized`; if the owner has not yet posted an exact implementation authorization quote for `G7b`, STOP before modifying `contract.source.json`).
     - Add `openspec/changes/add-presented-identifier-reference/compatibility-decision.json` classifying `2.1.0` → `2.2.0` as `minor` (preventing `compatibility-transition-unclassified`).
   - **Expected pre-fold normative-precedence diagnostics on `G7b` (`continue-on-error: true` in CI until Fold `G7c`; writer design choice — keep `normative-source-precedence.json`, `source-classification.mjs`, and `derived-field-trust-semantics` untouched, for review):**
     With the `IMPLEMENT` authorization record covering `security-audit-event-contract` and `compatibility-decision.json` present, `check-normative-precedence.mjs` on `G7b` (against the `2.1.0` `origin/main` base) MUST report zero `compatibility-transition-unclassified` diagnostics, zero `source-object-shape-unclassified` or `source-property-ownership-missing` diagnostics, and zero `source-semantic-change-unauthorized` diagnostics on `/metadata/*`, and is expected to report **only** these seven bounded pre-fold/source-diff diagnostics:
     1. `source-capability-conflict` (1): `contract.source.json` is `2.2.0` while canonical `openspec/specs/security-audit-event-contract/spec.md` folds in `G7c`.
     2. `fold-pin-set-missing` (1): no `CURRENT` pin set binds the `2.2.0` source + unfolded specs until `G7c`.
     3. `source-semantic-change-unauthorized` on `contracts/security-audit/source/contract.source.json#/authority_matrix/4/fields/4` (1, `claimed_identity` row): `normative-source-precedence.json` maps `/authority_matrix/*` jointly to `security-audit-event-contract` and `derived-field-trust-semantics`, whereas this change intentionally carries no `derived-field-trust-semantics` delta because `presented_identifier` is a fixed `client_claim` input field rather than a derived field.
     4. `source-semantic-classification-missing` on the three appended `fields` entries (`#/fields/142`, `#/fields/143`, `#/fields/144`) and the appended `adrs` entry (`#/adrs/9`) (4): `changedJsonPointers` in `source-classification.mjs` emits 2-segment whole-element pointers when array length grows (`before[index] === undefined`), which do not match 3-segment `/fields/*/<prop>` patterns or `/adrs/*` in `semantic_delegation` (while `validateSourceShape` still validates every key of those appended objects).
     Once `G7b` merges onto `main`, `beforeSource` equals `source` (`changedJsonPointers` is empty), so items 3 and 4 disappear on `G7b-cra` (leaving only items 1 and 2), and items 1 and 2 clear to **zero diagnostics (`exit 0`)** in `G7c` Fold.
   - Land all contract `2.2.0`, SDK Core `0.5.0`, SDK Node `0.5.0`, Collector registry, Collector Server, CRA schema enum + `schema.test.mjs`, governance tests (`owner-decision-quote.test.mjs` line `860`, `mutation-assurance.test.mjs`, `normative-precedence-debt-retirement-controls.mjs`), `docs/fraud-evidence/`, and currency-gated doc updates in one synchronized version-move PR, tested at `BRIEF.md` §Seams.
4. **PR 3 — CRA Pin Follow-Up (`G7b-cra`, before Fold):** advance `REQUIRED_CONTRACT`, remaining `openspec/tests/contract-reuse/` seed/fixtures/transition arm, `openspec/tests/design-pattern-governance/owner-decision-quote.test.mjs` lines `346` and `362`, and `add-presented-identifier-reference/contract-reuse.json` to `security-audit@2.2.0` against the `2.2.0` `origin/main` base (D8).
5. **PR 4 — Fold (`G7c`):**
   - Fold the four delta specs into `openspec/specs/` and update the `## Purpose` section of `openspec/specs/fraud-evidence-profile/spec.md` (which delta specs cannot modify) to cover both `2.1.0` and `2.2.0` while preserving the ADR 0014 `2.1.0` verdict.
   - Add a new immutable `CURRENT` normative-precedence pin set under `openspec/governance/normative-precedence-pins/` binding the folded `security-audit-event-contract/spec.md` and `2.2.0` `contract.source.json`, carrying `retired_debts` forward from `current-folded-define-normative-precedence-lifecycle.json` and rebinding `retired_debts[0].resolving` (`source_blob` and `capability_blob`) to the `2.2.0` `contract.source.json` blob and newly folded `security-audit-event-contract/spec.md` blob.
   - Update `FOLDED_SINCE_BASE["security-audit-event-contract"]` in `openspec/tests/design-pattern-governance/mutation-assurance.test.mjs` (`R3-T038`) to the new folded canonical spec blob.
   - Verify `check-normative-precedence.mjs --stage candidate` and `--stage merge` exit `0` with zero diagnostics.
6. **PR 5 — Archive (`G7d`):** `TZ=UTC npx -y @fission-ai/openspec@1.9.0 archive add-presented-identifier-reference`, staging both sides of the move, landed via merge commit.
7. **Separate post-archive change (Q15):** synthetic remeasurement of Criterion 1 and per-target counts (Criterion 4) under up to three runs of 5,000 SDK calls within seven days of the first run, each run needing the owner's own approval, preserving the `2.1.0` verdict and evidence.

## Open Questions for Review

1. **CRA pin follow-up PR (`G7b-cra`, D8):** Confirm splitting `REQUIRED_CONTRACT` + `openspec/tests/contract-reuse/` seed/fixtures/transition arm + `owner-decision-quote.test.mjs:346,362` + `contract-reuse.json` into a dedicated follow-up PR (`G7b-cra`) immediately after `G7b` merges and before Fold `G7c` (matching the `74ccbcf` + `795f4c8` `#426` precedent, departing from `PLAN.md` G7's "advance every pin at once" phrasing for that single pin so `check.mjs` stays strictly fail-closed on baseline equality).
2. **Concrete format bounds (D2):** Confirm the canonical 32-byte unpadded base64url trailing-character mask (`^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$`), the opaque identifier regex (`^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$`), and the versioned domain tag (`"bloodtrail.presented_identifier.v1"`).
3. **Error-code mapping (D6):** Confirm mapping `/presented_identifier` unknown members to `UNKNOWN_CATALOG_VALUE`, format/length/missing members to `FIELD_LIMIT_EXCEEDED`, and disallowed-event placement to `SDK_SEMANTIC_VALIDATION_FAILED` (reusing existing error codes rather than introducing a new contract error code).
4. **Collector unrecognized-version dispatch (D7):** Confirm running the current (`2.2.0`) validator for unrecognized `schema.version` values so malformed payloads reject at `schema` and structurally valid unsupported versions reject distinctly at `version` (`COLLECTOR_VERSION_UNSUPPORTED`), preserving existing tests E6 and E7.
