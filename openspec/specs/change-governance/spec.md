# change-governance Specification

## Purpose
Defines how OpenSpec changes in this repository are verified, attested, and archived, and how that
governance weight scales with the authorization state of the workspace a change affects, so that
verification effort is spent on executable checks rather than on prose restating them.

## Requirements

### Requirement: Governance weight is proportionate to authorization state

Governance weight SHALL scale with what a change can actually affect. While every workspace a
change touches is unpublished, undeployed, and processing no real-user data, the change SHALL
require only a single governance record that quotes the owner's decision and links to it, the
repository's executable gates, and archive validation. Full attestation — including independent
technical assurance by a party other than the project owner — SHALL be required before any
publication or deployment authorization is granted, and SHALL NOT be required merely to land or
archive a change.

The unpublished and undeployed condition SHALL be determined mechanically by the repository's own
gates, not by assertion in a governance document. A change SHALL NOT claim lightweight governance
on the basis of a condition that no gate enforces.

#### Scenario: Change touches only unpublished workspaces
- **WHEN** a change affects only workspaces that gates confirm are private, unpublished, and
  carrying no deployment path
- **THEN** the change requires one governance record carrying a quoted and linked owner decision,
  passing gates, and archive validation, and no separate review, decision,
  restriction-restatement, or revalidation task group is required

#### Scenario: Change seeks publication or deployment authorization
- **WHEN** a change requests authorization to publish a package or deploy to production
- **THEN** independent technical assurance by a party other than the project owner is required
  before that authorization may be granted, and the lightweight path does not apply

#### Scenario: Authorization state is asserted but not enforced
- **WHEN** a governance record claims a workspace is unpublished but no gate enforces that claim
- **THEN** the claim is not accepted as a basis for lightweight governance until a gate enforces it

### Requirement: Repository-state claims are gate-enforced rather than narrated

A governance record SHALL NOT restate in prose any claim about repository state that an executable
gate already enforces. It SHALL cite the enforcing gate instead. Where a change depends on a
repository-state claim that no gate enforces, the change SHALL add a gate rather than assert the
claim in prose.

Confirmations that scope exclusions remain in force SHALL be discharged by citing the gates that
enforce them, and SHALL NOT require a separate governance task.

#### Scenario: Exclusion confirmation is required
- **WHEN** a change must confirm that production deployment, package publication, framework
  integration, or delivery infrastructure remains unauthorized
- **THEN** the confirmation cites the gates that enforce each exclusion, and no prose restatement
  of the exclusions is required

#### Scenario: Claim has no enforcing gate
- **WHEN** a change relies on a repository-state claim that no executable gate checks
- **THEN** the change adds a gate for that claim rather than recording it as prose attestation

### Requirement: Publication capability is excluded across tracked repository content

The gate that establishes the unpublished condition SHALL scan tracked repository content, not
workflow files alone. It SHALL reject a package publication command, package-registry publication
configuration, or publication credential wherever it appears in a tracked package manifest's script
bodies, in any non-documentation file under the repository automation directory, and in any local
path a workflow references as an action or a script. A tracked package manifest SHALL declare itself
private; a tracked manifest that does not is a publishable workspace and SHALL be rejected.

A local reference SHALL be resolved as the workflow runner resolves it — a file, or a directory
carrying an action definition — and SHALL NOT be read as an instruction to scan every file beneath an
arbitrary path. Expanding the surface that way would draw documentation, lockfiles, and build output
into it and make the gate fail on prose describing the exclusion.

The gate SHALL NOT claim to analyse reachability through shell indirection. Its boundary SHALL be
the absence of publication capability anywhere in the scanned surface — a stronger and decidable
property than reachability from a workflow step — and that boundary SHALL be stated where the gate
is documented. Content a workflow references that the gate cannot read SHALL fail closed, because an
exclusion cannot be established over content that was not scanned.

Scanning SHALL NOT execute a publication command; it SHALL inspect repository content only.
Verification SHALL report the size of the scanned surface, and a scan that covered nothing SHALL
fail rather than pass vacuously. Documentation and dependency lockfiles that legitimately name a
registry or describe publication SHALL NOT be treated as publication paths.

#### Scenario: Publication command is held in a manifest script
- **WHEN** a tracked package manifest declares a script whose body is a package publication command
- **THEN** the gate fails and names the manifest and the script

#### Scenario: Workflow invokes a publishing script indirectly
- **WHEN** a workflow step runs a manifest script that publishes, rather than naming the publication
  command itself
- **THEN** the gate fails, because the capability exists in tracked content regardless of how it is
  invoked

#### Scenario: Tracked manifest is publishable
- **WHEN** a tracked package manifest does not declare itself private
- **THEN** the gate fails and names the manifest

#### Scenario: Local automation carries a publication command
- **WHEN** a local action or repository automation file carries a publication command, registry
  publication configuration, or publication credential
- **THEN** the gate fails and names the file and line

#### Scenario: Referenced automation cannot be read
- **WHEN** a workflow references a local action or script the gate cannot read
- **THEN** the gate fails closed rather than reporting an exclusion it did not establish

#### Scenario: Documentation and lockfiles name publication
- **WHEN** documentation describes package publication, or a dependency lockfile names a package
  registry, including documentation held under the automation directory such as a pull-request
  template
- **THEN** the gate passes, because neither is a publication path

#### Scenario: Local reference does not resolve to automation
- **WHEN** a workflow references a local path that is neither a file nor a directory carrying an
  action definition, such as the repository root
- **THEN** the gate fails closed on that reference, and does not scan the paths beneath it

#### Scenario: Nothing is scanned
- **WHEN** no workflow file and no tracked package manifest is scanned
- **THEN** the gate fails rather than passing vacuously

### Requirement: Merge and history integrity are gate-enforced

An executable gate SHALL verify merge and history integrity rather than leaving it to prose
review. The gate SHALL verify that a commit recorded as a merge commit has the expected parent
count, that every commit a governance record binds remains an ancestor of the current branch head,
and that no recorded governed commit has become unreachable. A failure SHALL block, and the
diagnostic SHALL name the specific property that failed.

