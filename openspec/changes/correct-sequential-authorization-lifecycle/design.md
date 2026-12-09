# Design: Sequential Authorization Lifecycle Correction (R5)

## Context

Bloodtrail enforces immutable governance on repository changes through cryptographically signed
change authorizations. Currently, authorization discovery searches for records with `status: "CURRENT"`.
When a bounded change requires a subsequent authorization for the same change and operation (e.g. to
adjust scope or introduce a follow-on phase such as post-T3 fixture repair), placing a second record
with `status: "CURRENT"` causes an immediate fail-closed conflict: `authorization-current-conflict`.
Because existing authorizations are cryptographically signed and immutable, mutating an earlier record's
status in git history is prohibited by tamper-detection controls.

Revision 5 (R5) supersedes the failed R4 planning revision and establishes a fully governed,
mathematically closed sequential authorization lifecycle.

This design was first bound to external evidence package set:
- `PACKAGE_SET_SHA256`: `19fcf60430d37aa13d752620cf17b8b17533037bbc257db7795b5c05000ae128`
- `MANIFEST_SHA256`: `d5378b6e60319dfb5103edae70e17aa26cb15f121e59f22969fb6bfe0d809c2e`
under `bloodtrail-assurance/candidate-b-remediation-program/cb-018-planning-package-r5/`, against base `e1cc9f7`.

It is re-frozen against `main` at `691aa69` and is now bound to:
- `PACKAGE_SET_SHA256`: `a865a92bb46c68456adbc7616ff1a85cfac2338f706326515bfa54374392e410`
- `MANIFEST_SHA256`: `d6ce8cc3f3b0e1fca0c670502cae75bcb75a0f98f2b38437f39c2695a82a2cae`
under `bloodtrail-assurance/candidate-b-remediation-program/cb-018-sequential-authorization-refreeze-r2/`.
The section "Re-freeze against current main" below records what changed and why.

## Architecture & Goals

### High-Level Architecture

The sequential authorization lifecycle moves from flat record scanning to a directed acyclic graph
(DAG) model where authorization records form immutable lineage chains:

```text
[ Root Authorization C_A ]
       │
       │ (supersedes: A.id, A.path, A.blob_sha256, A.commit_sha)
       │ (boundary_parent: P_B)
       ▼
[ Successor Authorization C_B ]
       │
       ▼
[ Derived Effective Authority: Unique Leaf B ]
```

1. **Immutable Records**: Every authorization record remains immutable and signed with its issuance-time
   status (`CURRENT`). No historical record is ever modified.
2. **Topological Derivation**: The effective authorization is dynamically derived in memory by building
   a DAG of valid authorizations and finding the unique terminal leaf.
3. **Explicit Supersession Binding**: A successor explicitly binds its predecessor by record ID, file path,
   canonical blob SHA-256, and introducing commit SHA-1.
4. **Dedicated Introducing Commits**: Authorization introducing commits ($C_A, C_B$) must touch strictly
   one path (their own authorization file). They are validated for cryptographic signatures, not scope.
5. **Discrete Scope Intervals**: Scope enforcement is segmented into half-open commit intervals:
   $(C_A, P_B]$ for the predecessor, and $(C_B, \text{HEAD}]$ for the successor.
6. **Operation-Aware Attribution**: Governed operations are attributed per commit. Commits authorized under
   `RESOLVE_DEBT` (such as T3) are immune from `IMPLEMENT` scope checking.
7. **Integration Topology**: The mechanism lands from a branch cut from current `main` through a merge commit.
   T3 is already an ancestor of `main`, so its ancestry holds by construction and is asserted mechanically (see
   "Integration Topology" below; the earlier T3-first merge $M_{\text{int}}$ is withdrawn).

## Core Invariants & State Machine

### Five Graph Invariants

1. **Single Root Invariant**: For a given `(change, operation)` pair, exactly one authorization must be
   a root (`supersession: null`).
2. **Acyclic Chain Invariant**: The lineage must form a strict directed tree with no cycles, self-supersessions,
   or forks. Every non-root must point to a valid predecessor.
