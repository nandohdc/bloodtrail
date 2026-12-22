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
- [x] 4.4 The owner merges the implementation PR as a merge commit. Record the implementation commits and the merge
  commit here.
  Merged PR [#1017](https://github.com/nandohdc/bloodtrail/pull/1017) at `2026-12-17T13:19:40Z` (merge commit
  `8c0a01230babe7bc3184c27394a63d4dd4fd76d3` on `origin/main`; implementation commits:
  `87693e7ffb240d9643366214bd76c91b5ba6a8b9`, `ffc4cea6a0fba02e55caa06dce99f5a7ab964b17`,
  `1390085e108105f2c76514270bd2742d71ed9789`, `eb74e08ad737c4c8c1a6ba19322b52fb6293ebd1`,
  `ef5a4d610c159f347a8ca04b04fda7e7a9940485`, `6a621c20b21285b11425e689ab239797bae7ca41`,
  `1762ea937b92e531f6a008ba5add73d4eb766c9a`, `a566282b038c5a64878bc6659565022d3efabf9b`,
  `e4295c13ff140766297dcb89ec2b2af22ddce5c7`).

## 5. Fold

- [x] 5.1 In a separate PR, fold this change's deltas into the three canonical specs. Verify:
  - every existing scenario name is kept;
  - `openspec validate --all --strict` passes;
  - each folded file is byte-identical to what `openspec archive` produces from the implementation merge in a
    disposable copy.

  Folded the three canonical specs from `8c0a01230babe7bc3184c27394a63d4dd4fd76d3` in a disposable archive copy
  (`TZ=UTC npx -y @fission-ai/openspec@1.9.0 archive replace-governance-signatures-with-quoted-decisions --yes`) and
  copied them byte-identically (`cmp -s`):
  - `openspec/specs/change-governance/spec.md` (`14cb674c461ece5ef805b3c42a3727f1a94f2329`; `68` scenarios, all `55` prior scenarios kept, `0` duplicates, `0` delta headers);
  - `openspec/specs/contract-reuse-assessment/spec.md` (`3bd5e2183cf064df3bc1d70b7a1081d63b53d13d`; `33` scenarios, all `32` prior scenarios kept, `0` duplicates, `0` delta headers);
  - `openspec/specs/software-design-pattern-governance/spec.md` (`0b42cf2f98dfa6a300c1b3d8aaad6d934045d9d1`; `148` scenarios, all `148` prior scenarios kept, `0` duplicates, `0` delta headers, `R15` positioned between `R14` and `R16`).