#### Scenario: Recorded merge commit was squashed
- **WHEN** a governance record describes a commit as a merge commit but that commit has a single
  parent
- **THEN** the gate fails and reports the actual parent count

#### Scenario: Bound commit is not reachable
- **WHEN** a governance record binds a commit that is not an ancestor of the current branch head
- **THEN** the gate fails and reports that the bound commit is unreachable

#### Scenario: Compliant merge and intact history
- **WHEN** every recorded merge commit has its expected parents and every bound commit remains an
  ancestor of the branch head
- **THEN** the gate passes and reports the verified commits

### Requirement: Declared archive movements are anchored in version-control history

Every declared archive-movement attestation SHALL be verified. Enforcement SHALL NOT be limited to
the attestation for a change the verification tooling happens to name, and an attestation that no
check reads SHALL be a failure rather than a record.

The comparison anchor SHALL be derived from version-control history — the commit reachable from the
branch head that introduced the archived path — and SHALL NOT be derived from any value the
attestation declares. Verification SHALL reject an archive whose content differs from that anchor,
and SHALL reject an attestation whose recorded inventory differs from that anchor. Rewriting an
archived file together with its recorded object SHALL therefore fail even after the attested source
revision has become unavailable, because the archive and the attestation are both compared against
evidence neither of them can restate.

Verification SHALL derive the anchor from history whatever the attestation declares. An attestation
MAY additionally declare its anchoring commit, and where it does, verification SHALL reject one that
is not an ancestor of the branch head, and one that is not the commit history shows introduced the
archive. Declaring it SHALL NOT be a precondition of the movement commit itself, because the commit
that introduces an archive cannot be named by the commit that creates it; enforcement therefore rests
on the derived anchor and never on the declaration.

Where an archived path is not yet present in history — the state while its movement commit is being
prepared — verification SHALL report the anchor as pending and SHALL still require the archive to
match the declared inventory exactly.

Declared archives, inventories, modes, and objects SHALL be coherent and unambiguous: a well-formed
archive path inside the archive root, exactly one attestation per archive, a non-empty inventory,
and well-formed file modes and object identifiers.

An existing attestation SHALL migrate by declaring its anchoring commit. No archived artifact SHALL
be rewritten to satisfy this requirement.

Verification SHALL report which anchor it used, and SHALL NOT represent a history-derived anchor as
resistant to rewriting the history it derives from. That residual is bounded by protection of the
mainline branch and by the recorded commit identifiers such a rewrite would invalidate.

#### Scenario: Attestation is declared but read by no check
- **WHEN** an attestation records an archive that verification does not compare
- **THEN** verification fails until every declared attestation is verified

#### Scenario: Archived file and its recorded object are rewritten together
- **WHEN** an archived file is altered, its recorded object is updated to match, and the attested
  source revision is unavailable
- **THEN** verification fails, because both differ from the history-derived anchor

#### Scenario: Recorded inventory drifts from history
- **WHEN** an attestation's recorded mode, object, or path set differs from the anchor while the
  archive itself is unchanged
- **THEN** verification fails and names the differing path

#### Scenario: Declared anchoring commit is wrong
- **WHEN** an attestation declares an anchoring commit that history does not show introduced the
  archive, or that is not an ancestor of the branch head
- **THEN** verification fails

#### Scenario: Anchoring commit is not declared
- **WHEN** an attestation records an archive that is in history but declares no anchoring commit
- **THEN** verification anchors it against the commit derived from history and reports that the
  anchor was derived rather than declared

#### Scenario: Archive is not yet committed
- **WHEN** an attestation records an archive that is present in the working tree but not yet in
  history
- **THEN** verification reports the anchor as pending and still requires the archive to match the
  declared inventory exactly

#### Scenario: Two attestations record one archive
- **WHEN** more than one attestation records the same archived path
- **THEN** verification fails as ambiguous rather than choosing one

#### Scenario: Historical attestation is migrated
- **WHEN** an attestation written before anchoring existed declares its anchoring commit
- **THEN** verification passes without any archived artifact being rewritten

### Requirement: Review and authorization are one signed record bound to a content object

Technical review and the project-owner decision SHALL be recorded as a single governance record
rather than as separate governed task groups. The record SHALL identify the reviewer, the reviewed
content, the review's assurance limitations, the authorizations granted, the authorizations
withheld, and the owner's decision as a quoted and linked `ownerDecision` entry. The record SHALL
NOT be required to be signed, and no signature SHALL be verified.

The record SHALL bind to a **content object** — a tree or subtree identifier — and MAY additionally
name a commit. It SHALL NOT rely on a commit hash alone, because a commit cannot record its own
identifier and a commit may later become unreachable through squash merging.

The binding SHALL be mechanically resolved rather than merely well formed. For every reviewed path
the record declares, verification SHALL resolve that path within the bound candidate content and
SHALL reject a declared object that is not the object the path resolves to. Verification SHALL
reject a path it cannot resolve within the bound candidate content, a path that is not a well-formed
repository-relative path, and an object whose type is not the declared kind. A binding that is only
syntactically valid SHALL NOT be accepted.

A reviewed path SHALL NOT contain the record that binds it. Writing a record stored inside the
reviewed path would change the reviewed content, which is the self-reference content-object binding
exists to remove.

Every reviewed object SHALL remain resolvable from the branch head's own history, so that the
binding survives the squash merge that orphans the commit which carried it. Where the bound
candidate content object is itself no longer present — the state a squash merge leaves behind —
verification SHALL report its absence and SHALL still enforce every declared path-to-object binding
against history.

AI-produced analysis MAY inform the record but SHALL NOT constitute review, approval, or
assurance, and approval SHALL NOT be inferred from passing tests, checked tasks, issue state,
pull-request state, or merged state.

#### Scenario: Record binds a content object
- **WHEN** a governance record names the reviewed subtree identifier alongside the reviewer,
  limitations, withheld authorizations, and a quoted and linked owner decision
- **THEN** the record remains valid even if the commit that carried it is later squash-merged or
  becomes unreachable

