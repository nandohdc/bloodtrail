## MODIFIED Requirements

### Requirement: Schema governance is explicit and compatibility-tested
The canonical schema SHALL have a single named owner, a versioned registry or catalog, stable schema and catalog identifiers, documented naming rules, and a declared machine-readable schema dialect. Schema versions SHALL follow a documented semantic-versioning policy that separately defines producer compatibility and consumer compatibility.

The current canonical schema version SHALL be `2.2.0`. It was reached from `2.1.0` by the governed additive minor move that introduced the optional closed top-level `presented_identifier` reference on authentication events, whose compatibility obligations are stated in the requirement "Presented-identifier contract compatibility preserves 2.1.0 ingestion".

The governance policy SHALL define backward-compatible and breaking changes, field and event deprecation, removal windows, migration instructions, extension namespaces, validator behavior, producer support declarations, and consumer support declarations. Released field and event meanings SHALL NOT be reused for different semantics. An incompatible change SHALL use a new major schema version; a producer SHALL declare the exact schema version used.

Compatibility tests SHALL prove that existing valid examples retain their defined interpretation across compatible releases and that intentionally incompatible fixtures fail under the expected version. Unknown schema versions SHALL be rejected or quarantined and SHALL NOT be guessed from payload shape.

#### Scenario: Optional compatible field is added
- **WHEN** governance approves a backward-compatible optional field
- **THEN** the minor or patch classification follows the documented policy, prior valid events retain their interpretation, tolerant consumers handle the field as specified, and compatibility tests pass

#### Scenario: Existing field meaning changes
- **WHEN** a proposed change alters an existing field's type, authority, requiredness, privacy meaning, or semantic interpretation incompatibly
- **THEN** governance requires a new major version and migration guidance

#### Scenario: Field is deprecated
- **WHEN** a field or event is deprecated
- **THEN** its original meaning remains stable during the support window, producers receive a replacement path, and the registry records deprecation and removal versions

#### Scenario: Invalid schema version is supplied
- **WHEN** an event declares a missing, malformed, unsupported, or incompatible schema version
- **THEN** validation rejects or quarantines it with an unsupported-version result and does not reinterpret it using the latest schema

## ADDED Requirements

### Requirement: Authentication events carry an optional closed presented-identifier reference

The additive contract move from `2.1.0` to `2.2.0` SHALL permit an audit record to omit
`presented_identifier` entirely. When present, `presented_identifier` SHALL be a closed top-level
object containing exactly `reference`, `scope_id`, and `key_id`, and SHALL NOT be placed inside
`authentication.*`.

`presented_identifier` SHALL be permitted on exactly `bloodtrail.audit.authentication.failed` and
`bloodtrail.audit.authentication.succeeded`. Any other catalog event carrying `presented_identifier`
SHALL be rejected both structurally by the generated Draft 2020-12 schema and semantically by SDK
Core.

`reference` SHALL be the canonical unpadded base64url encoding of a full 32-byte HMAC-SHA-256
digest, exactly 43 characters. `scope_id` and `key_id` SHALL be non-secret opaque identifiers from a
bounded character set, at most 64 characters each. Every member of `presented_identifier` SHALL carry
privacy classification `restricted` and field policy `conditionally_allowed` (never
`transform_required`, so producer transformation hooks never re-key the value).

#### Scenario: Authentication event omits presented_identifier
- **WHEN** a `2.2.0` authentication event (such as an identifierless passkey or SSO flow) omits `presented_identifier`
- **THEN** structural and semantic validation accept the record without inferring a target

#### Scenario: Allowed authentication event carries valid presented_identifier
- **WHEN** a `2.2.0` `bloodtrail.audit.authentication.failed` or `bloodtrail.audit.authentication.succeeded` record carries a closed `presented_identifier` with a canonical 43-character unpadded base64url `reference` and bounded opaque `scope_id` and `key_id`
- **THEN** structural and semantic validation accept the record

#### Scenario: Non-authentication event carries presented_identifier
- **WHEN** any `2.2.0` event other than `bloodtrail.audit.authentication.failed` or `bloodtrail.audit.authentication.succeeded` (including password-reset request or account-registration attempt) carries `presented_identifier`
- **THEN** both structural schema validation and SDK Core validation reject the record

