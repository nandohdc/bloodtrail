## Why

Test `P-00 unmutated control passes over real workflows and documentation` in `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs` asserts `/[3-6] private tracked package manifest\(s\)\/[1-9]\d* script\(s\)/`. That upper bound of `6` has already been manually incremented three times (`#87`, `#107`, `#124`) as workspaces were added, and it now blocks adding the seventh workspace `packages/security-audit-collector-server/package.json` under `#979` because `check-publication-path.mjs` legitimately reports `7 private tracked package manifest(s)` while `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs` is outside the `owned_paths` of `add-collector-live-poc-deployment`.

`packages/` is classified as `governed_implementation` in `openspec/governance/design-pattern-policy.json`. `checkOpenSpecAssociation` in `openspec/scripts/design-pattern-governance/perimeter.mjs` therefore requires an active OpenSpec change declaring a capability and owning the modified verification test file.

Decision source: owner request, typed in Antigravity session `0a2cba91-46da-4f9f-8dc5-83d2e79e318f` (`2026-12-13T16:46:56Z`), in response to the STOP report on `#979` (https://github.com/nandohdc/bloodtrail/issues/979#issuecomment-7676130169):
"Option A (Recommended): Land a small standalone prerequisite PR on main updating publication-path-mutations.test.mjs to allow 7 (or >= 3 / derived count) private tracked package manifests, then tell me to rebase worktrees/P4 onto origin/main and resume P4 without changing owned_paths or P4.allow."

This is a request, not a review or an approval. AI review is not approval.

## What Changes

- In `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs`:
  - Derive the expected private tracked package manifest count in `P-00` from `git ls-files -z` in the control repository (matching `package.json` or `*/package.json`), assert that at least `3` tracked manifests are scanned, and match `\band <expected> private tracked package manifest(s)/[1-9]\d* script(s)`.
  - Add control `P-01 an added private tracked package manifest beyond six is scanned and passes`, cloning the control repository, tracking an extra private `package.json` (`> 6` tracked manifests), and asserting that `check-publication-path.mjs` exits `0` and reports the exact derived count.

This pull request proposes and implements this bounded verification test update; it archives nothing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This bounded test-control correction changes no requirement, public API, runtime behaviour, canonical contract, or publication-path checker rule. `skip_specs: true` therefore opts out of spec deltas; the `security-audit-sdk-core` capability declaration in the assessment supplies governed path association only.

## Impact

The only file outside this change directory is:

- `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs`
