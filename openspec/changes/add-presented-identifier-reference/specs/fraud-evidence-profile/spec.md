## MODIFIED Requirements

### Requirement: No per-target grouping of failed logins

On contract `2.1.0`, consumers SHALL NOT derive a target, or a per-target grouping or count, for
failed logins from any `2.1.0` field; grouping failed logins by source and time remains available.

On contract `2.2.0`, consumers MAY group failed logins (and correlate them with authentication
successes) per target exclusively by the tuple `(presented_identifier.scope_id,
presented_identifier.key_id, presented_identifier.reference)` when `presented_identifier` is
present. Consumers SHALL NOT derive a failed-login target from any other field, SHALL NOT treat
`presented_identifier` as server-authoritative identity or account existence, and SHALL NOT compare
`reference` values across different `scope_id` or `key_id` values.

#### Scenario: Consumer seeks per-target failure counts
- **WHEN** a consumer wants to count or group failed logins per attempted account on contract 2.1.0
- **THEN** it derives no target from the actor identifier, display names, subjects, credential references, principals or keyed values, and groups the failures by source and time only

#### Scenario: Consumer groups failed logins on contract 2.2.0
- **WHEN** a consumer groups failed logins per target on contract 2.2.0
- **THEN** it groups exclusively by `(scope_id, key_id, reference)` from `presented_identifier`, keeps `client_claim` trust semantics, and never compares references across different `key_id` epochs or `scope_id` namespaces

### Requirement: Non-disclosing first-factor failures

On a **first-factor** authentication failure, outcome reasons, failure reasons, outcome messages and
resource content SHALL NOT distinguish an identifier that matches an account from one that does not
(G36). On contract `2.2.0`, known and unknown first-factor identifiers SHALL undergo identical
`presented_identifier` computation, follow the same presence policy, and select their lookup
namespace (`scope_id`) independently of whether the identifier matched an account (a host SHALL NOT
select a tenant `scope_id` for a matched identifier and a platform `scope_id` for an unmatched
identifier); identifierless flows such as discoverable passkeys or SSO assertions SHALL omit
`presented_identifier`, while flows collecting a typed identifier follow the normal rule.

Second-factor `mfa_failed` and per-account lockout `rate_limited` reasons are allowed once
first-factor resolution has made disclosure inherent, but SHALL still carry no target, subject,
credential reference, or account target and SHALL obey the no-target requirement. On contract
`2.2.0`, a `mfa_failed` or `rate_limited` failure MAY carry `presented_identifier` only when the
host still holds the identifier presented in the same login transaction, and SHALL NEVER compute it
from the resolved account's stored identifiers.

#### Scenario: Matched and unmatched first-factor failure
- **WHEN** first-factor authentication fails for either a matched or an unmatched presented identifier at the same authentication entry point
- **THEN** outcome reasons, failure reasons, outcome messages, resource content, and `presented_identifier` lookup-namespace (`scope_id`) selection, computation, and presence do not disclose which account-existence case occurred

#### Scenario: Second-factor failure
- **WHEN** a second-factor challenge fails after the first factor has resolved the account
- **THEN** the occurrence may use `mfa_failed`, carries no target, subject or credential reference, and on `2.2.0` carries `presented_identifier` only if computed from the identifier presented in the same login transaction

#### Scenario: Per-account lockout
- **WHEN** an authentication failure reports per-account lockout after first-factor resolution
- **THEN** the occurrence may use `rate_limited`, carries no target, subject or credential reference, and on `2.2.0` carries `presented_identifier` only if computed from the identifier presented in the same login transaction

#### Scenario: Identifierless authentication flow
- **WHEN** authentication uses an identifierless flow such as a discoverable passkey or SSO assertion
- **THEN** the `2.2.0` occurrence omits `presented_identifier` entirely

### Requirement: Exclusions and recorded purpose exceptions

Producers SHALL NOT send interaction-scoped client evidence, a risk block or enrichment verdicts,
device fingerprints, secrets or bearer values, or raw presented login identifiers such as usernames,
email addresses or phone numbers. On contract `2.2.0`, producers MAY send only the host-computed
keyed reference in `presented_identifier`, and nowhere else; raw presented login identifiers SHALL
remain prohibited.

Exact observed addresses and directly sent internal opaque account identifiers SHALL be the recorded
exceptions to the default privacy transform, each under its purpose justification. An opaque account
ID SHALL NOT be a presented login identifier in disguise.

#### Scenario: Consumer payload composition
- **WHEN** a host composes evidence for the external consumer
- **THEN** it excludes all listed prohibited content, sends at most the host-computed keyed reference in `presented_identifier` on `2.2.0` (never raw presented login identifiers), and applies only the recorded exact-address and direct opaque-account exceptions

### Requirement: Usage-only canonical boundary

This capability SHALL constrain usage only and SHALL redefine no contract field. Bloodtrail SHALL
remain canonical; client evidence and risk SHALL remain excluded. On contract `2.1.0`, the profile
SHALL NOT present a presented-identifier field as existing in `2.1.0` or substitute display names,
usernames, email addresses or client claims for authoritative identifiers. On contract `2.2.0`, the
profile constrains usage of the governed `presented_identifier` field added by
`add-presented-identifier-reference` without redefining any existing `2.1.0` field; any further
field addition SHALL be addressed by a separate governed contract change.

#### Scenario: Target-carrier gap
- **WHEN** a consumer operates on contract `2.1.0` where no unresolved presented-identifier carrier exists
- **THEN** this profile does not invent one or reinterpret an authoritative field, while on `2.2.0` it governs only the separately introduced `presented_identifier` field

## ADDED Requirements

### Requirement: Keyed presented-identifier reference usage and rotation on 2.2.0

On contract `2.2.0`, hosts producing `presented_identifier` SHALL use one HMAC-SHA-256 key per
lookup namespace (platform-wide when global or before tenant resolution; tenant-scoped when
identifiers are tenant-scoped), computing the reference over the versioned UTF-8 JSON array
excluding login surface using the authentication authority's own versioned lookup-canonical form.

Each `presented_identifier` object SHALL carry a required `key_id` epoch and exactly one reference,
with no dual emission. Key rotation SHALL remain host policy; hosts SHOULD rotate keys on a period
longer than the external consumer's correlation window, and consumers SHALL NEVER compare
`reference` values across different `key_id` epochs.

#### Scenario: Lookup namespace before tenant resolution
- **WHEN** authentication fails before a tenant is resolved
- **THEN** the host computes `presented_identifier` under the platform lookup namespace and names that namespace in `scope_id`

#### Scenario: Key epoch rotation
- **WHEN** a host rotates the lookup-namespace HMAC key to a new `key_id`
- **THEN** each occurrence carries exactly one reference under the active `key_id` with no dual emission, and consumers treat references from different `key_id` epochs as non-comparable