#### Scenario: Malformed or unclosed presented_identifier is supplied
- **WHEN** a `2.2.0` authentication event supplies an extra member, omits `reference`, `scope_id`, or `key_id`, supplies a `reference` that is not a canonical 43-character unpadded base64url 32-byte digest, or supplies a `scope_id` or `key_id` outside the bounded opaque character set or exceeding 64 characters
- **THEN** contract validation rejects the record without repairing or truncating it

### Requirement: Presented-identifier trust is fixed at client claim and host-computed

Every member of `presented_identifier` SHALL carry fixed `client_claim` trust under the
`claimed_identity` authority category and SHALL NOT be promoted to server-authoritative identity,
account existence, or authentication evidence. Any `risk.model.provenance.derived_from` listing a
`presented_identifier` field SHALL be floored at `client_claim`.

The host SHALL compute `reference` using one key per lookup namespace (platform-wide, or one tenant
key when identifiers are tenant-scoped, using the platform namespace before tenant resolution) over
the UTF-8 JSON array `[domain_tag, "authentication", scope_id, identifier_kind,
canonicalization_version, key_id, canonical_identifier]`, excluding login surface, where
`canonical_identifier` is the authentication authority's own versioned lookup-canonical form. Each
object SHALL carry exactly one reference with a required `key_id` epoch and no dual emission. Known
and unknown first-factor identifiers SHALL undergo identical computation and presence policy;
identifierless flows SHALL omit the object; and `mfa_failed` or `rate_limited` failures MAY carry
`presented_identifier` only when the host still holds the identifier presented in the same login
transaction and SHALL NEVER compute it from a resolved account's stored identifiers.

#### Scenario: Risk model cites presented_identifier
- **WHEN** a `2.2.0` event's `risk.model.provenance.derived_from` lists `presented_identifier.reference`
- **THEN** the contract's trust floor limits `risk.model.provenance.trust_level` to `client_claim` and rejects any higher declared trust level

#### Scenario: Known and unknown first-factor identifiers follow identical computation
- **WHEN** first-factor authentication fails for a known identifier versus an unknown identifier in the same lookup namespace and key epoch
- **THEN** the host applies identical HMAC computation and identical `presented_identifier` presence policy without disclosing whether an account exists

#### Scenario: Second-factor or lockout failure preserves non-target rules
- **WHEN** a `mfa_failed` or `rate_limited` authentication failure carries `presented_identifier` from the same login transaction
- **THEN** the reference is computed only from the transaction's presented identifier (never stored account identifiers) and the occurrence still carries no subject, credential reference, or account target

### Requirement: Presented-identifier contract compatibility preserves 2.1.0 ingestion

The optional `presented_identifier` reference SHALL be the governed additive contract move `2.1.0`
to `2.2.0`. The sole authored contract source, every generated contract artifact, SDK Core
projection, compatibility fixture, contract provenance record, contract-reuse schema and checker
pins, and currency-gated documentation SHALL advance to `2.2.0` together, while keeping `2.1.0` in
the contract-reuse schema's contract enums.

SDK Core SHALL bind `EXACT_ONE` to `2.2.0` and reject superseded versions. The collector SHALL
preserve the exact frozen `2.1.0` standalone validator alongside the generated `2.2.0` validator in
an explicit version registry supporting `["2.1.0", "2.2.0"]`, dispatching each submission to its
declared version's validator without upconverting `2.1.0` records. Existing `2.1.0` outbox records
SHALL relay unchanged, and collector deduplication identity and storage schema SHALL remain
unchanged without migration.

#### Scenario: Generated artifacts and pins agree on 2.2.0
- **WHEN** generation, drift validation, compatibility, coherence, contract-reuse, and contract-version-currency gates run after the `2.2.0` move
- **THEN** every derived artifact and pin agrees on `2.2.0`, archived `2.1.0` CRA records remain structurally valid, and a subsequent change verified against a `2.2.0` base is gated against `2.2.0`

#### Scenario: Collector validates 2.1.0 and 2.2.0 with their own validators
- **WHEN** a `2.1.0` submission and a `2.2.0` submission reach the collector
- **THEN** the `2.1.0` submission validates against the preserved `2.1.0` validator (rejecting `presented_identifier` if present) and the `2.2.0` submission validates against the generated `2.2.0` validator