#### Scenario: Record binds only an unreachable commit
- **WHEN** a governance record binds only a commit hash and that commit is not an ancestor of the
  branch head
- **THEN** the binding is rejected and renewed binding to a content object is required

#### Scenario: Declared object belongs to a different path
- **WHEN** a governance record declares one reviewed path but supplies the content object of an
  unrelated path
- **THEN** the binding is rejected, and the diagnostic names the path, the object the path resolves
  to, and the object that was declared

#### Scenario: Reviewed path is absent from the bound candidate content
- **WHEN** a governance record declares a reviewed path that does not resolve within the bound
  candidate content
- **THEN** the binding is rejected rather than accepted on the strength of a resolvable object alone

#### Scenario: Reviewed path is malformed
- **WHEN** a reviewed path is absolute, contains path traversal, is not repository-relative, or
  names a blob where a tree is required
- **THEN** the binding is rejected

#### Scenario: Reviewed path contains the record
- **WHEN** a reviewed path contains the governance record that binds it
- **THEN** the binding is rejected, because writing the record would alter the reviewed content

#### Scenario: Candidate content is orphaned by a squash merge
- **WHEN** the bound candidate content object is no longer present, but every reviewed object is
  still carried at its declared path by history reachable from the branch head
- **THEN** verification reports the candidate object's absence and the path-to-object bindings
  remain enforced

#### Scenario: Unsigned record carries the owner's decision
- **WHEN** a new governance record carries no signature, no `signed` field and no `signedAt` date,
  but carries a valid `ownerDecision`
- **THEN** the record satisfies this requirement

#### Scenario: AI analysis is offered as review
- **WHEN** AI-produced analysis, passing gates, or merged state is offered in place of a governance
  record carrying the owner's quoted and linked decision
- **THEN** none of them satisfies the requirement and the governance record is still required

### Requirement: Superseded governance records supersede in version control

A governance record SHALL NOT retain superseded revisions of itself inside the document. When a
record is superseded, the superseding revision SHALL replace the prior content, and the prior
revision SHALL remain available through version control history.

A record MAY retain a short, dated correction note where a prior statement was factually wrong and
a reader would otherwise propagate the error.

#### Scenario: Governance record is superseded
- **WHEN** a governance record is revised and the prior revision is no longer operative
- **THEN** the superseding revision replaces the prior content and version control retains the
  prior revision

#### Scenario: Prior revision is needed
- **WHEN** a reader needs a superseded governance revision
- **THEN** it is retrieved from version control history rather than from within the current
  document

#### Scenario: Prior statement was factually wrong
- **WHEN** a superseded statement asserted something untrue that a reader could otherwise carry
  forward
- **THEN** the record may retain a short dated correction note identifying the error

### Requirement: Routine governance-core documentation edits are decoupled and batched

Routine documentation updates to governance_core paths (including `CLAUDE.md`, `AGENTS.md`, `.hermes.md`, and `CONTRIBUTING.md`) SHALL NOT ride along with unrelated bounded implementation, verification, or bugfix changes. A bounded change that does not intend to alter governance rules, policy, or architecture SHALL NOT modify `governance_core` files merely to record incidental notes, instructions, or progress. Such documentation updates SHALL be deferred and batched into periodic documentation-only governance changes, preserving the abbreviated assessment eligibility of bounded changes.

#### Scenario: Bounded change needs documentation note
- **WHEN** a bounded change satisfies the criteria for an abbreviated assessment and an incidental documentation note is identified for a `governance_core` file
- **THEN** the documentation edit is deferred to a separate batched documentation change rather than touching the `governance_core` path, allowing the bounded change to proceed without triggering `governance_core_path`

#### Scenario: Dedicated batched documentation change lands
- **WHEN** deferred routine documentation notes are consolidated into a dedicated documentation update touching `governance_core` paths
- **THEN** the batched change completes a full assessment as a planned governance update, without bundling unrelated implementation changes

#### Scenario: Governance core path is the substance of the change
- **WHEN** a change modifies governance policies, checker scripts, or core repository workflows intentionally
- **THEN** the full assessment trigger `governance_core_path` is enforced and full assessment requirements are satisfied

### Requirement: The sanctioned merge path is versioned and its decisions are executable

The path by which a pull request is merged into the protected branch SHALL be versioned in this
repository under a classified path, and its merge decision SHALL be expressed as functions over
supplied evidence that reach no network and spawn no process. Collection of that evidence and
judgment of it SHALL be separable, so that judgment can be exercised against fixed inputs.

Every arm of the merge decision SHALL be exercised by a test that runs behind a required check, and
each arm SHALL be proven both to refuse a defective input and to allow the corresponding healthy
input. A merge decision that no check exercises SHALL NOT be treated as gated.

Test discovery for repository scripts SHALL enumerate the tests present rather than name a subset:
a hand-maintained list of test files fails by omission, and an omitted test is indistinguishable
from a passing one.

#### Scenario: Merge decision is exercised by a required check
- **WHEN** the required governance check runs
- **THEN** every test file beside a repository script is executed, including the merge gate's arms

#### Scenario: Gate arm has a null control
- **WHEN** a merge gate arm is asserted to refuse a defective input
- **THEN** the corresponding healthy input is asserted to be allowed by the same arm

#### Scenario: Test file added beside a repository script is discovered
- **WHEN** a test file is added beside a repository script without any check being edited
- **THEN** the required governance check executes it

### Requirement: Required-context presence is judged against branch protection

The merge gate SHALL determine the set of contexts that must pass by reading the protected branch's
required status checks, and SHALL require every such context to be both present in the reported
checks and passing. A required context that never reported SHALL fail the gate and SHALL be named,
distinctly from a context that reported a failure.

The gate SHALL fail closed when the branch protection response cannot be read or reports no required
contexts, and SHALL fail closed when no check has reported at all. Absence of evidence SHALL NOT be
evidence that a merge is permitted.

#### Scenario: Required context never started
- **WHEN** every reported check is passing but a context the protected branch requires never reported
- **THEN** the gate refuses the merge and names the absent context

#### Scenario: Every required context reported and passing
- **WHEN** every context the protected branch requires has reported and is passing
- **THEN** the gate allows the merge

