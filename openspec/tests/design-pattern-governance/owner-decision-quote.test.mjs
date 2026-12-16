/**
 * Owner-decision quote-and-link governance seam tests (change #1004 / step S2).
 *
 * Exercises the governance checkers directly on disposable Git repositories
 * without SSH key generation or cryptographic commit signing.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");

const { discoverAuthorizations, loadTrustedAuthorityRegistry } = await import(
  pathToFileURL(resolve(repoRoot, "openspec/scripts/normative-precedence/authorization-discovery.mjs")).href
);
const { inspectRepository, loadPolicy } = await import(
  pathToFileURL(resolve(repoRoot, "openspec/scripts/normative-precedence/model.mjs")).href
);
const { recomputePinEvidence } = await import(
  pathToFileURL(resolve(repoRoot, "openspec/scripts/normative-precedence/pin-sets.mjs")).href
);

const GIT_CFG = Object.freeze([
  "-c", "user.name=Owner Decision Fixture",
  "-c", "user.email=fixture@example.invalid",
  "-c", "commit.gpgsign=false",
  "-c", "maintenance.auto=false",
  "-c", "gc.auto=0",
]);

const VALID_LINK = "https://github.com/nandohdc/bloodtrail/issues/1#issuecomment-100001";
const VALID_PR_LINK = "https://github.com/nandohdc/bloodtrail/pull/2#issuecomment-100002";
const OFFLINE_NONEXISTENT_LINK = "https://github.com/nandohdc/bloodtrail/issues/999999#issuecomment-999999999";
const SESSION_ID = "00000000-0000-4000-8000-000000000001";
const OWNER_NAME = "Fernando Homem da Costa (nandohdc)";
const GOVERNANCE_RECORD_PATH = "packages/security-audit-sdk-core/verification-lifecycle.json";
const DP_POLICY_PATH = "openspec/governance/design-pattern-policy.json";
const NP_POLICY_PATH = "openspec/governance/normative-source-precedence.json";
const FIXTURE_ASSESSMENT = "openspec/tests/design-pattern-governance/support/fixture-assessment.json";
const SEED_ASSESSMENT = "openspec/changes/establish-design-pattern-governance/assessment.json";

const tempDirs = [];
after(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeFile(root, relPath, content) {
  const abs = resolve(root, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, "utf8");
}

function writeJson(root, relPath, value) {
  writeFile(root, relPath, `${JSON.stringify(value, null, 2)}\n`);
}

function readJson(root, relPath) {
  return JSON.parse(readFileSync(resolve(root, relPath), "utf8"));
}

function gitRun(root, args) {
  const res = spawnSync("git", [...GIT_CFG, ...args], { cwd: root, encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout.trim();
}

function commitAll(root, message) {
  gitRun(root, ["add", "-A"]);
  gitRun(root, ["commit", "--allow-empty", "-q", "-m", message]);
  return gitRun(root, ["rev-parse", "HEAD"]);
}

function typedDecision(quote = "Synthetic typed owner decision for fixture", link = VALID_LINK) {
  return { quote, kind: "typed", link };
}

function selectedDecision(link = VALID_PR_LINK) {
  return {
    quote: "Synthetic selected option (fixture)",
    kind: "selected",
    question: "Synthetic question",
    link,
    session: SESSION_ID,
  };
}

function offlineEnv() {
  const env = { ...process.env };
  delete env.GITHUB_TOKEN;
  delete env.GH_TOKEN;
  delete env.GITHUB_API_URL;
  return env;
}

function assertNoQuoteMatchClaim(output) {
  assert.doesNotMatch(
    output,
    /owner decision verified|quote matches|verified against (?:the )?(?:linked )?comment/i,
    `checker output must not claim the quote was matched against GitHub:\n${output}`
  );
}

function baseRegistry({ withKeys = false } = {}) {
  const principal = {
    id: "fixture-owner",
    display_name: "Fixture Owner",
    roles: ["PROJECT_OWNER"],
  };
  if (withKeys) principal.ssh_signing_keys = [];
  return {
    $schema: "./schemas/governance-authority-registry.schema.json",
    schema: "bloodtrail.governance-authority-registry.v1",
    registry_version: 1,
    bootstrap: {
      authorization_commit: "0".repeat(40),
      authorization_path: "fixture-bootstrap.md",
      authorized_proposal_commit: "0".repeat(40),
      expected_parent: "0".repeat(40),
      mechanism: "SIGNED_DIRECT_CHILD_APPLY_AUTHORIZATION",
    },
    principals: [principal],
  };
}

function createNpRepo({ withKeys = false } = {}) {
  const root = makeTempDir("bt-od-np-");
  gitRun(root, ["init", "-q", "-b", "main"]);
  const basePolicy = readJson(repoRoot, NP_POLICY_PATH);
  const dpPolicy = readJson(repoRoot, DP_POLICY_PATH);
  const contractSource = readJson(repoRoot, "contracts/security-audit/source/contract.source.json");
  const policy = structuredClone(basePolicy);
  policy.debt_rules = [];
  policy.semantic_assertions = [];

  writeJson(root, policy.contract.source_path, contractSource);
  writeJson(root, NP_POLICY_PATH, policy);
  writeJson(root, DP_POLICY_PATH, dpPolicy);
  for (const rel of [
    "openspec/governance/schemas/normative-source-precedence.schema.json",
    "openspec/governance/schemas/change-authorization.schema.json",
    "openspec/governance/schemas/governance-authority-registry.schema.json",
    "openspec/governance/schemas/normative-precedence-pin-set.schema.json",
  ]) {
    writeFile(root, rel, readFileSync(resolve(repoRoot, rel), "utf8"));
  }
  writeJson(root, policy.repository_evidence.authority_registry_path, baseRegistry({ withKeys }));
  writeFile(root, ".github/workflows/ci.yml", "name: fixture\n");
  for (const cap of policy.capabilities) {
    writeFile(root, cap.path, readFileSync(resolve(repoRoot, cap.path), "utf8"));
  }
  const pin = {
    $schema: "../schemas/normative-precedence-pin-set.schema.json",
    schema: "bloodtrail.normative-precedence.pin-set.v1",
    id: "fixture-current",
    status: "CURRENT",
    ...recomputePinEvidence(root, policy),
    lineage: ["fixture-baseline"],
    created_for: { change_id: policy.change_id, lifecycle_state: "PROPOSED", fold_executed: false },
  };
  writeJson(root, `${policy.repository_evidence.pin_sets_root}/fixture-current.json`, pin);
  const base = commitAll(root, "fixture baseline");
  return { root, policy, base };
}

function buildAuthRecord({ root, policy, base, proposal, extra = {} }) {
  const changeId = policy.change_id;
  return {
    $schema: "../../../governance/schemas/change-authorization.schema.json",
    schema: "bloodtrail.change-authorization.v1",
    id: extra.id ?? "auth-unsigned-1",
    change_id: changeId,
    operation: extra.operation ?? "IMPLEMENT",
    status: extra.status ?? "CURRENT",
    authorization_scope: `${changeId}-implementation`,
    principal_id: "fixture-owner",
    authority_role: "PROJECT_OWNER",
    grant: extra.grant ?? policy.governance_authorities.implementation_grant,
    withheld: ["FOLD", "ACTIVATE", "RELEASE", "ARCHIVE"].filter((entry) => entry !== (extra.operation ?? "IMPLEMENT")),
    authorized_base_commit: base,
    authorized_base_tree: gitRun(root, ["rev-parse", `${base}^{tree}`]),
    authorized_proposal_commit: proposal.commit,
    authorized_proposal_tree: gitRun(root, ["rev-parse", `${proposal.commit}^{tree}`]),
    authorized_change_subtree: gitRun(root, ["rev-parse", `${proposal.commit}:openspec/changes/${changeId}`]),
    scope_paths: extra.scopePaths ?? [`openspec/changes/${changeId}/specs/`],
    ...(extra.ownerDecision !== undefined ? { owner_decision: extra.ownerDecision } : {}),
    ...(extra.supersession ? { supersession: extra.supersession } : {}),
    ...(extra.boundaryParent ? { boundary_parent: extra.boundaryParent } : {}),
  };
}

function commitProposal(root, changeRel) {
  writeFile(root, `${changeRel}/proposal.md`, "## Capabilities\n\n### Modified Capabilities\n\nNone.\n");
  const commit = commitAll(root, "proposal");
  return { commit };
}

function createGovHistoryRepo(options = {}) {
  const ownerDecision = Object.hasOwn(options, "ownerDecision") ? options.ownerDecision : typedDecision();
  const legacy = options.legacy ?? false;
  const root = makeTempDir("bt-od-gh-");
  gitRun(root, ["init", "-q", "-b", "main"]);
  for (const rel of [
    "packages/security-audit-sdk-core/scripts/check-governance-history.mjs",
    "packages/security-audit-sdk-core/scripts/verification-helpers.mjs",
    "packages/security-audit-sdk-core/scripts/lifecycle-policy.mjs",
    "packages/security-audit-sdk-core/scripts/repository-path.mjs",
    DP_POLICY_PATH,
  ]) {
    writeFile(root, rel, readFileSync(resolve(repoRoot, rel), "utf8"));
  }
  writeFile(root, "packages/example/reviewed/README.md", "# Reviewed subtree\n");
  const technical = commitAll(root, "chore: technical commit");
  const reviewedTree = gitRun(root, ["rev-parse", `${technical}:packages/example/reviewed`]);
  const candidateRoot = gitRun(root, ["rev-parse", `${technical}^{tree}`]);

  const record = {
    change: "example-unsigned-change",
    policy: "Unsigned record checked by check-governance-history.mjs.",
    reviewedCommit: technical,
    reviewedContent: {
      kind: "tree",
      candidateRoot,
      entries: [{ path: "packages/example/reviewed", object: reviewedTree }],
    },
    governedCommits: [technical],
    boundCommits: [technical],
    mergeCommits: [],
    authorizations: {
      granted: ["merge-example"],
      withheld: ["package-publication"],
    },
    assuranceLimitations: ["Project-owner governance record only."],
    reviewer: legacy
      ? { name: OWNER_NAME, signedAt: "2026-12-01" }
      : { name: OWNER_NAME },
    ...(legacy ? { signed: true } : {}),
    ...(ownerDecision !== undefined ? { ownerDecision } : {}),
  };

  writeJson(root, GOVERNANCE_RECORD_PATH, { governanceRecords: [record] });
  const recordCommit = commitAll(root, "docs: record governance decision");
  if (legacy) {
    const dpPolicy = readJson(root, DP_POLICY_PATH);
    dpPolicy.owner_decision_rule = { legacy_baseline_commit: recordCommit };
    writeJson(root, DP_POLICY_PATH, dpPolicy);
    const pinCommit = commitAll(root, "chore: pin legacy baseline commit");
    gitRun(root, ["update-ref", "refs/remotes/origin/main", pinCommit]);
    return { root, technical, recordCommit, pinCommit };
  }
  return { root, technical, recordCommit };
}

function runGovHistoryChecker(root) {
  return spawnSync(process.execPath, ["scripts/check-governance-history.mjs"], {
    cwd: resolve(root, "packages/security-audit-sdk-core"),
    encoding: "utf8",
    env: offlineEnv(),
  });
}

function createDpGovRepo() {
  const root = makeTempDir("bt-od-dp-");
  for (const rel of [
    "openspec/governance",
    "openspec/scripts",
    "docs/design-pattern-governance.md",
    "CONTRIBUTING.md",
    ".github/PULL_REQUEST_TEMPLATE.md",
    ".github/workflows/ci.yml",
  ]) {
    mkdirSync(dirname(resolve(root, rel)), { recursive: true });
    cpSync(resolve(repoRoot, rel), resolve(root, rel), { recursive: true });
  }
  mkdirSync(dirname(resolve(root, SEED_ASSESSMENT)), { recursive: true });
  cpSync(resolve(repoRoot, FIXTURE_ASSESSMENT), resolve(root, SEED_ASSESSMENT));
  rmSync(resolve(root, "openspec/governance/activation-record.json"), { force: true });
  writeFile(root, "README.md", "# DP governance fixture\n");
  writeJson(root, GOVERNANCE_RECORD_PATH, { governanceRecords: [] });
  gitRun(root, ["init", "-q", "-b", "main"]);
  const baseline = commitAll(root, "chore: seed dp fixture");
  const dpPolicy = readJson(root, DP_POLICY_PATH);
  dpPolicy.grandfathering = [];
  dpPolicy.owner_decision_rule = { legacy_baseline_commit: baseline };
  writeJson(root, DP_POLICY_PATH, dpPolicy);
  const assessment = readJson(root, SEED_ASSESSMENT);
  assessment.ordering.proposal_baseline_commit = baseline;
  assessment.owned_paths = [...assessment.owned_paths, "packages/example/src/"];
  writeJson(root, SEED_ASSESSMENT, assessment);
  const ready = commitAll(root, "chore: bind fixture baseline");
  return { root, baseline: ready };
}

function runDpGovFinal(root, base = null) {
  const args = [
    resolve(root, "openspec/scripts/check-design-pattern-governance.mjs"),
    "--phase", "final",
    "--repo-root", root,
    "--json",
  ];
  if (base) args.push("--base", base);
  const res = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", env: offlineEnv() });
  let report = null;
  try {
    report = JSON.parse(res.stdout);
  } catch {
    report = null;
  }
  return {
    status: res.status,
    stdout: res.stdout,
    stderr: res.stderr,
    ids: report?.failures?.map((entry) => entry.id) ?? [],
  };
}

function createCraRepo(options = {}) {
  const ownerDecision = Object.hasOwn(options, "ownerDecision") ? options.ownerDecision : typedDecision();
  const root = makeTempDir("bt-od-cra-");
  for (const rel of [
    "contracts/security-audit/source/contract.source.json",
    "openspec/governance/schemas/contract-reuse.schema.json",
    DP_POLICY_PATH,
    "openspec/scripts/contract-reuse",
    "openspec/scripts/design-pattern-governance",
    "openspec/scripts/normative-precedence",
  ]) {
    mkdirSync(dirname(resolve(root, rel)), { recursive: true });
    cpSync(resolve(repoRoot, rel), resolve(root, rel), { recursive: true });
  }
  const change = "example-contract-change";
  const changeRoot = `openspec/changes/${change}`;
  const contractSource = readJson(root, "contracts/security-audit/source/contract.source.json");
  contractSource.metadata = { ...contractSource.metadata, schema_version: "2.1.0" };
  writeJson(root, "contracts/security-audit/source/contract.source.json", contractSource);
  writeFile(root, `${changeRoot}/proposal.md`, "## Capabilities\n\n### Modified Capabilities\n\n- `security-audit-event-contract`\n");
  writeJson(root, `${changeRoot}/assessment.json`, {
    change_id: change,
    applicability: { capabilities: ["contract-reuse-assessment"] },
    owned_paths: ["contracts/", `${changeRoot}/`],
  });
  writeJson(root, GOVERNANCE_RECORD_PATH, { governanceRecords: [] });
  writeFile(root, "README.md", "# CRA fixture\n");
  gitRun(root, ["init", "-q", "-b", "main"]);
  const baseline = commitAll(root, "chore: seed cra fixture");

  writeFile(root, "contracts/fixture-contract-change.json", "{\"fixture\":true}\n");
  writeJson(root, `${changeRoot}/contract-reuse.json`, {
    schema_version: "1.0",
    contract: "security-audit@2.1.0",
    mode: "exemption",
    scope_paths: ["contracts/security-audit/docs/"],
    rationale: "Approved bounded exemption recorded with the project owner's quoted decision.",
    governance_locator: { change },
  });
  const technical = commitAll(root, "feat: contract exemption candidate");

  const record = {
    change,
    reviewedCommit: technical,
    reviewedContent: {
      kind: "tree",
      candidateRoot: gitRun(root, ["rev-parse", `${technical}^{tree}`]),
      entries: [{ path: changeRoot, object: gitRun(root, ["rev-parse", `${technical}:${changeRoot}`]) }],
    },
    authorizations: {
      granted: [`contract-reuse-exemption:${change}`],
      withheld: ["package-publication"],
    },
    reviewer: { name: OWNER_NAME },
    ...(ownerDecision !== undefined ? { ownerDecision } : {}),
  };
  writeJson(root, GOVERNANCE_RECORD_PATH, { governanceRecords: [record] });
  commitAll(root, "docs: record unsigned CRA exemption");
  return { root, baseline, change };
}

function runCraCli(root, change, base) {
  return spawnSync(process.execPath, [
    resolve(root, "openspec/scripts/contract-reuse/check.mjs"),
    "--repo-root", root,
    "--change", change,
    "--base", base,
  ], { cwd: root, encoding: "utf8", env: offlineEnv() });
}

describe("Task 2.1 / NC-OD-001 / NC-OD-002 owner-decision shape on authorizations and governanceRecords[]", () => {
  it("accepts unsigned typed and selected owner_decision entries on operation authorizations", () => {
    for (const decision of [typedDecision(), selectedDecision()]) {
      const { root, policy, base } = createNpRepo();
      const changeRel = `openspec/changes/${policy.change_id}`;
      const proposal = commitProposal(root, changeRel);
      const authPath = `${changeRel}/authorizations/implement.json`;
      writeJson(root, authPath, buildAuthRecord({ root, policy, base, proposal, extra: { ownerDecision: decision } }));
      commitAll(root, "unsigned auth");
      const res = discoverAuthorizations(resolve(root, changeRel), root, policy, { operation: "IMPLEMENT", baseCommit: base });
      assert.ok(res.current, "unsigned authorization with valid owner_decision must be accepted");
      assert.deepEqual(res.diagnostics, []);
    }
  });

  it("NC-OD-001 / NC-OD-002 fails closed on missing, padded, unknown-kind, extra-key, missing-question, and invalid-link authorization entries", () => {
    const cases = [
      ["missing owner_decision", undefined, "owner-decision-missing"],
      ["empty quote", { quote: "", kind: "typed", link: VALID_LINK }, "owner-decision-quote-invalid"],
      ["leading whitespace quote", { quote: " hello", kind: "typed", link: VALID_LINK }, "owner-decision-quote-invalid"],
      ["trailing whitespace quote", { quote: "hello ", kind: "typed", link: VALID_LINK }, "owner-decision-quote-invalid"],
      ["unknown kind", { quote: "hello", kind: "inferred", link: VALID_LINK }, "owner-decision-shape"],
      ["unknown key", { ...typedDecision(), extra: "nope" }, "owner-decision-shape"],
      ["NC-OD-002 selected missing question", { quote: "Yes", kind: "selected", link: VALID_LINK }, "owner-decision-shape"],
      ["NC-OD-002 selected empty question", { quote: "Yes", kind: "selected", question: " ", link: VALID_LINK }, "owner-decision-shape"],
      ["NC-OD-001 commit URL", { quote: "Yes", kind: "typed", link: "https://github.com/nandohdc/bloodtrail/commit/abcdef1" }, "owner-decision-link-invalid"],
      ["NC-OD-001 file URL", { quote: "Yes", kind: "typed", link: "https://github.com/nandohdc/bloodtrail/blob/main/PLAN.md" }, "owner-decision-link-invalid"],
      ["NC-OD-001 branch URL", { quote: "Yes", kind: "typed", link: "https://github.com/nandohdc/bloodtrail/tree/main" }, "owner-decision-link-invalid"],
      ["NC-OD-001 foreign host", { quote: "Yes", kind: "typed", link: "https://evil.example/nandohdc/bloodtrail/issues/1#issuecomment-1" }, "owner-decision-link-invalid"],
      ["NC-OD-001 foreign repo", { quote: "Yes", kind: "typed", link: "https://github.com/other/repo/issues/1#issuecomment-1" }, "owner-decision-link-invalid"],
      ["NC-OD-001 issue without comment anchor", { quote: "Yes", kind: "typed", link: "https://github.com/nandohdc/bloodtrail/issues/1004" }, "owner-decision-link-invalid"],
    ];
    for (const [label, decision, expectedCode] of cases) {
      const { root, policy, base } = createNpRepo();
      const changeRel = `openspec/changes/${policy.change_id}`;
      const proposal = commitProposal(root, changeRel);
      const authPath = `${changeRel}/authorizations/implement.json`;
      writeJson(root, authPath, buildAuthRecord({ root, policy, base, proposal, extra: { ownerDecision: decision } }));
      commitAll(root, `auth case: ${label}`);
      const res = discoverAuthorizations(resolve(root, changeRel), root, policy, { operation: "IMPLEMENT", baseCommit: base });
      assert.equal(res.current, null, `${label} must fail closed`);
      assert.ok(res.diagnostics.some((d) => d.code === expectedCode && d.path === authPath),
        `${label}: expected ${expectedCode}, got ${JSON.stringify(res.diagnostics)}`);
      const joined = res.diagnostics.map((d) => d.message).join("\n");
      assert.doesNotMatch(joined, /evil\.example|other\/repo/);
    }
  });

  it("validates the same ownerDecision shape rules in check-governance-history.mjs", () => {
    for (const decision of [typedDecision(), selectedDecision()]) {
      const { root } = createGovHistoryRepo({ ownerDecision: decision });
      const res = runGovHistoryChecker(root);
      assert.equal(res.status, 0, res.stderr);
    }
    const invalidCases = [
      [undefined, "owner-decision-missing"],
      [{ quote: " padded ", kind: "typed", link: VALID_LINK }, "owner-decision-quote-invalid"],
      [{ quote: "Yes", kind: "selected", link: VALID_LINK }, "owner-decision-shape"],
      [{ quote: "Yes", kind: "typed", link: "https://github.com/nandohdc/bloodtrail/issues/1004" }, "owner-decision-link-invalid"],
    ];
    for (const [decision, expectedId] of invalidCases) {
      const { root } = createGovHistoryRepo({ ownerDecision: decision });
      const res = runGovHistoryChecker(root);
      assert.notEqual(res.status, 0);
      assert.match(res.stderr, new RegExp(`\\[${expectedId}\\]`), `expected ${expectedId}, got ${res.stderr}`);
    }
  });
});

describe("Task 2.2 no signature and unsigned registry bootstrap (D5)", () => {
  it("accepts unsigned successor and historical predecessor chain without ssh-keygen", () => {
    const { root, policy, base } = createNpRepo();
    const changeRel = `openspec/changes/${policy.change_id}`;
    const proposal = commitProposal(root, changeRel);
    const predPath = `${changeRel}/authorizations/pred.json`;
    const succPath = `${changeRel}/authorizations/succ.json`;
    writeJson(root, predPath, buildAuthRecord({ root, policy, base, proposal, extra: {
      id: "auth-pred",
      scopePaths: ["openspec/governance/"],
      ownerDecision: typedDecision("Synthetic typed decision for predecessor"),
    } }));
    const cA = commitAll(root, "unsigned predecessor");
    const predBytes = readFileSync(resolve(root, predPath));
    const predSha = createHash("sha256").update(predBytes).digest("hex");
    writeJson(root, succPath, buildAuthRecord({ root, policy, base, proposal, extra: {
      id: "auth-succ",
      scopePaths: ["openspec/scripts/"],
      boundaryParent: cA,
      ownerDecision: selectedDecision(),
      supersession: {
        predecessor_id: "auth-pred",
        predecessor_path: predPath,
        predecessor_blob_sha256: predSha,
        predecessor_commit: cA,
        change_id: policy.change_id,
        operation: "IMPLEMENT",
      },
    } }));
    commitAll(root, "unsigned successor");
    const res = discoverAuthorizations(resolve(root, changeRel), root, policy, { operation: "IMPLEMENT", baseCommit: base });
    assert.equal(res.current?.id, "auth-succ");
    assert.deepEqual(res.diagnostics, []);
  });

  it("accepts an unsigned registry bootstrap commit without ssh_signing_keys on the owner principal", () => {
    const root = makeTempDir("bt-od-boot-");
    gitRun(root, ["init", "-q", "-b", "main"]);
    const basePolicy = readJson(repoRoot, NP_POLICY_PATH);
    const schemaRel = "openspec/governance/schemas/governance-authority-registry.schema.json";
    writeFile(root, schemaRel, readFileSync(resolve(repoRoot, schemaRel), "utf8"));
    const proposalPath = "openspec/changes/define-normative-precedence-lifecycle/proposal.md";
    writeFile(root, proposalPath, "# Proposal\n");
    const proposalCommit = commitAll(root, "bootstrap proposal");

    const bootstrapPath = "openspec/changes/define-normative-precedence-lifecycle/revision-3-apply-authorization.md";
    writeFile(root, bootstrapPath, [
      "# Apply Authorization",
      `AUTHORIZED_PROPOSAL_COMMIT=${proposalCommit}`,
      "AUTHORIZATION_SCOPE=CB-001-REVISION-3-IMPLEMENTATION",
    ].join("\n"));
    const authCommit = commitAll(root, "unsigned bootstrap record");

    writeJson(root, basePolicy.repository_evidence.authority_registry_path, {
      $schema: "./schemas/governance-authority-registry.schema.json",
      schema: "bloodtrail.governance-authority-registry.v1",
      registry_version: 1,
      bootstrap: {
        authorization_commit: authCommit,
        authorization_path: bootstrapPath,
        authorized_proposal_commit: proposalCommit,
        expected_parent: proposalCommit,
        mechanism: "SIGNED_DIRECT_CHILD_APPLY_AUTHORIZATION",
      },
      principals: [{
        id: "nandohdc",
        display_name: "Fernando Homem da Costa",
        roles: ["PROJECT_OWNER"],
      }],
    });
    commitAll(root, "unsigned registry");
    const registry = loadTrustedAuthorityRegistry(root, basePolicy, null);
    assert.deepEqual(registry.diagnostics, []);
  });

  it("retains principal-and-role check on SIGNED_MARKDOWN_BOOTSTRAP and fails closed if non-legacy", () => {
    const { root, policy, base } = createNpRepo();
    const changeRel = `openspec/changes/${policy.change_id}`;
    const bootPath = `${changeRel}/bootstrap-auth.md`;
    writeFile(root, bootPath, "# Bootstrap Authorization\n");
    const intro = commitAll(root, "add markdown bootstrap authorization");
    const indexRel = `${changeRel}/${policy.repository_evidence.authorization_index_file}`;
    writeJson(root, indexRel, {
      change_id: policy.change_id,
      records: [{
        id: "md-unregistered",
        path: bootPath,
        object: gitRun(root, ["rev-parse", `${intro}:${bootPath}`]),
        introducing_commit: intro,
        operation: "IMPLEMENT",
        status: "CURRENT",
        record_format: "SIGNED_MARKDOWN_BOOTSTRAP",
        principal_id: "unknown-principal",
        authority_role: "PROJECT_OWNER",
      }],
    });
    commitAll(root, "index unregistered markdown bootstrap");
    const badPrincipal = discoverAuthorizations(resolve(root, changeRel), root, policy, { operation: "IMPLEMENT", baseCommit: base });
    assert.equal(badPrincipal.current, null);
    assert.ok(badPrincipal.diagnostics.some((d) => d.code === "authorization-authority-invalid" && d.path === bootPath));

    writeJson(root, indexRel, {
      change_id: policy.change_id,
      records: [{
        id: "md-non-legacy",
        path: bootPath,
        object: gitRun(root, ["rev-parse", `${intro}:${bootPath}`]),
        introducing_commit: intro,
        operation: "IMPLEMENT",
        status: "CURRENT",
        record_format: "SIGNED_MARKDOWN_BOOTSTRAP",
        principal_id: "fixture-owner",
        authority_role: "PROJECT_OWNER",
      }],
    });
    commitAll(root, "index non-legacy owner markdown bootstrap");
    const nonLegacy = discoverAuthorizations(resolve(root, changeRel), root, policy, { operation: "IMPLEMENT", baseCommit: base });
    assert.equal(nonLegacy.current, null);
    assert.ok(nonLegacy.diagnostics.some((d) => d.code === "owner-decision-missing" && d.path === bootPath));
  });
});

describe("Task 2.3 / NC-OD-003 legacy baseline and copy-to-new-path rejection (D4)", () => {
  function setupLegacyAuthRepo({ copyToNewPath = false, relocateToArchive = false, mutateByte = false } = {}) {
    const { root, policy } = createNpRepo();
    const changeRel = `openspec/changes/${policy.change_id}`;
    const proposal = commitProposal(root, changeRel);
    const legacyPath = `${changeRel}/authorizations/legacy.json`;
    const authObj = buildAuthRecord({ root, policy, base: proposal.commit, proposal, extra: { id: "auth-legacy" } });
    writeJson(root, legacyPath, authObj);
    const legacyCommit = commitAll(root, "legacy baseline auth commit");
    const dpPolicy = readJson(root, DP_POLICY_PATH);
    dpPolicy.owner_decision_rule = { legacy_baseline_commit: legacyCommit };
    writeJson(root, DP_POLICY_PATH, dpPolicy);
    const baselineCommit = commitAll(root, "pin legacy baseline on protected base");

    let targetPath = legacyPath;
    if (relocateToArchive) {
      const archiveChangeRel = `openspec/changes/archive/2026-12-15-${policy.change_id}`;
      targetPath = `${archiveChangeRel}/authorizations/legacy.json`;
      writeJson(root, targetPath, authObj);
      writeFile(root, `${archiveChangeRel}/proposal.md`, readFileSync(resolve(root, `${changeRel}/proposal.md`), "utf8"));
      rmSync(resolve(root, changeRel), { recursive: true, force: true });
      commitAll(root, "relocate legacy auth to archive");
      return {
        root,
        policy,
        baselineCommit,
        inspectDir: resolve(root, archiveChangeRel),
        targetPath,
      };
    }
    if (copyToNewPath) {
      targetPath = `${changeRel}/authorizations/copied-legacy.json`;
      writeJson(root, targetPath, authObj);
      rmSync(resolve(root, legacyPath), { force: true });
      commitAll(root, "copy legacy auth bytes to a new path");
    } else if (mutateByte) {
      writeJson(root, legacyPath, { ...authObj, scope_paths: [`openspec/changes/${policy.change_id}/`] });
      commitAll(root, "edit one field on legacy auth");
    }
    return { root, policy, baselineCommit, inspectDir: resolve(root, changeRel), targetPath };
  }

  it("accepts unchanged legacy and archived byte-identical authorizations without owner_decision", () => {
    const unchanged = setupLegacyAuthRepo();
    const res1 = discoverAuthorizations(unchanged.inspectDir, unchanged.root, unchanged.policy, {
      operation: "IMPLEMENT",
      baseCommit: unchanged.baselineCommit,
    });
    assert.equal(res1.current?.id, "auth-legacy");
    assert.deepEqual(res1.diagnostics, []);

    const relocated = setupLegacyAuthRepo({ relocateToArchive: true });
    const res2 = discoverAuthorizations(relocated.inspectDir, relocated.root, relocated.policy, {
      operation: "IMPLEMENT",
      baseCommit: relocated.baselineCommit,
    });
    assert.ok(res2.records.length > 0);
    assert.ok(
      res2.diagnostics.every((d) => !d.code.startsWith("owner-decision-") && !d.code.includes("signature")),
      `unexpected owner-decision/signature diagnostic on archived legacy record: ${JSON.stringify(res2.diagnostics)}`
    );
  });

  it("NC-OD-003 rejects copied legacy bytes at a new path, edited legacy record, and signed:true without owner_decision", () => {
    const copied = setupLegacyAuthRepo({ copyToNewPath: true });
    const resCopy = discoverAuthorizations(copied.inspectDir, copied.root, copied.policy, {
      operation: "IMPLEMENT",
      baseCommit: copied.baselineCommit,
    });
    assert.equal(resCopy.current, null);
    assert.ok(resCopy.diagnostics.some((d) => d.code === "owner-decision-missing" && d.path === copied.targetPath),
      `copied legacy bytes at new path must fail owner-decision-missing, got ${JSON.stringify(resCopy.diagnostics)}`);

    const edited = setupLegacyAuthRepo({ mutateByte: true });
    const resEdit = discoverAuthorizations(edited.inspectDir, edited.root, edited.policy, {
      operation: "IMPLEMENT",
      baseCommit: edited.baselineCommit,
    });
    assert.equal(resEdit.current, null);
    assert.ok(resEdit.diagnostics.some((d) => d.code === "owner-decision-missing" && d.path === edited.targetPath));

    const { root: newSignedRoot, policy: newPolicy, base: newBase } = createNpRepo();
    const changeRel = `openspec/changes/${newPolicy.change_id}`;
    const proposal = commitProposal(newSignedRoot, changeRel);
    const newAuthPath = `${changeRel}/authorizations/new-signed-claim.json`;
    const authPayload = buildAuthRecord({ root: newSignedRoot, policy: newPolicy, base: newBase, proposal, extra: { id: "auth-new-signed" } });
    writeJson(newSignedRoot, newAuthPath, authPayload);
    commitAll(newSignedRoot, "new authorization absent from legacy baseline");
    const resNewAuth = discoverAuthorizations(resolve(newSignedRoot, changeRel), newSignedRoot, newPolicy, {
      operation: "IMPLEMENT",
      baseCommit: newBase,
    });
    assert.equal(resNewAuth.current, null);
    assert.ok(resNewAuth.diagnostics.some((d) => d.code === "owner-decision-missing" && d.path === newAuthPath));

    const { root: ghNewSignedRoot } = createGovHistoryRepo({ ownerDecision: undefined, legacy: true });
    const newManifest = readJson(ghNewSignedRoot, GOVERNANCE_RECORD_PATH);
    newManifest.governanceRecords[0].change = "brand-new-signed-claim";
    writeJson(ghNewSignedRoot, GOVERNANCE_RECORD_PATH, newManifest);
    commitAll(ghNewSignedRoot, "new signed:true governance record without ownerDecision");
    const resNewGh = runGovHistoryChecker(ghNewSignedRoot);
    assert.notEqual(resNewGh.status, 0);
    assert.match(resNewGh.stderr, /\[owner-decision-missing\]/);

    const { root: ghRoot } = createGovHistoryRepo({ ownerDecision: undefined, legacy: true });
    assert.equal(runGovHistoryChecker(ghRoot).status, 0);
    const manifest = readJson(ghRoot, GOVERNANCE_RECORD_PATH);
    manifest.governanceRecords[0].policy = "Edited one byte of legacy governance record.";
    writeJson(ghRoot, GOVERNANCE_RECORD_PATH, manifest);
    commitAll(ghRoot, "edit legacy governance record");
    const resGh = runGovHistoryChecker(ghRoot);
    assert.notEqual(resGh.status, 0);
    assert.match(resGh.stderr, /\[owner-decision-missing\]/);
  });
});

describe("Task 2.4 / NC-OD-004 review freshness keys on unsigned ownerDecision records (D3)", () => {
  function seedUnsignedFreshnessRecord(root, technical) {
    const reviewedPaths = [
      "openspec/changes/establish-design-pattern-governance",
      "openspec/governance",
      "openspec/scripts",
    ];
    const entries = reviewedPaths.map((path) => ({
      path,
      object: gitRun(root, ["rev-parse", `${technical}:${path}`]),
    }));
    writeJson(root, GOVERNANCE_RECORD_PATH, {
      governanceRecords: [{
        change: "establish-design-pattern-governance",
        policy: "Unsigned freshness binding.",
        reviewedCommit: technical,
        reviewedContent: {
          kind: "tree",
          candidateRoot: gitRun(root, ["rev-parse", `${technical}^{tree}`]),
          entries,
        },
        governedCommits: [technical],
        boundCommits: [technical],
        mergeCommits: [],
        authorizations: { granted: ["fixture-review"], withheld: ["package-publication"] },
        assuranceLimitations: ["Fixture record; not assurance."],
        reviewer: { name: OWNER_NAME },
        ownerDecision: selectedDecision(),
      }],
    });
    commitAll(root, "docs: unsigned quoted governance record");
  }

  it("NC-OD-004 accepts a record-only commit after an unsigned record and fails signed-review-stale on a normative commit", () => {
    const { root } = createDpGovRepo();
    const technical = gitRun(root, ["rev-parse", "HEAD"]);
    seedUnsignedFreshnessRecord(root, technical);
    writeFile(root, "openspec/governance/records/note.json", "{}\n");
    commitAll(root, "docs: record-only commit");
    const clean = runDpGovFinal(root);
    assert.equal(clean.status, 0, `${clean.stdout}\n${clean.stderr}`);

    writeFile(root, "packages/example/src/feature.mjs", "export const feature = 1;\n");
    commitAll(root, "feat: normative commit after unsigned record");
    const stale = runDpGovFinal(root);
    assert.notEqual(stale.status, 0);
    assert.ok(stale.ids.includes("signed-review-stale"), `expected signed-review-stale, got ${JSON.stringify(stale.ids)}`);
  });
});

describe("Task 2.5 / NC-OD-005..008 declared checks (D1, D3, D4, D5)", () => {
  it("NC-OD-005 governance-history accepts unsigned record with reviewer.name and ownerDecision", () => {
    const { root } = createGovHistoryRepo({ ownerDecision: typedDecision() });
    const res = runGovHistoryChecker(root);
    assert.equal(res.status, 0, `${res.stdout}\n${res.stderr}`);
    assertNoQuoteMatchClaim(`${res.stdout}\n${res.stderr}`);

    const missing = createGovHistoryRepo({ ownerDecision: undefined });
    const missRes = runGovHistoryChecker(missing.root);
    assert.notEqual(missRes.status, 0);
    assert.match(missRes.stderr, /\[owner-decision-missing\]/);
  });

  it("NC-OD-006 path-widening accepts unsigned ownerDecision carrier and rejects missing ownerDecision", () => {
    const { root, baseline } = createDpGovRepo();
    const policy = readJson(root, DP_POLICY_PATH);
    const docs = policy.path_classes.find((entry) => entry.class === "documentation_only");
    docs.patterns = [...docs.patterns, "NEVER-MATCHED.txt"];
    writeJson(root, DP_POLICY_PATH, policy);
    const technical = commitAll(root, "feat: add unmatched doc pattern");

    const entries = ["openspec/changes/establish-design-pattern-governance", "openspec/governance", "openspec/scripts"].map((path) => ({
      path,
      object: gitRun(root, ["rev-parse", `${technical}:${path}`]),
    }));
    const baseRecord = {
      change: "establish-design-pattern-governance",
      reviewedCommit: technical,
      reviewedContent: {
        kind: "tree",
        candidateRoot: gitRun(root, ["rev-parse", `${technical}^{tree}`]),
        entries,
      },
      reviewer: { name: OWNER_NAME },
      pathClassWideningAcknowledgement: {
        acknowledged: true,
        baselineCommit: baseline,
        reason: "Reviewer verified benign unmatched pattern widening with quoted owner decision.",
        paths: ["pattern:NEVER-MATCHED.txt"],
      },
    };

    writeJson(root, GOVERNANCE_RECORD_PATH, { governanceRecords: [{ ...baseRecord, ownerDecision: selectedDecision() }] });
    commitAll(root, "docs: unsigned path-widening acknowledgement");
    const passRes = runDpGovFinal(root, baseline);
    assert.equal(passRes.status, 0, `${passRes.stdout}\n${passRes.stderr}`);

    writeJson(root, GOVERNANCE_RECORD_PATH, { governanceRecords: [baseRecord] });
    commitAll(root, "docs: widening ack without ownerDecision");
    const failRes = runDpGovFinal(root, baseline);
    assert.notEqual(failRes.status, 0);
    assert.ok(failRes.ids.includes("path-class-widening-acknowledgement-invalid"),
      `expected path-class-widening-acknowledgement-invalid, got ${JSON.stringify(failRes.ids)}`);
  });

  it("NC-OD-007 contract-reuse exemption accepts unsigned ownerDecision and rejects missing or malformed", () => {
    const good = createCraRepo({ ownerDecision: selectedDecision() });
    const passRes = runCraCli(good.root, good.change, good.baseline);
    assert.equal(passRes.status, 0, `${passRes.stdout}\n${passRes.stderr}`);
    assert.match(passRes.stdout, /approved exemption/);
    assertNoQuoteMatchClaim(`${passRes.stdout}\n${passRes.stderr}`);

    for (const bad of [undefined, { quote: "padded ", kind: "typed", link: VALID_LINK }]) {
      const badRepo = createCraRepo({ ownerDecision: bad });
      const failRes = runCraCli(badRepo.root, badRepo.change, badRepo.baseline);
      assert.notEqual(failRes.status, 0);
      assert.match(failRes.stderr, /cra-exemption-unauthorized/);
    }
  });

  it("NC-OD-008 normative-precedence review binding accepts unsigned owner_decision and rejects missing", () => {
    function buildReviewRepo(extraBinding) {
      const { root, policy, base } = createNpRepo();
      const changeRel = `openspec/changes/${policy.change_id}`;
      const proposal = commitProposal(root, changeRel);
      const authPath = `${changeRel}/authorizations/implement.json`;
      writeJson(root, authPath, buildAuthRecord({ root, policy, base, proposal, extra: {
        scopePaths: [`${changeRel}/**`],
        ownerDecision: typedDecision("Synthetic typed review decision"),
      } }));
      commitAll(root, "unsigned apply auth");
      const edges = [
        ["PROPOSED", "VALIDATED"],
        ["VALIDATED", "APPLY_AUTHORIZED"],
        ["APPLY_AUTHORIZED", "IMPLEMENTED"],
        ["IMPLEMENTED", "VERIFIED"],
      ].map(([from, to]) => ({ from, to, evidence_paths: [policy.contract.source_path] }));
      writeJson(root, `${changeRel}/lifecycle-evidence.json`, {
        change_id: policy.change_id,
        change_record: { current_state: "VERIFIED", transitions: edges },
        contract_candidate: { applicability: "NOT_APPLICABLE", reason: "fixture modifies no contract source" },
      });
      const technical = commitAll(root, "technical candidate");
      const governedPaths = gitRun(root, ["diff", "--name-only", `${base}...${technical}`]).split("\n").filter(Boolean);
      const governedPathObjects = Object.fromEntries(
        governedPaths.map((path) => [path, gitRun(root, ["rev-parse", `${technical}:${path}`])])
      );
      const reviewRecord = {
        schema: "bloodtrail.normative-precedence.review",
        change_id: policy.change_id,
        base_commit: base,
        technical_commit: technical,
        tree: gitRun(root, ["rev-parse", `${technical}^{tree}`]),
        governed_path_objects: governedPathObjects,
        contract_version: "2.1.0",
        decision_scope: [policy.change_id],
        reviewer_identity: policy.governance_authorities.review_authority_identity,
        reviewer_authority: policy.governance_authorities.review_authority_role,
        authorization_granted: [policy.governance_authorities.merge_grant],
        authorization_withheld: ["release"],
        decision_timestamp: "2026-12-15T00:00:00Z",
        ...extraBinding,
      };
      writeJson(root, policy.repository_evidence.review_record_path, reviewRecord);
      commitAll(root, "unsigned review binding");
      return { root, policy, base };
    }

    const okRepo = buildReviewRepo({ owner_decision: typedDecision("Synthetic typed review decision", OFFLINE_NONEXISTENT_LINK) });
    const passRes = inspectRepository(okRepo.root, okRepo.policy, { stage: "merge", baseCommit: okRepo.base });
    assert.deepEqual(passRes.diagnostics, []);

    const missingRepo = buildReviewRepo({});
    const missRes = inspectRepository(missingRepo.root, missingRepo.policy, { stage: "merge", baseCommit: missingRepo.base });
    assert.ok(missRes.diagnostics.some((d) => d.code === "owner-decision-missing"),
      `expected owner-decision-missing, got ${JSON.stringify(missRes.diagnostics)}`);
  });
});

describe("Task 2.7 offline non-existent comment URL and non-proof wording (D2)", () => {
  it("passes offline with no GitHub token on a non-existent issue comment URL and does not claim quote verification", () => {
    const { root, policy, base } = createNpRepo();
    const changeRel = `openspec/changes/${policy.change_id}`;
    const proposal = commitProposal(root, changeRel);
    const authPath = `${changeRel}/authorizations/implement.json`;
    writeJson(root, authPath, buildAuthRecord({ root, policy, base, proposal, extra: {
      ownerDecision: typedDecision("offline-only quote", OFFLINE_NONEXISTENT_LINK),
    } }));
    commitAll(root, "offline auth commit");

    const cliRes = spawnSync(process.execPath, [
      resolve(repoRoot, "openspec/scripts/check-normative-precedence.mjs"),
      "--repo", root,
      "--stage", "candidate",
      "--base", base,
    ], { cwd: root, encoding: "utf8", env: offlineEnv() });
    assert.equal(cliRes.status, 0, `${cliRes.stdout}\n${cliRes.stderr}`);
    assertNoQuoteMatchClaim(`${cliRes.stdout}\n${cliRes.stderr}`);

    const gh = createGovHistoryRepo({ ownerDecision: typedDecision("offline-only quote", OFFLINE_NONEXISTENT_LINK) });
    const ghRes = runGovHistoryChecker(gh.root);
    assert.equal(ghRes.status, 0, `${ghRes.stdout}\n${ghRes.stderr}`);
    assertNoQuoteMatchClaim(`${ghRes.stdout}\n${ghRes.stderr}`);
  });
});

describe("NC-OD-009 protected-base legacy pin prevents self-exemption", () => {
  it("NC-OD-009 rejects re-pinning legacy_baseline_commit to a candidate commit across all checkers", () => {
    const { root, policy } = createNpRepo();
    const changeRel = `openspec/changes/${policy.change_id}`;
    const proposal = commitProposal(root, changeRel);
    const legitPath = `${changeRel}/authorizations/base-legacy.json`;
    writeJson(root, legitPath, buildAuthRecord({ root, policy, base: proposal.commit, proposal, extra: { id: "auth-base" } }));
    const legitCommit = commitAll(root, "baseline auth");
    const dpPolicy = readJson(root, DP_POLICY_PATH);
    dpPolicy.owner_decision_rule = { legacy_baseline_commit: legitCommit };
    writeJson(root, DP_POLICY_PATH, dpPolicy);
    const protectedBase = commitAll(root, "pin baseline on main");

    const forgedPath = `${changeRel}/authorizations/forged.json`;
    writeJson(root, forgedPath, buildAuthRecord({ root, policy, base: proposal.commit, proposal, extra: { id: "auth-forged" } }));
    const forgedCommit = commitAll(root, "add unquoted authorization");
    dpPolicy.owner_decision_rule = { legacy_baseline_commit: forgedCommit };
    writeJson(root, DP_POLICY_PATH, dpPolicy);
    commitAll(root, "attempt to repin legacy_baseline_commit to candidate commit");

    const authRes = discoverAuthorizations(resolve(root, changeRel), root, policy, {
      operation: "IMPLEMENT",
      baseCommit: protectedBase,
    });
    assert.equal(authRes.current, null);
    assert.ok(authRes.diagnostics.some((d) => d.code === "legacy-baseline-tampered"));
    assert.ok(authRes.diagnostics.some((d) => d.code === "owner-decision-missing" && d.path === forgedPath));

    const gh = createGovHistoryRepo({ ownerDecision: undefined, legacy: true });
    gitRun(gh.root, ["update-ref", "-d", "refs/remotes/origin/main"]);
    const manifest = readJson(gh.root, GOVERNANCE_RECORD_PATH);
    manifest.governanceRecords.push({ ...manifest.governanceRecords[0], change: "forged-candidate-record" });
    writeJson(gh.root, GOVERNANCE_RECORD_PATH, manifest);
    const commitA = commitAll(gh.root, "commit A adds unquoted record");
    assert.notEqual(runGovHistoryChecker(gh.root).status, 0);

    const ghPolicy = readJson(gh.root, DP_POLICY_PATH);
    ghPolicy.owner_decision_rule = { legacy_baseline_commit: commitA };
    writeJson(gh.root, DP_POLICY_PATH, ghPolicy);
    commitAll(gh.root, "commit B attempts to repin legacy_baseline_commit to commit A");
    const repinGhRes = runGovHistoryChecker(gh.root);
    assert.notEqual(repinGhRes.status, 0);
    assert.match(repinGhRes.stderr, /\[legacy-baseline-tampered\]/);
    assert.match(repinGhRes.stderr, /\[owner-decision-missing\]/);

    const cra = createCraRepo({ ownerDecision: undefined });
    const craPolicy = readJson(cra.root, DP_POLICY_PATH);
    const signedHead = gitRun(cra.root, ["rev-parse", "HEAD"]);
    craPolicy.owner_decision_rule = { legacy_baseline_commit: signedHead };
    writeJson(cra.root, DP_POLICY_PATH, craPolicy);
    commitAll(cra.root, "attempt CRA exemption repin to candidate commit");
    const craRepinRes = runCraCli(cra.root, cra.change, cra.baseline);
    assert.notEqual(craRepinRes.status, 0);
    assert.match(craRepinRes.stderr, /cra-exemption-unauthorized/);
  });
});
