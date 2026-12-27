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
- **Privacy, policy, retention, compatibility (Q11):**
  - `privacy`: `"restricted"` on all three members (writer design choice — conservative uniform `"restricted"` classification across the object so `scope_id`/`key_id` cannot leak namespace/epoch metadata into lower-privilege exports).
  - `policy`: `"conditionally_allowed"` on all three members (explicitly not `"transform_required"`, so SDK Core transformation hooks never re-key `presented_identifier.*`).
  - `retention`: `"security_standard"` (matching `authentication.failed` and `authentication.succeeded`).
  - `compat`: `"additive"`.
- **No new `contract.source.json` top-level sections:** Uses existing `source_shape` keys in `openspec/governance/normative-source-precedence.json` (`metadata`, `authority_matrix`, `fields`, `adrs`).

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

- **Known vs unknown first-factor parity (Q5):** First-factor authentication failures for matched and unmatched identifiers follow identical computation and the same presence policy. Tests prove identical output structure and computation behavior across known and unknown first-factor inputs.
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
- **Frozen public surface updates:**
  - `packages/security-audit-sdk-core/src/index.ts` exports `presentedIdentifier` and `PresentedIdentifierContext`.
  - `packages/security-audit-sdk-core/scripts/check-exports.mjs` updates `FROZEN_VALUE_EXPORTS` (61 → 62) and `FROZEN_TYPE_EXPORTS` (92 → 93).
  - `packages/security-audit-sdk-core/adr/012-frozen-public-api-surface.md` updates the documented counts.
  - `packages/security-audit-sdk-core/tests/verification/authority-scope.test.mjs` updates the constructor/brand enumeration (35 → 36, 19 → 20).
- **Node binding unchanged (Q13):** `packages/security-audit-sdk-node/src/index.ts` and its frozen export list do NOT change.

### D7. Collector Multi-Version Validator Registry and Storage Compatibility (Q13)

- **Preserve exact `2.1.0` validator before regeneration:** Copy the frozen `2.1.0` `schema-validator.generated.cjs` (and `.d.cts`) to `packages/security-audit-collector/src/generated/schema-validator-2.1.0.generated.cjs` (and `.d.cts`) before regenerating `2.2.0`, recording its exact SHA-256 digest in `scripts/check-validator-drift.mjs`.
- **Generate and vendor `2.2.0` validator:** Keep `packages/security-audit-collector/src/generated/schema-validator.generated.cjs` as the byte-identical vendored copy of SDK Core's `2.2.0` validator, checked by `scripts/check-validator-drift.mjs`.
- **Version-dispatched validation registry (`src/schema.ts`; writer design choice — for review):**
  - Maintain a closed map `VALIDATORS_BY_VERSION = { "2.1.0": validate210, "2.2.0": validate220 }`.
  - Read `schemaVersionOf(value)` inside `validateStructural(value)`:
    - `"2.1.0"` → run the preserved `2.1.0` validator (so a `2.1.0` event carrying `presented_identifier` fails closed at `schema`!).
    - `"2.2.0"` → run the generated `2.2.0` validator (so `presented_identifier` is accepted on `authentication.failed`/`authentication.succeeded` and rejected on all other events).
    - Any other value (unsupported version such as `"3.0.0"`, or missing/non-string `schema.version`) → run the current (`2.2.0`) validator so structurally malformed bodies still reject at `schema` (`COLLECTOR_SCHEMA_INVALID`), while structurally valid bodies with unsupported versions reach the `version` stage and reject distinctly with `COLLECTOR_VERSION_UNSUPPORTED`. This preserves the fixed stage order `authenticate → size → parse → schema → version → deduplicate → [persist] → accept` and existing ingress tests E6/E7.
- **Supported set & packaging:**
  - `generate-bounds.mjs` emits `SUPPORTED_CONTRACT_VERSIONS = ["2.1.0", "2.2.0"]` (derived from the preserved `2.1.0` baseline + current contract source version).
  - `compatibility.json` updates `collector.supportedContractVersions` to `["2.1.0", "2.2.0"]`.
  - `copy-generated.mjs` copies both `schema-validator-2.1.0.generated.{cjs,d.cts}` and `schema-validator.generated.{cjs,d.cts}` into `dist/generated/`.
  - `check-package-contents.mjs` verifies clean offline install and validates both `2.1.0` and `2.2.0` submissions in its consumer probe.
- **Deduplication and storage unchanged (Q13):**
  - `deduplicationKeyOf(parsed)` still canonically serializes the whole submission: resubmitting the same `(scope, event.id)` with a changed `schema.version`, `reference`, `scope_id`, or `key_id` is rejected as a conflict.
  - `SqliteStorage` and `PostgresStorage` schemas require no migration; previously stored `2.1.0` rows remain readable because `"2.1.0"` stays in `SUPPORTED_CONTRACT_VERSIONS`.
  - Existing `2.1.0` outbox records relay unchanged through the Node delivery handoff without upconversion.

