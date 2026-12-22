import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";

import {
  discoverAuthorizations,
  isLegacyAuthorizationRecord,
  loadTrustedAuthorityRegistry,
  loadTrustedLegacyBaseline,
  validateOwnerDecisionEntry,
} from "./authorization-discovery.mjs";
import { validatePolicySchema } from "./policy-validation.mjs";
import {
  constructAuthorizationGraph,
  resolveEffectiveAuthority,
} from "./sequential-authorization.mjs";
import {
  byCodePoint,
  diagnostic,
  extractRequirement,
  getJsonPointer,
  gitObject,
  gitObjectAt,
  gitPathsBetween,
  gitStdout,
  isAncestorCommit,
  readJson,
  walkDirectories,
} from "./shared.mjs";

const REQUIRED_WITHHELD_OPERATIONS = Object.freeze([
  "IMPLEMENT",
  "MERGE",
  "FOLD",
  "ACTIVATE",
  "RELEASE",
  "ARCHIVE",
]);

const DEBT_OBJECT_FIELDS = Object.freeze([
  "source_path",
  "source_blob",
  "capability_path",
  "capability_blob",
]);

const AUTHORIZATION_BINDING_FIELDS = Object.freeze([
  "id",
  "path",
  "object",
  "operation",
  "grant",
]);