3. **Unique Leaf Invariant**: Exactly one active leaf must exist. Multiple un-superseded leaves result in
   `authorization-multiple-leaves` fail-closed termination.
4. **Provenance Completeness Invariant**: Every record in the lineage (predecessors and leaf) must pass full
   schema validation and SSH cryptographic signature verification.
5. **Dedicated Introducing Commit Invariant**: Every authorization introducing commit must modify exactly
   one path: its own authorization file.

### Lifecycle States

| State | Definition | Effective Authority |
|---|---|---|
| `ISSUED_CURRENT` | Schema status at issuance; valid historical or current record | No (unless verified as leaf) |
| `SUPERSEDED` | Valid historical record with exactly one valid successor leaf | No |
| `REVOKED` | Record with valid revocation or revoked predecessor | No |
| `TERMINAL` | Valid unique leaf in DAG with no successor | **YES** |

### 11 Supersession Preconditions

A successor authorization $B$ validly supersedes predecessor $A$ if and only if all 11 preconditions hold:
1. `SAME_CHANGE`: Both records declare identical `change` string.
2. `SAME_OPERATION`: Both records declare identical `operation` string.
3. `PREDECESSOR_EXISTS`: Predecessor $A$ exists and is schema-valid.
4. `PREDECESSOR_SIGNATURE_VALID`: Predecessor $A$ has a valid cryptographic signature.
5. `SUCCESSOR_SIGNATURE_VALID`: Successor $B$ has a valid cryptographic signature.
6. `EXACT_ID_MATCH`: `supersession.predecessor_id` matches $A$'s `id`.
7. `EXACT_PATH_MATCH`: `supersession.predecessor_path` matches $A$'s repository relative path.
8. `EXACT_BLOB_MATCH`: `supersession.predecessor_blob_sha256` matches $A$'s exact git blob hash.
9. `EXACT_COMMIT_MATCH`: `supersession.predecessor_commit` matches $A$'s introducing commit SHA-1.
10. `DEDICATED_COMMITS`: Introducing commits $C_A$ and $C_B$ each touch exactly 1 path.
11. `BOUNDARY_PARENT_VALID`: $B$'s `boundary_parent` equals $P_B$, which is an ancestor of $C_B$ and descendant of $C_A$.

## Discrete Commit Sets & Boundary Anchors

To prevent scope creep across lifecycle transitions, commit attribution is partitioned:

```text
──[C_A]──( C_A, P_B ]──[P_B]──[C_B]──( C_B, HEAD ]──[HEAD]
  ▲         ▲            ▲      ▲         ▲
  │         │            │      │         └─ Successor implementation commits
  │         │            │      └─ Dedicated successor authorization commit (1 path)
  │         │            └─ Boundary anchor: parent of C_B
  │         └─ Predecessor implementation commits
  └─ Dedicated root authorization commit (1 path)
```

- **Interval 1 (Predecessor Scope)**: $(C_A, P_B] = \{ c \in \text{Ancestors}(P_B) \setminus \text{Ancestors}(C_A) \}$.
  Every commit in this interval must only touch paths declared in $A$'s `scope_paths`.
- **Interval 2 (Successor Scope)**: $(C_B, \text{HEAD}] = \{ c \in \text{Ancestors}(\text{HEAD}) \setminus \text{Ancestors}(C_B) \}$.
  Every commit in this interval must only touch paths declared in $B$'s `scope_paths`.
- **Dedicated Commits**: $C_A$ and $C_B$ are checked strictly for single-path modification and cryptographic
  signature validity; they are exempt from standard implementation `scope_paths` checks.

## Governance Taxonomy & Operation-Aware Attribution

### Closed 7-Operation Taxonomy

Bloodtrail recognizes exactly seven governed operations:
1. `PROPOSE`: OpenSpec change proposal, design, and delta specs.
2. `IMPLEMENT`: Production codebase modifications fulfilling a change.
3. `VERIFY`: Verification suites, negative controls, and mutation assurance.
4. `RESOLVE_DEBT`: Pre-fold normative precedence pin updates and debt retirement.
5. `FOLD`: Folding change delta specs into canonical specs.
6. `ACTIVATE`: Activating governed capability records.
7. `RELEASE`: Publishing versioned release artifacts.

