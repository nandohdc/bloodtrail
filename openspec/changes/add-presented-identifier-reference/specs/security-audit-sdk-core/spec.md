## MODIFIED Requirements

### Requirement: Registry insertion surface is enumerated with both constructor and kind counts

When the authority-scope verification enumerates the insertion surface, it SHALL derive the exported brand-constructor count and the `AuditBrandKind` member count from `src/context.ts` itself and SHALL assert **both** counts: exactly 36 exported brand constructors (`export function` declarations in `src/context.ts`, the same counting method as ADR 0010 F3, adding `presentedIdentifier` to the prior 35) and exactly 20 `AuditBrandKind` union members (adding `"presented_identifier"` to the prior 19). Adding or removing a constructor or a kind without updating the enumeration SHALL fail the suite loudly, and the two counts SHALL NOT be conflated.

#### Scenario: Constructor surface drifts
- **WHEN** an exported function is added to or removed from `src/context.ts` without the enumeration control being updated
- **THEN** the enumeration control fails and names the drifted constructor count

#### Scenario: Brand kind union drifts
- **WHEN** a member is added to or removed from the `AuditBrandKind` union without the enumeration control being updated
- **THEN** the enumeration control fails and names the drifted kind count

#### Scenario: Unmutated source asserts both counts
- **WHEN** the enumeration control runs against the unmutated `src/context.ts`
- **THEN** it asserts exactly 36 exported brand constructors and exactly 20 `AuditBrandKind` members

### Requirement: Core maintains zero host couplings and compiles against paper second consumer

The platform-neutral Core package SHALL contain zero imports of Node built-in modules (`node:crypto`, `node:async_hooks`), zero references to Node host globals (`Buffer`), zero third-party runtime dependencies, and no Node engines constraint. Core SHALL compile cleanly against a types-only paper second consumer representing a non-Node host. All 24 canonical catalog events, 24 named event APIs, 36 authority brand constructors, and 20 brand kinds SHALL remain preserved and unshifted.

#### Scenario: Static coupling policy verifies zero Node imports and zero host globals
- **WHEN** the platform coupling policy gate runs against the Core source tree
- **THEN** it verifies zero imports of Node built-ins, zero references to Node host globals, and zero uninspected platform couplings

#### Scenario: Paper second consumer provider types compile against Core
- **WHEN** non-Node host provider implementations for the paper second consumer are type-checked against Core SPIs
- **THEN** TypeScript compilation passes with zero type errors without loosening any Core type constraint

#### Scenario: Pinned catalog event and authority brand counts remain identical
- **WHEN** package public surface verification measures catalog events, named APIs, brand constructors, and brand kinds
- **THEN** exactly 24 catalog events, 24 named event APIs, 36 brand constructors, and 20 brand kinds are asserted

### Requirement: The Core candidate advances atomically with its exact contract projection

When the governed canonical contract advances, the private unpublished Core candidate SHALL take the
compatibility-major step of the project's pre-1.0 policy in the same change — `0.1.0` → `0.2.0` for
`1.1.0`, `0.2.0` → `0.3.0` for `2.0.0`, `0.3.0` → `0.4.0` for `2.1.0`, and `0.4.0` → `0.5.0` for
`2.2.0`. Its package manifest, package lock, compatibility manifest, contract provenance, generated
public types, generated validator, construction-time contract check, and event-validation semantics
SHALL all bind exactly the new contract version, as recorded by `compatibility.json`
`contractVersion`. The package SHALL reject every superseded and every other unsupported contract
version before readiness and SHALL NOT offer a multi-version fallback.

#### Scenario: Core is constructed for the new exact version
- **WHEN** a consumer constructs the Core candidate with the contract version its compatibility
  manifest records
- **THEN** construction succeeds and every generated and runtime compatibility surface identifies
  the same contract version

#### Scenario: Core is constructed for the superseded version
- **WHEN** a consumer constructs the Core candidate with a contract version a governed move
  superseded
