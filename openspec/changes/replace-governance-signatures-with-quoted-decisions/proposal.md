# Proposal

## Why

Bloodtrail's governance asks for a signature in two different senses, and both now stand in the way of the
project's own working model.

- **Cryptographic.** Schema-backed operation authorizations and the authority registry's bootstrap commit are
  accepted only when `git verify-commit` verifies an SSH signature from the principal's one active key in
  `openspec/governance/governance-authority-registry.json`.
- **Declared.** The single governance record (`verification-lifecycle.json` `governanceRecords[]`), the
  normative-precedence review binding, the contract-reuse exemption and the path-widening acknowledgement each
  require a record with `signed: true` and a reviewer `signedAt` date.

The project has one coder: the owner. The owner gave these decisions in Claude Code session
`fbc06a8f-dff5-40e6-b365-2567f93ccc26` on 2026-11-29, recorded on #972 at
https://github.com/nandohdc/bloodtrail/issues/972#issuecomment-7280092899:

- typed (`22:29:00Z`): `"this sign thing is so stupid because only me are coding"`
- selected for `"How the signed FOLD for workstream F happens"` (`22:30:05Z`): `"Remove the requirement"`
- selected for `"Scope of the signature removal"` (`22:31:45Z`): `"All signature checks (Recommended)"`
- selected for `"Where the removal lands"` (`22:31:45Z`): `"Own change, after F lands (Recommended)"`

`PLAN.md` (steps G5, S1–S3, and G6) schedules this change after workstream F's implementation (G5, #1012, merge
commit `2bd7609`) and folds it before workstream F's unsigned `FOLD` (G6), so this change opens now.

A signature was the only mechanical evidence that an authorization came from the owner. Removing it without a
replacement would let any record claim the owner's authority. This change therefore replaces the signature with
the evidence the plan names: every authorization record quotes the owner's words verbatim and links to where they
are recorded.

## What Changes

- **Owner decisions are quoted and linked.** Every new governance record or operation authorization carries a
  closed owner-decision entry (`owner_decision` on operation authorizations and the normative-precedence review
  binding; `ownerDecision` on `verification-lifecycle.json` `governanceRecords[]` entries to match that file's
  camelCase keys) with:
  - the owner's words, verbatim;
  - whether the owner typed them or selected them as an option;
  - a link to a comment on an issue or pull request in this repository that records them.

  Checkers validate the entry's shape and the link's form. Matching the quote against the linked comment word for
  word is a review obligation, not a gate (design D2).
- **Cryptographic verification is removed.** Authorization discovery stops running `git verify-commit` against the
  registry's SSH keys. That covers operation authorizations, historical predecessors and the registry bootstrap.
  The diagnostics `invalid-signature`, `historical-signature-invalid` and
  `authority-registry-bootstrap-signature-invalid` are retired, and their quote-and-link replacements fail closed.
- **Declared signatures are no longer required.** The governance-history checker, the normative-precedence review
  binding, the contract-reuse exemption and the path-widening acknowledgement accept an unsigned record that
  carries an owner-decision entry (`ownerDecision` on `governanceRecords[]` entries; `owner_decision` on the
  normative-precedence review binding). They stop requiring `signed: true` and a reviewer `signedAt` date.
- **History stays byte-identical.** Records that already exist on `main` keep their signed fields and are not
  rewritten. They are accepted as legacy records without a quote, but only when their bytes match a pinned legacy
  baseline (design D4). The authority registry keeps its key entries, which are no longer read.
- **Canonical requirements change.** `change-governance`, `software-design-pattern-governance` and
  `contract-reuse-assessment` drop every requirement for a signed record, and `change-governance` gains the
  quote-and-link requirement.
- **Unfolded deltas are amended.** Workstream F's two changes still carry signature language in their unfolded
  deltas. This change amends that text in place before F folds, so F's unsigned `FOLD` does not bring the
  signature requirements back into the canonical specs (design D6).
- **Mutation assurance is recounted.** The mutants and negative controls that target signature checks are
  retargeted to the quote-and-link checks. The live anchor count asserted by `R3-T031`, and the summaries in
  `R3-T033` and `R3-T034`, are recounted from the implemented bytes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-governance`: the single governance record and every operation authorization carry a quoted, linked owner
  decision instead of a signature.
- `software-design-pattern-governance`: R5, R15, R16, R17, R18, R23 and R24 refer to the governance record without
  requiring that it be signed.
- `contract-reuse-assessment`: the exemption is recognized from an unsigned governance record that grants it and
  quotes the owner.

## Impact

- **Planning (this PR).** Planning edits are confined to this change's directory.
- **Implementation (S2).** The implementation co-owns paths that workstream F owns while F is active. They are
  listed in `assessment.source.json` `owned_paths`:
  - authorization discovery and the normative-precedence model;
  - the change-authorization schema;
  - the sequential-authorization controls and the mutation fixtures and runner test.

  It also changes:
  - the authority-registry and governance-record schemas, and the record template;
  - the review-freshness, path-widening and contract-reuse checkers, and the SDK core's governance-history checker;
  - the design-pattern policy (the legacy baseline);
  - their tests.
- **Fold (S3).** The fold applies this change's deltas to the three canonical specs. It amends F's unfolded deltas
  and updates F's `R3-T038` pin in the same PR, as #994 did.
- **Archive.** The archive follows F's fold in G6.
- **Unchanged.** No contract source, generated artifact, SDK runtime code, package, dependency, CI workflow or
  branch protection changes. The contract stays at `2.1.0`.
- **Documents.** `CLAUDE.md`, `AGENTS.md`, `.hermes.md` and `CONTRIBUTING.md` still say "signed" in places. Their
  wording waits for a batched documentation change, as `CLAUDE.md` requires.
- **Weaker provenance, stated plainly.** A link and a quote can be fabricated more easily than a signature can be
  forged, and #422 is a past case of a fabricated owner claim. The defences that remain are the gate's
  shape-and-link check, the reviewer's word-for-word check (`REVIEW.md`), and the owner's own merge of every PR.

Refs #1004
Refs #972
