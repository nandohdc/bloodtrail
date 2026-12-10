## MODIFIED Requirements

### Requirement: Assessment reasoning evidence is bounded and non-authorizing

An assessment-form CRA SHALL carry `rationale`, `trust_boundary`, and `transformation_ownership` explanations of 40–1000 characters each. It SHALL carry one to eight `assurance_limitations` of 20–600 characters each, and one to two `alternatives`, each selecting `reuse`, `extend`, or `new_contract` with a 40–1000-character `rejection_reason`; an alternative SHALL NOT repeat the selected disposition. It SHALL carry a closed `author` object with a 3–120-character name and a one-to-39-character lowercase GitHub-style handle matching `^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$`, plus one to eight repository-relative `evidence_references`. #99 validates those references lexically only; neither #99 nor #100 treats their existence or contents as authorization evidence. These fields are author assertions and supporting evidence only; they SHALL NOT be interpreted as project-owner approval, governance review, implementation authorization, or a duplicate contract authority/privacy/transformation vocabulary.

#### Scenario: Assessment evidence cannot be omitted
- **WHEN** an assessment-form CRA omits required reasoning, author, alternative, or assurance evidence
- **THEN** schema validation rejects the record with a stable missing-field diagnostic

#### Scenario: Assessment evidence is not approval
- **WHEN** an assessment-form CRA contains valid author and supporting evidence
- **THEN** normal governance-record and project-owner-governance requirements remain independently required

### Requirement: Exemptions are project-owner-bound exceptions with external evidence

A qualifying change may use an exemption form only when it carries an explicit written, change-bound exemption granted by the project owner. The closed exemption shape SHALL contain one to 25 repository-relative `scope_paths`, a 40–1000-character `rationale`, and closed `governance_locator: { change }` using the existing `governanceRecords[]` change-key dialect; it SHALL contain no record-source or record-path field. That symbolic locator refers only to the same change in the fixed `packages/security-audit-sdk-core/verification-lifecycle.json` `governanceRecords[]` source, so a caller SHALL NOT select another record path. Exactly one entry SHALL have `change` equal to the locator; zero or multiple matches fail closed. The locator SHALL remain unrecognized until direct-child governance record S exists after technical candidate T, has `reviewedCommit` equal to T, has `reviewedContent.candidateRoot` equal to `T^{tree}`, and carries the selected change root's exact T tree object. S SHALL have `reviewer.name` exactly `Fernando Homem da Costa (nandohdc)` and `contract-reuse-exemption:<change-id>` in `authorizations.granted`, and SHALL either carry a valid quoted and linked `owner_decision` or be a legacy record byte-identical to its copy at the legacy baseline. S SHALL NOT be required to have `signed: true`. The CRA schema SHALL validate the locator structurally; the checker SHALL validate the external evidence. An exemption SHALL be validated as a distinct exception outcome and SHALL NOT be interpreted as a successful reuse disposition or as authorization for unrelated changes.

#### Scenario: Project-owner exemption is recognized for its bound change
- **WHEN** a qualifying change carries a complete exemption granted by the project owner and bound to that change
- **THEN** the checker reports the defined exemption outcome for that change only

#### Scenario: Unauthorized exemption fails closed
- **WHEN** a qualifying change's governance record has a missing grant token, a different reviewer identity, a missing or malformed owner decision, or invalid content binding
- **THEN** the checker rejects the change with a stable unauthorized-exemption diagnostic

#### Scenario: Pre-sign exemption remains unrecognized
- **WHEN** an exemption-form CRA carries a structurally valid locator but direct-child governance record S has not yet bound technical candidate T
- **THEN** the checker fails closed rather than reporting an exemption outcome

#### Scenario: Unsigned exemption record quotes the owner
- **WHEN** direct-child governance record S binds technical candidate T, names the owner as reviewer, grants `contract-reuse-exemption:<change-id>`, carries a valid quoted and linked `owner_decision`, and has no `signed` field
- **THEN** the checker reports the defined exemption outcome for that change only