### Operation-Aware Commit Attribution (T3 Debt Scope Immunity)

Under R4, checking `IMPLEMENT` scope over the entire range caused a false-positive violation on commit
`1021b776331f9268578ea1fd21727521be353182` (T3), which modified `openspec/governance/normative-precedence-pins/current-pre-fold-cb-018.json`.
In R5:
- Commits touching `openspec/governance/normative-precedence-pins/**` are attributed to `RESOLVE_DEBT`.
- Scope checking for `IMPLEMENT` authorization specifically filters and evaluates only commits attributed
  to `IMPLEMENT`.
- `RESOLVE_DEBT` commits are formally immune from `IMPLEMENT` scope checking.

Production scope evaluation in `model.mjs` SHALL call the operation attribution and the interval evaluator
themselves. A path-prefix exemption for the pins directory is not a substitute: the unratified 2026-09
implementation used one and left both functions without a production caller (finding F-08).

## Integration Topology (re-frozen against current `main`)

The earlier plan merged the mechanism with **T3 as first parent**. That merge can no longer be built: T3
(`1021b776331f9268578ea1fd21727521be353182`) has been an ancestor of `main` since the #543 merge
`035e0edc`, and a T3-first merge would rewind `main`. The post-T3 fixture repair it was meant to anchor
landed in #572 under the signed Option A restoration authority.

```text
main ──●─────────────────────────────────────────●──(M)──>   M = merge commit
        \                                       /
         [R1]──…──[Rn]──────────────────────────             R1…Rn = implementation on the eight paths
```

- Task 1.6 (the owner's signed root `IMPLEMENT` authority commit $C_A$) and task 4.3 (the owner's exact-byte
  review) are withdrawn (see "Owner decisions: no root authority, no task 4.3, and signature removal (2026-11-24 and 2026-11-29)"
  below). The implementation branch is therefore cut directly from current `main`, with no preceding $C_A$
  commit, and lands by merge commit (parent 1 = the `main` tip, parent 2 = the implementation head).
- If `main` moves before merge, the implementation head is rebuilt on current `main` and re-verified.
- T3 ancestry holds by construction and is asserted with
  `git merge-base --is-ancestor 1021b776331f9268578ea1fd21727521be353182 <head>`.
- The merge introduces no hand resolution, and relative to its first parent it changes only the eight
  locked paths and this change directory.

## Locked Implementation Paths (8 Paths)

Mechanism implementation is strictly confined to eight paths:

1. `openspec/governance/schemas/change-authorization.schema.json` (Schema definition for supersession binding)
2. `openspec/scripts/normative-precedence/sequential-authorization.mjs` (Dedicated sequential authorization lifecycle engine; new against `main`)
3. `openspec/scripts/normative-precedence/authorization-discovery.mjs` (Discovery integration and leaf selection)
4. `openspec/scripts/normative-precedence/model.mjs` (Governed-range scope and operation attribution)
5. `openspec/tests/design-pattern-governance/normative-precedence-sequential-authorization-controls.mjs` (14 repository tests & 25 negative controls; new against `main`)
6. `openspec/tests/design-pattern-governance/mutation-assurance.test.mjs` (Mutation runner integration)
7. `openspec/tests/design-pattern-governance/fixtures/normative-precedence/revision-3-negative-controls.json` (Negative control fixture catalog)
8. `openspec/tests/design-pattern-governance/fixtures/normative-precedence/revision-3-mutants.json` (Mutation fixture catalog)

## Repository Tests (14 Tests)

