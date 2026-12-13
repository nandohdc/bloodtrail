## Context

`packages/security-audit-sdk-core/scripts/check-publication-path.mjs` scans every tracked `package.json` returned by `git ls-files -z` and prints the exact count in its pass line (`and ${manifestsScanned} private tracked package manifest(s)/${scriptsScanned} script(s)`). In `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs`, `P-00` asserted `/[3-6] private tracked package manifest\(s\)\/[1-9]\d* script\(s\)/`, tying an unrelated workspace test suite to an upper bound of `6` workspaces.

Because `packages/security-audit-sdk-core/tests/verification/publication-path-mutations.test.mjs` sits under `governed_implementation`, `checkOpenSpecAssociation` requires an active change declaring `security-audit-sdk-core` and listing that file in `owned_paths`. Archival stays out of this pull request so the active change owns the implementation commit cleanly on `main`.

Decision source: owner request, typed in Antigravity session `0a2cba91-46da-4f9f-8dc5-83d2e79e318f` (`2026-12-13T16:46:56Z`), in response to the STOP report on `#979` (https://github.com/nandohdc/bloodtrail/issues/979#issuecomment-7676130169):
"Option A (Recommended): Land a small standalone prerequisite PR on main updating publication-path-mutations.test.mjs to allow 7 (or >= 3 / derived count) private tracked package manifests, then tell me to rebase worktrees/P4 onto origin/main and resume P4 without changing owned_paths or P4.allow."

This is a request, not a review or an approval. AI review is not approval.

## Goals / Non-Goals

**Goals:**

- Verify that `check-publication-path.mjs` scans every tracked `package.json` manifest in the repository (with a minimum floor of `3`), rather than failing at `7` or permitting silent under-counting.
- Prove explicitly with `P-01` that a tracked repository with more than `6` private package manifests passes when every manifest is compliant.

**Non-Goals:**

- Modifying `check-publication-path.mjs`, any production SDK code, or `M-PP-*` mutation tests.
- Modifying `P-00`'s workflow count assertion (`3 workflow file(s)`), which remains untouched here and is outside this bounded manifest-count correction.
- Altering `add-collector-live-poc-deployment` or archiving this change in the same pull request.

## Decisions

### Derive exact tracked manifest count with a floor of 3

Import `splitNull` from `../../scripts/verification-helpers.mjs` in `publication-path-mutations.test.mjs` and compute `trackedManifestCount(root)` via `git(root, ["ls-files", "-z"]).stdout` over entries matching `entry === "package.json" || entry.endsWith("/package.json")`. Assert `expectedManifests >= 3` and match `\band ${expectedManifests} private tracked package manifest(s)/[1-9]\d* script(s)`. Add `P-01` to exercise a temporary 7th+ tracked private manifest in a disposable clone and verify the derived count passes.

### Rejected alternatives

- **Bump `[3-6]` to `[3-7]`**: rejected because a hardcoded character class repeats the manual churn from `#87`, `#107`, and `#124` and weakens the check by letting `check-publication-path.mjs` skip up to four of seven tracked manifests without failing `P-00`.
- **Relax to `[1-9]\d*`**: rejected because matching any positive count drops verification coverage, allowing `check-publication-path.mjs` to exit early after one manifest while passing `P-00`.

### Keep archive separate

After this implementation pull request merges to `main`, archive `derive-publication-path-manifest-count` in a separate pull request (task `4.1`).
