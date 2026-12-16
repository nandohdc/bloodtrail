# Tasks: Replace governance signatures with quoted owner decisions (#1004, #972)

## 1. Proposal

- [x] 1.1 Author the proposal, design, tasks and the delta specs for `change-governance`,
  `software-design-pattern-governance` and `contract-reuse-assessment`. Verify that
  `npx -y @fission-ai/openspec@1.9.0 validate replace-governance-signatures-with-quoted-decisions --strict` passes.
  Passed on the proposal commit titled
  `docs(openspec): propose replace-governance-signatures-with-quoted-decisions (#1004)`, re-validated after
  pinning the baseline to `7bf9603`, and re-validated after rebasing onto `e593498` and addressing Round-1 review
  findings in `docs(openspec): address S1 round-1 review findings and rebase to e593498 (#1004)`.
- [x] 1.2 Author `assessment.source.json`, then generate `assessment.json` from it. The assessment is full and
  matches `governance_core_path`, `canonical_capability_requirement` and `security_sensitive_behavior`. Verify three
  things:
  - `node openspec/scripts/generate-assessment.mjs --change replace-governance-signatures-with-quoted-decisions --check`
    passes;
  - `node openspec/scripts/check-design-pattern-governance.mjs --phase assessment --change replace-governance-signatures-with-quoted-decisions`
    passes;
  - the proposal commit changes no path outside this change's directory.

  On the proposal commit titled
  `docs(openspec): propose replace-governance-signatures-with-quoted-decisions (#1004)`, `--check` and the
  assessment phase passed, and the commit added nine files, all in this change's directory; both checks and `--strict`
  also pass on the Antigravity follow-up commit and after rebasing to `e593498` and addressing Round-1 review findings
  (`docs(openspec): address S1 round-1 review findings and rebase to e593498 (#1004)`).
- [x] 1.3 The owner merges the proposal PR as a merge commit. Record the proposal commit and the merge commit here.
  Merged PR [#1016](https://github.com/nandohdc/bloodtrail/pull/1016) at `2026-12-15T18:03:40Z` (head proposal commit
  `6e5eb1cea15539339c6baa9c712944457daa9f33`, merge commit `f54a05cf17653a2dfd3d21a53709d7915243dae4` on `origin/main`).

## 2. Tests at the governance-checker seam, red first

Every test in this group builds a disposable repository, runs a governance checker or the mutation runner against
it, and asserts only diagnostic identifiers and the exit status. Commit the tests before any checker, schema or
policy change. Run them against the unchanged checkers, and record here which ones fail and with what.

Red run before any implementation change (`node --test openspec/tests/design-pattern-governance/owner-decision-quote.test.mjs` against `f54a05cf17653a2dfd3d21a53709d7915243dae4`, re-verified after adding round-2 tests in commit `6a621c20b21285b11425e689ab239797bae7ca41`): all `15/15` tests across `7` suites failed (`exit 1`):
- `2.1`: `discoverAuthorizations` rejected unsigned `owner_decision` with `policy-schema-required` (`ssh_signing_keys`) + `invalid-signature` rather than accepting valid entries or emitting `owner-decision-missing` / `owner-decision-quote-invalid` / `owner-decision-shape` / `owner-decision-link-invalid`; `check-governance-history.mjs` rejected unsigned `ownerDecision` with `[governance-record-shape] signed must be a boolean, found nothing` instead of validating `ownerDecision`.
- `2.2`: unsigned sequential chain, unsigned `ssh_signing_keys`-free registry bootstrap, and non-legacy `SIGNED_MARKDOWN_BOOTSTRAP` failed `policy-schema-required`, `invalid-signature`, `authority-registry-bootstrap-signature-invalid`, and `authority-registry-bootstrap-binding-invalid`.
- `2.3`: unchanged/relocated legacy auth failed `invalid-signature`; copied/edited/new auth failed `invalid-signature` instead of `owner-decision-missing`; new `signed: true` and edited legacy `governanceRecords[]` passed `check-governance-history.mjs` instead of failing `[owner-decision-missing]`.
- `2.4`: unsigned `ownerDecision` record followed by a normative commit exited `0` (failed open) instead of failing `signed-review-stale`.
- `2.5`: `check-governance-history.mjs` failed `[governance-record-shape]`; `path-widening` failed `path-class-widening-acknowledgement-invalid` (`must sit on the signed governance record`); `contract-reuse` failed `cra-exemption-unauthorized` (`not a signed record`); `model.mjs` failed `invalid-signature` and `review-binding-authority-invalid`.
- `2.7`: offline non-existent-comment checks exited `1` on unsigned fixtures (`invalid-signature`, `governance-record-shape`).
- `NC-OD-009`: candidate re-pinning of `owner_decision_rule.legacy_baseline_commit` was not rejected with `legacy-baseline-tampered` before `6a621c20b21285b11425e689ab239797bae7ca41`.

