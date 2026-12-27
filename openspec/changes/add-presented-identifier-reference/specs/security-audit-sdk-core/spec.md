## ADDED Requirements

### Requirement: Presented-identifier context is branded and restricted to authentication events

SDK Core SHALL bind `EXACT_ONE` to canonical contract version `2.2.0` and SHALL expose a dedicated
branded constructor `presentedIdentifier(input)` and branded type `PresentedIdentifierContext`
(backed by `AuditBrandKind` member `"presented_identifier"` in the module-private `brandRegistry`
`WeakMap`), recorded in the package's frozen public export surface and authority-scope enumeration.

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
calling the sink. Transformation hooks SHALL NOT re-key `presented_identifier.*`.

#### Scenario: Branded presentedIdentifier succeeds on authentication events
- **WHEN** a caller constructs a `PresentedIdentifierContext` through `presentedIdentifier({ reference, scope_id, key_id })` and passes it to `authenticationFailed` or `authenticationSucceeded`
- **THEN** SDK Core emits a valid `2.2.0` event carrying that exact `presented_identifier` object unchanged by transformation hooks

#### Scenario: Forged or cloned presented_identifier is rejected
- **WHEN** a caller passes a plain object, TypeScript cast, or `structuredClone` copy as `presented_identifier` in call input or an `AuditContextFrame`
- **THEN** SDK Core rejects it with `AUTHORITY_ESCALATION` and never invokes the sink

#### Scenario: Disallowed event carrying presented_identifier is rejected
- **WHEN** `presented_identifier` is supplied to any of the 22 non-authentication event methods, inherited from an ambient context frame on a non-authentication event, or passed on a non-authentication event to `emit()`, `redeliver()`, or `validateSecurityAuditEvent()`
- **THEN** SDK Core rejects the event with a bounded validation diagnostic and never invokes the sink

#### Scenario: Core emits 2.2.0 only and preserves Node binding exports
- **WHEN** SDK Core initializes for contract `2.2.0` and public-surface checks run across Core and Node binding
- **THEN** Core rejects `2.1.0` configuration with `SDK_UNSUPPORTED_CONTRACT_VERSION`, Core's frozen export surface adds only `presentedIdentifier` and `PresentedIdentifierContext`, and `@bloodtrail/security-audit-sdk-node`'s frozen export set is unchanged
