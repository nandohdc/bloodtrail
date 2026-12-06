import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { discoverAuthorizations } from "../../scripts/normative-precedence/authorization-discovery.mjs";
import { inspectRepository } from "../../scripts/normative-precedence/model.mjs";
import { recomputePinEvidence } from "../../scripts/normative-precedence/pin-sets.mjs";
import { validatePolicySchema } from "../../scripts/normative-precedence/policy-validation.mjs";
import {
  GOVERNED_OPERATIONS,
  authorizedPathMatches,
  classifyCommitOperation,
  constructAuthorizationGraph,
  evaluateCommitIntervals,
  resolveEffectiveAuthority,
  validateGraphInvariants,
  validatePredecessorBinding
} from "../../scripts/normative-precedence/sequential-authorization.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");
const authSchemaPath = resolve(repoRoot, "openspec/governance/schemas/change-authorization.schema.json");
const GIT_FIXTURE_CONFIG = Object.freeze(["-c", "maintenance.auto=false", "-c", "gc.auto=0"]);
const livePolicy = JSON.parse(readFileSync(resolve(repoRoot, "openspec/governance/normative-source-precedence.json"), "utf8"));
const liveContract = JSON.parse(readFileSync(resolve(repoRoot, "contracts/security-audit/source/contract.source.json"), "utf8"));

