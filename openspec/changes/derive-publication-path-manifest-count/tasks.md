## 1. Proposal

- [x] 1.1 Author the proposal, design, tasks, and abbreviated assessment for `derive-publication-path-manifest-count`, and verify strict OpenSpec validation, assessment generation drift check, and assessment-phase design-pattern governance pass. Evidence: `npx -y @fission-ai/openspec@1.9.0 validate derive-publication-path-manifest-count --strict`, `node openspec/scripts/generate-assessment.mjs --change derive-publication-path-manifest-count --check`, and `node openspec/scripts/check-design-pattern-governance.mjs --phase assessment --change derive-publication-path-manifest-count` all exited 0 before the proposal commit.

## 2. Update publication-path manifest count control

- [x] 2.1 Derive the expected private tracked package manifest count from `git ls-files -z` in `P-00` (with a minimum floor of `3`) and add `P-01` proving that more than `6` private tracked package manifests pass in `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs`. Evidence: temporary red-proof against `[3-6]` failed on `P-01` (`7 private tracked package manifest(s)/85 script(s)`, exit 1); green `node --test packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs` passed 23/23 (`P-00`, `P-01`, `M-PP-A`..`M-PP-U`, exit 0).

## 3. Verify

- [x] 3.1 Run the SDK-core verification suite, full `validate`, `npm audit --audit-level=low`, `make`, OpenSpec strict validation, design-pattern governance checks, package discovery, contract version currency, Snyk code scan, and `test:git`. Evidence: before the implementation commit, `snyk code test packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs` reported 0 issues (exit 0); `npm run check:generated --prefix packages/security-audit-sdk-core`, `npm audit --audit-level=low --prefix packages/security-audit-sdk-core` (0 vulnerabilities), `npx -y @fission-ai/openspec@1.9.0 validate --strict --all` (19/19 passed), `node openspec/scripts/generate-assessment.mjs --change derive-publication-path-manifest-count --check`, `check-design-pattern-governance.mjs` (`assessment` and `final --base origin/main`), `run-governance-dual-check.mjs --base origin/main`, `contract-reuse/check.mjs --change derive-publication-path-manifest-count --base origin/main` (approved skip), `check-package-discovery.mjs` (6 declared packages), `check-contract-version-currency.mjs` (103 files vs `2.1.0`), `make`, and `npm run validate --prefix packages/security-audit-sdk-core` (all gates including 723 runtime tests, 302/302 `test:verification` tests, and `test:git`) all exited 0. Post-commit checks are reported separately.

## 4. Archive

- [ ] 4.1 After the implementation pull request merges, archive `derive-publication-path-manifest-count` in a separate pull request.
