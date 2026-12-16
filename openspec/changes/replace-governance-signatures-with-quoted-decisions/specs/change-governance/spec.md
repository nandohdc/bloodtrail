## ADDED Requirements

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

## MODIFIED Requirements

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
