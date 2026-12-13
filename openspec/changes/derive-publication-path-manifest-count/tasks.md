## 1. Proposal

- [x] 1.1 Author the proposal, design, tasks, and abbreviated assessment for `derive-publication-path-manifest-count`, and verify strict OpenSpec validation, assessment generation drift check, and assessment-phase design-pattern governance pass. Evidence: `npx -y @fission-ai/openspec@1.9.0 validate derive-publication-path-manifest-count --strict`, `node openspec/scripts/generate-assessment.mjs --change derive-publication-path-manifest-count --check`, and `node openspec/scripts/check-design-pattern-governance.mjs --phase assessment --change derive-publication-path-manifest-count` all exited 0 before the proposal commit.

## 2. Update publication-path manifest count control

- [ ] 2.1 Derive the expected private tracked package manifest count from `git ls-files -z` in `P-00` (with a minimum floor of `3`) and add `P-01` proving that more than `6` private tracked package manifests pass in `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs`.

## 3. Verify

- [ ] 3.1 Run the SDK-core verification suite, full `validate`, `npm audit --audit-level=low`, `make`, OpenSpec strict validation, design-pattern governance checks, package discovery, contract version currency, Snyk code scan, and `test:git`.

## 4. Archive

- [ ] 4.1 After the implementation pull request merges, archive `derive-publication-path-manifest-count` in a separate pull request.