| ID | Expected | Description |
|---|---|---|
| `SEQ-T001` | PASS | Valid predecessor-to-successor chain resolves unique leaf |
| `SEQ-T002` | FAIL | Multiple active roots or leaves fail closed (`authorization-multiple-leaves`) |
| `SEQ-T003` | FAIL | Successor lacks required supersession binding (`missing-supersession-binding`) |
| `SEQ-T004` | FAIL | Successor is unsigned or signature invalid (`invalid-signature`) |
| `SEQ-T005` | FAIL | Predecessor exact binding mismatch (id/path/blob/commit) (`predecessor-binding-mismatch`) |
| `SEQ-T006` | FAIL | Boundary anchor mismatch or invalid parent tree (`boundary-anchor-mismatch`) |
| `SEQ-T007` | FAIL | Historical predecessor record bytes modified (`historical-record-tampered`) |
| `SEQ-T008` | FAIL | Historical record status edited from CURRENT to SUPERSEDED (`historical-status-mutation`) |
| `SEQ-T009` | FAIL | Self-supersession detected (`self-supersession`) |
| `SEQ-T010` | FAIL | Cyclic supersession graph detected (`cyclic-supersession`) |
| `SEQ-T011` | FAIL | Successor path touched prior to boundary parent $P_B$ (`retroactive-scope-violation`) |
| `SEQ-T012` | FAIL | Path outside successor scope touched after $C_B$ (`successor-scope-violation`) |
| `SEQ-T013` | FAIL | Historical inactive predecessor fails cryptographic verification (`historical-signature-invalid`) |
| `SEQ-T014` | PASS | Discrete commit intervals $(C_A, P_B]$ and $(C_B, \text{HEAD}]$ validate independently |

## Negative Controls (25 Disaggregated Controls)

To ensure granular, non-aggregated diagnostics, 25 negative controls (`NC-SEQ-001` to `NC-SEQ-025`)
are established, testing:
- Missing/malformed `supersession` fields (`NC-SEQ-001` to `005`)
- Mismatched predecessor attributes: ID, path, blob hash, commit SHA (`NC-SEQ-006` to `009`)
- Cross-change or cross-operation supersession attempts (`NC-SEQ-010` to `011`)
- Graph violations: self-supersession, 2-cycles, 3-cycles, forks, disconnected roots (`NC-SEQ-012` to `016`)
- Boundary violations: diverged non-parent boundary anchor, non-descendant boundary anchor, missing `boundary_parent` (`NC-SEQ-017` to `019`)
- Interval scope leaks: predecessor path in successor interval, successor path in predecessor interval (`NC-SEQ-020` to `021`)
- Non-dedicated introducing commits (touching > 1 path) (`NC-SEQ-022` to `023`)
- Tampered historical blobs, rogue-key historical signatures, and unauthorized chain principal/role (`NC-SEQ-024` to `025`)

All 25 controls and all 14 repository tests, `SEQ-T004` included, live in the controls module. The mutation
runner pairs each mutant with exactly one control row, so the fixture
`revision-3-negative-controls.json` lists one killing control per mutant; it is a pairing table, not the full
control inventory. The runner is not changed.

## Mutation Assurance (re-derived catalog, 59 in the campaign)

The implemented catalog is re-derived from the implemented bytes across `sequential-authorization.mjs`,
`authorization-discovery.mjs`, and `model.mjs`:

- it includes mutants for the C1 production wiring of operation attribution and discrete commit intervals,
  the C2 active/successor signature check, chain principal/role validation, and the narrowed status-mutation
  and interval-violation diagnostics;
- `MUT-R3-005` and `MUT-R3-008` keep their anchors on `main`'s current `pin-sets.mjs`;
- the re-derived total is `N = 59` (33 baseline mutants + 26 sequential authorization mutants, `N ≥ 47`), and
  `R3-T031`, `R3-T033` and `R3-T034` assert `59`.

The required result is `EXPECTED = APPLIED = KILLED = 59`, `NOT_APPLIED=0`, `SURVIVED=0`,
`NULL_CONTROLS=CLEAN` and `RESTORATION=BYTE_IDENTICAL`.