- [x] 2.1 Owner-decision shape (D1). For an operation authorization and for a `governanceRecords[]` entry, each of
  these fails closed with its diagnostic, and a well-formed `typed` entry and a well-formed `selected` entry each
  pass:
  - no `owner_decision` (on operation authorizations and review bindings) or `ownerDecision` (on `governanceRecords[]` entries);
  - an empty quote, and a quote with leading or trailing whitespace;
  - a `kind` other than `typed` or `selected`;
  - a `selected` entry without `question`;
  - a link to a commit, a file, a branch, another host, another repository, or an issue with no comment anchor.
  Covered by `owner-decision-quote.test.mjs` Task 2.1 / `NC-OD-001` / `NC-OD-002` (3 tests, pass).
- [x] 2.2 No signature (D5). An authorization whose introducing commit is unsigned, with a valid `owner_decision`,
  passes. A historical predecessor with no signature passes. A registry bootstrap commit with no signature passes
  its bootstrap checks. No test generates an SSH key.
  Covered by `owner-decision-quote.test.mjs` Task 2.2 (3 tests, incl. `SIGNED_MARKDOWN_BOOTSTRAP` principal/role retention and fail-closed non-legacy check, pass); zero SSH key generation in tests.
- [x] 2.3 Legacy baseline (D4). A signed record matching its copy at the legacy baseline passes without
  `owner_decision` or `ownerDecision`. A legacy authorization record whose blob existed at the legacy baseline and is
  relocated byte-identically under `openspec/changes/archive/<date>-.../` still passes without `owner_decision`. The
  same record with one byte changed fails `owner-decision-missing`. A new record with `signed: true` and no
  `owner_decision` or `ownerDecision` fails `owner-decision-missing`.
  Covered by `owner-decision-quote.test.mjs` Task 2.3 / `NC-OD-003` (2 tests, incl. copy-to-new-path rejection) and `NC-OD-009` (protected-base legacy pin prevents self-exemption across all checkers), pass.
- [x] 2.4 Freshness (D3). A normative commit after an unsigned record that carries `ownerDecision` makes that record
  stale. A governance-record-only commit does not.
  Covered by `owner-decision-quote.test.mjs` Task 2.4 / `NC-OD-004` (pass) and updated `review-freshness.test.mjs`.
- [x] 2.5 Declared checks (D1, D3, D4, D5 of the inventory):
  - the governance-history checker accepts an unsigned record that names the reviewer and carries `ownerDecision`;
  - the path-widening acknowledgement is accepted on that record;
  - the contract-reuse exemption is recognized from that record, and rejected when `ownerDecision` is missing or
    malformed;
  - the normative-precedence review binding is accepted with `owner_decision` and no `signed`.
  Covered by `owner-decision-quote.test.mjs` Task 2.5 / `NC-OD-005..008` (4 tests, pass) plus updated `checker.test.mjs` and `self-governance.test.mjs`.
- [x] 2.6 Mutation controls (D8). Retargeted `MUT-SEQ-019` and `MUT-SEQ-020` and every new mutant are killed by
  their declared controls, and the null controls are clean.
  Updated `revision-3-mutants.json` (`68` mutants: `MUT-SEQ-019`/`020` retargeted + `MUT-OD-001..009`), `revision-3-negative-controls.json` (`68` controls: `NC-OD-001..009`), and `mutation-assurance.test.mjs` (`R3-T031`/`033`/`034` = `68`).
- [x] 2.7 Offline check and non-proof output wording (D2). Run the governance checkers against a passing
  quoted-decision fixture whose syntactically valid link points to a non-existent issue comment
  (e.g. `https://github.com/nandohdc/bloodtrail/issues/999999#issuecomment-999999999`) with no GitHub token in
  the environment, and assert exit 0 (proving the checker does not fetch or depend on GitHub). Assert that the
  passing output wording does not claim the quote was matched or verified against the linked comment (shape and
  link-form validation only). Verifying absence of network client imports/calls in the checkers and matching
  quotes verbatim against linked comments remain review obligations.
  Covered by `owner-decision-quote.test.mjs` Task 2.7 (pass).

## 3. Implementation

- [x] 3.1 Schemas and template (D1, D5, D7): add `owner_decision` to `change-authorization.schema.json` and
  `ownerDecision` to `signed-governance-record.schema.json`; make `ssh_signing_keys` optional in
  `governance-authority-registry.schema.json`; update the template's prose. No registry, activation-record or
  archived-assessment bytes change.
  R9/R14 monotonic schema compatibility keeps `signed` and `reviewer.signed_at` required in `signed-governance-record.schema.json` (listed under `policy.schemas`), documented in the schema `note`, the template, and `design.md` D7.
- [x] 3.2 Add `owner_decision_rule.legacy_baseline_commit` to `design-pattern-policy.json`, set to the `main` commit
  that the implementation PR is cut from (D4). Set to `f54a05cf17653a2dfd3d21a53709d7915243dae4`.
