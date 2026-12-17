# Design

## Context

See `proposal.md` (Why). This change is proposed against `main` at `e593498` (rebased from `7bf9603`). By then
workstream F's implementation had integrated in G5 (#1012, `2bd7609`), F's task 1.3 had been ticked (#1013),
P4's manifest-count prerequisite (#1014) had landed, and P4 (#1015, PostgreSQL collector server storage) had merged
without touching any governance paths.

### Inventory of signature checks on `main` at `e593498`

There are two kinds of check. A **cryptographic** check runs `git verify-commit` against a public key. A **declared**
check reads a `signed` field that the record writes about itself.

| # | Kind | Where | What it requires | Diagnostic(s) |
|---|---|---|---|---|
| C1 | cryptographic | `openspec/scripts/normative-precedence/authorization-discovery.mjs` `signedRecordProblems` → `verifySignedCommit` | The introducing commit of every `SIGNED_MARKDOWN_BOOTSTRAP` or `SCHEMA_JSON` authorization verifies under the principal's one `ACTIVE` key in `ssh_signing_keys`. This includes historical predecessors | `invalid-signature`, `historical-signature-invalid` |
| C2 | cryptographic | same file, `bootstrapRegistryDiagnostics` and `bootstrapRecordBinds` | The registry's bootstrap authorization commit verifies under the owner's key and binds the active key's fingerprint | `authority-registry-bootstrap-signature-invalid`, and the fingerprint check inside `authority-registry-bootstrap-binding-invalid` |
| C3 | schema | `openspec/governance/schemas/governance-authority-registry.schema.json` | Every principal has `ssh_signing_keys`, and the bootstrap mechanism is `SIGNED_DIRECT_CHILD_APPLY_AUTHORIZATION` | schema diagnostics |
| D1 | declared | `packages/security-audit-sdk-core/scripts/check-governance-history.mjs` `checkSignature` / `checkSignedRecord` | `signed` is a boolean. A signed record names `reviewer.name` and an ISO `reviewer.signedAt`. An unsigned record names no reviewer | `governance-record-shape`, `governance-reviewer-missing` |
| D2 | declared | `openspec/scripts/design-pattern-governance/review-freshness.mjs` (lines 165, 420) | Freshness (R15) is enforced only for records with `signed === true` | none. An unsigned record is skipped, so freshness would **fail open** for every new record (D3) |
| D3 | declared | `openspec/scripts/design-pattern-governance/path-widening.mjs` `signedCarrierProblem` | The widening acknowledgement sits on a record with `signed === true` | path-widening diagnostics |
| D4 | declared | `openspec/scripts/contract-reuse/check.mjs` `isSignedOwnerRecord` | The exemption record has `signed === true` and the owner as reviewer | unauthorized-exemption diagnostic |
| D5 | declared | `openspec/scripts/normative-precedence/model.mjs` (line 684) | The review binding has `signed === true` for its exact change | `review-binding-authority-invalid` |
| D6 | schema | `openspec/governance/schemas/signed-governance-record.schema.json` and `openspec/governance/templates/signed-governance-record-template.md` | The record shape carries `signed` and a `signed_at`/`signedAt` date | schema diagnostics |

**Not signature checks, and left alone:**
- `authorization-self-enrolled-signer` fails when the candidate registry differs from the protected baseline
  registry. It guards the registry's immutability, so it stays. Only its name mentions a signer.
- `activation.mjs` reads `signed_record_commit` and `signed_record_content_object` from the historical activation
  record. That is binding evidence, and the record's field names are fixed by its bytes.
- `assessment.schema.json`'s `acknowledged_in_signed_record` is a field name in archived assessments. Renaming it
  would break their structural validity, so it stays.

**Tests and mutation controls that exercise the checks:**
- `openspec/tests/design-pattern-governance/normative-precedence-sequential-authorization-controls.mjs` and
  `normative-precedence-repository.test.mjs` generate SSH keys with `ssh-keygen` and sign commits.
- `revision-3-mutants.json` `MUT-SEQ-019` and `MUT-SEQ-020` target C1's two return statements.
- `revision-3-negative-controls.json` `NC-SEQ-025` and `NC-SEQ-C2-001` expect C1's diagnostics.
- `mutation-assurance.test.mjs` `R3-T031` asserts 59 live anchors, and `R3-T033` and `R3-T034` use 59 in their
  summaries.
- `review-freshness.test.mjs`, `contract-reuse/checker.test.mjs` and the SDK core's
  `tests/verification/governance-history-mutations.test.mjs` (`SIGNED_ENTRIES = 2`) build signed fixtures.

### Signature language in requirements

- **Canonical.** `change-governance` (2 requirements), `software-design-pattern-governance` (R5, R15–R18, R23, R24)
  and `contract-reuse-assessment` (2 requirements). These are this change's deltas.
- **Unfolded.** `define-normative-precedence-lifecycle` has activation authority and signing-key enrollment in its
  `change-governance` delta, and debt-resolution authorization in its `software-design-pattern-governance` delta.
  `correct-sequential-authorization-lifecycle` has signed successors and signature diagnostics in its
  `change-governance` delta. Neither change has folded (D6).

## Goals / Non-Goals

**Goals:**
- No gate verifies or requires a signature, cryptographic or declared.
- Every new record that rests on the owner's decision quotes the owner's words verbatim and links to the comment
  that records them, and the gates check that this evidence is present and well formed.
- Every existing record stays byte-identical and valid.
- Removing a check never makes a gate pass a record it used to reject for a reason other than its signature.
  Review freshness in particular must not fail open.
- Every replaced check is proven by a test that fails on a planted defect and passes on its null control, and by
  mutants that the controls kill.

**Non-Goals:**
- Verifying the quote against the linked comment inside a gate (D2).
- Rewriting historical records, the authority registry's bytes, archived assessments or the activation record.
- Renaming files or fields whose names say "signed" where the name is part of historical bytes, such as
  `signed-governance-record.schema.json`, `acknowledged_in_signed_record` and `signed_record_commit`. Their meaning
  changes, but their names stay (D7).
- Editing `CLAUDE.md`, `AGENTS.md`, `.hermes.md` or `CONTRIBUTING.md`. Their wording waits for a batched
  documentation change.
- Any contract, SDK runtime, package, dependency, CI or branch-protection change.

## Decisions

**D1. Shape of the owner-decision entry.** The closed owner-decision object (keyed as `owner_decision` on
authorization records and the normative-precedence review binding, and as `ownerDecision` on
`verification-lifecycle.json` `governanceRecords[]` entries to match that file's camelCase keys) holds:
- `quote`: a non-empty string with no leading or trailing whitespace;
- `kind`: `typed` or `selected`;
- `link`: a comment URL of this repository;
- `question`: the question's short text, required when `kind` is `selected`;
- `session`: optional, naming the conversation the words came from.

The same object appears in three places:
- in `change-authorization.schema.json` records;
- in `verification-lifecycle.json` `governanceRecords[]` entries, as `ownerDecision` to match that file's camelCase
  keys;
- on the normative-precedence review binding.

The link pattern is closed:
`^https://github\.com/nandohdc/bloodtrail/(issues|pull)/[1-9][0-9]*#issuecomment-[1-9][0-9]*$`.
- *Why these fields:* they are what `decisions-2026-11-29.md` and `REVIEW.md` already ask a writer to give, and what
  G1 and P0 posted on #972 and #973. The words, typed or selected, the question for a selected option, the session,
  and a link.
- *Alternative:* one free-text `owner_quote` string. It cannot separate a typed sentence from a selected option, and
  it gives the reviewer nothing to match field by field.
- *Alternative:* allow any URL. A link to a file in the repository, or to a commit, can be written by the same
  writer in the same PR. A comment on an issue or pull request at least has a time and an author on GitHub that
  the reviewer can check.

**D2. The gate checks shape and link form, and the reviewer checks the words.** Checkers never fetch the link.
- *Why:* the gates run offline on disposable repositories, and `make` and the governance suite must stay
  deterministic. A network call would make a gate depend on GitHub's availability, on a token, and on rate limits.
  It would also fail open or closed for reasons unrelated to the record.
- *Alternative:* a gate fetches each comment through the GitHub API and compares the quote. This was rejected for
  the reasons above. It could be added later as a separate, non-required check.
- *Alternative:* an in-repository ledger of owner decisions that a gate matches the quote against. This was
  rejected because the writer who writes the record can write the ledger too, so the match would prove nothing that
  the shape check does not.
- *Consequence:* the requirement says a passing check proves only shape and link form. `REVIEW.md`'s word-for-word
  claim check is the control against a fabricated quote. The proposal states the weaker provenance plainly.

**D3. Review freshness keys on the record, not on its signature.** D2 in the inventory skips records without
`signed === true`. Removing the signature check alone would therefore leave every new record without freshness
enforcement. Freshness instead applies to every governance record for the change, whether legacy-signed or quoted.
A test proves that a normative commit after an unsigned, quoted record makes it stale.

**D4. A pinned legacy baseline grandfathers existing records.**
- `openspec/governance/design-pattern-policy.json` gains `owner_decision_rule.legacy_baseline_commit`. It is the
  `main` commit that the implementation PR is cut from, recorded in the implementation commit.
- Checkers resolve `legacy_baseline_commit` from the protected base (never trusting an unverified candidate policy
  override): once the protected base defines `owner_decision_rule`, candidate modifications to `owner_decision_rule`
  fail closed (`legacy-baseline-tampered`); during initial bootstrap before the protected base defines it, the candidate
  pin is accepted only if it is an ancestor of the protected base (`legacy-baseline-invalid` otherwise).
- **Legacy identity is content-and-path-bound for authorizations, review bindings, and governance records:**
  - For a `verification-lifecycle.json` `governanceRecords[]` entry, a record is legacy when its canonical JSON equals
    an entry present in `verification-lifecycle.json` at `legacy_baseline_commit`.
  - For an operation authorization or `SIGNED_MARKDOWN_BOOTSTRAP` record, a record is legacy when its Git blob matches
    the blob at the same path at `legacy_baseline_commit`, or—when located under
    `openspec/changes/archive/<YYYY-MM-DD>-<change-id>/<relpath>`—at its exact pre-archive path
    `openspec/changes/<change-id>/<relpath>` at `legacy_baseline_commit`. A byte-identical copy placed at any new
    authorization path or foreign change directory is **not** legacy and fails `owner-decision-missing`.
  - For a normative-precedence review binding file, legacy identity is exact blob equality at the same path at
    `legacy_baseline_commit`.
- A legacy record is accepted without an owner-decision entry (`ownerDecision` / `owner_decision`), and its signed
  fields are not read (though `SCHEMA_JSON` and `SIGNED_MARKDOWN_BOOTSTRAP` authorizations still validate principal and
  role against the trusted authority registry). Every other record must carry a valid owner-decision entry.
- *Why:* the seven current `governanceRecords[]` entries are all `signed: true`, and the authorization records under
  `openspec/changes/*/authorizations/` were committed signed. The normative-precedence requirements make historical
  bindings immutable. A pinned commit derives the legacy set from history, so no hand-written list can drift.
- *Alternative:* a hand-written list of legacy change ids. It is easier to read, but a writer can add an id to it.
- *Alternative:* accept any record with `signed: true`. A new record could then claim `signed: true` and skip the
  quote, which is the gap this change must not open.

**D5. The cryptographic path is removed outright.**
- `verifySignedCommit` and the `ssh-keygen` fixtures go. `signedRecordProblems` becomes `ownerDecisionProblems`
  covering both `SCHEMA_JSON` and `SIGNED_MARKDOWN_BOOTSTRAP` records. It keeps the principal-and-role check
  (`authorization-authority-invalid`) and adds the D1 checks for non-legacy records.
- The registry bootstrap keeps its parent, proposal, and bootstrap-record binding checks
  (`bootstrap.authorized_proposal_commit` and `"AUTHORIZATION_SCOPE=CB-001-REVISION-3-IMPLEMENTATION"`), drops
  `verifySignedCommit`, and drops `activeKey(principal)` and the `key.fingerprint` needle from `bootstrapRecordBinds`.
  That ensures `ssh_signing_keys` is never read even during bootstrap (matching `proposal.md`) and allows bootstrap
  test fixtures without `ssh_signing_keys` to pass without generating keys.
- In `governance-authority-registry.schema.json`, `ssh_signing_keys` becomes optional, and the bootstrap mechanism
  constant accepts the existing value unchanged. The registry file is not edited.
- *Alternative:* keep `verifySignedCommit` and make it advisory. This was rejected because in Claude Code session
  `fbc06a8f-dff5-40e6-b365-2567f93ccc26` (2026-11-29) the owner selected `"All signature checks (Recommended)"` and
  typed `"this sign thing is so stupid because only me are coding"`. An advisory check would still need keys and
  signing setup, which those typed words reject.

**D6. Workstream F's unfolded delta is amended in place at this change's fold; `define-normative-precedence-lifecycle` is deferred to a new authorization record.**
- This change's own deltas can modify only canonical requirements. F's and the normative-precedence change's
  signature language sits in their unfolded `ADDED` deltas.
- `PLAN.md` folds this change (S3) before F (G6). The S3 fold PR therefore edits F's unfolded delta
  (`openspec/changes/correct-sequential-authorization-lifecycle/specs/change-governance/spec.md`) in place so it no
  longer requires a signature, signing key or signed decision when G6 folds F.
- The edits are text only. They keep every requirement and scenario name, and change only what the bodies require.
- The same PR updates F's `R3-T038` pin (`FOLDED_SINCE_BASE`) in
  `openspec/tests/design-pattern-governance/mutation-assurance.test.mjs` for the folded canonical specs
  (`change-governance` and `software-design-pattern-governance`), as #994 did for one.
- **Deferred delta amendment (`define-normative-precedence-lifecycle`):** Amending
  `openspec/changes/define-normative-precedence-lifecycle/specs/change-governance/spec.md` (blob
  `8e59a7f260f1b35fc3fd49074a5587af17a163fa`) or
  `openspec/changes/define-normative-precedence-lifecycle/specs/software-design-pattern-governance/spec.md` (blob
  `7ce68684a6fc765779c45c3327fd20a32f78f584`) is **deferred to a new authorization record, not dropped**, tracked
  in `tasks.md` `5.2b` and issue [#1020](https://github.com/nandohdc/bloodtrail/issues/1020) (to complete before G6
  archives `define-normative-precedence-lifecycle`). The historical authorization record
  `openspec/changes/define-normative-precedence-lifecycle/authorizations/cb-018-r3-apply.json` (outside this
  change's `owned_paths`) pins those exact blob hashes in `authorized_delta_objects`; modifying either file
  without a new authorization record demotes it from `ACTIVE_CANDIDATE_DELTA` to `PROPOSED_CANDIDATE_DELTA`
  (failing `R3-T038`) and activates `define-normative-precedence-lifecycle` merge-stage checks
  (`lifecycle-stage-not-ready`, `review-binding-value-mismatch`, `review-binding-base-unavailable`,
  `review-binding-partial`, `review-binding-post-review-change`; STOP record
  https://github.com/nandohdc/bloodtrail/issues/1004#issuecomment-7812882116). On `2026-12-17T23:33:20Z` in
  https://github.com/nandohdc/bloodtrail/issues/1004#issuecomment-7824651579, the owner (`nandohdc`) **typed**:
  `"1A, 2A. For 1A: record in D6/5.2 that the define-normative-precedence-lifecycle delta amendment is deferred to a new authorization record, not dropped. For 2A: list in the PR body and 5.2 that V03b failed from S2 drift and that verify-f-step.mjs has no fold step, plus the gates used in its place."`
  Those two delta files therefore stay unchanged in S3 while F's unfolded delta is amended.
- *Why at the fold, not at S1 or S2:* S1 stays confined to this change's directory. S2 proves behavior first.
  Editing F's delta before the implementation would describe behavior that does not exist yet.
- *Risk:* F's step verifier (`verify-f-step.mjs`) or its fold checks may pin those delta bytes. S3 must run F's
  verifier before and after the edit. If the verifier rejects the edit, S3 stops for the owner, because changing F's
  frozen evidence is not this change's call.

**D7. Names stay where they are historical bytes.**
- These keep their names: `signed-governance-record.schema.json`, `signed-governance-record-template.md`,
  `acknowledged_in_signed_record`, `signed_record_commit`, `signed_record_content_object`,
  `SIGNED_MARKDOWN_BOOTSTRAP`, `SIGNED_DIRECT_CHILD_APPLY_AUTHORIZATION` and `authorization-self-enrolled-signer`.
- The template's prose and the schema's `note` say that new runtime `governanceRecords[]` entries are not signed, omit
  `signed` and `reviewer.signedAt`, and carry `ownerDecision`. Under R9/R14 (`compareSchemaCompatibility` in
  `schema.mjs`), `checkSchemaEvolution` rejects weakening any previously-mandatory field on schemas listed under
  `policy.schemas`; therefore `signed-governance-record.schema.json` (version `1.1`) retains `signed` and
  `reviewer.signed_at` as `required: true` for monotonic schema-evolution compatibility while adding optional
  `ownerDecision`, whereas executable runtime gates (`check-governance-history.mjs`, `review-freshness.mjs`,
  `path-widening.mjs`, `contract-reuse/check.mjs`) judge `verification-lifecycle.json` `governanceRecords[]` under
  the unsigned `ownerDecision` template shape.
- Scenario names in the canonical specs that say "signed" or "signing" are kept. The two canonical requirement titles
  containing `"signed"` (`R15 — One signed governance record binds frozen technical content` and
  `Review and authorization are one signed record bound to a content object`) are also kept unchanged alongside scenario
  names, because OpenSpec 1.9.0's `RENAMED`+`MODIFIED` moves renamed requirements to the end of the spec (putting R15
  after R26), while their modified bodies explicitly drop the signature requirement. OpenSpec 1.9.0 refuses a MODIFIED
  block that drops an existing scenario name, and the repository's folds keep every scenario name. Only the
  requirement and scenario bodies change.
- *Alternative:* rename them, and migrate the archived records and the activation record. That would rewrite
  historical bytes, which the normative-precedence requirements forbid.

**D8. Mutation assurance is re-derived from the implemented bytes.**
- `MUT-SEQ-019` and `MUT-SEQ-020` are retargeted to the D5 owner-decision return statements, and their controls to
  the new diagnostics.
- New mutants cover:
  - the link pattern;
  - the `selected`-needs-`question` rule;
  - the legacy byte comparison;
  - the D3 freshness selection;
  - each declared check D1, D3, D4 and D5.
- `R3-T031`'s expected count, and the `expected`/`applied` figures in `R3-T033` and `R3-T034`, are set to the
  number the catalog actually holds after the change. The figures are not fixed here. Every mutant must be killed,
  as for F (`EXPECTED=APPLIED=KILLED=N`).

**D9. Red first, at the governance-checker seam.** `BRIEF.md` §Seams places lane G's tests at the governance checker
commands and the mutation runner. Every new or changed test runs a checker against a disposable repository and
asserts only diagnostic ids and exit status. The tests are committed before any checker change and shown red
against the unchanged checker. The red-proof runs the final tests against the merge base's implementation.

## Risks / Trade-offs

- **Weaker provenance.** A quote and a link are easier to fabricate than an SSH signature. #422 is a past case of a
  fabricated owner claim. *Mitigation:* the gate's shape and link check, `REVIEW.md`'s word-for-word check, and the
  owner's own merge of every PR. *Residual:* a fabricated quote whose link points to a real comment is caught only
  in review.
- **Fail-open freshness.** The inventory's D2 would silently stop enforcing R15 for new records. *Mitigation:* D3
  and its test.
- **Overlap with F.** S2 edits files that workstream F owns while F is active. The "parallel chains collide in the
  union" trap applies. *Mitigation:* `owned_paths` names each co-owned path exactly, and no F task is ticked or
  reopened by this change.
- **SDK core gate.** `check-governance-history.mjs` and its mutation test sit in the SDK core workspace, where
  `test:changed-paths` is lifecycle-aware. *Mitigation:* S2 runs the SDK core `validate` chain in the background, and
  stops for the owner if the lifecycle gate rejects the scripts path.
- **Recount churn.** Every later mutant change must recount `R3-T031`. This is accepted, as F accepted it.

## Migration Plan

1. **S1 (this PR).** Proposal, design, deltas, tasks and assessment, confined to this change's directory.
2. **S2.** Red tests first, then the implementation of D1–D5 and D8, then verification. The PR states the legacy
   baseline commit.
3. **S3.** The fold applies this change's deltas to the three canonical specs, amends F's unfolded delta (D6; the
   `define-normative-precedence-lifecycle` delta amendment is deferred to a new authorization record, not dropped,
   tracked in `tasks.md` `5.2b` and [#1020](https://github.com/nandohdc/bloodtrail/issues/1020)), and updates
   `FOLDED_SINCE_BASE` in F's `R3-T038` pin. It is its own PR, landed by merge commit.
4. **G6.** F folds with an unsigned `FOLD` record that quotes the owner. Then this change is archived in its own PR,
   landed by merge commit.

**Rollback.** Before S3, revert S2's merge commit, and the signature checks return unchanged. After S3, a rollback
is a new governed change, because the canonical specs will have moved.

## Open Questions

- **F's verifier.** Does F's step verifier pin the delta bytes that D6 edits? S3 tested
  `cb-018-sequential-authorization-refreeze-r4/tools/verify-f-step.mjs` against `origin/main` (`8c0a0123`): it does
  **not** pin F's delta blob (`V06`–`V09`, `V11`–`V12`, `V15` pass on an isolated F-delta planning edit), and rejects at
  `8c0a0123` because `V03b-base-checker-equals-the-trusted-copy` fails from S2 checker drift
  (`authorization-discovery.mjs`, `model.mjs`) and `V09-step-perimeter` rejects non-F fold paths since
  `verify-f-step.mjs` has no fold step (STOP record
  https://github.com/nandohdc/bloodtrail/issues/1004#issuecomment-7812882116). On `2026-12-17T23:33:20Z` in
  https://github.com/nandohdc/bloodtrail/issues/1004#issuecomment-7824651579, the owner (`nandohdc`) **typed**:
  `"1A, 2A. For 1A: record in D6/5.2 that the define-normative-precedence-lifecycle delta amendment is deferred to a new authorization record, not dropped. For 2A: list in the PR body and 5.2 that V03b failed from S2 drift and that verify-f-step.mjs has no fold step, plus the gates used in its place."`
  S3 is gated by the repository verification suites listed in `tasks.md` `5.2`.
- **Duplicate sub-issue.** #1003 and #1004 are duplicate sub-issues of #972. F's proposal on `main` cites #1004, so
  this change tracks #1004. Whether to close #1003 is the owner's call.