Re-derived sequential catalog: 26 mutants (`MUT-SEQ-001` to `MUT-SEQ-026`), paired 1:1 in
`revision-3-negative-controls.json`:
- `MUT-SEQ-001`: Bypass null/incomplete `supersession` binding check (paired row `NC-SEQ-001`, killed by `NC-SEQ-001`)
- `MUT-SEQ-002`: Bypass predecessor existence check (paired row `NC-SEQ-006`, killed by `NC-SEQ-006`)
- `MUT-SEQ-003`: Bypass predecessor path match (paired row `NC-SEQ-007`, killed by `NC-SEQ-007`)
- `MUT-SEQ-004`: Bypass predecessor blob SHA-256 verification (paired row `NC-SEQ-008`, killed by `NC-SEQ-008`)
- `MUT-SEQ-005`: Bypass predecessor introducing commit SHA-1 match (paired row `NC-SEQ-009`, killed by `NC-SEQ-009`)
- `MUT-SEQ-006`: Allow cross-change supersession (paired row `NC-SEQ-010`, killed by `NC-SEQ-010`)
- `MUT-SEQ-007`: Allow cross-operation supersession (paired row `NC-SEQ-011`, killed by `NC-SEQ-011`)
- `MUT-SEQ-008`: Disable self-supersession check (paired row `NC-SEQ-012`, killed by `NC-SEQ-012`)
- `MUT-SEQ-009`: Disable cycle detection in DAG traversal (paired row `NC-SEQ-013`, killed by `NC-SEQ-013`)
- `MUT-SEQ-010`: Allow forked successor topology / multiple leaves (paired row `NC-SEQ-015`, killed by `NC-SEQ-015`)
- `MUT-SEQ-011`: Bypass mandatory DAG routing for `SCHEMA_JSON` records and fall back to `CURRENT` count (paired row `NC-SEQ-016`, killed by `NC-SEQ-016`)
- `MUT-SEQ-012`: Bypass `boundary_parent` sole-parent commit match (paired row `NC-SEQ-017`, killed by `NC-SEQ-017`)
- `MUT-SEQ-013`: Bypass `boundary_parent` descendant-of-predecessor ancestry check (paired row `NC-SEQ-018`, killed by `NC-SEQ-018`)
- `MUT-SEQ-014`: Allow successor authorization omitting `boundary_parent` (paired row `NC-SEQ-019`, killed by `NC-SEQ-019`)
- `MUT-SEQ-015`: Evaluate predecessor interval $(C_A, P_B]$ against successor scope instead of discrete predecessor scope (paired row `NC-SEQ-020`, killed by `NC-SEQ-020`)
- `MUT-SEQ-016`: Evaluate post-$C_B$ / merged-side-branch commits against predecessor scope (paired row `NC-SEQ-021`, killed by `NC-SEQ-021`)
- `MUT-SEQ-017`: Permit non-dedicated multi-path introducing commit (paired row `NC-SEQ-022`, killed by `NC-SEQ-022`)
- `MUT-SEQ-018`: Bypass historical predecessor byte-tamper and status-mutation detection (paired row `NC-SEQ-024`, killed by `NC-SEQ-024`)
- `MUT-SEQ-019`: Skip cryptographic signature verification on superseded historical predecessor (paired row `NC-SEQ-025`, killed by `NC-SEQ-025`)
- `MUT-SEQ-020`: Skip cryptographic signature verification on active/successor authorization, correction C2 (paired row `NC-SEQ-C2-001`, killed by `SEQ-T004`)
- `MUT-SEQ-021`: Bypass `RESOLVE_DEBT` commit attribution immunity in `model.mjs`, correction C1 (paired row `NC-SEQ-C1-001`, killed by `SEQ-T014`)
- `MUT-SEQ-022`: Bypass production `intervalScopeDiagnostics` in `model.mjs` and fall back to flat leaf scope, correction C1 (paired row `NC-SEQ-C1-002`, killed by `SEQ-T011`)
- `MUT-SEQ-023`: Bypass revocation lineage termination (paired row `NC-SEQ-REV-001`, killed by `NC-SEQ-024`)
- `MUT-SEQ-024`: Accept non-`CURRENT` status at issuance instead of failing closed with `authorization-inactive` (paired row `NC-SEQ-NAR-001`, killed by `SEQ-T008`)
- `MUT-SEQ-025`: Mislabel non-successor alien paths in predecessor interval as `retroactive-scope-violation` (paired row `NC-SEQ-NAR-002`, killed by `SEQ-T011`)
- `MUT-SEQ-026`: Bypass principal `authority_role` membership check across predecessor and successor chain records (paired row `NC-SEQ-ROLE-001`, killed by `NC-SEQ-025`)