- **THEN** construction fails with the established safe unsupported-contract-version error before
  any sink handoff or version fallback

#### Scenario: Candidate identity and projection drift
- **WHEN** any one of the Core package version, compatibility manifest, generated projection, or
  contract provenance differs from the governed candidate and contract binding
- **THEN** the coherence or compatibility gate fails

## ADDED Requirements

### Requirement: Presented-identifier context is branded and restricted to authentication events

SDK Core (`0.5.0`) SHALL bind `EXACT_ONE` to canonical contract version `2.2.0` and SHALL expose a
dedicated branded constructor `presentedIdentifier(input)` and branded type
`PresentedIdentifierContext` (backed by `AuditBrandKind` member `"presented_identifier"` in the
module-private `brandRegistry` `WeakMap`), recorded in the package's frozen public export surface
and authority-scope enumeration.

`presentedIdentifier(input)` SHALL never accept keys or raw login identifiers; it SHALL validate the
exact closed `{reference, scope_id, key_id}` shape, canonical 43-character unpadded base64url
`reference`, and bounded 1-to-64-character opaque `scope_id` and `key_id`, rejecting hostile
getters, extra properties, and malformed values with bounded safe errors that echo no caller data.

SDK Core SHALL integrate `PresentedIdentifierContext` into `AuditContextFrame`, frame merging, event
assembly, and generated event inputs for `authenticationSucceeded` and `authenticationFailed` only.
A forged, cast, or cloned `presented_identifier` SHALL be rejected with `AUTHORITY_ESCALATION` (or
`DUPLICATE_AUTHORITY` across duplicate Core copies). Any event other than
`bloodtrail.audit.authentication.failed` or `bloodtrail.audit.authentication.succeeded` carrying
`presented_identifier` — whether passed directly, inherited from an ambient context frame, or
supplied to `emit()`, `redeliver()`, or `validateSecurityAuditEvent()` — SHALL be rejected without
calling the sink. Because all `presented_identifier.*` fields carry policy `allowed`, SDK
construction SHALL refuse any transformation hook targeting `presented_identifier.*`, and
transformation hooks SHALL NOT re-key `presented_identifier.*`.

#### Scenario: Branded presentedIdentifier succeeds on authentication events
- **WHEN** a caller constructs a `PresentedIdentifierContext` through `presentedIdentifier({ reference, scope_id, key_id })` and passes it to `authenticationFailed` or `authenticationSucceeded`
- **THEN** SDK Core emits a valid `2.2.0` event carrying that exact `presented_identifier` object unchanged, and SDK construction refuses any transformation hook targeting `presented_identifier.*`

#### Scenario: Forged or cloned presented_identifier is rejected
- **WHEN** a caller passes a plain object, TypeScript cast, or `structuredClone` copy as `presented_identifier` in call input or an `AuditContextFrame`
- **THEN** SDK Core rejects it with `AUTHORITY_ESCALATION` and never invokes the sink

#### Scenario: Disallowed event carrying presented_identifier is rejected
- **WHEN** `presented_identifier` is supplied to any of the 22 non-authentication event methods, inherited from an ambient context frame on a non-authentication event, or passed on a non-authentication event to `emit()`, `redeliver()`, or `validateSecurityAuditEvent()`
- **THEN** SDK Core rejects the event with a bounded validation diagnostic and never invokes the sink

#### Scenario: Core emits 2.2.0 only and preserves Node binding exports
- **WHEN** SDK Core (`0.5.0`) initializes for contract `2.2.0` and public-surface checks run across Core and Node binding (`0.5.0`)
- **THEN** Core rejects `2.1.0` configuration with `SDK_UNSUPPORTED_CONTRACT_VERSION`, Core's frozen export surface adds only `presentedIdentifier` and `PresentedIdentifierContext` (62 values, 93 types), and `@bloodtrail/security-audit-sdk-node`'s frozen export set is unchanged
