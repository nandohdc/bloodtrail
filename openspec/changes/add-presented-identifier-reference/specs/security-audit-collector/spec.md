## MODIFIED Requirements

### Requirement: Structural validation runs the generated validator artifact

The collector ingress SHALL validate structurally through an explicit closed version-to-validator
registry holding the byte-identical vendored standalone validator for the current contract `2.2.0`
(`schema-validator.generated.cjs`, drift-gated against SDK Core's generated `2.2.0` artifact) and
the preserved frozen standalone validator for `2.1.0` (`schema-validator-2.1.0.generated.cjs`,
hash-pinned against the pre-regeneration `2.1.0` artifact). Each submission declaring a supported
version SHALL be dispatched to that version's exact generated validator; a submission with an
unrecognized or missing version SHALL be structurally validated against the current validator so
malformed payloads reject at the schema stage and structurally valid unsupported versions reject
distinctly at the version stage.

A drift gate SHALL verify both the byte identity of the `2.2.0` vendored validator against SDK Core
and the exact SHA-256 digest of the preserved `2.1.0` validator, and packaging SHALL ship both
validators in the built tarball. The ingress SHALL NOT reimplement structural validation or validate
against a different schema source. A schema-invalid submission SHALL be rejected with the generated
validator's bounded diagnostic, before admission, terminally and non-retryably.

#### Scenario: Schema-invalid body is rejected with the generated diagnostic
- **WHEN** an authenticated, size-bounded submission fails the generated validator
- **THEN** the ingress rejects it before admission with a bounded machine-readable validation code derived from the validator's diagnostic, and no admission capacity is consumed

#### Scenario: Vendor copy stays byte-identical
- **WHEN** the collector drift gate compares the vendored `2.2.0` validator against the canonical generated artifact and checks the preserved `2.1.0` validator against its pinned digest
- **THEN** the comparison succeeds only when both match exactly, and any divergence fails the gate

#### Scenario: Version 2.1.0 submission uses the preserved 2.1.0 validator
- **WHEN** an authenticated, size-bounded `2.1.0` submission carries `presented_identifier`
- **THEN** the `2.1.0` validator rejects it at the schema stage before admission, while a valid `2.1.0` submission without `presented_identifier` passes

#### Scenario: Version 2.2.0 submission uses the generated 2.2.0 validator
- **WHEN** an authenticated, size-bounded `2.2.0` `authentication.failed` submission carries a valid `presented_identifier`
- **THEN** the `2.2.0` validator accepts it, while a `2.2.0` non-authentication event carrying `presented_identifier` is rejected at the schema stage

### Requirement: The version stage enforces an explicitly enumerated finite supported set

The collector ingress SHALL enforce the ratified asymmetric version policy: a supported set that is
an explicitly enumerated finite set of canonical contract versions, read from the submission's
declared contract version (`schema.version`), separate from and never broadening producer
`EXACT_ONE` binding. A submission declaring a version outside the supported set SHALL be rejected
with a distinct version diagnostic that is distinguishable from a schema rejection.

The explicitly enumerated supported set for this package SHALL be `["2.1.0", "2.2.0"]`. Existing
deduplication identity over the whole canonical submission body and existing `SqliteStorage` and
`PostgresStorage` schemas SHALL remain unchanged with no database migration: previously stored
`2.1.0` rows SHALL remain readable unchanged, and resubmitting the same `(scope, event.id)` with a
changed `schema.version` or changed `presented_identifier` member SHALL be rejected as a conflict.

#### Scenario: Unsupported version is rejected distinctly
- **WHEN** an authenticated, size-bounded, schema-valid submission declares a contract version outside `["2.1.0", "2.2.0"]`
- **THEN** the ingress rejects it with the version diagnostic, and the rejection is distinguishable from a schema rejection of the same body

#### Scenario: Supported version proceeds
- **WHEN** a submission declares `2.1.0` or `2.2.0`
- **THEN** the version stage passes and does not alter, downgrade, coerce, or upconvert the declared version

#### Scenario: Cross-version reuse of one event identity is a conflict
- **WHEN** a valid `2.1.0` event is admitted or persisted under `(scope, event.id)` and a `2.2.0` event (or one with a modified `presented_identifier`) is submitted under the same `(scope, event.id)`
- **THEN** the collector rejects the second submission as a duplicate conflict without altering the stored record

#### Scenario: Stored 2.1.0 rows remain readable without migration
- **WHEN** a `2.1.0` record persisted prior to the `2.2.0` rollout is read through `StoragePort.get()`
- **THEN** the collector returns the stored `2.1.0` record unchanged with no SQLite or PostgreSQL schema migration