- [x] 5.2 In the same PR, amend the unfolded signature language in `correct-sequential-authorization-lifecycle`
  (D6), and update F's `R3-T038` pin for the folded capabilities. Run F's step verifier before and after the edit. If
  it rejects the edit, stop for the owner. *(The `define-normative-precedence-lifecycle` half is split to open
  task `5.2b` and tracked in [#1020](https://github.com/nandohdc/bloodtrail/issues/1020).)*

  - In response to STOP record https://github.com/nandohdc/bloodtrail/issues/1004#issuecomment-7812882116, on
    `2026-12-17T23:33:20Z` the owner (`nandohdc`) **typed** in
    https://github.com/nandohdc/bloodtrail/issues/1004#issuecomment-7824651579:
    `"1A, 2A. For 1A: record in D6/5.2 that the define-normative-precedence-lifecycle delta amendment is deferred to a new authorization record, not dropped. For 2A: list in the PR body and 5.2 that V03b failed from S2 drift and that verify-f-step.mjs has no fold step, plus the gates used in its place."`
  - Amended `openspec/changes/correct-sequential-authorization-lifecycle/specs/change-governance/spec.md` in place
    (preserving every requirement and scenario heading; `openspec@1.9.0 validate correct-sequential-authorization-lifecycle --strict`
    passes).
  - The `define-normative-precedence-lifecycle` delta amendment (`specs/change-governance/spec.md` blob
    `8e59a7f260f1b35fc3fd49074a5587af17a163fa`, `specs/software-design-pattern-governance/spec.md` blob
    `7ce68684a6fc765779c45c3327fd20a32f78f584`) is **deferred to a new authorization record, not dropped** (tracked
    in open task `5.2b` and [#1020](https://github.com/nandohdc/bloodtrail/issues/1020)), because
    `openspec/changes/define-normative-precedence-lifecycle/authorizations/cb-018-r3-apply.json` pins those exact
    blobs in `authorized_delta_objects`; editing them without a new authorization record demotes them to
    `PROPOSED_CANDIDATE_DELTA` (failing `R3-T038`) and triggers `define-normative-precedence-lifecycle` merge-stage
    failures (`lifecycle-stage-not-ready`, `review-binding-*`).
  - Updated `FOLDED_SINCE_BASE` in `openspec/tests/design-pattern-governance/mutation-assurance.test.mjs` (`R3-T038`)
    for `"change-governance": "14cb674c461ece5ef805b3c42a3727f1a94f2329"` and
    `"software-design-pattern-governance": "0b42cf2f98dfa6a300c1b3d8aaad6d934045d9d1"` (failed before update on
    `14cb674c461ece5ef805b3c42a3727f1a94f2329 !== 80423e2d756b242b7bdb4b5fb98258eb082f76ed`; passes after).
  - `cb-018-sequential-authorization-refreeze-r4/tools/verify-f-step.mjs` against base `e790030cb0822218483c678547c8b99764ee033b`
    returned `VERDICT=REJECT` (`exit 1`) both before (isolated F-delta edit against `8c0a0123`) and after S3 edits:
    - `V03b-base-checker-equals-the-trusted-copy` failed from S2 drift (`authorization-discovery.mjs` and
      `model.mjs` modified in PR `#1017` since `18529e68`, while `r4` pins `trusted-checker-18529e68`);
    - `V09-step-perimeter` rejects the S3 PR because `verify-f-step.mjs` has no fold step (on the isolated F-delta
      edit, `V06`–`V09`, `V11`–`V12`, and `V15` passed, confirming no F delta-blob pin).
  - Gates used in place of `verify-f-step.mjs` (recorded with exact exit codes on PR `#1019`):
    `npx -y @fission-ai/openspec@1.9.0 validate --all --strict`, disposable `TZ=UTC openspec@1.9.0 archive` byte-identity
    and re-archive sync check, `node openspec/scripts/generate-assessment.mjs --change replace-governance-signatures-with-quoted-decisions --check`,
    `node openspec/scripts/check-design-pattern-governance.mjs` (`--phase assessment` and `--phase final --base origin/main`),
    `node openspec/scripts/run-governance-dual-check.mjs --base e790030cb0822218483c678547c8b99764ee033b`,
    `node openspec/scripts/check-normative-precedence.mjs` (`--stage candidate` and `--stage merge`),
    `node openspec/scripts/contract-reuse/check.mjs` across all 5 active changes,
    `node --test openspec/tests/design-pattern-governance/*.test.mjs`,
    `node --test openspec/tests/contract-reuse/*.test.mjs`,
    `node --test .github/scripts/*.test.mjs`, `node .github/scripts/check-package-discovery.mjs`,
    `node .github/scripts/check-contract-version-currency.mjs`, `node .github/scripts/run-active-harness-tests.mjs`,
    `node packages/security-audit-sdk-core/scripts/check-git-state.mjs`, `make`, and `make governance-gates`.
- [x] 5.2b *(Deferred from `5.2`, tracked in [#1020](https://github.com/nandohdc/bloodtrail/issues/1020), must complete before G6 archives `define-normative-precedence-lifecycle`)*
  Under a new authorization record, amend the unfolded signature language in
  `openspec/changes/define-normative-precedence-lifecycle/specs/change-governance/spec.md`
  (`8e59a7f260f1b35fc3fd49074a5587af17a163fa`, lines 85/92/98/107/169) and
  `openspec/changes/define-normative-precedence-lifecycle/specs/software-design-pattern-governance/spec.md`
  (`7ce68684a6fc765779c45c3327fd20a32f78f584`, lines 182/196) so G6's archive cannot re-introduce signature
  requirements into the canonical specs.

  - Authorized by dedicated unsigned successor `IMPLEMENT` record `openspec/changes/define-normative-precedence-lifecycle/authorizations/g6-amend-np-deltas-apply.json` (superseding `cb-018-r3-apply.json` via F's sequential authorization chain), quoting verbatim the owner-authored comment (`2026-12-19T02:39:29Z`, https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7859414400, **selected** wording suggested in Antigravity session `dec96820-6f16-4cf0-8540-2bb787a3a4e3`): `"1A: Under a new unsigned IMPLEMENT authorization record, remove the signature wording from both define-normative-precedence-lifecycle deltas and correct the outdated count of 33 mutants (#1020)."`
  - Amended `specs/change-governance/spec.md` (blob `ab487c07b6f523c1c517b03b2d5d4f935c6ac5e7`) and `specs/software-design-pattern-governance/spec.md` (blob `4a29c7b61ef7838bfa9e84672ff8683fc4f00eeb`), preserving every requirement and scenario heading, removing all signature obligations, and correcting the outdated `33`-mutant count (`68` live mutants, manifest-driven `N`).
  - Red-proof: before adding `g6-amend-np-deltas-apply.json`, `R3-T038` failed (`exit 1`, deltas demoted to `PROPOSED_CANDIDATE_DELTA`); after adding it, `discoverAuthorizations` selects `["cb-018-r3-apply", "g6-amend-np-deltas-apply"]` with `0` diagnostics and `R3-T038` passes.
  - `check-normative-precedence.mjs --stage candidate --base bba098d3` exits `0` (`3 active authorized deltas`). `check-normative-precedence.mjs --stage merge --base bba098d3` moves from `exit 0` at `bba098d3` (`governed-change-out-of-range`) to `exit 1` when this PR touches `openspec/changes/define-normative-precedence-lifecycle/`, emitting `0` authorization/scope/overlap/debt errors and failing solely on `lifecycle-stage-not-ready` (`IMPLEMENTED`) and historical Revision 3 `review-binding-*` (`778640b2`) until the `2A` exact-content owner review. The owner **selected** wording suggested in Claude Code review session `2ab0bb22-99ee-4c8a-9cea-28435a82024a` (echoed in Antigravity session `dec96820-6f16-4cf0-8540-2bb787a3a4e3`) and posted it directly as an owner comment (`2026-12-20T02:16:35Z`, https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7878863241), verbatim: `"For PR #1023, I accept check-normative-precedence.mjs --stage merge exiting 1 until the 2A review is done. Use truthful Writer and Review lines; guard.sh failing those two PR-body checks is accepted."`
- [x] 5.3 The owner merges the fold PR as a merge commit. Record the merge commit here.
  Merged PR [#1019](https://github.com/nandohdc/bloodtrail/pull/1019) at `2026-12-18T01:12:49Z` (rebased head
  `287853b707ba24a743a308c7049768e9c18aca14`, merge commit `4849b4784a23565454e45a28b6a39036f51d8bc2` on
  `origin/main`).

## 6. Archive

- [ ] 6.1 After F folds in G6, archive this change in a separate PR with `TZ=UTC openspec archive`, staging both
  sides of the move. The owner merges it as a merge commit.