Implemented total: 33 baseline mutants + 26 sequential authorization mutants = 59 mutants.

## Legacy Compatibility & Bootstrap Proof

1. **Zero Byte Rewriting**: All existing historical root authorizations remain schema-valid and unaltered.
   The `supersession` field is optional (`type: ["object", "null"]`, default `null`).
2. **Bootstrap Proof**: Pre-R5 discovery scans authorizations within change directories. On `main` at
   `691aa69` this change has none: its `authorizations/` directory holds only the Option A restoration
   pointer, which grants nothing. Discovery loads it as a record, but it carries no `status`, and its `operation`
   (`RESTORATION_IMPLEMENT`) is not one the record schema allows or any checker asks for, so no selection counts it.
   Because task 1.6 is withdrawn, this change carries no `IMPLEMENT` authorization record of
   its own, so discovery leaves its `change-governance` delta `PROPOSED_CANDIDATE_DELTA` (`authorized: false`)
   through Phases M1–M3; pre-R5 discovery bootstrap compatibility is validated on existing root records (task 1.3).
   When `#1004` (steps S1–S3) replaces signature checks with unsigned quote-and-link records, G6's unsigned
   `FOLD` record must authorize the fold of this delta without requiring a prior `IMPLEMENT` record.

## Resolution of R4 Review Findings

| Finding ID | Severity | R5 Resolution in Design |
|---|---|---|
| `R4-B01` | BLOCKING | Deterministic package set hashing using POSIX `LC_ALL=C` sort and 2-space checksums |
| `R4-B02` | BLOCKING | Operation-aware commit attribution granting `RESOLVE_DEBT` (T3) immunity from `IMPLEMENT` scope |
| `R4-B03` | BLOCKING | Two-parent clean merge topology ($M_{\text{int}}$) preserving T3 as unbroken first parent (superseded by the re-freeze: see "Integration Topology") |
| `R4-B04` | BLOCKING | Discrete half-open intervals $(C_A, P_B]$ and $(C_B, \text{HEAD}]$ with dedicated 1-path commits |
| `R4-B05` | BLOCKING | In-memory topological leaf derivation with 11 preconditions and fail-closed diagnostics |
| `R4-B06` | BLOCKING | Disaggregated test matrix: 25 negative controls and 14 dedicated mutants (47 total) (superseded by the re-freeze: the mutant catalog is re-derived, at least 47) |
| `R4-H01` | HIGH | Formal bootstrap proof confirming clean discovery under pre-R5 code |
| `R4-M01` | MEDIUM | Locked 8 implementation paths introducing `sequential-authorization.mjs` |

## Re-freeze against current `main` (2026-11-22)