function sameValues(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function sameDebtObjects(left, right) {
  return DEBT_OBJECT_FIELDS.every((field) => left?.[field] === right?.[field]);
}

function debtObjects(debt) {
  if (!debt) return null;
  return {
    source_path: debt.source_path,
    source_blob: debt.source_blob,
    capability_path: debt.capability_path,
    capability_blob: debt.capability_blob,
  };
}

function findAssertion(policy, assertionId) {
  return (policy.semantic_assertions ?? []).find((entry) => entry.id === assertionId);
}

function historicalDebtReference(retirement) {
  const split = retirement.retired_from?.lastIndexOf(":") ?? -1;
  if (split <= 0) return null;
  return { pinId: retirement.retired_from.slice(0, split), debtId: retirement.retired_from.slice(split + 1) };
}

function historicalDebt(retirement, selected, pinSets) {
  const reference = historicalDebtReference(retirement);
  if (!reference) return null;
  const pin = pinSets.find((entry) => entry.path !== selected.path && entry.value.id === reference.pinId);
  const debt = pin?.value.debts?.find((entry) => entry.id === reference.debtId);
  return debt ? { pin, debt } : null;
}

function resolvingDebtObjects(retirement, selected, policy) {
  const assertion = findAssertion(policy, retirement.assertion_id);
  const capability = selected.value.repository_state.capabilities
    .find((entry) => entry.id === assertion?.capability_id);
  if (!assertion || !capability) return null;
  return {
    source_path: selected.value.repository_state.source.path,
    source_blob: selected.value.repository_state.source.object,
    capability_path: capability.path,
    capability_blob: capability.object,
  };
}

function exactResolveDebtAuthorization(authorization, policy) {
  const withheld = new Set(authorization.withheld ?? []);
  return authorization.operation === "RESOLVE_DEBT"
    && authorization.grant === policy.governance_authorities.debt_resolution_grant
    && REQUIRED_WITHHELD_OPERATIONS.every((operation) => withheld.has(operation));
}

function retirementBindsAuthorization(retirement, authorization) {
  return AUTHORIZATION_BINDING_FIELDS.every((field) => retirement.authorization[field] === authorization[field]);
}

function authorizationMatches(retirement, authorization, policy) {
  if (!authorization) return false;
  return exactResolveDebtAuthorization(authorization, policy)
    && retirementBindsAuthorization(retirement, authorization);
}

function authorizationSelfReferencesPin(retirement, policy, pinSets) {
  const pinRoot = `${policy.repository_evidence.pin_sets_root.replace(/\/$/, "")}/`;
  const pinObjects = new Set(pinSets.map((entry) => entry.object).filter(Boolean));
  return retirement.authorization.path.startsWith(pinRoot)
    || pinObjects.has(retirement.authorization.object);
}

function lineageMatches(retirement, inherited) {
  if (!inherited || inherited.debt.id !== retirement.id) return false;
  const expected = [...(inherited.debt.lineage ?? []), retirement.retired_from];
  return sameValues(retirement.lineage, expected);
}

function bindingMatches(retirement, selected, policy, inherited) {
  if (!inherited) return false;
  return sameDebtObjects(retirement.prior, debtObjects(inherited.debt))
    && sameDebtObjects(retirement.resolving, resolvingDebtObjects(retirement, selected, policy));
}

export function validateDebtRetirementEvidence({
  retirement,
  selected,
  pinSets,
  policy,
  authorization,
  assertionResolved,
}) {
  const diagnostics = [];
  const subject = `${selected.path}#/retired_debts/${retirement.id}`;
  const inherited = historicalDebt(retirement, selected, pinSets);

  if (!authorizationMatches(retirement, authorization, policy)) {
    diagnostics.push(diagnostic("debt-retirement-unauthorized", subject,
      "retirement requires one exact current RESOLVE_DEBT authorization with all other authorities withheld"));
  }
  if (!bindingMatches(retirement, selected, policy, inherited)) {
    diagnostics.push(diagnostic("debt-retirement-binding-mismatch", subject,
      "prior and resolving objects must exactly bind the historical debt and current repository state"));
  }
  if (!assertionResolved || selected.value.debts?.some((debt) => debt.id === retirement.id)) {
    diagnostics.push(diagnostic("debt-retirement-unsubstantiated", subject,
      "the bound assertion must be evaluable and absent from the resolving objects"));
  }
  if (authorizationSelfReferencesPin(retirement, policy, pinSets)) {
    diagnostics.push(diagnostic("debt-retirement-self-authorized", subject,
      "a pin set cannot authorize its own debt retirement"));
  }
  if (!lineageMatches(retirement, inherited)) {
    diagnostics.push(diagnostic("baseline-conflict-not-inherited", subject,
      "retirement lineage must extend the exact historical debt lineage"));
  }
  return diagnostics;
}

function blobText(repoRoot, object) {
  if (!object) return null;
  const result = spawnSync("git", ["cat-file", "-p", object], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout : null;
}

function pinnedSourceValue(sourceText, pointer) {
  try {
    return { value: getJsonPointer(JSON.parse(sourceText), pointer) };
  } catch {
    return null;
  }
}

function requirementCitesValue(capabilityText, assertion, value) {
  const requirement = extractRequirement(capabilityText, assertion.requirement_heading);
  return requirement !== null && requirement.includes(`\`${String(value)}\``);
}

function assertionResolvedByPinnedObjects(repoRoot, policy, retirement) {
  const assertion = findAssertion(policy, retirement.assertion_id);
  if (assertion?.adapter !== "source-value-present-in-requirement") return false;
  const sourceText = blobText(repoRoot, retirement.resolving.source_blob);
  const capabilityText = blobText(repoRoot, retirement.resolving.capability_blob);
  if (sourceText === null || capabilityText === null) return false;
  const resolved = pinnedSourceValue(sourceText, assertion.source_pointer);
  return resolved !== null && requirementCitesValue(capabilityText, assertion, resolved.value);
}

function splitGitLines(output) {
  return output ? output.split("\n").filter(Boolean) : [];
}

function archivedChangeRoot(repoRoot, policy) {
  const archiveRoot = policy.repository_evidence.archive_root;
  const matches = walkDirectories(resolve(repoRoot, archiveRoot))
    .map((path) => basename(path))
    .filter((name) => name === `${name.slice(0, 11)}${policy.change_id}` && /^\d{4}-\d{2}-\d{2}-$/.test(name.slice(0, 11)));
  return matches.length === 1 ? `${archiveRoot}/${matches[0]}` : null;
}

const ARCHIVED_AUTH_FILE = /^[A-Za-z0-9._-]+\.json$/;

function archivedAuthorizationRelPath(policy, archivedRoot, activePath) {
  const authDir = policy.repository_evidence.authorization_records_directory;
  const activePrefix = `${policy.repository_evidence.active_changes_root}/${policy.change_id}/${authDir}/`;
  if (typeof activePath !== "string" || !activePath.startsWith(activePrefix)) return null;
  const fileName = activePath.slice(activePrefix.length);
  if (!ARCHIVED_AUTH_FILE.test(fileName) || fileName.includes("..")) return null;
  return `${archivedRoot}/${authDir}/${fileName}`;
}

function preArchiveIntroducingCommit(repoRoot, activePath) {
  const added = splitGitLines(gitStdout(repoRoot, ["log", "--diff-filter=A", "--format=%H", "HEAD", "--", activePath]));
  const modified = splitGitLines(gitStdout(repoRoot, ["log", "--diff-filter=MRCT", "--format=%H", "HEAD", "--", activePath]));
  if (added.length !== 1 || modified.length !== 0) return null;
  return added[0];
}

function isDedicatedSinglePathCommit(repoRoot, commit, activePath) {
  const parents = splitGitLines((gitStdout(repoRoot, ["show", "-s", "--format=%P", commit]) ?? "").replaceAll(" ", "\n"));
  if (parents.length !== 1) return false;
  const changed = gitPathsBetween(repoRoot, parents[0], commit);
  if (!Array.isArray(changed)) return false;
  return changed.length === 1 && changed[0] === activePath;
}

function preArchiveHistoryValid(repoRoot, activePath, archivedBlob) {
  const introCommit = preArchiveIntroducingCommit(repoRoot, activePath);
  if (!introCommit) return false;
  if (gitObjectAt(repoRoot, `${introCommit}^`, activePath) !== null) return false;
  if (gitObjectAt(repoRoot, introCommit, activePath) !== archivedBlob) return false;
  return isDedicatedSinglePathCommit(repoRoot, introCommit, activePath);
}

function archivedProposalBindingValid(repoRoot, policy, record) {
  if (!record.authorized_proposal_commit) return true;
  const changePath = `${policy.repository_evidence.active_changes_root}/${record.change_id}`;
  return [
    gitStdout(repoRoot, ["rev-parse", `${record.authorized_base_commit}^{tree}`]) === record.authorized_base_tree,
    gitStdout(repoRoot, ["rev-parse", `${record.authorized_proposal_commit}^{tree}`]) === record.authorized_proposal_tree,
    gitObjectAt(repoRoot, record.authorized_proposal_commit, changePath) === record.authorized_change_subtree,
    isAncestorCommit(repoRoot, record.authorized_proposal_commit, "HEAD"),
  ].every(Boolean);
}

function principalAuthorized(registry, record) {
  if (registry.diagnostics.length > 0) return false;
  const principal = registry.value?.principals?.find((entry) => entry.id === record.principal_id);
  return Boolean(principal?.roles?.includes(record.authority_role));
}

function archivedAuthorityValid({ repoRoot, policy, record, archivedPath, archivedBlob, baseCommit }) {
  const registry = loadTrustedAuthorityRegistry(repoRoot, policy, baseCommit);
  if (!principalAuthorized(registry, record)) return false;
  const legacyBaseline = loadTrustedLegacyBaseline(repoRoot, baseCommit);
  if (legacyBaseline.diagnostics.length > 0) return false;
  if (isLegacyAuthorizationRecord(repoRoot, archivedPath, archivedBlob, legacyBaseline.commit)) return true;
  return validateOwnerDecisionEntry(record.owner_decision, archivedPath).length === 0;
}

function readArchivedResolveDebtEntry(repoRoot, directory, activePrefix, name) {
  const rawBytes = readFileSync(resolve(directory, name));
  const parsed = JSON.parse(rawBytes.toString("utf8"));
  if (parsed.operation !== "RESOLVE_DEBT") return null;
  const activePath = `${activePrefix}${name}`;
  return {
    ...parsed,
    path: activePath,
    blob_sha256: createHash("sha256").update(rawBytes).digest("hex"),
    introducing_commit: preArchiveIntroducingCommit(repoRoot, activePath),
  };
}

function archivedResolveDebtRecords(repoRoot, policy, archivedRoot) {
  const authDir = policy.repository_evidence.authorization_records_directory;
  const activePrefix = `${policy.repository_evidence.active_changes_root}/${policy.change_id}/${authDir}/`;
  const directory = resolve(repoRoot, archivedRoot, authDir);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort(byCodePoint)
    .map((name) => readArchivedResolveDebtEntry(repoRoot, directory, activePrefix, name))
    .filter(Boolean);
}

function resolveArchivedDebtLeafId(repoRoot, records) {
  if (records.length === 1) return records[0].id;
  const resolved = resolveEffectiveAuthority(constructAuthorizationGraph(records), {
    isAncestor: (ancestor, descendant) => isAncestorCommit(repoRoot, ancestor, descendant),
  });
  return resolved.diagnostics.length === 0 ? resolved.effective?.id ?? null : null;
}

function archivedResolveDebtSetClean({ repoRoot, policy, archivedRoot, targetId }) {
  let records;
  try {
    records = archivedResolveDebtRecords(repoRoot, policy, archivedRoot);
  } catch {
    return false;
  }
  if (records.length === 0) return false;
  if (records.some((record) => !policy.authorization_discovery.current_statuses.includes(record.status))) return false;
  return resolveArchivedDebtLeafId(repoRoot, records) === targetId;
}

function parseArchivedRecord(repoRoot, policy, archivedPath) {
  const fullPath = resolve(repoRoot, archivedPath);
  if (!existsSync(fullPath)) return null;
  try {
    const record = readJson(fullPath);
    const schema = readJson(resolve(repoRoot, policy.authorization_discovery.record_schema));
    return validatePolicySchema(record, schema, archivedPath, schema).length === 0 ? record : null;
  } catch {
    return null;
  }
}

function archivedRecordCoreValid({ repoRoot, policy, record }) {
  if (!record) return false;
  if (record.change_id !== policy.change_id) return false;
  if (record.operation !== "RESOLVE_DEBT") return false;
  if (!policy.authorization_discovery.current_statuses.includes(record.status)) return false;
  return archivedProposalBindingValid(repoRoot, policy, record);
}

function locateArchivedDebtTarget({ repoRoot, policy, archivedRoot, retirement }) {
  if (!archivedRoot) return null;
  const activePath = retirement.authorization?.path;
  const archivedPath = archivedAuthorizationRelPath(policy, archivedRoot, activePath);
  if (!archivedPath) return null;
  const archivedBlob = gitObject(repoRoot, archivedPath);
  if (!archivedBlob || archivedBlob !== retirement.authorization?.object) return null;
  return { activePath, archivedPath, archivedBlob };
}

function verifyArchivedDebtAuthorization({ repoRoot, policy, archivedRoot, retirement, baseCommit }) {
  const target = locateArchivedDebtTarget({ repoRoot, policy, archivedRoot, retirement });
  if (!target) return null;
  const { activePath, archivedPath, archivedBlob } = target;
  if (!preArchiveHistoryValid(repoRoot, activePath, archivedBlob)) return null;
  const record = parseArchivedRecord(repoRoot, policy, archivedPath);
  const checks = [
    () => archivedRecordCoreValid({ repoRoot, policy, record }),
    () => archivedAuthorityValid({ repoRoot, policy, record, archivedPath, archivedBlob, baseCommit }),
    () => archivedResolveDebtSetClean({ repoRoot, policy, archivedRoot, targetId: record.id }),
  ];
  return checks.every((check) => check()) ? { ...record, path: activePath, object: archivedBlob } : null;
}

export function validateDebtRetirements(repoRoot, policy, { selected, pinSets }, { baseCommit = null } = {}) {
  const retirements = selected?.value.retired_debts ?? [];
  if (retirements.length === 0) return [];
  const changeDir = resolve(repoRoot, policy.repository_evidence.active_changes_root, policy.change_id);
  const activeExists = existsSync(changeDir);
  const discovered = activeExists
    ? discoverAuthorizations(changeDir, repoRoot, policy, { operation: "RESOLVE_DEBT", baseCommit })
    : null;
  const archivedRoot = activeExists ? null : archivedChangeRoot(repoRoot, policy);
  return retirements.flatMap((retirement) => validateDebtRetirementEvidence({
    retirement,
    selected,
    pinSets,
    policy,
    authorization: activeExists
      ? discovered.current
      : verifyArchivedDebtAuthorization({ repoRoot, policy, archivedRoot, retirement, baseCommit }),
    assertionResolved: assertionResolvedByPinnedObjects(repoRoot, policy, retirement),
  }));
}
