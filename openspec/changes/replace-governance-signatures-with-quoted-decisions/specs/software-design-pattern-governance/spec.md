## MODIFIED Requirements

### Requirement: R5 — Selected patterns bind versioned catalog invariants
Every catalog pattern entry SHALL define versioned invariant IDs. A named-pattern assessment SHALL record pattern ID, catalog version, applicable required invariant IDs, conditional invariant IDs, non-applicable conditional IDs with force-based reasons, implementation task IDs, and verification evidence IDs. The checker SHALL load the referenced catalog version and account for every mandatory invariant. A mandatory invariant MAY be non-applicable only when catalog-declared conditional, force-justified, and explicitly acknowledged in the governance record.

#### Scenario: State omits transition invariants
- **WHEN** State is selected without all required transition invariant IDs and evidence
- **THEN** governance verification SHALL reject the assessment

#### Scenario: Capability lacks unforgeable authority
- **WHEN** Capability is selected without its unforgeable-runtime-authority invariant and evidence
- **THEN** governance verification SHALL reject the assessment

#### Scenario: Atomic Reservation occurs after await
- **WHEN** Atomic Reservation evidence permits reservation only after an await boundary
- **THEN** governance verification SHALL reject the invariant correspondence

#### Scenario: Adapter lacks boundary isolation
- **WHEN** Adapter is selected without required boundary-isolation invariants
- **THEN** governance verification SHALL reject the assessment

#### Scenario: Repository lacks persistence semantics
- **WHEN** Repository is selected without persistence ownership and semantics invariants
- **THEN** governance verification SHALL reject the assessment

#### Scenario: Unrelated invariant token is referenced
- **WHEN** a selected pattern references only an unrelated invariant token
- **THEN** catalog relation verification SHALL reject the assessment

#### Scenario: Unknown invariant ID is referenced
- **WHEN** evidence references an invariant ID absent from the selected catalog version
- **THEN** governance verification SHALL reject it with an unknown-invariant diagnostic

#### Scenario: Wrong catalog version supplies invariant
- **WHEN** an invariant exists only in a catalog version other than the recorded version
- **THEN** governance verification SHALL reject the version mismatch

#### Scenario: Required invariant lacks test evidence
- **WHEN** a required invariant has no implementation task or verification evidence ID
- **THEN** implementation verification SHALL reject the change

### Requirement: R15 — One governance record binds frozen technical content
Technical review and the project-owner decision SHALL be recorded as a single governance record S, carrying the owner's quoted and linked decision, rather than as separate governance records or separate governed task groups. S SHALL bind a content object — a tree or subtree identifier — covering the reviewed technical content, and SHALL additionally name the technical commit T; a commit hash alone SHALL NOT satisfy the binding. A reviewed path SHALL NOT contain S. Normative paths SHALL include implementation, invariant tests, assessment/design artifacts, schemas, checker, policy, catalog, invariant definitions, compatibility claims, workflow, and CI. Governance-record-only paths SHALL use a closed allowlist for the governance record, status record, merge-readiness record, and archive-readiness record. Any normative change after S SHALL invalidate S. S SHALL NOT be required to be signed, and no signature SHALL be verified. Governance-record-only commits SHALL NOT invalidate it.

#### Scenario: Review and decision are recorded separately
- **WHEN** technical review and the project-owner decision are recorded as two governance records or two governed task groups
- **THEN** governance verification SHALL reject the split record

#### Scenario: Record binds only a commit hash
- **WHEN** a governance record names a reviewed commit without binding a reviewed content object
- **THEN** binding verification SHALL reject the record

#### Scenario: Governance-only commit follows the signed record
- **WHEN** a closed governance-record-only commit follows S without changing normative blobs
- **THEN** the binding of S to T SHALL remain valid

#### Scenario: Normative commit follows the signed record
- **WHEN** any normative path changes after S
- **THEN** S SHALL become stale and require a new governance record for a new T

#### Scenario: Test evidence changes after signing
- **WHEN** a test proving an invariant changes after S
- **THEN** S SHALL become stale

#### Scenario: Assessment changes after signing
- **WHEN** assessment or design evidence changes after S
- **THEN** S SHALL become stale

#### Scenario: Checker changes after signing
- **WHEN** checker, schema, policy, catalog, workflow, or CI changes after S
- **THEN** S SHALL become stale

#### Scenario: Archive relocation is byte-identical
- **WHEN** archive relocation preserves every governed blob byte-for-byte
- **THEN** S MAY remain valid while the archive commit records the relocation

### Requirement: R16 — Governed merge preserves reviewed identities
The governed history SHALL use T, the governance record commit S binding T, M introducing T and S on the protected mainline, and A directly following M. M SHALL use a merge commit or fast-forward preserving identities. Squash merge, rebase merge, amendment, force-push, and other history rewriting SHALL be prohibited.

#### Scenario: Merge commit preserves identities
- **WHEN** M introduces T and S with their exact identities through a merge commit
- **THEN** merge identity verification SHALL accept the strategy

#### Scenario: Fast-forward preserves identities
- **WHEN** the protected mainline fast-forwards through T and S without rewriting them
- **THEN** merge identity verification SHALL accept the strategy

#### Scenario: Squash merge is attempted
- **WHEN** T and S would be replaced by a squash commit
- **THEN** governed merge verification SHALL reject activation

#### Scenario: Rebase merge is attempted
- **WHEN** T or S would receive a rewritten identity through rebase merge
- **THEN** governed merge verification SHALL reject activation