function sha256Hex(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function validBaseAuthorization(overrides = {}) {
  return {
    $schema: "../../../governance/schemas/change-authorization.schema.json",
    schema: "bloodtrail.change-authorization.v1",
    id: "auth-successor",
    change_id: "test-change",
    operation: "IMPLEMENT",
    status: "CURRENT",
    authorization_scope: "Bounded test successor scope.",
    principal_id: "nandohdc",
    authority_role: "PROJECT_OWNER",
    grant: "IMPLEMENT",
    withheld: ["MERGE", "FOLD", "ACTIVATE", "RELEASE", "ARCHIVE"],
    authorized_base_commit: "a".repeat(40),
    authorized_base_tree: "b".repeat(40),
    authorized_proposal_commit: "c".repeat(40),
    authorized_proposal_tree: "d".repeat(40),
    authorized_change_subtree: "e".repeat(40),
    scope_paths: ["openspec/changes/test-change/"],
    ...overrides
  };
}

function validSupersession(overrides = {}) {
  return {
    predecessor_id: "auth-root",
    predecessor_path: "openspec/changes/test-change/authorizations/auth-root.json",
    predecessor_blob_sha256: "a".repeat(64),
    predecessor_commit: "1".repeat(40),
    change_id: "test-change",
    operation: "IMPLEMENT",
    ...overrides
  };
}

function sampleRoot(overrides = {}) {
  return {
    id: "auth-root",
    change_id: "test-change",
    operation: "IMPLEMENT",
    status: "CURRENT",
    path: "openspec/changes/test-change/authorizations/auth-root.json",
    blob_sha256: "a".repeat(64),
    introducing_commit: "1".repeat(40),
    scope_paths: ["packages/pred/"],
    authorized_capabilities: ["change-governance"],
    authorized_delta_objects: { "change-governance": "7".repeat(40) },
    record_format: "SCHEMA_JSON",
    diagnostics: [],
    ...overrides
  };
}

function sampleSuccessor(overrides = {}) {
  return {
    id: "auth-successor",
    change_id: "test-change",
    operation: "IMPLEMENT",
    status: "CURRENT",
    path: "openspec/changes/test-change/authorizations/auth-successor.json",
    blob_sha256: "b".repeat(64),
    introducing_commit: "2".repeat(40),
    boundary_parent: "3".repeat(40),
    scope_paths: ["packages/succ/**"],
    supersession: validSupersession(),
    record_format: "SCHEMA_JSON",
    diagnostics: [],
    ...overrides
  };
}

function writeFixtureFile(root, relPath, content) {
  const full = resolve(root, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, "utf8");
}

function writeJsonFixture(root, relPath, value) {
  writeFixtureFile(root, relPath, `${JSON.stringify(value, null, 2)}\n`);
}

function runGit(root, args) {
  const res = spawnSync("git", [...GIT_FIXTURE_CONFIG, ...args], { cwd: root, encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout.trim();
}

function commitFixture(root, message, { signed = true } = {}) {
  runGit(root, ["add", "-A"]);
  const signArgs = signed ? ["-S"] : ["--no-gpg-sign"];
  runGit(root, ["commit", "-q", ...signArgs, "-m", message]);
  return runGit(root, ["rev-parse", "HEAD"]);
}

function initSignedGitRepo() {
  const root = mkdtempSync(resolve(tmpdir(), "bloodtrail-seq-auth-"));
  runGit(root, ["init", "-q", "-b", "main"]);
  runGit(root, ["config", "user.email", "fixture@example.invalid"]);
  runGit(root, ["config", "user.name", "Fixture"]);
  const signingKey = resolve(root, ".git/fixture-signing-key");
  const keygen = spawnSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", signingKey], { encoding: "utf8" });
  assert.equal(keygen.status, 0, keygen.stderr);
  runGit(root, ["config", "gpg.format", "ssh"]);
  runGit(root, ["config", "user.signingkey", signingKey]);
  runGit(root, ["config", "commit.gpgsign", "true"]);
  const publicKey = readFileSync(`${signingKey}.pub`, "utf8").trim();
  const fpRes = spawnSync("ssh-keygen", ["-lf", `${signingKey}.pub`, "-E", "sha256"], { encoding: "utf8" });
  assert.equal(fpRes.status, 0, fpRes.stderr);
  return { root, publicKey, fingerprint: fpRes.stdout.trim().split(/\s+/)[1] };
}

function buildFixtureRegistry(fingerprint, publicKey) {
  return {
    $schema: "./schemas/governance-authority-registry.schema.json",
    schema: "bloodtrail.governance-authority-registry.v1",
    registry_version: 1,
    bootstrap: {
      authorization_commit: "0".repeat(40),
      authorization_path: "fixture-bootstrap.md",
      authorized_proposal_commit: "0".repeat(40),
      expected_parent: "0".repeat(40),
      mechanism: "SIGNED_DIRECT_CHILD_APPLY_AUTHORIZATION"
    },
    principals: [{
      id: "fixture-owner",
      display_name: "Fixture Owner",
      roles: ["PROJECT_OWNER"],
      ssh_signing_keys: [{ fingerprint, public_key: publicKey, status: "ACTIVE" }]
    }]
  };
}

function buildPinFixture(root, policy, { id, status }) {
  return {
    $schema: "../schemas/normative-precedence-pin-set.schema.json",
    schema: "bloodtrail.normative-precedence.pin-set.v1",
    id,
    status,
    ...recomputePinEvidence(root, policy),
    lineage: ["fixture-baseline"],
    created_for: { change_id: policy.change_id, lifecycle_state: "PROPOSED", fold_executed: false }
  };
}

function seedGovernanceFixtures(root, policy, registry) {
  writeJsonFixture(root, policy.contract.source_path, liveContract);
  writeJsonFixture(root, "openspec/governance/normative-source-precedence.json", policy);
  const schemas = [
    "openspec/governance/schemas/normative-source-precedence.schema.json",
    "openspec/governance/schemas/change-authorization.schema.json",
    "openspec/governance/schemas/governance-authority-registry.schema.json",
    "openspec/governance/schemas/normative-precedence-pin-set.schema.json"
  ];
  for (const rel of schemas) writeFixtureFile(root, rel, readFileSync(resolve(repoRoot, rel), "utf8"));
  writeJsonFixture(root, policy.repository_evidence.authority_registry_path, registry);
  for (const cap of policy.capabilities) writeFixtureFile(root, cap.path, readFileSync(resolve(repoRoot, cap.path), "utf8"));
  const pin = buildPinFixture(root, policy, { id: "fixture-current", status: "CURRENT" });
  writeJsonFixture(root, `${policy.repository_evidence.pin_sets_root}/fixture-current.json`, pin);
}

function makeSignedSequentialRepo() {
  const { root, publicKey, fingerprint } = initSignedGitRepo();
  const policy = structuredClone(livePolicy);
  policy.debt_rules = [];
  policy.semantic_assertions = [];
  seedGovernanceFixtures(root, policy, buildFixtureRegistry(fingerprint, publicKey));

  const base = commitFixture(root, "baseline");
  const baseTree = runGit(root, ["rev-parse", `${base}^{tree}`]);
  const changeId = policy.change_id;
  const changeRel = `${policy.repository_evidence.active_changes_root}/${changeId}`;
  writeFixtureFile(root, `${changeRel}/proposal.md`, "## Capabilities\n\n### Modified Capabilities\n\n- `change-governance`: bounded sequential authorization\n");
  writeFixtureFile(root, `${changeRel}/specs/change-governance/spec.md`, "## ADDED Requirements\n");
  const proposalCommit = commitFixture(root, "proposal");
  return {
    root,
    policy,
    base,
    baseTree,
    changeId,
    changeRel,
    proposalCommit,
    proposalTree: runGit(root, ["rev-parse", `${proposalCommit}^{tree}`]),
    changeSubtree: runGit(root, ["rev-parse", `${proposalCommit}:${changeRel}`]),
    deltaObject: runGit(root, ["rev-parse", `${proposalCommit}:${changeRel}/specs/change-governance/spec.md`])
  };
}

function buildAuthJson(ctx, { id, scopePaths, status = "CURRENT", boundaryParent = null, supersession = null }) {
  const record = {
    $schema: "../../../governance/schemas/change-authorization.schema.json",
    schema: "bloodtrail.change-authorization.v1",
    id,
    change_id: ctx.changeId,
    operation: "IMPLEMENT",
    status,
    authorization_scope: `${id}-scope`,
    principal_id: "fixture-owner",
    authority_role: "PROJECT_OWNER",
    grant: ctx.policy.governance_authorities.implementation_grant,
    withheld: ["MERGE", "FOLD", "ACTIVATE", "RELEASE", "ARCHIVE"],
    authorized_base_commit: ctx.base,
    authorized_base_tree: ctx.baseTree,
    authorized_proposal_commit: ctx.proposalCommit,
    authorized_proposal_tree: ctx.proposalTree,
    authorized_change_subtree: ctx.changeSubtree,
    scope_paths: scopePaths,
    authorized_capabilities: ["change-governance"],
    authorized_delta_objects: { "change-governance": ctx.deltaObject }
  };
  if (boundaryParent) record.boundary_parent = boundaryParent;
  if (supersession !== null) record.supersession = supersession;
  return record;
}

function commitSequentialPair(ctx, {
  rootScope,
  succScope,
  interval1Files = {},
  rootStatus = "CURRENT",
  rootSigned = true,
  succSigned = true,
  overrideBoundaryParent = undefined
}) {
  const rootPath = `${ctx.changeRel}/authorizations/auth-root.json`;
  const succPath = `${ctx.changeRel}/authorizations/auth-successor.json`;
  writeJsonFixture(ctx.root, rootPath, buildAuthJson(ctx, { id: "auth-root", status: rootStatus, scopePaths: rootScope }));
  const cA = commitFixture(ctx.root, "root auth", { signed: rootSigned });
  const rootBlobSha256 = sha256Hex(resolve(ctx.root, rootPath));

  let pB = cA;
  const interval1Entries = Object.entries(interval1Files);
  if (interval1Entries.length > 0) {
    for (const [rel, body] of interval1Entries) writeFixtureFile(ctx.root, rel, body);
    pB = commitFixture(ctx.root, "interval 1 commit");
  }

  const boundaryParent = overrideBoundaryParent === undefined ? pB : overrideBoundaryParent;
  const succRecord = buildAuthJson(ctx, {
    id: "auth-successor",
    scopePaths: succScope,
    boundaryParent,
    supersession: {
      predecessor_id: "auth-root",
      predecessor_path: rootPath,
      predecessor_blob_sha256: rootBlobSha256,
      predecessor_commit: cA,
      change_id: ctx.changeId,
      operation: "IMPLEMENT"
    }
  });
  writeJsonFixture(ctx.root, succPath, succRecord);
  const cB = commitFixture(ctx.root, "successor auth", { signed: succSigned });
  return { rootPath, succPath, cA, pB, cB, rootBlobSha256 };
}

function withSignedSequentialRepo(fn) {
  const ctx = makeSignedSequentialRepo();
  try {
    fn(ctx);
  } finally {
    rmSync(ctx.root, { recursive: true, force: true });
  }
}

test("G2-2.1 change-authorization schema accepts optional closed supersession (SHA-256 blob + SHA-1 commit) and boundary_parent while keeping historical records valid", () => {
  const schema = JSON.parse(readFileSync(authSchemaPath, "utf8"));
  const successor = validBaseAuthorization({ boundary_parent: "3".repeat(40), supersession: validSupersession() });
  assert.deepEqual(validatePolicySchema(successor, schema, "successor.json", schema), []);

  const withExtra = validBaseAuthorization({ boundary_parent: "3".repeat(40), supersession: validSupersession({ extra_field: "forbidden" }) });
  assert.ok(validatePolicySchema(withExtra, schema, "extra.json", schema).some((d) => d.code === "policy-schema-additional"));

  const missingField = validSupersession();
  delete missingField.predecessor_blob_sha256;
  const incomplete = validBaseAuthorization({ boundary_parent: "3".repeat(40), supersession: missingField });
  assert.ok(validatePolicySchema(incomplete, schema, "missing.json", schema).some((d) => d.code === "policy-schema-required"));

  const shortBlobHash = validBaseAuthorization({ boundary_parent: "3".repeat(40), supersession: validSupersession({ predecessor_blob_sha256: "a".repeat(40) }) });
  assert.ok(validatePolicySchema(shortBlobHash, schema, "sha1-not-sha256.json", schema).some((d) => d.code === "policy-schema-pattern"));

  const badParent = validBaseAuthorization({ boundary_parent: "not-a-sha1", supersession: validSupersession() });
  assert.ok(validatePolicySchema(badParent, schema, "bad-parent.json", schema).some((d) => d.code === "policy-schema-pattern"));

  for (const relPath of [
    "openspec/changes/define-normative-precedence-lifecycle/authorizations/cb-018-r3-apply.json",
    "openspec/changes/define-normative-precedence-lifecycle/authorizations/cb-018-r3-resolve-debt.json"
  ]) {
    const record = JSON.parse(readFileSync(resolve(repoRoot, relPath), "utf8"));
    assert.deepEqual(validatePolicySchema(record, schema, relPath, schema), []);
  }
});

test("G2-2.2a valid sequential chain resolves unique leaf, ordered chain, and inherited capabilities", () => {
  const graph = constructAuthorizationGraph([sampleSuccessor(), sampleRoot()]);
  assert.equal(graph.roots.length, 1);
  const res = resolveEffectiveAuthority(graph, { isAncestor: () => true });
  assert.deepEqual(res.diagnostics, []);
  assert.equal(res.effective.id, "auth-successor");
  assert.deepEqual(res.effective.authorized_capabilities, ["change-governance"]);
  assert.deepEqual(res.effective.authorized_delta_objects, { "change-governance": "7".repeat(40) });
  assert.deepEqual(res.chain.map((r) => r.id), ["auth-root", "auth-successor"]);
});

test("G2-2.2b graph invariants emit spec codes for multiple leaves, missing binding, self-supersession, cycles, forks, orphans, revocation, and status mutation", () => {
  const cases = [
    [[sampleRoot({ id: "r1" }), sampleRoot({ id: "r2" })], "authorization-multiple-leaves"],
    [[sampleRoot({ id: "r1" }), sampleRoot({ id: "r2" })], "missing-supersession-binding"],
    [[sampleRoot(), sampleSuccessor({ supersession: null })], "missing-supersession-binding"],
    [[sampleRoot({ supersession: validSupersession({ predecessor_id: "auth-root" }) })], "self-supersession"],
    [[sampleRoot({ id: "r1", path: "same/path.json", supersession: validSupersession({ predecessor_id: "r2", predecessor_path: "same/path.json" }) })], "self-supersession"],
    [[
      sampleRoot({ id: "a", supersession: validSupersession({ predecessor_id: "b" }) }),
      sampleRoot({ id: "b", supersession: validSupersession({ predecessor_id: "a" }) })
    ], "cyclic-supersession"],
    [[
      sampleRoot({ id: "a", supersession: validSupersession({ predecessor_id: "c" }) }),
      sampleRoot({ id: "b", supersession: validSupersession({ predecessor_id: "a" }) }),
      sampleRoot({ id: "c", supersession: validSupersession({ predecessor_id: "b" }) })
    ], "cyclic-supersession"],
    [[sampleRoot(), sampleSuccessor({ id: "s1" }), sampleSuccessor({ id: "s2" })], "authorization-multiple-leaves"],
    [[sampleSuccessor({ supersession: validSupersession({ predecessor_id: "missing" }) })], "predecessor-binding-mismatch"],
    [[sampleRoot({ id: "dup" }), sampleRoot({ id: "dup" })], "authorization-duplicate-id"],
    [[sampleRoot({ status: "REVOKED" }), sampleSuccessor()], "authorization-lineage-revoked"],
    [[sampleRoot({ status: "SUPERSEDED" }), sampleSuccessor()], "historical-status-mutation"]
  ];
  for (const [records, expectedCode] of cases) {
    const res = resolveEffectiveAuthority(constructAuthorizationGraph(records));
    assert.equal(res.effective, null, `expected null effective for ${expectedCode}`);
    assert.ok(res.diagnostics.some((d) => d.code === expectedCode), `expected ${expectedCode}, got ${JSON.stringify(res.diagnostics)}`);
  }
  assert.ok(validateGraphInvariants(constructAuthorizationGraph([])).some((d) => d.code === "authorization-no-root"));
});

test("G2-2.2c predecessor binding checks emit spec codes for every mismatch and ancestry violation", () => {
  const root = sampleRoot();
  const map = new Map([[root.id, root]]);
  const checks = [
    [sampleSuccessor({ supersession: null }), "missing-supersession-binding", undefined],
    [sampleSuccessor({ supersession: validSupersession({ predecessor_id: "absent" }) }), "predecessor-binding-mismatch", undefined],
    [sampleSuccessor({ supersession: validSupersession({ change_id: "other-change" }) }), "predecessor-binding-mismatch", undefined],
    [sampleSuccessor({ supersession: validSupersession({ operation: "FOLD" }) }), "predecessor-binding-mismatch", undefined],
    [sampleSuccessor({ supersession: validSupersession({ predecessor_path: "wrong/path.json" }) }), "predecessor-binding-mismatch", undefined],
    [sampleSuccessor({ supersession: validSupersession({ predecessor_blob_sha256: "f".repeat(64) }) }), "predecessor-binding-mismatch", undefined],
    [sampleSuccessor({ supersession: validSupersession({ predecessor_commit: "9".repeat(40) }) }), "predecessor-binding-mismatch", undefined],
    [sampleSuccessor(), "predecessor-binding-mismatch", (a, b) => !(a === "1".repeat(40) && b === "2".repeat(40))],
    [sampleSuccessor(), "boundary-anchor-mismatch", (a, b) => !(a === "1".repeat(40) && b === "3".repeat(40))]
  ];
  for (const [succ, code, isAncestor] of checks) {
    const diags = validatePredecessorBinding(succ, map, { isAncestor });
    assert.ok(diags.some((d) => d.code === code), `expected ${code}`);
  }
});

test("G2-2.2d operation attribution, non-widening scope matcher, and discrete interval violation codes", () => {
  assert.deepEqual(GOVERNED_OPERATIONS, ["PROPOSE", "IMPLEMENT", "VERIFY", "RESOLVE_DEBT", "FOLD", "ACTIVATE", "RELEASE"]);
  assert.equal(classifyCommitOperation({ hash: "t3", changed_paths: ["openspec/governance/normative-precedence-pins/current-pre-fold-cb-018.json"] }), "RESOLVE_DEBT");
  assert.equal(classifyCommitOperation({ hash: "mixed", changed_paths: ["openspec/governance/normative-precedence-pins/pin.json", "packages/a/file.ts"] }), "IMPLEMENT");
  assert.equal(classifyCommitOperation({ hash: "impl", changed_paths: ["packages/a/file.ts"] }), "IMPLEMENT");

  // Single-level dir/* must NOT widen to match arbitrary children (Finding 7)
  assert.equal(authorizedPathMatches("packages/x/child.txt", "packages/x/*"), false);
  assert.equal(authorizedPathMatches("packages/x/child.txt", "packages/x/"), true);
  assert.equal(authorizedPathMatches("packages/x/nested/a.txt", "packages/x/**"), true);

  const root = sampleRoot({ scope_paths: ["packages/pred/"] });
  const succ = sampleSuccessor({ scope_paths: ["packages/succ/**"] });
  const cleanCommits = [
    { hash: root.introducing_commit, changed_paths: [root.path] },
    { hash: "c1", changed_paths: ["packages/pred/a.mjs"] },
    { hash: succ.introducing_commit, changed_paths: [succ.path] },
    { hash: "c2", changed_paths: ["packages/succ/b.mjs"] }
  ];
  assert.deepEqual(evaluateCommitIntervals(cleanCommits, root, succ), []);

  const retro = evaluateCommitIntervals([
    { hash: "c1", changed_paths: ["packages/succ/early.mjs"] },
    { hash: succ.introducing_commit, changed_paths: [succ.path] }
  ], root, succ);
  assert.ok(retro.some((d) => d.code === "retroactive-scope-violation" && d.path === "packages/succ/early.mjs"));

  const leak = evaluateCommitIntervals([
    { hash: succ.introducing_commit, changed_paths: [succ.path] },
    { hash: "c2", changed_paths: ["packages/pred/late.mjs"] }
  ], root, succ);
  assert.ok(leak.some((d) => d.code === "successor-scope-violation" && d.path === "packages/pred/late.mjs"));

  // Side branch Y forked from pB and merged after cB: Y is NOT an ancestor of pB -> interval 2 (Finding 2)
  const isAncestorMergedSide = (anc, desc) => anc === desc || (anc === "pB" && desc === "pB");
  assert.deepEqual(
    evaluateCommitIntervals([{ hash: "Y", changed_paths: ["packages/succ/side.mjs"] }], root, succ, { isAncestor: isAncestorMergedSide }),
    []
  );
  assert.ok(
    evaluateCommitIntervals([{ hash: "Y", changed_paths: ["packages/pred/late.mjs"] }], root, succ, { isAncestor: isAncestorMergedSide })
      .some((d) => d.code === "successor-scope-violation" && d.path === "packages/pred/late.mjs")
  );
});

test("G2-2.3a schema-backed roots without supersession enter DAG (never CURRENT-count fallback) and legacy index contradiction fires through discoverAuthorizations", () => withSignedSequentialRepo((ctx) => {
  const root1Path = `${ctx.changeRel}/authorizations/root-1.json`;
  const root2Path = `${ctx.changeRel}/authorizations/root-2.json`;
  writeJsonFixture(ctx.root, root1Path, buildAuthJson(ctx, { id: "root-1", scopePaths: ["packages/a/"] }));
  commitFixture(ctx.root, "first root auth");
  writeJsonFixture(ctx.root, root2Path, buildAuthJson(ctx, { id: "root-2", scopePaths: ["packages/b/"] }));
  commitFixture(ctx.root, "second root auth without supersession");

  const twoRoots = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
  assert.equal(twoRoots.current, null);
  assert.ok(twoRoots.diagnostics.some((d) => d.code === "authorization-multiple-leaves"));
  assert.ok(twoRoots.diagnostics.some((d) => d.code === "missing-supersession-binding"));

  // Legacy index contradiction through production discoverAuthorizations (Finding 4)
  withSignedSequentialRepo((ctx2) => {
    const legacyDoc = `${ctx2.changeRel}/legacy-apply.md`;
    writeFixtureFile(ctx2.root, legacyDoc, "# Legacy apply\n");
    const legacyCommit = commitFixture(ctx2.root, "legacy record");
    const legacyObject = runGit(ctx2.root, ["rev-parse", `${legacyCommit}:${legacyDoc}`]);
    writeJsonFixture(ctx2.root, `${ctx2.changeRel}/authorization-index.json`, {
      schema: ctx2.policy.authorization_discovery.legacy_index_schema,
      change_id: ctx2.changeId,
      records: [{
        id: "legacy-apply",
        path: legacyDoc,
        object: legacyObject,
        introducing_commit: legacyCommit,
        operation: "IMPLEMENT",
        status: "CURRENT",
        record_format: "LEGACY_MARKDOWN"
      }]
    });
    commitFixture(ctx2.root, "legacy index");
    commitSequentialPair(ctx2, { rootScope: ["packages/pred/"], succScope: ["packages/succ/"] });
    const res = discoverAuthorizations(resolve(ctx2.root, ctx2.changeRel), ctx2.root, ctx2.policy, { operation: "IMPLEMENT", baseCommit: ctx2.base });
    assert.equal(res.current, null);
    assert.ok(res.diagnostics.some((d) => d.code === "authorization-index-contradiction"));
  });
}));

test("G2-2.3b discoverAuthorizations resolves valid signed sequential chain and rejects historical tampering and status mutation", () => withSignedSequentialRepo((ctx) => {
  const { rootPath } = commitSequentialPair(ctx, {
    rootScope: [`${ctx.changeRel}/`, "packages/pred/"],
    succScope: [`${ctx.changeRel}/`, "packages/succ/"],
    interval1Files: { "packages/pred/work.txt": "interval 1\n" }
  });
  const changeDir = resolve(ctx.root, ctx.changeRel);
  const valid = discoverAuthorizations(changeDir, ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
  assert.deepEqual(valid.diagnostics, []);
  assert.equal(valid.current.id, "auth-successor");
  assert.deepEqual(valid.chain.map((r) => r.id), ["auth-root", "auth-successor"]);

  const tampered = JSON.parse(readFileSync(resolve(ctx.root, rootPath), "utf8"));
  tampered.status = "SUPERSEDED";
  writeJsonFixture(ctx.root, rootPath, tampered);
  const onDisk = discoverAuthorizations(changeDir, ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
  assert.equal(onDisk.current, null);
  assert.ok(onDisk.diagnostics.some((d) => d.code === "historical-record-tampered"));
  assert.ok(onDisk.diagnostics.some((d) => d.code === "historical-status-mutation"));

  commitFixture(ctx.root, "mutate historical status");
  const committed = discoverAuthorizations(changeDir, ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
  assert.equal(committed.current, null);
  assert.ok(committed.diagnostics.some((d) => d.code === "historical-record-tampered"));
  assert.ok(committed.diagnostics.some((d) => d.code === "historical-status-mutation"));
}));

test("G2-2.3c discoverAuthorizations rejects unsigned successor (invalid-signature) and unsigned historical predecessor (historical-signature-invalid)", () => {
  withSignedSequentialRepo((ctx) => {
    const { succPath } = commitSequentialPair(ctx, {
      rootScope: [`${ctx.changeRel}/`],
      succScope: [`${ctx.changeRel}/`],
      succSigned: false
    });
    const res = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
    assert.equal(res.current, null);
    assert.ok(res.diagnostics.some((d) => d.code === "invalid-signature" && d.path === succPath));
  });

  withSignedSequentialRepo((ctx) => {
    const { rootPath } = commitSequentialPair(ctx, {
      rootScope: [`${ctx.changeRel}/`],
      succScope: [`${ctx.changeRel}/`],
      rootStatus: "SUPERSEDED",
      rootSigned: false
    });
    const res = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
    assert.equal(res.current, null);
    assert.ok(res.diagnostics.some((d) => d.code === "historical-signature-invalid" && d.path === rootPath));
  });
});

test("G2-2.3d discoverAuthorizations exercises real git dedicated-commit and boundary_parent checks (Finding 5)", () => {
  // Multi-path introducing commit -> non-dedicated-introducing-commit
  withSignedSequentialRepo((ctx) => {
    const rootPath = `${ctx.changeRel}/authorizations/auth-root.json`;
    writeJsonFixture(ctx.root, rootPath, buildAuthJson(ctx, { id: "auth-root", scopePaths: ["packages/pred/"] }));
    writeFixtureFile(ctx.root, "packages/pred/bundled.txt", "bundled with auth\n");
    commitFixture(ctx.root, "non-dedicated auth commit");
    const res = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
    assert.equal(res.current, null);
    assert.ok(res.diagnostics.some((d) => d.code === "non-dedicated-introducing-commit" && d.path === rootPath));
  });

  // Missing boundary_parent on successor -> boundary-anchor-mismatch
  withSignedSequentialRepo((ctx) => {
    const { succPath } = commitSequentialPair(ctx, {
      rootScope: ["packages/pred/"],
      succScope: ["packages/succ/"],
      overrideBoundaryParent: null
    });
    const res = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
    assert.equal(res.current, null);
    assert.ok(res.diagnostics.some((d) => d.code === "boundary-anchor-mismatch" && d.path === succPath));
  });

  // Wrong boundary_parent commit SHA -> boundary-anchor-mismatch
  withSignedSequentialRepo((ctx) => {
    const { succPath } = commitSequentialPair(ctx, {
      rootScope: ["packages/pred/"],
      succScope: ["packages/succ/"],
      interval1Files: { "packages/pred/w.txt": "work\n" },
      overrideBoundaryParent: ctx.base
    });
    const res = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
    assert.equal(res.current, null);
    assert.ok(res.diagnostics.some((d) => d.code === "boundary-anchor-mismatch" && d.path === succPath));
  });
});

test("G2-2.3e discoverAuthorizations rejects a merge commit introducing a successor authorization", () => withSignedSequentialRepo((ctx) => {
  const rootPath = `${ctx.changeRel}/authorizations/auth-root.json`;
  const succPath = `${ctx.changeRel}/authorizations/auth-successor.json`;
  writeJsonFixture(ctx.root, rootPath, buildAuthJson(ctx, { id: "auth-root", scopePaths: ["packages/pred/"] }));
  const cA = commitFixture(ctx.root, "root auth");
  const rootBlobSha256 = sha256Hex(resolve(ctx.root, rootPath));

  runGit(ctx.root, ["checkout", "-q", "-b", "side"]);
  writeFixtureFile(ctx.root, "packages/pred/side.txt", "side\n");
  commitFixture(ctx.root, "side work");
  runGit(ctx.root, ["checkout", "-q", "main"]);
  writeFixtureFile(ctx.root, "packages/pred/main.txt", "main\n");
  const mainTip = commitFixture(ctx.root, "main work");

  runGit(ctx.root, ["merge", "--no-ff", "--no-commit", "side"]);
  writeJsonFixture(ctx.root, succPath, buildAuthJson(ctx, {
    id: "auth-successor",
    scopePaths: ["packages/succ/"],
    boundaryParent: mainTip,
    supersession: {
      predecessor_id: "auth-root",
      predecessor_path: rootPath,
      predecessor_blob_sha256: rootBlobSha256,
      predecessor_commit: cA,
      change_id: ctx.changeId,
      operation: "IMPLEMENT"
    }
  }));
  commitFixture(ctx.root, "merge introducing successor");
  const res = discoverAuthorizations(resolve(ctx.root, ctx.changeRel), ctx.root, ctx.policy, { operation: "IMPLEMENT", baseCommit: ctx.base });
  assert.equal(res.current, null);
  assert.ok(res.diagnostics.some((d) => d.code === "boundary-anchor-mismatch" && d.path === succPath));
}));

test("G2-2.4a inspectRepository grants RESOLVE_DEBT immunity by commit attribution without a path-prefix shortcut", () => withSignedSequentialRepo((ctx) => {
  const rootPath = `${ctx.changeRel}/authorizations/auth-root.json`;
  writeJsonFixture(ctx.root, rootPath, buildAuthJson(ctx, { id: "auth-root", scopePaths: ["packages/pred/"] }));
  commitFixture(ctx.root, "root auth");

  const pinRel = `${ctx.policy.repository_evidence.pin_sets_root}/debt-retire-historical.json`;
  writeJsonFixture(ctx.root, pinRel, buildPinFixture(ctx.root, ctx.policy, { id: "debt-retire-historical", status: "HISTORICAL" }));
  commitFixture(ctx.root, "resolve-debt pin commit");

  const debtImmune = inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: ctx.base });
  assert.deepEqual(debtImmune.diagnostics.filter((d) => d.code === "apply-scope-exceeded"), []);

  const mixedPinRel = `${ctx.policy.repository_evidence.pin_sets_root}/mixed-pin.json`;
  writeJsonFixture(ctx.root, mixedPinRel, buildPinFixture(ctx.root, ctx.policy, { id: "mixed-pin", status: "HISTORICAL" }));
  writeFixtureFile(ctx.root, "packages/pred/work.txt", "mixed implementation\n");
  commitFixture(ctx.root, "mixed pin and impl commit");

  const mixed = inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: ctx.base });
  assert.ok(mixed.diagnostics.some((d) => d.code === "apply-scope-exceeded" && d.path === mixedPinRel));
}));

test("G2-2.4b inspectRepository evaluates discrete intervals (C_A, P_B] and (C_B, HEAD] independently including merged side branches", () => withSignedSequentialRepo((ctx) => {
  const { pB, cB } = commitSequentialPair(ctx, {
    rootScope: ["packages/pred/"],
    succScope: ["packages/succ/"],
    interval1Files: { "packages/pred/interval1.txt": "in interval 1\n" }
  });
  writeFixtureFile(ctx.root, "packages/succ/interval2.txt", "in interval 2\n");
  commitFixture(ctx.root, "interval 2 commit");

  const scopeCodes = new Set(["apply-scope-exceeded", "retroactive-scope-violation", "successor-scope-violation"]);
  assert.deepEqual(inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: ctx.base }).diagnostics.filter((d) => scopeCodes.has(d.code)), []);
  assert.deepEqual(inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: cB }).diagnostics.filter((d) => scopeCodes.has(d.code)), []);

  // Merged side branch forked at pB (before cB) and merged after cB -> belongs to interval 2 (Finding 2)
  runGit(ctx.root, ["checkout", "-q", "-b", "side-valid", pB]);
  writeFixtureFile(ctx.root, "packages/succ/from-side.txt", "successor scope on side branch\n");
  commitFixture(ctx.root, "side branch successor-scope commit");
  runGit(ctx.root, ["checkout", "-q", "main"]);
  runGit(ctx.root, ["merge", "-q", "--no-ff", "-S", "-m", "merge valid side branch", "side-valid"]);
  assert.deepEqual(inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: ctx.base }).diagnostics.filter((d) => scopeCodes.has(d.code)), []);

  // Merged side branch forked at pB touching root-only path -> must fail with successor-scope-violation (Finding 2)
  runGit(ctx.root, ["checkout", "-q", "-b", "side-leak", pB]);
  writeFixtureFile(ctx.root, "packages/pred/leaked-on-side.txt", "root-only path on post-cB merge\n");
  commitFixture(ctx.root, "side branch predecessor-scope leak");
  runGit(ctx.root, ["checkout", "-q", "main"]);
  runGit(ctx.root, ["merge", "-q", "--no-ff", "-S", "-m", "merge leaking side branch", "side-leak"]);

  const leaked = inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: ctx.base });
  assert.ok(leaked.diagnostics.some((d) => d.code === "successor-scope-violation" && d.path === "packages/pred/leaked-on-side.txt"));
}));

test("G2-2.4c inspectRepository rejects retroactive successor scope use in interval (C_A, P_B] with retroactive-scope-violation", () => withSignedSequentialRepo((ctx) => {
  commitSequentialPair(ctx, {
    rootScope: ["packages/pred/"],
    succScope: ["packages/succ/"],
    interval1Files: { "packages/succ/retroactive.txt": "too early\n" }
  });
  const res = inspectRepository(ctx.root, ctx.policy, { stage: "candidate", baseCommit: ctx.base });
  assert.ok(res.diagnostics.some((d) => d.code === "retroactive-scope-violation" && d.path === "packages/succ/retroactive.txt"));
}));
