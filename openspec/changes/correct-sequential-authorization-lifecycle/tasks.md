# Tasks: Sequential Authorization Lifecycle Correction (R5)

This task breakdown was first bound to external evidence package set
`19fcf60430d37aa13d752620cf17b8b17533037bbc257db7795b5c05000ae128` and manifest
`d5378b6e60319dfb5103edae70e17aa26cb15f121e59f22969fb6bfe0d809c2e` under
`bloodtrail-assurance/candidate-b-remediation-program/cb-018-planning-package-r5/`. It is now bound to the
re-frozen package set `a865a92bb46c68456adbc7616ff1a85cfac2338f706326515bfa54374392e410` and manifest
`d6ce8cc3f3b0e1fca0c670502cae75bcb75a0f98f2b38437f39c2695a82a2cae` under
`bloodtrail-assurance/candidate-b-remediation-program/cb-018-sequential-authorization-refreeze-r2/`
(re-frozen against `main` at `691aa69`; owner decisions on #972).

## 1. Planning Freeze & Owner Proposal Authorization (Current Phase)

- [x] 1.1 Complete and verify the 16 planning evidence artifacts, `artifact-manifest.json`, and dual-stack checksums.
- [x] 1.2 Author the OpenSpec change delta artifacts (`.openspec.yaml`, `proposal.md`, `design.md`, `spec.md`, `tasks.md`, `assessment.json`).
- [ ] 1.3 Validate pre-R5 discovery bootstrap compatibility on the existing root records, with this change carrying no authorization record of its own, and run OpenSpec validation: `openspec validate --all` passes and `openspec validate --all --strict` reports no ERROR-level issue (its long-requirement warnings fail strict mode on `main` today).
- [x] 1.4 Present the complete R5 Freeze Report for project owner exact-content review and halt for authorization. Superseded by 1.5: the R5 report itself was never reviewed; the owner decided on the re-frozen plan instead.
- [x] 1.5 Re-freeze the plan against current `main`, record the owner's decisions of 2026-11-22 on #972, and rebind this change to the re-frozen package. The former group-5 tasks for a successor authorization, its dedicated commit and the post-T3 fixture repair are discharged: the repair landed in #572 under the signed Option A restoration authority.
- [x] 1.6 Land the owner's signed root `IMPLEMENT` authority for this change as a dedicated one-path commit through its own PR. Withdrawn per the owner's typed words `"Bypass the signature"` (`2026-11-24T14:04:52Z`) and `"Drop the authority step"` (`2026-11-24T14:05:47Z`) in Claude Code session `70d3b586-7068-440c-a8cb-0fc12d492ac9`, recorded at https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7280092899 (see `design.md`, "Owner decisions: no root authority, no task 4.3, and signature removal"). Nothing was added under `authorizations/`.

## 2. Implement Sequential Authorization Mechanism (Locked 8 Paths)

- [x] 2.1 Update `openspec/governance/schemas/change-authorization.schema.json` to define optional closed `supersession` object; verify zero-byte impact on existing historical authorizations. *(Verified by `G2-2.1` in `openspec/tests/design-pattern-governance/normative-precedence-sequential-authorization-controls.mjs`: closed `supersession` with `predecessor_blob_sha256` and `predecessor_commit`, optional `boundary_parent`, and zero-byte compatibility with `cb-018-r3-apply.json` and `cb-018-r3-resolve-debt.json`.)*
- [x] 2.2 Implement dedicated sequential authorization module `openspec/scripts/normative-precedence/sequential-authorization.mjs` handling graph traversal, cycle/fork detection, 11 supersession preconditions, and unique leaf derivation. *(Verified by `G2-2.2a`–`G2-2.2d` in `normative-precedence-sequential-authorization-controls.mjs` emitting all delta-spec diagnostic codes and exact set-based interval partitioning.)*
- [x] 2.3 Integrate sequential authorization engine into `openspec/scripts/normative-precedence/authorization-discovery.mjs` to derive effective terminal leaf across repository authorizations. *(Verified by `G2-2.3a`–`G2-2.3e` in `normative-precedence-sequential-authorization-controls.mjs` through real-git `discoverAuthorizations` fixtures.)*
- [x] 2.4 Update `openspec/scripts/normative-precedence/model.mjs` to implement discrete half-open intervals $(C_A, P_B]$ and $(C_B, \text{HEAD}]$, dedicated 1-path commit exemptions, and operation-aware commit attribution (`RESOLVE_DEBT` immunity), with production scope evaluation calling the attribution and the interval evaluator themselves and no path-prefix exemption (correction C1). *(Verified by `G2-2.4a`–`G2-2.4c` in `normative-precedence-sequential-authorization-controls.mjs`, including non-linear merged side branches, and `REPO-001`–`REPO-028` in `normative-precedence-repository.test.mjs`.)*

## 3. Implement Verification Controls & Mutants

- [ ] 3.1 Implement all 14 repository tests, `SEQ-T004` included (correction C2), and 25 negative controls in `openspec/tests/design-pattern-governance/normative-precedence-sequential-authorization-controls.mjs`.
- [ ] 3.2 Update `openspec/tests/design-pattern-governance/fixtures/normative-precedence/revision-3-negative-controls.json` with one killing control row per new mutant, keeping the runner's one-to-one pairing (correction C3).
- [ ] 3.3 Update `openspec/tests/design-pattern-governance/fixtures/normative-precedence/revision-3-mutants.json` with the mutant catalog re-derived from the implemented bytes, including mutants for the C1 wiring, keeping `MUT-R3-005` and `MUT-R3-008` on `main`'s current anchors (correction C4).
- [ ] 3.4 Integrate new controls and mutants into `openspec/tests/design-pattern-governance/mutation-assurance.test.mjs`.

## 4. Mechanism Verification & Exact-Content Review

- [ ] 4.1 Run full governance test suites and OpenSpec validation against the mechanism implementation, plus a checker-level differential: the pre-implementation checker against the implemented checker over a fixed set of historical ranges (T3, the four Option A restoration PRs and current `main`), showing that no reading changes except those correction C1 intends.
- [ ] 4.2 Execute the complete re-derived campaign of N ≥ 47 mutants, requiring `EXPECTED=N`, `APPLIED=N`, `KILLED=N`, `NOT_APPLIED=0`, `SURVIVED=0`, with `R3-T031`, `R3-T033` and `R3-T034` asserting N.
- [x] 4.3 Freeze mechanism commit and obtain project owner exact-byte review. Withdrawn per the owner's selected option `"Drop it in G1 (Recommended)"` for `"F task 4.3, the owner's exact-byte review"` (`2026-11-29T22:36:22Z`, Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26`, recorded at https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7280092899).

## 5. Integration

- [ ] 5.1 Land the implementation from a branch cut from current `main` through a merge commit, rebuilding the head if `main` moves before merge, and assert `git merge-base --is-ancestor 1021b776331f9268578ea1fd21727521be353182` against the integrated head.
- [ ] 5.2 Run the final verification suite and the merge-gate verifier on the integrated `main`, proving every gate passes.

*Follow-on fold.* Under the owner's 2026-11-29 selected options in Claude Code session `fbc06a8f-dff5-40e6-b365-2567f93ccc26` — `"Remove the requirement"` (`22:30:05Z`), `"All signature checks (Recommended)"` (`22:31:45Z`), and `"Own change, after F lands (Recommended)"` (`22:31:45Z`, recorded at https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7280092899) — the signed-`FOLD` requirement and all signature checks are removed in a separate change (`#1004`). `PLAN.md` (steps G5, S1–S3, and G6) sequences `#1004` after group 5 integrates and folds this change with an unsigned `FOLD` record after step S3.