### Requirement: R17 — Activation uses a dedicated direct-child record
The protected mainline reference SHALL be configured explicitly. The activation-record commit A SHALL be a dedicated commit whose sole parent is exactly M and whose tree changes only the activation record and specifically allowlisted evidence. A SHALL bind the protected reference, M and its tree, T, the governance record S and its reviewed content object, checker blob, policy blob, schema blobs, catalog blob, actor-neutral policy-document blob, required-CI identity and enforcement evidence, supported schema versions, and grandfathered entries. A SHALL NOT reference its own hash. Activation SHALL begin at A.

#### Scenario: Valid technical governance merge activation sequence
- **WHEN** exact T then S are identity-preserved by M and A is M's dedicated direct child with all bound evidence
- **THEN** activation verification SHALL identify A as the activation boundary

#### Scenario: Activation record precedes mainline merge
- **WHEN** an activation record is committed before M
- **THEN** activation verification SHALL reject the sequence

#### Scenario: Activation parent mismatches merge
- **WHEN** A's parent is not exactly M
- **THEN** activation verification SHALL fail with the activation-parent diagnostic

#### Scenario: Activation contains implementation changes
- **WHEN** A includes unrelated implementation or non-allowlisted changes
- **THEN** bootstrap verification SHALL reject A

#### Scenario: Reviewed technical commit is missing
- **WHEN** A cannot prove exact T in the identity-preserved history
- **THEN** activation verification SHALL fail closed

#### Scenario: Checker blob is altered
- **WHEN** A's bound checker blob differs from T
- **THEN** activation verification SHALL fail with the checker-blob-mismatch diagnostic

#### Scenario: Policy blob is altered
- **WHEN** A's bound policy configuration blob differs from T
- **THEN** activation verification SHALL fail with the policy-blob-mismatch diagnostic

#### Scenario: Activation history is shallow
- **WHEN** the clone lacks history required to prove T/S/M/A ancestry
- **THEN** activation verification SHALL fail with the activation-history-unavailable diagnostic

### Requirement: R18 — Bootstrap is exact and one-time
Before normal enforcement exists, one-time bootstrap SHALL permit only creation of A after proving exact approved T, the exact governance record S and its reviewed content object, exact M parent, exact artifact blobs, required-check evidence, and no unrelated A changes. Bootstrap SHALL end permanently after A and SHALL NOT be re-entered.

#### Scenario: Exact bootstrap succeeds
- **WHEN** every approved identity and blob matches and A changes only allowlisted activation evidence
- **THEN** bootstrap MAY create A and terminate permanently

#### Scenario: Bootstrap lacks required CI evidence
- **WHEN** required-check enforcement evidence is absent or unverifiable
- **THEN** bootstrap SHALL fail and activation SHALL remain incomplete

#### Scenario: Bootstrap is attempted after activation
- **WHEN** A already exists in protected history and bootstrap mode is requested again
- **THEN** verification SHALL reject bootstrap re-entry

### Requirement: R23 — Governance lifecycle states remain distinct
Proposal validation, apply authorization, technical verification, governance review and decision, merge readiness, activation, production/publication authorization, canonical materialization, and archive readiness SHALL remain distinct states. Recording review and decision in one governance record SHALL NOT merge the states that record establishes with the states that precede or follow it. AI review, PR assignment, authorship, and informal messages SHALL NOT create owner approval or apply authorization.

#### Scenario: Proposal validation is mistaken for authorization
- **WHEN** proposal artifacts validate but no explicit project-owner apply authorization exists
- **THEN** implementation SHALL remain unauthorized and every apply task SHALL remain unchecked

#### Scenario: AI review is presented as owner approval
- **WHEN** AI review, PR assignment, or an informal message exists without a governance record bound to reviewed content and carrying the owner's quoted and linked decision
- **THEN** governance-record, merge, activation, and archive states SHALL remain incomplete

#### Scenario: Technical checks pass without production approval
- **WHEN** all technical checks pass but publication or deployment authorization is absent
- **THEN** production and publication SHALL remain prohibited

### Requirement: R24 — Archive evidence is validated explicitly
Archive validation SHALL NOT assume that `openspec validate --all --strict` validates archived changes. The governed archive step SHALL explicitly verify task completeness, the T and S bindings, the governance record's authorizations granted and withheld, canonical capability materialization, production/publication restrictions, immutable archive contents, exact changed paths, and byte identity of governed evidence. Archive SHALL occur only after active enforcement is verified.

#### Scenario: Repository-wide strict validation passes alone
- **WHEN** `openspec validate --all --strict` passes without explicit archive-evidence checks
- **THEN** archive readiness SHALL remain incomplete

#### Scenario: Explicit archive validation passes
- **WHEN** every archive evidence check, binding, restriction, materialization, path, and byte-identity assertion passes
- **THEN** archive readiness MAY be reported after the governed archive commit

#### Scenario: Archived governed blob changes
- **WHEN** archive relocation changes any governed blob bytes
- **THEN** archive verification SHALL reject the archive and invalidate the governance record

#### Scenario: Canonical capability is missing
- **WHEN** archive does not materialize the approved canonical capability
- **THEN** archive verification SHALL fail

## RENAMED Requirements

- FROM: `### Requirement: R15 — One signed governance record binds frozen technical content`
- TO: `### Requirement: R15 — One governance record binds frozen technical content`