#### Scenario: Branch protection cannot be read
- **WHEN** the protected branch's required-context list cannot be read or is empty
- **THEN** the gate refuses the merge rather than proceeding on the reported checks alone

#### Scenario: Reported check is failing
- **WHEN** a context the protected branch requires has reported a non-passing result
- **THEN** the gate refuses the merge and reports it distinctly from a context that never reported

### Requirement: Every merged pull request preserves the commits a record may bind

Every pull request SHALL land as a merge commit. The merge method SHALL NOT be selected by
inspecting the pull request's contents, so that misclassifying a pull request cannot select a
method that orphans a commit.

An archive pull request SHALL additionally record that a merge commit keeps the pre-archive state
reachable for archive-movement re-derivation, without that classification determining the method.
A pull request reporting no changed paths SHALL fail the gate.

#### Scenario: Non-archive pull request
- **WHEN** a pull request changes no path under the archive root
- **THEN** the gate selects a merge commit and states that it keeps the commit reachable for any
  governance record that binds it

#### Scenario: Archive pull request
- **WHEN** a pull request relocates a change under the archive root
- **THEN** the gate selects a merge commit and states the movement re-derivation reason

#### Scenario: Pull request reports no changed paths
- **WHEN** a pull request reports no changed paths
- **THEN** the gate refuses the merge rather than selecting a method

### Requirement: Every declared workspace is exercised by the repository's own command surface

Each `make` target that claims to run the repository's workspaces SHALL invoke every declared
package, and that coverage SHALL be asserted by an executable gate rather than by the recipe's own
success message.

A workspace count reported to the operator SHALL NOT be a hand-maintained literal that can disagree
with the set actually run. Adding a package without adding it to a covering target SHALL fail a
check rather than passing quietly.

#### Scenario: A covering target skips a declared workspace
- **WHEN** a `make` target that claims repository-wide coverage does not invoke a declared package
- **THEN** the package-discovery gate fails and names the target and the uncovered package

#### Scenario: A covering target is absent
- **WHEN** a target the gate expects to provide coverage is not declared in the Makefile at all
- **THEN** the gate fails rather than treating the absent target as vacuously covering

#### Scenario: A newly declared package is uncovered until the recipe runs it
- **WHEN** a package is added to the declared list and no covering target invokes it
- **THEN** the gate fails, so the omission cannot reach a green local loop

### Requirement: Agent-facing documentation states the tracker that carries execution state

Documentation that directs an agent to a tracker SHALL name the tracker in which execution state is
actually recorded, and SHALL state plainly which trackers are not authoritative for that state.

Where a tracker is retained without being authoritative, the documentation SHALL say what it may
still be used for and SHALL forbid inferring completion from it.

A statement of this kind that is withdrawn SHALL record the evidence that withdrew it and the
reversal path, so that restoring the previous arrangement is an edit rather than a rediscovery.

#### Scenario: A retained tracker is not authoritative
- **WHEN** documentation names a tracker that is retained but does not carry execution state
- **THEN** it states that completion may not be inferred from it, and names where completion is
  recorded instead

#### Scenario: A withdrawn statement carries its evidence
- **WHEN** an agent-facing tracker statement is withdrawn
- **THEN** the documentation records the measurements that withdrew it and the steps that would
  restore it

### Requirement: A documented triage vocabulary resolves against the tracker actually in use

Where documentation maps canonical triage roles onto a concrete mechanism, that mapping SHALL resolve
against the tracker that carries execution state, and SHALL NOT instruct an agent to avoid creating a
label that already exists and is in use.

Each canonical role SHALL remain distinguishable from every other role under the mapping, so that no
two roles collapse into one indistinguishable state.

#### Scenario: The mapping targets the tracker in use
- **WHEN** a skill applies a canonical triage role
- **THEN** the mapping resolves to a state in the tracker that carries execution state

#### Scenario: Roles stay distinguishable
- **WHEN** two canonical roles both express waiting on a human
- **THEN** the mapping keeps them distinguishable rather than collapsing them into one state

### Requirement: Owner decisions are quoted verbatim and linked to their record

