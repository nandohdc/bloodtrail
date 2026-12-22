import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { loadAuthorizationIndex } from "../../scripts/normative-precedence/authorization-discovery.mjs";
import {
  validateDebtRetirementEvidence,
  validateDebtRetirements,
} from "../../scripts/normative-precedence/debt-retirement.mjs";
import {
  inspectFold,
  validateFoldAuthorization,
  validateFoldIdentity,
  validateFoldPreview,
  validateFoldReviewBinding,
} from "../../scripts/normative-precedence/fold-validation.mjs";
import { inspectRepository } from "../../scripts/normative-precedence/model.mjs";
import { recomputePinEvidence, selectCurrentPinSet } from "../../scripts/normative-precedence/pin-sets.mjs";
import { gitObject, gitStdout } from "../../scripts/normative-precedence/shared.mjs";

const GIT_FIXTURE_CONFIG = Object.freeze(["-c", "maintenance.auto=false", "-c", "gc.auto=0"]);

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const policy = JSON.parse(readFileSync(resolve(root, "openspec/governance/normative-source-precedence.json"), "utf8"));
const base = "49ab0c255a41cc99328ff2cd5d442ffbc80b1bb1";

function codes(diagnostics) {
  return diagnostics.map((entry) => entry.code);
}

function run(cwd, args) {
  const effectiveArgs = args[0] === "git" ? [...GIT_FIXTURE_CONFIG, ...args.slice(1)] : args.slice(1);
  const result = spawnSync(args[0], effectiveArgs, { cwd, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

function findArchivedNpRel(repo) {
  const archiveBase = resolve(repo, "openspec/changes/archive");
  const matches = existsSync(archiveBase)
    ? readdirSync(archiveBase, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.endsWith("-define-normative-precedence-lifecycle") && /^\d{4}-\d{2}-\d{2}-$/.test(entry.name.slice(0, 11)))
      .map((entry) => `openspec/changes/archive/${entry.name}`)
    : [];
  assert.equal(matches.length, 1, `expected single dated archive directory for define-normative-precedence-lifecycle, found ${matches.length}`);
  return matches[0];
}

function withArchivedLiveClone(callback) {
  const repo = mkdtempSync(resolve(tmpdir(), "bloodtrail-g6c-archive-"));
  try {
    run(root, ["git", "clone", "-q", "--shared", root, repo]);
    const head = run(repo, ["git", "rev-parse", "HEAD"]);
    run(repo, ["git", "branch", "-f", "main", head]);
    run(repo, ["git", "update-ref", "refs/remotes/origin/main", head]);
    run(repo, ["git", "config", "user.name", "Fixture"]);
    run(repo, ["git", "config", "user.email", "fixture@example.invalid"]);
    run(repo, ["git", "config", "commit.gpgsign", "false"]);
    let archivedRel;
    if (existsSync(resolve(repo, "openspec/changes/define-normative-precedence-lifecycle"))) {
      mkdirSync(resolve(repo, "openspec/changes/archive"), { recursive: true });
      archivedRel = "openspec/changes/archive/2099-01-01-define-normative-precedence-lifecycle";
      run(repo, ["git", "mv", "openspec/changes/define-normative-precedence-lifecycle", archivedRel]);
      run(repo, ["git", "commit", "-q", "-m", "chore: archive define-normative-precedence-lifecycle"]);
    } else {
      archivedRel = findArchivedNpRel(repo);
    }
    const archivedHead = run(repo, ["git", "rev-parse", "HEAD"]);
    const fixturePolicy = JSON.parse(readFileSync(resolve(repo, "openspec/governance/normative-source-precedence.json"), "utf8"));
    callback({ repo, fixturePolicy, archivedRel, archivedDir: resolve(repo, archivedRel), preArchiveHead: head, archivedHead });
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

function writeFixtureFile(repo, relPath, content) {
  const fullPath = resolve(repo, relPath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content, "utf8");
}

function commitFixtureAll(repo, message) {
  run(repo, ["git", "add", "-A"]);
  run(repo, ["git", "commit", "-q", "-m", message]);
  return run(repo, ["git", "rev-parse", "HEAD"]);
}

const FIXTURE_OWNER_DECISION = Object.freeze({
  quote: "Fixture owner decision",
  kind: "selected",
  question: "Fixture question",
  link: "https://github.com/nandohdc/bloodtrail/issues/1#issuecomment-100001",
  session: "00000000-0000-4000-8000-000000000001",
});

function buildFixtureAuthRecord({ fixturePolicy, id, operation, grant, baseCommit, baseTree, rootBase, rootBaseTree, proposalSubtree, paths, boundaryParent, supersession }) {
  return {
    $schema: "../../../governance/schemas/change-authorization.schema.json",
    schema: "bloodtrail.change-authorization.v1",
    id,
    change_id: fixturePolicy.change_id,
    operation,
    status: "CURRENT",
    authorization_scope: `${fixturePolicy.change_id}-${id}`,
    principal_id: "fixture-owner",
    authority_role: "PROJECT_OWNER",
    grant,
    withheld: ["FOLD", "ACTIVATE", "RELEASE", "ARCHIVE"].filter((op) => op !== operation),
    authorized_base_commit: baseCommit,
    authorized_base_tree: baseTree,
    authorized_proposal_commit: rootBase,
    authorized_proposal_tree: rootBaseTree,
    authorized_change_subtree: proposalSubtree,
    scope_paths: paths,
    authorized_capabilities: [],
    authorized_delta_objects: {},
    authorized_semantic_dimensions: [],
    authorized_source_pointers: [],
    ...(boundaryParent ? { boundary_parent: boundaryParent } : {}),
    ...(supersession ? { supersession } : {}),
    owner_decision: FIXTURE_OWNER_DECISION,
  };
}

function initSequentialArchiveBase() {
  const repo = mkdtempSync(resolve(tmpdir(), "bloodtrail-g6c-seq-archive-"));
  run(repo, ["git", "init", "-q", "-b", "main"]);
  run(repo, ["git", "config", "user.name", "Fixture"]);
  run(repo, ["git", "config", "user.email", "fixture@example.invalid"]);
  run(repo, ["git", "config", "commit.gpgsign", "false"]);
  const fixturePolicy = structuredClone(policy);
  fixturePolicy.debt_rules = [];
  fixturePolicy.semantic_assertions = [];
  const source = JSON.parse(readFileSync(resolve(root, policy.contract.source_path), "utf8"));
  const registry = {
    $schema: "./schemas/governance-authority-registry.schema.json",
    schema: "bloodtrail.governance-authority-registry.v1",
    registry_version: 1,
    bootstrap: { authorization_commit: "0".repeat(40), authorization_path: "fixture-bootstrap.md", authorized_proposal_commit: "0".repeat(40), expected_parent: "0".repeat(40), mechanism: "SIGNED_DIRECT_CHILD_APPLY_AUTHORIZATION" },
    principals: [{ id: "fixture-owner", display_name: "Fixture Owner", roles: ["PROJECT_OWNER"] }],
  };
  writeFixtureFile(repo, fixturePolicy.contract.source_path, `${JSON.stringify(source, null, 2)}\n`);
  writeFixtureFile(repo, "openspec/governance/normative-source-precedence.json", `${JSON.stringify(fixturePolicy, null, 2)}\n`);
  for (const schemaPath of [
    "openspec/governance/schemas/normative-source-precedence.schema.json",
    "openspec/governance/schemas/change-authorization.schema.json",
    "openspec/governance/schemas/governance-authority-registry.schema.json",
    "openspec/governance/schemas/normative-precedence-pin-set.schema.json",
  ]) {
    writeFixtureFile(repo, schemaPath, readFileSync(resolve(root, schemaPath), "utf8"));
  }
  writeFixtureFile(repo, fixturePolicy.repository_evidence.authority_registry_path, `${JSON.stringify(registry, null, 2)}\n`);
  for (const cap of fixturePolicy.capabilities) {
    writeFixtureFile(repo, cap.path, readFileSync(resolve(root, cap.path), "utf8"));
  }
  const pin = {
    $schema: "../schemas/normative-precedence-pin-set.schema.json",
    schema: "bloodtrail.normative-precedence.pin-set.v1",
    id: "fixture-current",
    status: "CURRENT",
    ...recomputePinEvidence(repo, fixturePolicy),
    lineage: ["fixture-baseline"],
    created_for: { change_id: fixturePolicy.change_id, lifecycle_state: "FOLDED", fold_executed: true },
  };
  writeFixtureFile(repo, `${fixturePolicy.repository_evidence.pin_sets_root}/fixture-current.json`, `${JSON.stringify(pin, null, 2)}\n`);
  const changeRel = `${fixturePolicy.repository_evidence.active_changes_root}/${fixturePolicy.change_id}`;
  const preBasePath = `${changeRel}/pre-base-historical.md`;
  writeFixtureFile(repo, preBasePath, "# Pre-base historical note\n");
  writeFixtureFile(repo, `${changeRel}/proposal.md`, "## Capabilities\n\n### Modified Capabilities\n\nNone.\n");
  const rootBase = commitFixtureAll(repo, "baseline with pre-base change file");
  const rootBaseTree = run(repo, ["git", "rev-parse", `${rootBase}^{tree}`]);
  const proposalSubtree = run(repo, ["git", "rev-parse", `${rootBase}:${changeRel}`]);
  return { repo, fixturePolicy, source, changeRel, preBasePath, rootBase, rootBaseTree, proposalSubtree };
}

function commitSequentialFixtureAuthChain({ repo, fixturePolicy, changeRel, rootBase, rootBaseTree, proposalSubtree }) {
  const scopePaths = [`${changeRel}/**`];
  const shared = { fixturePolicy, rootBase, rootBaseTree, proposalSubtree, paths: scopePaths };
  const rootAuthPath = `${changeRel}/authorizations/a-root-apply.json`;
  writeFixtureFile(repo, rootAuthPath, `${JSON.stringify(buildFixtureAuthRecord({
    ...shared, id: "a-root-apply", operation: "IMPLEMENT", grant: fixturePolicy.governance_authorities.implementation_grant, baseCommit: rootBase, baseTree: rootBaseTree,
  }), null, 2)}\n`);
  const rootAuthCommit = commitFixtureAll(repo, "root apply auth");
  const rootAuthSha256 = createHash("sha256").update(readFileSync(resolve(repo, rootAuthPath))).digest("hex");
  const succBase = rootAuthCommit;
  const succBaseTree = run(repo, ["git", "rev-parse", `${succBase}^{tree}`]);
  writeFixtureFile(repo, `${changeRel}/authorizations/b-succ-apply.json`, `${JSON.stringify(buildFixtureAuthRecord({
    ...shared, id: "b-succ-apply", operation: "IMPLEMENT", grant: fixturePolicy.governance_authorities.implementation_grant, baseCommit: succBase, baseTree: succBaseTree, boundaryParent: succBase,
    supersession: { predecessor_id: "a-root-apply", predecessor_path: rootAuthPath, predecessor_blob_sha256: rootAuthSha256, predecessor_commit: rootAuthCommit, change_id: fixturePolicy.change_id, operation: "IMPLEMENT" },
  }), null, 2)}\n`);
  commitFixtureAll(repo, "successor apply auth");
  writeFixtureFile(repo, `${changeRel}/authorizations/c-activate.json`, `${JSON.stringify(buildFixtureAuthRecord({
    ...shared, id: "c-activate", operation: "ACTIVATE", grant: fixturePolicy.governance_authorities.activation_grant, baseCommit: succBase, baseTree: succBaseTree,
  }), null, 2)}\n`);
  commitFixtureAll(repo, "activate auth");
  return succBase;
}

function commitSequentialFixtureReviewAndArchive({ repo, fixturePolicy, source, changeRel, succBase }) {
  const lifecycle = {
    change_id: fixturePolicy.change_id,
    change_record: {
      current_state: "FOLDED",
      transitions: [
        ["PROPOSED", "VALIDATED"], ["VALIDATED", "APPLY_AUTHORIZED"], ["APPLY_AUTHORIZED", "IMPLEMENTED"], ["IMPLEMENTED", "VERIFIED"], ["VERIFIED", "FOLDED"],
      ].map(([from, to]) => ({ from, to, evidence_paths: [fixturePolicy.contract.source_path] })),
    },
    contract_candidate: { applicability: "NOT_APPLICABLE", reason: "governance-only fixture" },
  };
  writeFixtureFile(repo, `${changeRel}/${fixturePolicy.repository_evidence.lifecycle_evidence_file}`, `${JSON.stringify(lifecycle, null, 2)}\n`);
  const technicalCommit = commitFixtureAll(repo, "folded lifecycle evidence");
  const tree = run(repo, ["git", "rev-parse", `${technicalCommit}^{tree}`]);
  const governedPaths = run(repo, ["git", "diff", "--name-only", `${succBase}...${technicalCommit}`]).split("\n").filter(Boolean);
  const governedPathObjects = Object.fromEntries(governedPaths.map((p) => [p, run(repo, ["git", "rev-parse", `${technicalCommit}:${p}`])]));
  const reviewRecord = {
    schema: "bloodtrail.normative-precedence.review", change_id: fixturePolicy.change_id, base_commit: succBase, technical_commit: technicalCommit, tree, governed_path_objects: governedPathObjects,
    contract_version: source.metadata.schema_version, decision_scope: [fixturePolicy.change_id],
    reviewer_identity: fixturePolicy.governance_authorities.review_authority_identity, reviewer_authority: fixturePolicy.governance_authorities.review_authority_role,
    authorization_granted: [fixturePolicy.governance_authorities.merge_grant, fixturePolicy.governance_authorities.activation_grant], authorization_withheld: ["release"],
    decision_timestamp: "2026-12-22T00:00:00Z", owner_decision: FIXTURE_OWNER_DECISION,
  };
  writeFixtureFile(repo, fixturePolicy.repository_evidence.review_record_path, `${JSON.stringify(reviewRecord, null, 2)}\n`);
  const mergeCommit = commitFixtureAll(repo, "exact review");
  const activationRecord = {
    authorizing_decision_object: run(repo, ["git", "hash-object", fixturePolicy.repository_evidence.review_record_path]),
    activated_commit: mergeCommit, activated_tree: run(repo, ["git", "rev-parse", `${mergeCommit}^{tree}`]),
    reviewed_technical_commit: technicalCommit, reviewed_tree: tree, governed_path_objects: governedPathObjects,
    contract_version: source.metadata.schema_version, scope: [fixturePolicy.change_id],
    protected_reference: fixturePolicy.repository_evidence.protected_reference, required_check_evidence: { verified: true },
    effective_event: "activation-record-commit", parent_commit: mergeCommit,
    authorization_granted: [fixturePolicy.governance_authorities.activation_grant], authorization_withheld: ["release"],
  };
  writeFixtureFile(repo, fixturePolicy.repository_evidence.activation_record_path, `${JSON.stringify(activationRecord, null, 2)}\n`);
  const activationCommit = commitFixtureAll(repo, "dedicated activation");
  const archivedRel = `${fixturePolicy.repository_evidence.archive_root}/2099-01-01-${fixturePolicy.change_id}`;
  mkdirSync(resolve(repo, fixturePolicy.repository_evidence.archive_root), { recursive: true });
  run(repo, ["git", "mv", changeRel, archivedRel]);
  commitFixtureAll(repo, "archive governed change");
  return { activationCommit, archivedRel };
}

function makeSequentialArchiveFixture() {
  const ctx = initSequentialArchiveBase();
  const succBase = commitSequentialFixtureAuthChain(ctx);
  const { activationCommit, archivedRel } = commitSequentialFixtureReviewAndArchive({ ...ctx, succBase });
  return { repo: ctx.repo, fixturePolicy: ctx.fixturePolicy, activationCommit, archivedRel, preBasePath: ctx.preBasePath };
}

function withHistoricalConflict(callback) {
  const repo = mkdtempSync(resolve(tmpdir(), "bloodtrail-cb018-conflict-"));
  try {
    run(root, ["git", "clone", "-q", "--shared", root, repo]);
    for (const path of [
      "openspec/specs/security-audit-event-contract/spec.md",
      "openspec/specs/delivery-conformance-contract/spec.md",
    ]) {
      const historical = spawnSync("git", ["show", `${base}:${path}`], { cwd: root, encoding: "utf8" });
      assert.equal(historical.status, 0, historical.stderr);
      writeFileSync(resolve(repo, path), historical.stdout);
    }
    const pinsDir = resolve(repo, "openspec/governance/normative-precedence-pins");
    for (const file of readdirSync(pinsDir)) {
      if (file !== "current-pre-fold-revision-3.json" && file !== "revision-2-inline-bindings.json") {
        rmSync(resolve(pinsDir, file), { force: true });
      }
    }
    callback(repo);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

function retirementFixture() {
  const prior = {
    source_path: "contracts/security-audit/source/contract.source.json",
    source_blob: "1".repeat(40),
    capability_path: "openspec/specs/security-audit-event-contract/spec.md",
    capability_blob: "2".repeat(40),
  };
  const resolving = {
    source_path: prior.source_path,
    source_blob: prior.source_blob,
    capability_path: prior.capability_path,
    capability_blob: "3".repeat(40),
  };
  const authorization = {
    id: "resolve-debt",
    path: "openspec/changes/define-normative-precedence-lifecycle/authorizations/resolve-debt.json",
    object: "4".repeat(40),
    operation: "RESOLVE_DEBT",
    grant: policy.governance_authorities.debt_resolution_grant,
    withheld: ["IMPLEMENT", "MERGE", "FOLD", "ACTIVATE", "RELEASE", "ARCHIVE"],
  };
  const debt = {
    id: "candidate-a-current-capability-version-drift",
    assertion_id: "contract-version-is-current-capability-literal",
    ...prior,
    lineage: ["revision-2-inline-bindings:candidate-a-current-capability-version-drift"],
  };
  const historical = {
    path: "pins/historical.json",
    object: "5".repeat(40),
    value: { id: "historical", debts: [debt] },
  };
  const retirement = {
    id: debt.id,
    assertion_id: debt.assertion_id,
    resolution: "RESOLVED",
    retired_from: `historical:${debt.id}`,
    lineage: [...debt.lineage, `historical:${debt.id}`],
    prior,
    resolving,
    authorization: {
      id: authorization.id,
      path: authorization.path,
      object: authorization.object,
      operation: authorization.operation,
      grant: authorization.grant,
    },
  };
  const selected = {
    path: "pins/current.json",
    object: "6".repeat(40),
    value: {
      id: "current",
      debts: [],
      retired_debts: [retirement],
      repository_state: {
        source: { path: resolving.source_path, object: resolving.source_blob },
        capabilities: [{
          id: "security-audit-event-contract",
          path: resolving.capability_path,
          object: resolving.capability_blob,
        }],
      },
    },
  };
  return { retirement, selected, pinSets: [historical, selected], authorization };
}

function retirementDiagnostics(mutator = () => {}, overrides = {}) {
  const fixture = retirementFixture();
  mutator(fixture);
  return validateDebtRetirementEvidence({
    ...fixture,
    policy,
    assertionResolved: true,
    ...overrides,
  });
}

test("CB018-T001 contract-version debt still blocks activation when the historical conflict persists", () => {
  withHistoricalConflict((repo) => {
    const fixturePolicy = JSON.parse(readFileSync(resolve(repo, "openspec/governance/normative-source-precedence.json"), "utf8"));
    const result = inspectRepository(repo, fixturePolicy, { stage: "activation", baseCommit: base });
    assert.ok(codes(result.diagnostics).includes("baseline-conflict-stage-block"));
  });
});

test("CB018-T002 fold authority still withholds activation", () => {
  const record = { operation: "FOLD", grant: policy.governance_authorities.fold_grant, withheld: [], id: "fold" };
  assert.ok(codes(validateFoldAuthorization(record, policy)).includes("fold-activation-separation-missing"));
});

test("CB018-T003 retirement without exact authorization fails", () => {
  assert.ok(codes(retirementDiagnostics(() => {}, { authorization: null })).includes("debt-retirement-unauthorized"));
});

test("CB018-T004 retirement with wrong object bindings fails", () => {
  assert.ok(codes(retirementDiagnostics(({ retirement }) => {
    retirement.resolving.capability_blob = "0".repeat(40);
  })).includes("debt-retirement-binding-mismatch"));
});

test("CB018-T005 retirement without resolved assertion evidence fails", () => {
  assert.ok(codes(retirementDiagnostics(() => {}, { assertionResolved: false })).includes("debt-retirement-unsubstantiated"));
});

test("CB018-T006 pin-set evidence cannot authorize its own retirement", () => {
  assert.ok(codes(retirementDiagnostics(({ retirement, authorization }) => {
    const path = `${policy.repository_evidence.pin_sets_root}/self.json`;
    retirement.authorization.path = path;
    authorization.path = path;
  })).includes("debt-retirement-self-authorized"));
});

test("CB018-T007 retirement lineage must extend the historical debt", () => {
  assert.ok(codes(retirementDiagnostics(({ retirement }) => {
    retirement.lineage = [retirement.retired_from];
  })).includes("baseline-conflict-not-inherited"));
});

test("CB018-T008 fold without a deterministic preview fails", () => {
  const result = inspectFold(root, policy, { baseCommit: base });
  assert.ok(codes(result.diagnostics).includes("fold-preview-missing"));
});

test("CB018-T009 fold preview must match the target object", () => {
  const path = policy.capabilities[0].path;
  assert.ok(codes(validateFoldPreview(root, {
    targets: [{ capability_id: policy.capabilities[0].id, target_path: path, preview_object: "0".repeat(40) }],
  })).includes("fold-preview-mismatch"));
});

test("CB018-T010 fold identity must bind each required object", () => {
  const technicalCommit = gitStdout(root, ["rev-parse", "HEAD"]);
  const identity = {
    technical_commit: technicalCommit,
    tree: gitStdout(root, ["rev-parse", `${technicalCommit}^{tree}`]),
    governed_path_objects: {},
  };
  const preview = { targets: [{ target_path: policy.capabilities[0].path }] };
  assert.ok(codes(validateFoldIdentity(root, identity, { policy, preview, pinPath: "pins/current.json" }))
    .includes("fold-identity-incomplete"));
});

test("CB018-T011 folded-content review must bind every required path", () => {
  const preview = { targets: [{ target_path: policy.capabilities[0].path }] };
  assert.ok(codes(validateFoldReviewBinding(policy, preview, "pins/current.json", { governed_path_objects: {} }))
    .includes("review-binding-incomplete"));
});

test("G6C-T001 archiving define-normative-precedence-lifecycle preserves verified debt-retirement authority and index compatibility", () => {
  withArchivedLiveClone(({ repo, fixturePolicy, archivedDir, archivedHead }) => {
    const candidate = inspectRepository(repo, fixturePolicy, { stage: "candidate", baseCommit: archivedHead });
    assert.deepEqual(candidate.diagnostics, []);
    const index = loadAuthorizationIndex(archivedDir, repo, fixturePolicy);
    assert.deepEqual(index.diagnostics, []);
    assert.equal(index.value.records.length, 6);
  });
});

test("G6C-T002 archived debt-retirement authorization fails closed when archived record bytes are tampered", () => {
  withArchivedLiveClone(({ repo, fixturePolicy, archivedRel, archivedHead }) => {
    const clean = selectCurrentPinSet(repo, fixturePolicy, { baseCommit: archivedHead });
    assert.deepEqual(clean.diagnostics, []);

    const archivedAuthPath = `${archivedRel}/authorizations/cb-018-r3-resolve-debt.json`;
    writeFileSync(resolve(repo, archivedAuthPath), `${readFileSync(resolve(repo, archivedAuthPath), "utf8")}\n`);
    commitFixtureAll(repo, "tamper archived resolve-debt record");
    const tampered = validateDebtRetirements(repo, fixturePolicy, clean, { baseCommit: archivedHead });
    assert.ok(codes(tampered).includes("debt-retirement-unauthorized"));
  });
});

test("G6C-T003 archived debt-retirement authorization fails closed when forged directly inside archive without dedicated pre-archive history", () => {
  withArchivedLiveClone(({ repo, fixturePolicy, archivedRel, archivedHead }) => {
    const clean = selectCurrentPinSet(repo, fixturePolicy, { baseCommit: archivedHead });
    assert.deepEqual(clean.diagnostics, []);

    const forgedPath = `${archivedRel}/authorizations/forged-resolve-debt.json`;
    const sourceAuth = readFileSync(resolve(repo, `${archivedRel}/authorizations/cb-018-r3-resolve-debt.json`), "utf8");
    writeFileSync(resolve(repo, forgedPath), sourceAuth);
    commitFixtureAll(repo, "forge archive-only resolve-debt record");
    const forgedBlob = gitObject(repo, forgedPath);
    const forgedPin = structuredClone(clean.selected);
    forgedPin.value.retired_debts[0].authorization.path = "openspec/changes/define-normative-precedence-lifecycle/authorizations/forged-resolve-debt.json";
    forgedPin.value.retired_debts[0].authorization.object = forgedBlob;
    const forged = validateDebtRetirements(repo, fixturePolicy, { selected: forgedPin, pinSets: clean.pinSets }, { baseCommit: archivedHead });
    assert.ok(codes(forged).includes("debt-retirement-unauthorized"));
  });
});

test("G6C-T004 archived debt-retirement authorization fails closed when multiple dated archives exist for the change", () => {
  withArchivedLiveClone(({ repo, fixturePolicy, archivedDir, archivedHead }) => {
    const clean = selectCurrentPinSet(repo, fixturePolicy, { baseCommit: archivedHead });
    assert.deepEqual(clean.diagnostics, []);

    const duplicateDir = resolve(repo, "openspec/changes/archive/2099-01-02-define-normative-precedence-lifecycle");
    cpSync(archivedDir, duplicateDir, { recursive: true });
    commitFixtureAll(repo, "duplicate archive directory");
    const duplicated = validateDebtRetirements(repo, fixturePolicy, clean, { baseCommit: archivedHead });
    assert.ok(codes(duplicated).includes("debt-retirement-unauthorized"));
  });
});

test("G6C-T005 archiving after activation resolves sequential IMPLEMENT leaf base and validates pre-base archive relocation byte-identically", () => {
  const fixture = makeSequentialArchiveFixture();
  try {
    const clean = inspectRepository(fixture.repo, fixture.fixturePolicy, { stage: "merge", baseCommit: fixture.activationCommit });
    assert.deepEqual(clean.diagnostics, []);

    writeFixtureFile(fixture.repo, `${fixture.archivedRel}/pre-base-historical.md`, "# Mutated during archive\n");
    commitFixtureAll(fixture.repo, "mutate pre-base archived file");
    const mutated = inspectRepository(fixture.repo, fixture.fixturePolicy, { stage: "merge", baseCommit: fixture.activationCommit });
    assert.ok(mutated.diagnostics.some((entry) => entry.code === "review-binding-post-review-change" && entry.path === fixture.preBasePath));
  } finally {
    rmSync(fixture.repo, { recursive: true, force: true });
  }
});

test("G6C-T006 R3-T001, R3-T036, R3-T038, and G2-2.1 pass after archiving define-normative-precedence-lifecycle", () => {
  withArchivedLiveClone(({ repo }) => {
    for (const rel of [
      "openspec/scripts/normative-precedence/debt-retirement.mjs",
      "openspec/scripts/normative-precedence/authorization-discovery.mjs",
      "openspec/scripts/normative-precedence/model.mjs",
      "openspec/tests/design-pattern-governance/mutation-assurance.test.mjs",
      "openspec/tests/design-pattern-governance/normative-precedence-sequential-authorization-controls.mjs",
    ]) {
      writeFixtureFile(repo, rel, readFileSync(resolve(root, rel), "utf8"));
    }
    const childEnv = { ...process.env };
    delete childEnv.NODE_TEST_CONTEXT;
    const result = spawnSync(
      process.execPath,
      [
        "--test",
        "--test-reporter=tap",
        "--test-name-pattern",
        "^(R3-T001 |R3-T036 |R3-T038 |G2-2\\.1 )",
        "openspec/tests/design-pattern-governance/mutation-assurance.test.mjs",
      ],
      { cwd: repo, env: childEnv, encoding: "utf8" },
    );
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /# pass 4/);
    assert.match(result.stdout, /# fail 0/);
  });
});