Workstream F (#972) re-froze this plan against `main` at `691aa69`. The owner's decisions are recorded on
#972 and in the bound package. The ones that shape this design:

- **What is implemented.** Implementation starts from the unratified 2026-09 bytes as proven on current `main`,
  plus a fixed list of corrections (the 2026-11-22 plan also required the owner to review every byte, task 4.3;
  that review is withdrawn in G1, see the section below):
  - **C1:** wire attribution and intervals into production scope evaluation;
  - **C2:** implement `SEQ-T004`;
  - **C3:** keep the one-to-one fixture pairing;
  - **C4:** re-derive the mutant catalog.

  In a preview on `main`, the uncorrected historical bytes, with the mutant fixture kept on `main`'s anchors,
  pass the governance suite and a 47-mutant campaign. The corrected bytes are proven only by the
  implementation's own verification (group 4).
- **Perimeter.** Exactly the eight locked paths. A ninth path needs a prior planning commit that amends
  `owned_paths` and this text.
- **Topology.** As described in "Integration Topology" above.
- **Authority (withdrawn in G1; see the section below).** The 2026-11-22 plan required the owner's signed
  root `IMPLEMENT` authority as its own dedicated one-path commit. Under the 2026-11-24 and 2026-11-29 owner
  decisions quoted below, task 1.6 and task 4.3 are withdrawn and the signed-`FOLD` requirement is removed in
  a separate signature-removal change (`#1004`); `PLAN.md` (steps G5, S1–S3, and G6) sequences F's unsigned
  `FOLD` after step S3.
- **Merge gate.** Authority is procedural. Every F pull request passes an assurance-side verifier, kept with the
  bound package, before it merges. On a fresh clone of the tested head, the verifier checks:
  - the exact path set and blobs;
  - per-commit containment;
  - T3 ancestry;
  - the trusted pre-implementation normative checker stages;
  - the owner's commit signature, for the authority step (when applicable; withdrawn in G1);
  - the mutation campaign, for the implementation.

  This holds until the masked normative CI step (#570) is fixed.

## Owner decisions: no root authority, no task 4.3, and signature removal (2026-11-24 and 2026-11-29)

Recorded on `#972` in https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7280092899 (posted by
Antigravity under the owner's selected option `"Antigravity posts them (Recommended)"` at `2026-11-29T22:37:14Z`
in Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`):

1. **Withdrawing task 1.6 (no signed root `IMPLEMENT` authority).** From Claude Code session
   `70d3b586-7068-440c-a8cb-0fc12d492ac9` on 2026-11-24:
   - `2026-11-24T14:04:52Z`, **typed** verbatim: `"Bypass the signature"`
   - `2026-11-24T14:05:47Z`, **typed** verbatim: `"Drop the authority step"`

   Task 1.6 is withdrawn; nothing is added under `authorizations/`, and implementation lands under the
   merge-gate verifier and CI.
2. **Withdrawing task 4.3 (owner exact-byte review).** From Claude Code session
   `fbc06a8f-dff5-40e6-b365-2567f93ccc26` on 2026-11-29:
   - `2026-11-29T22:36:22Z`, **selected** verbatim (`"F task 4.3, the owner's exact-byte review"`): `"Drop it in G1 (Recommended)"`
3. **Removing the signed-`FOLD` requirement and all signature checks in a separate change (`#1004`).** From Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26` on 2026-11-29:
   - `2026-11-29T22:29:00Z`, **typed** verbatim: `"this sign thing is so stupid because only me are coding"`
   - `2026-11-29T22:30:05Z`, **selected** verbatim (`"How the signed FOLD for workstream F happens"`): `"Remove the requirement"`
   - `2026-11-29T22:31:45Z`, **selected** verbatim (`"Scope of the signature removal"`): `"All signature checks (Recommended)"`
   - `2026-11-29T22:31:45Z`, **selected** verbatim (`"Where the removal lands"`): `"Own change, after F lands (Recommended)"`

   `PLAN.md` (steps G1, G5, S1–S3, and G6) sequences this after Phase M3 integrates F's implementation: `#1004`
   proposes, implements, and folds the removal of every signature check (replacing signatures with verbatim
   owner quotes and links), and workstream F then folds with an unsigned `FOLD` record in G6 and archives
   separately.

## Migration & Rollout Plan

1. **Phase R5 (done, 2026-09)**: The R5 planning evidence package and OpenSpec change proposal were frozen. No
   mechanism was authorized.
2. **Re-freeze (done, #998) & G1 planning revision (this revision)**: Re-frozen against `main`, then revised in
   G1 to withdraw Phase A (task 1.6) and task 4.3 and record the signature-removal plan (with `PLAN.md`
   sequencing F's unsigned fold after step S3 of `#1004`).
3. **Phase A (Authority) — withdrawn (task 1.6)**: Dropped per the owner's 2026-11-24 decision.
4. **Phase M1 (Mechanism Implementation)**: Implement the eight locked paths with corrections C1–C4 on a branch
   cut directly from current `main`.
5. **Phase M2 (Verification)**: Run the full test loop, strict OpenSpec validation, and the re-derived mutation
   campaign (task 4.3 owner exact-byte review is withdrawn).
6. **Phase M3 (Integration)**: Land by merge commit per "Integration Topology", and assert T3 ancestry.
7. **Signature Removal (`#1004`, steps S1–S3) & Phase F (Unsigned Fold + Archive)**: Per `PLAN.md`, land `#1004`
   through its fold step S3, then fold F with an unsigned `FOLD` record in G6 and archive separately.

The former Phase M4 (a successor authorization for the post-T3 repair) is withdrawn: the repair landed in #572.