- [x] 3.3 Authorization discovery (D5): remove `verifySignedCommit`, `activeKey`, and both signature paths, drop the
  `key.fingerprint` needle from `bootstrapRecordBinds` (keeping its proposal-commit and scope binding checks so
  `ssh_signing_keys` is never read), add the owner-decision checks for non-legacy records (including `SIGNED_MARKDOWN_BOOTSTRAP` and protected-base `legacy_baseline_commit` verification), and keep the
  principal-and-role check.
- [x] 3.4 Declared checks (D3): the governance-history checker, review freshness, path widening, contract reuse and
  the normative-precedence review binding accept the quoted record and stop requiring `signed`.
- [x] 3.5 Mutation catalog (D8): retarget `MUT-SEQ-019`, `MUT-SEQ-020` and their controls, add the new mutants (`MUT-OD-001..009`), and
  recount `R3-T031`, `R3-T033` and `R3-T034` (`68`) from the implemented bytes.
- [x] 3.6 Verify that every test of group 2 passes, and that `node --test openspec/tests/design-pattern-governance/*.test.mjs`
  and `node --test openspec/tests/contract-reuse/*.test.mjs` pass.
  On round-2 implementation commit `6a621c20b21285b11425e689ab239797bae7ca41`: `owner-decision-quote.test.mjs` `15/15`, `normative-precedence-sequential-authorization-controls.mjs` `52/52`, `openspec/tests/design-pattern-governance/*.test.mjs` `488/488` (`69` suites, `0` skipped), `openspec/tests/contract-reuse/*.test.mjs` `73/73` (`12` suites, `0` skipped), and `governance-history-mutations.test.mjs` `24/24`.

## 4. Verification

- [x] 4.1 On the committed implementation head, run the final phase with the PR's merge base, the dual check, the
  normative-precedence candidate and merge stages, the contract-reuse check for every active change,
  `openspec validate --all --strict`, `make` and `make governance-gates`. Verify that each one passes.
  Verified on `6a621c20b21285b11425e689ab239797bae7ca41` (and fast governance/CI checks re-run on the `tasks.md` commit): bare `make`, `make governance-gates` (`postgres:17` + `sdk-core` `validate`), `openspec/tests/design-pattern-governance/*.test.mjs` (`488/488`), `openspec/tests/contract-reuse/*.test.mjs` (`73/73`), `openspec@1.9.0 validate --all --strict` (`20/20`), `generate-assessment.mjs --check`, `check-design-pattern-governance.mjs --phase assessment` & `--phase final --base origin/main`, `run-governance-dual-check.mjs --base f54a05cf17653a2dfd3d21a53709d7915243dae4` in CI-equivalent clone (`exit 0`), `check-normative-precedence.mjs` (`candidate` & `merge`), `contract-reuse/check.mjs` across all 5 active changes (approved skip), and `check-git-state.mjs`.
- [x] 4.2 Run the mutation campaign. Verify `EXPECTED=APPLIED=KILLED=N`, with null controls clean and restoration
  byte-identical.
  Verified on `6a621c20b21285b11425e689ab239797bae7ca41`: `node openspec/scripts/verify-normative-precedence-mutations.mjs` -> `ANCHOR_PREFLIGHT=PASS`, `EXPECTED_MUTANTS=68`, `APPLIED_MUTANTS=68`, `KILLED_MUTANTS=68`, `NOT_APPLIED=0`, `SURVIVED=0`, `NULL_CONTROLS=CLEAN`, `RESTORATION=BYTE_IDENTICAL`.
- [x] 4.3 Red-proof: run the final group-2 tests against the merge base's implementation, and verify that every new
  test fails there.
  Verified in disposable clone checked out at `f54a05cf17653a2dfd3d21a53709d7915243dae4` with final `owner-decision-quote.test.mjs`: `0/15` passed, `15/15` failed (`exit 1`).
- [ ] 4.4 The owner merges the implementation PR as a merge commit. Record the implementation commits and the merge
  commit here.

## 5. Fold

- [ ] 5.1 In a separate PR, fold this change's deltas into the three canonical specs. Verify:
  - every existing scenario name is kept;
  - `openspec validate --all --strict` passes;
  - each folded file is byte-identical to what `openspec archive` produces from the implementation merge in a
    disposable copy.
- [ ] 5.2 In the same PR, amend the unfolded signature language in `correct-sequential-authorization-lifecycle` and
  `define-normative-precedence-lifecycle` (D6), and update F's `R3-T038` pin for the folded capabilities. Run F's
  step verifier before and after the edit. If it rejects the edit, stop for the owner.
- [ ] 5.3 The owner merges the fold PR as a merge commit. Record the merge commit here.

## 6. Archive

- [ ] 6.1 After F folds in G6, archive this change in a separate PR with `TZ=UTC openspec archive`, staging both
  sides of the move. The owner merges it as a merge commit.