### D8. Synchronized Version Pins and CRA Dual-Base Verification (Q13, Q14)

In the single implementation PR (after `P11c`), advance every pin listed in `CLAUDE.md`'s version-pin table plus the collector-server workspace and `RELEASING.md`:
1. `contracts/security-audit/source/contract.source.json` (`metadata.*` → `2.2.0`) and all generated contract artifacts (`npm run generate`).
2. `packages/security-audit-sdk-core/src/generated/` (`npm run generate`), `compatibility.json`, `contract-provenance.json`, `verification-lifecycle.json`, `scripts/check-coherence.mjs`, `scripts/check-compatibility.mjs`, `scripts/check-contract-immutability.mjs`, `scripts/check-changed-paths.mjs`.
3. `packages/security-audit-sdk-node/compatibility.json`.
4. `packages/security-audit-collector/compatibility.json`, `scripts/generate-bounds.mjs`, `scripts/check-validator-drift.mjs`, `scripts/copy-generated.mjs`, `scripts/check-package-contents.mjs`, `src/generated/*`.
5. `packages/security-audit-collector-server/README.md`, `scripts/deliver-synthetic-event.mjs`, and server tests carrying `"2.1.0"` literals.
6. `openspec/scripts/contract-reuse/check.mjs` (`REQUIRED_CONTRACT = "security-audit@2.2.0"`), `openspec/governance/schemas/contract-reuse.schema.json` (add `"security-audit@2.2.0"` to **both** `assessment` and `exemption` `contract` enums while keeping `1.0.0`, `1.1.0`, `2.0.0`, `2.1.0`), `openspec/tests/contract-reuse/` seed and fixtures, and `openspec/changes/add-presented-identifier-reference/contract-reuse.json`.
7. `.github/scripts/check-contract-version-currency.mjs` (recorded historical references as needed) and current-tense docs across `packages/security-audit-sdk-core/{API,MIGRATION,README,SECURITY}.md`, its `adr/`, bindings' `src/`, `packages/security-audit-collector/README.md`, `CLAUDE.md`, `README.md`, `SECURITY.md`, and `RELEASING.md`.

**CRA fail-open-once check (`#426`):** Because `openspec/scripts/contract-reuse/check.mjs` reads `contract.source.json` at the reviewed range baseline (`origin/main`), it validates against `2.1.0` during the version-move PR itself. Implementation verification therefore MUST also run `contract-reuse/check.mjs` in a disposable clone whose base commit already carries `2.2.0` with a synthetic subsequent contract-touching change, proving the `2.2.0` CRA pin fails closed after merge.

### D9. Delivery Sequence and Lifecycle (Q14, Q15, Q17)

1. **PR 1 — Proposal (`G7a`, this PR):** planning artifacts only under `openspec/changes/add-presented-identifier-reference/`.
2. **Wait for `P11c`:** do not begin implementation until `add-collector-live-poc-deployment` is archived on `main`.
3. **PR 2 — Implementation (`G7b`):** one synchronized contract `2.2.0` version-move PR across all workspaces and pins, tested at the agreed seams (`BRIEF.md` §Seams: SDK Core public event methods, generated schema validator, contract gates) plus collector multi-version/storage/packing tests.
4. **PR 3 — Fold (`G7c`):** fold the four delta specs into `openspec/specs/` and add a new immutable `CURRENT` normative-precedence pin set under `openspec/governance/normative-precedence-pins/` binding the folded `security-audit-event-contract/spec.md` and `2.2.0` `contract.source.json`.
5. **PR 4 — Archive (`G7d`):** `TZ=UTC npx -y @fission-ai/openspec@1.9.0 archive add-presented-identifier-reference`, staging both sides of the move, landed via merge commit.
6. **Separate post-archive change (Q15):** synthetic remeasurement of Criterion 1 and per-target counts (Criterion 4) under up to three runs of 5,000 SDK calls within seven days of the first run, each run individually approved by the owner, preserving the `2.1.0` verdict and evidence.

## Open Questions for Review

1. **Concrete format bounds (D2):** Confirm the canonical 32-byte unpadded base64url trailing-character mask (`^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$`), the opaque identifier regex (`^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$`), and the versioned domain tag (`"bloodtrail.presented_identifier.v1"`).
2. **Error-code mapping (D6):** Confirm mapping `/presented_identifier` unknown members to `UNKNOWN_CATALOG_VALUE`, format/length/missing members to `FIELD_LIMIT_EXCEEDED`, and disallowed-event placement to `SDK_SEMANTIC_VALIDATION_FAILED` (reusing existing error codes rather than introducing a new contract error code).
3. **Collector unrecognized-version dispatch (D7):** Confirm running the current (`2.2.0`) validator for unrecognized `schema.version` values so malformed payloads reject at `schema` and structurally valid unsupported versions reject distinctly at `version` (`COLLECTOR_VERSION_UNSUPPORTED`), preserving existing tests E6 and E7.