Every governance record and every operation authorization that rests on a project-owner decision SHALL carry that
decision as a closed owner-decision entry instead of a signature: keyed as `ownerDecision` on
`verification-lifecycle.json` `governanceRecords[]` entries (matching that file's camelCase keys), and as
`owner_decision` on operation authorizations and the normative-precedence review binding. The entry SHALL hold:

- `quote`: the owner's words, verbatim, as a non-empty string with no leading or trailing whitespace;
- `kind`: `typed` when the owner wrote the words, or `selected` when the owner chose an option whose text is the
  quote;
- `link`: an `https://github.com/nandohdc/bloodtrail/issues/<n>#issuecomment-<id>` or
  `https://github.com/nandohdc/bloodtrail/pull/<n>#issuecomment-<id>` URL of a comment that records the words.

A `selected` entry SHALL also carry `question`, the short text of the question the option answered. An entry MAY
carry `session`, naming the conversation in which the owner gave the words when the linked comment records them on
the owner's behalf.

Governance checkers SHALL validate the entry's shape and the link's form, and SHALL fail closed when the entry is
absent, malformed, or links outside this repository's issue and pull-request comments. Checkers SHALL NOT fetch the
link, and a passing check SHALL NOT be reported as proof that the quote matches the linked comment. Matching the
quote against the linked comment word for word SHALL remain a review obligation. A governance record or
authorization SHALL NOT attribute to the owner any decision beyond the quoted words.

#### Scenario: Record carries a well-formed owner decision
- **WHEN** a new governance record or operation authorization carries an owner-decision entry (`ownerDecision` on
  `governanceRecords[]` entries, or `owner_decision` on operation authorizations and review bindings) with a verbatim
  quote, a `typed` or `selected` kind, and a link to a comment on an issue or pull request in this repository
- **THEN** the owner-decision check passes and no signature is required

#### Scenario: Owner decision is absent
- **WHEN** a new governance record or operation authorization carries no owner-decision entry (`ownerDecision` or
  `owner_decision`)
- **THEN** governance verification fails closed with an owner-decision-missing diagnostic

#### Scenario: Quote is empty or padded
- **WHEN** the owner-decision entry's `quote` is empty or begins or ends with whitespace
- **THEN** governance verification fails closed with an owner-decision-quote-invalid diagnostic

#### Scenario: Link leaves the repository's comments
- **WHEN** the owner-decision entry's `link` is not an issue or pull-request comment URL of this repository, including a
  commit, file, branch, external host, or comment-less issue URL
- **THEN** governance verification fails closed with an owner-decision-link-invalid diagnostic

#### Scenario: Selected decision omits its question
- **WHEN** the owner-decision entry's `kind` is `selected` and `question` is absent or empty
- **THEN** governance verification fails closed with an owner-decision-shape diagnostic

#### Scenario: Passing check is offered as proof of the quote
- **WHEN** the owner-decision check passes
- **THEN** the result establishes only shape and link form, and the verbatim match is still verified in review

### Requirement: Records that predate the quote rule stay byte-identical and valid

Governance records and operation authorizations that exist on the protected mainline at the pinned legacy
baseline commit SHALL NOT be rewritten to add a quote or to remove their signed fields. The pinned legacy baseline
commit SHALL be read from the protected base (and SHALL resolve as an ancestor of that protected base); any
candidate edit to `owner_decision_rule` away from the protected base or non-ancestor pin during bootstrap SHALL fail
closed without exempting candidate records. A record that matches the legacy baseline SHALL be accepted without an
owner-decision entry (`ownerDecision` or `owner_decision`), and its `signed`, `reviewer.signedAt`, principal and key
fields SHALL be read as historical data only, except that `SCHEMA_JSON` and `SIGNED_MARKDOWN_BOOTSTRAP` authorizations
SHALL continue to enforce registered principal and role authority (`authorization-authority-invalid`). Legacy identity
SHALL be defined by content and baseline path:
- for an operation authorization, exact blob equality at the same path at the pinned legacy baseline commit, or, when
  the record sits under `openspec/changes/archive/<YYYY-MM-DD>-<change-id>/<relpath>`, exact blob equality at
  `openspec/changes/<change-id>/<relpath>` at the pinned legacy baseline commit; a byte-identical copy placed at any
  other path is NOT legacy;
- for a normative-precedence review binding, exact blob equality at the same path at the pinned legacy baseline commit;
- for a `verification-lifecycle.json` `governanceRecords[]` entry, exact canonical-JSON equality with an entry present
  in `verification-lifecycle.json` at the legacy baseline commit.

Any record absent from the legacy baseline under these rules, or whose bytes differ from it, SHALL be judged under the
quote-and-link requirement. A signature SHALL NOT be verified and SHALL NOT be required for any record.

#### Scenario: Legacy signed record is unchanged
- **WHEN** a signed governance record or authorization matches the legacy baseline under its content-identity rule
- **THEN** it is accepted without an owner-decision entry (`ownerDecision` or `owner_decision`) and no signature is
  verified

#### Scenario: Legacy authorization record is relocated to archive
- **WHEN** an authorization or bootstrap record at `openspec/changes/<change-id>/<relpath>` at the pinned legacy
  baseline commit is relocated byte-identically to `openspec/changes/archive/<YYYY-MM-DD>-<change-id>/<relpath>`
- **THEN** it remains accepted as a legacy record without `owner_decision` and no signature is verified

#### Scenario: Legacy authorization bytes copied to a new path
- **WHEN** a byte-identical copy of an authorization present at the legacy baseline is placed at a different path or
  change directory that is not its exact archive relocation
- **THEN** it is judged as a new record and fails closed with `owner-decision-missing`

#### Scenario: Legacy record is edited
- **WHEN** a record present at the legacy baseline changes any byte
- **THEN** it is judged as a new record and fails closed unless it carries a valid owner-decision entry (`ownerDecision`
  or `owner_decision`)

#### Scenario: Candidate re-pins the legacy baseline
- **WHEN** a candidate branch changes `owner_decision_rule.legacy_baseline_commit` away from the protected base or pins
  a commit that is not an ancestor of the protected base
- **THEN** governance verification fails closed (`legacy-baseline-tampered` or `legacy-baseline-invalid`) and any new
  unsigned or unquoted record introduced in the candidate fails closed with `owner-decision-missing`

#### Scenario: New record claims to be signed
- **WHEN** a record absent from the legacy baseline carries `signed: true` and no owner-decision entry
  (`ownerDecision` or `owner_decision`)
- **THEN** governance verification fails closed with an owner-decision-missing diagnostic

### Requirement: Sequential operation authorization is immutable and interval-scoped

Every schema-backed operation authorization SHALL remain byte-immutable after its dedicated
introducing commit. Governance SHALL validate the schema, first-recording history, dedicated commit,
owner decision (or pinned legacy-baseline identity), principal, role, exact object bindings, and scope
of every authorization record in an operation chain, including predecessors that are no longer
effective. An embedded lifecycle status SHALL NOT exempt an authorization record from provenance
validation or retroactively change its authority.
Legacy-index status SHALL classify only the legacy records that the index binds and SHALL NOT
override a schema-backed authorization record.

A root authorization SHALL have no predecessor. A proposed successor authorization SHALL be a new
dedicated authorization record for the same change and operation, SHALL name exactly one predecessor,
and SHALL carry a closed `supersession` binding for the predecessor's exact identifier, path, recorded
blob SHA-256, and introducing commit SHA-1. The successor's own dedicated introducing commit SHALL
bind the successor's exact path and blob. Its boundary parent anchor `boundary_parent` SHALL
equal that introducing commit's sole parent commit. These predecessor and parent bindings, together
with the successor's independently verified dedicated commit, SHALL constitute the exact transition
evidence. Neither authorization record SHALL be edited.

The graph of authorizations for each change and operation SHALL be evaluated topologically in memory.
The validated successor graph SHALL be acyclic, SHALL contain no self-supersession, cycles, or forks,
and SHALL resolve to exactly one effective leaf at the repository identity being evaluated. Missing or
malformed owner-decision, stale, mismatched, ambiguous, cyclic, or conflicting supersession evidence
SHALL fail closed.
Selection SHALL NOT fall back to filename order, embedded `CURRENT` count, or documentary claims.

#### Scenario: Valid immutable predecessor-to-successor transition
- **WHEN** the predecessor and successor are independently valid immutable authorization records (each
  carrying a valid quoted and linked `owner_decision` or matching the pinned legacy baseline), the
  successor binds the predecessor and its own boundary parent exactly, the graph has one leaf, and
  each changed path is within the scope effective at its commit
- **THEN** governance preserves the predecessor as verified historical evidence and selects only the
  successor as effective authority for commits in the successor interval

#### Scenario: Multiple effective leaves fail closed
- **WHEN** two roots or transition branches create multiple un-superseded leaves for the same change
  and operation
- **THEN** governance fails closed with `authorization-multiple-leaves` and selects no authority

#### Scenario: Successor lacks valid supersession binding
- **WHEN** a subsequent authorization record exists but omits required `supersession` fields or carries
  a null binding
- **THEN** governance rejects the successor with `missing-supersession-binding` and does not apply its scope

#### Scenario: Successor is unsigned or signature is invalid
- **WHEN** a non-legacy successor authorization omits `owner_decision` or carries a malformed quote,
  kind, question, session, or link
- **THEN** governance rejects the successor with the corresponding `owner-decision-*` diagnostic
  (`owner-decision-missing`, `owner-decision-quote-invalid`, `owner-decision-shape`, or
  `owner-decision-link-invalid`) and requires no cryptographic signature

#### Scenario: Predecessor attribute mismatch
- **WHEN** a successor's declared predecessor identifier, path, blob SHA-256, or introducing commit
  differs from the actual predecessor record in repository history
- **THEN** governance rejects the successor with `predecessor-binding-mismatch`

#### Scenario: Cross-change or cross-operation supersession
- **WHEN** a successor references a predecessor belonging to a different change or different operation
- **THEN** governance rejects the binding with `predecessor-binding-mismatch`

#### Scenario: Boundary anchor mismatch
- **WHEN** a successor's declared `boundary_parent` differs from the sole parent commit of its dedicated
  introducing commit
- **THEN** governance rejects the successor with `boundary-anchor-mismatch`

#### Scenario: Historical signed authorization bytes edited
- **WHEN** any predecessor authorization's recorded bytes differ from its first-recorded git blob
- **THEN** governance fails closed with `historical-record-tampered` even though a valid successor exists

#### Scenario: Historical status mutated
- **WHEN** a historical predecessor's embedded status is edited from `CURRENT` to `SUPERSEDED`
- **THEN** governance rejects the history mutation with `historical-status-mutation`

#### Scenario: Self-supersession attempt
- **WHEN** an authorization names its own identifier or path as its predecessor
- **THEN** governance rejects the cyclic binding with `self-supersession`

#### Scenario: Cyclic supersession chain
- **WHEN** traversing predecessor-to-successor links encounters an authorization already visited in the chain
- **THEN** governance rejects the chain with `cyclic-supersession`

#### Scenario: Historical inactive predecessor fails cryptographic verification
- **WHEN** a non-legacy historical predecessor omits `owner_decision` or carries a malformed
  `owner_decision` entry
- **THEN** governance fails closed with the corresponding `owner-decision-*` diagnostic regardless of
  its superseded status, while a historical predecessor matching the pinned legacy baseline remains
  accepted without `owner_decision` (still enforcing principal and role)

### Requirement: Discrete commit sets and dedicated introducing commits

Governance SHALL partition the evaluation of changed paths into discrete half-open commit intervals:
$(C_A, P_B]$ for the predecessor, and $(C_B, \text{HEAD}]$ for the successor, where $C_A$ is the
predecessor introducing commit, $C_B$ is the successor introducing commit, and $P_B$ is the boundary
parent commit of $C_B$.

The introducing commits $C_A$ and $C_B$ SHALL each be dedicated single-path commits that modify strictly
their own authorization record. Dedicated introducing commits SHALL be verified for single-path
modification without cryptographic signature verification, and SHALL be exempt from implementation
`scope_paths` checks.
Commits in $(C_A, P_B]$ SHALL be checked strictly against the predecessor's `scope_paths`.
Commits in $(C_B, \text{HEAD}]$ SHALL be checked strictly against the successor's `scope_paths`.

#### Scenario: Successor scope applied retroactively
- **WHEN** a commit in the predecessor interval $(C_A, P_B]$ touches a path that is only declared in the
  successor's `scope_paths`
- **THEN** governance rejects the commit with `retroactive-scope-violation`

#### Scenario: Predecessor scope applied after successor boundary
- **WHEN** a commit in the successor interval $(C_B, \text{HEAD}]$ touches a path that was declared in the
  predecessor's `scope_paths` but omitted from the successor's `scope_paths`
- **THEN** governance rejects the commit with `successor-scope-violation`

#### Scenario: Dedicated introducing commit touches multiple paths
- **WHEN** an authorization introducing commit modifies any path other than its own authorization file
- **THEN** governance rejects the introducing commit with `non-dedicated-introducing-commit`

#### Scenario: Discrete intervals validate independently
- **WHEN** commits in $(C_A, P_B]$ adhere strictly to predecessor scope and commits in $(C_B, \text{HEAD}]$
  adhere strictly to successor scope
- **THEN** governance validates both intervals successfully

### Requirement: Operation-aware commit attribution and debt immunity

Governance SHALL attribute commits within the governed range to specific operations according to a closed
seven-operation taxonomy: `PROPOSE`, `IMPLEMENT`, `VERIFY`, `RESOLVE_DEBT`, `FOLD`, `ACTIVATE`, and `RELEASE`.
Scope checking for an `IMPLEMENT` authorization SHALL evaluate only commits attributed to `IMPLEMENT`.
Commits that modify normative precedence pins (`openspec/governance/normative-precedence-pins/**`) SHALL be
attributed to `RESOLVE_DEBT` and SHALL be immune from `IMPLEMENT` scope checking.

#### Scenario: Pre-fold debt retirement commit immune from implementation scope check
- **WHEN** a commit within the revision range modifies only normative precedence pins under operation `RESOLVE_DEBT`
- **THEN** governance attributes the commit to `RESOLVE_DEBT` and does not fail the `IMPLEMENT` scope check

### Requirement: Candidate deltas and archived records have distinct authority roles

An `ACTIVE_CANDIDATE_DELTA` SHALL be a delta under an active OpenSpec change whose capability,
scope, lifecycle state, and apply authorization are mechanically discoverable. Before apply
authorization it is proposed evidence only. After apply authorization it MAY direct candidate work
within its exact scope, but it SHALL NOT override activated semantics outside that scope or become
operative merely because code is implemented, merged, folded, archived, tagged, or tested.

An active delta SHALL cease to supply candidate intent when it is folded, rejected, superseded, or
withdrawn. An `ARCHIVED_CHANGE_RECORD` SHALL be historical rationale and evidence only. Archive
material SHALL NOT regain candidate or current authority, and an operative delta SHALL be folded
into every affected current capability and the authored contract representation before activation.

#### Scenario: Apply-authorized active delta guides candidate work
- **WHEN** an active delta has exact scoped apply authorization and does not claim current activation
- **THEN** implementation may follow it only within that candidate scope

#### Scenario: Active delta is treated as activated semantics
- **WHEN** implementation, merge, fold, archive, tag, or passing tests are offered as proof that an
  active delta is operative
- **THEN** governance rejects the claim until exact review and activation requirements are met

#### Scenario: Archived delta is cited as current authority
- **WHEN** an archived change differs from its folded current capability or authored source
- **THEN** current aligned material controls and the archive remains historical evidence only

### Requirement: Change records and contract candidates have orthogonal lifecycles

The change-record lifecycle SHALL use the states `PROPOSED`, `VALIDATED`, `APPLY_AUTHORIZED`,
`IMPLEMENTED`, `VERIFIED`, `FOLDED`, and `ARCHIVED`, with `REJECTED`, `WITHDRAWN`, and `SUPERSEDED`
as explicit terminal outcomes where applicable. The contract-candidate/version lifecycle SHALL use
the states `AUTHORED_CANDIDATE`, `GENERATED_CANDIDATE`, `TECHNICALLY_VERIFIED_FROZEN`,
`REVIEWED_DECIDED`, `MERGE_READY`, `MERGED`, `ACTIVATED`, `RELEASED`, and `SUPERSEDED`, with
`ABANDONED` as a pre-activation terminal outcome.

Each transition SHALL declare its entering authority, exact required evidence, allowed predecessor,
allowed successor, permitted operations, semantic claims, and invalidation or reversal behavior.
Folding and archiving a completed change record SHALL NOT supersede the contract version it helped
produce. Contract activation SHALL NOT archive a change automatically.

#### Scenario: Completed change is archived while its contract version remains active
- **WHEN** a verified change has been folded and its archive validation passes while the resulting
  contract version remains activated
- **THEN** the change record may enter `ARCHIVED` and the contract version remains `ACTIVATED`

#### Scenario: Lifecycle edge is not declared
- **WHEN** evidence claims a transition that is absent from the governed transition table
- **THEN** lifecycle verification rejects the transition with a stable diagnostic

### Requirement: Frozen candidates and review decisions bind exact immutable content

`TECHNICALLY_VERIFIED_FROZEN` SHALL bind the candidate commit, root tree, contract version, decision
scope, complete governed path-to-object set, and the object identity of every normative, generated,
compatibility-relevant, checker, test, and other governed semantic artifact in scope. No bound source,
derived output, policy, compatibility evidence, checker, or test may change within that candidate
identity. Any such change creates a new candidate identity and invalidates affected freeze and review
evidence.

A `REVIEWED_DECIDED` record SHALL bind the frozen candidate identity, exact reviewed technical
commit and tree, complete governed path-to-object bindings, contract version, decision scope,
reviewer identity, reviewer authority, authorizations granted, authorizations withheld, and decision
event. Post-review changes SHALL preserve that decision only when every changed path is in the closed
governance-record-only allowlist and no changed object is in the reviewed binding. Any other change
invalidates the decision; subjective materiality labels SHALL NOT be used.

#### Scenario: Bound object changes after review
- **WHEN** a normative, generated, compatibility-relevant, checker, test, or other bound governed
  object changes after review
- **THEN** the review becomes stale and a new frozen candidate and review decision are required

#### Scenario: Review binds only part of the governed path set
- **WHEN** a review record omits any governed path required by the candidate scope
- **THEN** binding verification rejects the partial review

#### Scenario: Governance-record-only child follows review
- **WHEN** a post-review commit changes only a closed allowlisted governance record outside the
  reviewed content and leaves every reviewed object unchanged
- **THEN** the exact review binding remains valid without broadening its authorizations

### Requirement: Activation authority is separate from dedicated activation evidence

Bloodtrail contract activation SHALL use a dedicated post-merge activation record. The activating
authority SHALL be an exact project-owner governance decision carrying a valid quoted and linked
`owner_decision` (or matching the pinned legacy baseline) bound to the frozen candidate and
explicitly granting activation for the named contract version and scope. The activation record
SHALL evidence that decision; it SHALL NOT authorize itself.

The activation-record commit SHALL be the dedicated direct child of the identity-preserving merge
commit, change only the closed activation-evidence allowlist, and bind the protected reference,
merge commit and tree, reviewed technical commit and tree, complete governed path-to-object set,
contract version, scope, owner-decision record, required-check enforcement, effective event, granted
authorizations, and withheld authorizations. A branch name, tag, version literal, merge, archive,
implementation, passing test, or activation record without the prior grant SHALL NOT activate the
contract.

#### Scenario: Activation record has no prior activating authority
- **WHEN** a structurally valid activation record names a candidate but no exact project-owner
  decision carrying a valid quoted and linked `owner_decision` (or pinned legacy-baseline identity)
  grants activation for that candidate, version, and scope
- **THEN** activation verification rejects self-authorization

#### Scenario: Activation record floats on branch and version
- **WHEN** an activation record binds only a protected branch name and version literal
- **THEN** activation verification rejects the record because exact reviewed content is unbound

#### Scenario: Dedicated post-merge activation is valid
- **WHEN** the owner-decision record grants activation for exact frozen content, the
  identity-preserving merge carries that content, and the direct-child activation record binds all
  required identities
- **THEN** the named scope and version become activated at that activation commit

### Requirement: Unresolved authority and lifecycle contradictions fail at explicit stages

Governance SHALL classify each contradiction as a merge, activation, and release effect. A new or
worsened source/current-capability conflict, conflicting applicable current capabilities, an
undelegated source-only semantic addition, generated divergence introduced by the candidate,
implementation selection of an unresolved normative side, missing compatibility classification for
a changed semantic dimension, stale or partial review binding, unauthorized activation, illegal
lifecycle transition, or authorization claim outside recorded scope SHALL block merge.

An exact pre-existing contradiction MAY remain merge-visible only when it is bound to the reviewed
baseline objects, the candidate does not change either side, and the current change is a scoped
governance or remediation step that cannot resolve it. Such debt SHALL still block activation and
release. No unbound, new, changed, or broadened contradiction receives that exception.

#### Scenario: Candidate introduces a contradiction
- **WHEN** a candidate creates or changes a conflict between applicable normative sources
- **THEN** merge, activation, and release are blocked

#### Scenario: Exact pre-existing contradiction is unchanged by bounded governance work
- **WHEN** a recorded contradiction binds exact baseline objects, the candidate changes neither
  side, and its scope cannot resolve that semantic conflict
- **THEN** merge may proceed while activation and release remain blocked and the debt remains visible

### Requirement: Historical governance bindings are immutable and folded states receive new pins

Existing applicability, overlap, debt, authorization, freeze, review, activation, and provenance
bindings SHALL remain immutable historical evidence. A fold SHALL NOT edit, delete, reinterpret, or
reuse an existing binding to describe a new canonical object graph. Every folded capability state
SHALL receive a new immutable pin set bound to the exact authored source, current capability objects,
ownership and selector inputs, recomputed applicability, recomputed overlap classifications,
recomputed debt, and lineage to the historical evidence it supersedes or rebinds.

Exactly one current pin set SHALL match a governed repository state. A missing, duplicate, floating,
self-referential, object-mismatched, or stale pin set SHALL block fold, review, activation, and
release. The exact-content review SHALL bind the pin-set object and every other governed fold object.

#### Scenario: Fold attempts to mutate a historical pin
- **WHEN** a fold edits or relabels an existing applicability, overlap, or debt binding so it names a
  newly materialized canonical object
- **THEN** governance rejects the fold and preserves the old binding as historical evidence

#### Scenario: Folded state has one new exact pin set
- **WHEN** a fold materializes new canonical capability objects and recomputes every required binding
- **THEN** governance accepts the new pin set only when it uniquely matches the complete exact object
  graph and preserves lineage to prior evidence

### Requirement: Operation authorization is discovered per change and cannot self-authorize

Governance SHALL discover operation-specific authorization records through a governed schema and
repository convention rather than a change-specific filename, identifier, or grant literal. Each
record SHALL bind its change, requested operation, exact base and proposal objects, governed scope,
paths, principal and role, grant, withheld authorities, introducing event, and predecessor,
amendment, revocation, or supersession relation.

Zero applicable valid current records SHALL mean unauthorized. Multiple consistent records MAY be
evaluated only through an explicit coherent-chain rule. Conflicting current records SHALL fail
closed. Revoked, superseded, withdrawn, archive-only, and archived-change records SHALL NOT authorize
current work. Authority verification SHALL use a protected-baseline authority registry; a candidate
SHALL NOT enroll or modify the principal, authority registry, or protected legacy baseline used to
authorize itself.

Merge, fold, activation, release, and archive authority SHALL remain independent. No grant for one
operation SHALL imply another.

#### Scenario: Change has no valid current fold authorization
- **WHEN** a verified change requests fold and discovery finds no applicable valid current `FOLD`
  authorization
- **THEN** the change remains unfolded and governance reports it unauthorized

#### Scenario: Authorization chains conflict
- **WHEN** two otherwise valid current records grant conflicting scope or authority for the same
  change and operation
- **THEN** governance blocks the operation rather than choosing a record by filename or order

#### Scenario: Candidate enrolls its own authorizer
- **WHEN** a candidate modifies the registry entry used to validate that candidate's authorization
- **THEN** governance rejects the circular trust transition

### Requirement: Verified revisions and folds use distinct exact transitions

A verified, active, not-yet-folded change MAY enter a bounded revision only through
`VERIFIED → APPLY_AUTHORIZED → IMPLEMENTED → VERIFIED` with fresh exact apply authorization. Entry
SHALL make the prior verification historical and SHALL NOT grant fold.

`VERIFIED → FOLDED` SHALL require a distinct independently verifiable fold authorization, exact
verified delta inputs, a deterministic canonical fold preview, strict OpenSpec validation, immutable
historical pins, a newly recomputed current pin set, exact lifecycle evidence, and a new technical
commit/tree with complete governed path-to-object bindings. Changed canonical capabilities,
lifecycle evidence, the new pin-set object, and exact delta inputs SHALL receive a fresh exact-content
review. A lifecycle field naming `FOLDED`, merge authority, or successful tests SHALL NOT prove fold.

#### Scenario: Merge authority is offered as fold authority
- **WHEN** a merged verified change has no distinct current exact fold authorization
- **THEN** governance keeps the change in `VERIFIED` and rejects fold

#### Scenario: Fold uses pins bound to verified objects
- **WHEN** lifecycle evidence claims `FOLDED` but selects a pin set bound to the pre-fold canonical
  objects
- **THEN** governance rejects the stale fold evidence

#### Scenario: Exact fold receives fresh review
- **WHEN** all authorized deltas are materialized, strict validation passes, and recomputed evidence
  binds the new object graph
- **THEN** the fold creates a new technical identity that requires a fresh exact-content review and
  grants no activation authority
