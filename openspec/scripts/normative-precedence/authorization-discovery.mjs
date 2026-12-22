import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";

import {
  byCodePoint,
  diagnostic,
  gitObject,
  gitObjectAt,
  gitPathsBetween,
  gitStdout,
  introducingCommit,
  isAncestorCommit,
  readJson,
} from "./shared.mjs";
import { validatePolicySchema } from "./policy-validation.mjs";
import {
  constructAuthorizationGraph,
  resolveEffectiveAuthority
} from "./sequential-authorization.mjs";

const LEGACY_RECORD_FORMATS = Object.freeze(["LEGACY_MARKDOWN", "SIGNED_MARKDOWN_BOOTSTRAP"]);
const AUTHORIZED_RECORD_FORMATS = Object.freeze(["SIGNED_MARKDOWN_BOOTSTRAP", "SCHEMA_JSON"]);
const OWNER_DECISION_KEYS = Object.freeze(["quote", "kind", "link", "question", "session"]);
const OWNER_DECISION_KINDS = Object.freeze(["typed", "selected"]);
const OWNER_DECISION_LINK = /^https:\/\/github\.com\/nandohdc\/bloodtrail\/(issues|pull)\/[1-9][0-9]*#issuecomment-[1-9][0-9]*$/;
const OBJECT_ID_HEX = /^[0-9a-f]{40}$/;
const ARCHIVED_CHANGE_FILE_PATH = /^openspec\/changes\/archive\/\d{4}-\d{2}-\d{2}-([^/]+)\/(.+)$/;
const DESIGN_PATTERN_POLICY_PATH = "openspec/governance/design-pattern-policy.json";

function isPlainObject(value) {
  if (value === null || typeof value !== "object") return false;
  return !Array.isArray(value);
}

function isNonEmptyTrimmedString(value) {
  if (typeof value !== "string") return false;
  if (value.length === 0) return false;
  return value.trim() === value;
}

function unknownOwnerDecisionKey(entry) {
  return Object.keys(entry).find((key) => !OWNER_DECISION_KEYS.includes(key)) ?? null;
}

function validateQuoteField(entry, recordPath) {
  if (isNonEmptyTrimmedString(entry.quote)) return [];
  return [diagnostic("owner-decision-quote-invalid", recordPath, "owner decision quote must be a non-empty string with no leading or trailing whitespace")];
}

function validateKindAndQuestion(entry, recordPath) {
  if (!OWNER_DECISION_KINDS.includes(entry.kind)) {
    return [diagnostic("owner-decision-shape", recordPath, "owner decision kind must be typed or selected")];
  }
  if (entry.question !== undefined && !isNonEmptyTrimmedString(entry.question)) {
    return [diagnostic("owner-decision-shape", recordPath, "owner decision question must be a non-empty trimmed string")];
  }
  if (entry.kind === "selected" && !isNonEmptyTrimmedString(entry.question)) {
    return [diagnostic("owner-decision-shape", recordPath, "selected owner decision must carry question")];
  }
  return [];
}

function validateSessionAndLink(entry, recordPath) {
  const problems = [];
  if (entry.session !== undefined && !isNonEmptyTrimmedString(entry.session)) {
    problems.push(diagnostic("owner-decision-shape", recordPath, "owner decision session must be a non-empty trimmed string"));
  }
  if (typeof entry.link !== "string" || !OWNER_DECISION_LINK.test(entry.link)) {
    problems.push(diagnostic("owner-decision-link-invalid", recordPath, "owner decision link must target an issue or pull-request comment on nandohdc/bloodtrail"));
  }
  return problems;
}

/**
 * Validates an `owner_decision` or `ownerDecision` entry's closed shape and link form offline.
 * Never echoes quote or URL text in diagnostic messages.
 */
export function validateOwnerDecisionEntry(entry, recordPath) {
  if (entry === undefined) {
    return [diagnostic("owner-decision-missing", recordPath, "non-legacy record must carry an owner decision entry")];
  }
  if (!isPlainObject(entry)) {
    return [diagnostic("owner-decision-shape", recordPath, "owner decision entry must be a closed object")];
  }
  const extraKey = unknownOwnerDecisionKey(entry);
  if (extraKey !== null) {
    return [diagnostic("owner-decision-shape", recordPath, `owner decision entry carries undeclared key ${extraKey}`)];
  }
  return [
    ...validateQuoteField(entry, recordPath),
    ...validateKindAndQuestion(entry, recordPath),
    ...validateSessionAndLink(entry, recordPath),
  ];
}

/** Deterministic canonical JSON stringification for legacy governance-record comparison. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isPlainObject(value)) {
    const entries = Object.keys(value).sort(byCodePoint).map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

function readCandidateOwnerRule(repoRoot) {
  const path = resolve(repoRoot, DESIGN_PATTERN_POLICY_PATH);
  if (!existsSync(path)) return undefined;
  try {
    return readJson(path)?.owner_decision_rule;
  } catch {
    return null;
  }
}

function resolveCommitRef(repoRoot, ref) {
  if (typeof ref !== "string" || ref.length === 0) return null;
  return gitStdout(repoRoot, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
}

function mergeBaseOrRef(repoRoot, refCommit) {
  return gitStdout(repoRoot, ["merge-base", "HEAD", refCommit]) ?? refCommit;
}

function resolveFallbackLocalMain(repoRoot) {
  const localMain = resolveCommitRef(repoRoot, "refs/heads/main");
  if (!localMain) return null;
  const head = resolveCommitRef(repoRoot, "HEAD");
  if (localMain === head) return null;
  return mergeBaseOrRef(repoRoot, localMain);
}

function resolveProtectedBaseCommit(repoRoot, baseCommit) {
  const argBase = resolveCommitRef(repoRoot, baseCommit);
  const originMain = resolveCommitRef(repoRoot, "refs/remotes/origin/main");
  if (argBase) {
    if (originMain && isAncestorCommit(repoRoot, argBase, originMain)) return originMain;
    return argBase;
  }
  if (originMain) return mergeBaseOrRef(repoRoot, originMain);
  return resolveFallbackLocalMain(repoRoot);
}

function validAncestorPin(repoRoot, pin, protectedBase) {
  if (!protectedBase) return null;
  if (typeof pin !== "string") return null;
  if (!OBJECT_ID_HEX.test(pin)) return null;
  return isAncestorCommit(repoRoot, pin, protectedBase) ? pin : null;
}

function verifyProtectedRule(repoRoot, protectedBase, protectedRule, candidateRule) {
  const diagnostics = canonicalJson(candidateRule) === canonicalJson(protectedRule)
    ? []
    : [diagnostic("legacy-baseline-tampered", DESIGN_PATTERN_POLICY_PATH, "candidate owner_decision_rule differs from the protected baseline")];
  return { commit: validAncestorPin(repoRoot, protectedRule?.legacy_baseline_commit, protectedBase), diagnostics };
}

/**
 * Resolves `owner_decision_rule.legacy_baseline_commit` from the protected base,
 * failing closed on candidate edits or non-ancestor pins.
 */
export function loadTrustedLegacyBaseline(repoRoot, baseCommit = null) {
  const candidateRule = readCandidateOwnerRule(repoRoot);
  const protectedBase = resolveProtectedBaseCommit(repoRoot, baseCommit);
  const protectedRule = protectedBase ? jsonAt(repoRoot, protectedBase, DESIGN_PATTERN_POLICY_PATH)?.owner_decision_rule : undefined;
  if (protectedRule !== undefined) {
    return verifyProtectedRule(repoRoot, protectedBase, protectedRule, candidateRule);
  }
  if (candidateRule === undefined) return { commit: null, diagnostics: [] };
  const bootstrapPin = validAncestorPin(repoRoot, candidateRule?.legacy_baseline_commit, protectedBase);
  if (bootstrapPin !== null) return { commit: bootstrapPin, diagnostics: [] };
  return {
    commit: null,
    diagnostics: [diagnostic("legacy-baseline-invalid", DESIGN_PATTERN_POLICY_PATH, "legacy_baseline_commit must be an ancestor of the protected base")],
  };
}

function legacyAuthBaselinePath(recordPath) {
  const match = ARCHIVED_CHANGE_FILE_PATH.exec(recordPath);
  if (match) return `openspec/changes/${match[1]}/${match[2]}`;
  return recordPath;
}

/** True iff an authorization record's blob matches the same path (or pre-archive path) at legacyBaseline. */
export function isLegacyAuthorizationRecord(repoRoot, recordPath, currentBlob, legacyBaseline) {
  if (!legacyBaseline || !currentBlob) return false;
  if (gitObjectAt(repoRoot, legacyBaseline, recordPath) === currentBlob) return true;
  const unarchived = legacyAuthBaselinePath(recordPath);
  if (unarchived === recordPath) return false;
  return gitObjectAt(repoRoot, legacyBaseline, unarchived) === currentBlob;
}

/** True iff a `governanceRecords[]` entry matches an entry in `recordPath` at legacyBaseline by canonical JSON. */
export function isLegacyGovernanceRecord(repoRoot, record, recordPath, legacyBaseline) {
  if (!legacyBaseline || !isPlainObject(record)) return false;
  const baselineManifest = jsonAt(repoRoot, legacyBaseline, recordPath);
  if (!Array.isArray(baselineManifest?.governanceRecords)) return false;
  const target = canonicalJson(record);
  return baselineManifest.governanceRecords.some((entry) => canonicalJson(entry) === target);
}

/** True iff the blob at `filePath` matches `filePath` at `legacyBaseline`. */
export function isLegacyFileBlob(repoRoot, filePath, legacyBaseline) {
  if (!legacyBaseline) return false;
  const currentBlob = gitObject(repoRoot, filePath);
  const baselineBlob = gitObjectAt(repoRoot, legacyBaseline, filePath);
  if (!currentBlob || !baselineBlob) return false;
  return currentBlob === baselineBlob;
}

function jsonAt(repoRoot, commit, path) {
  const value = gitStdout(repoRoot, ["show", `${commit}:${path}`]);
  if (value === null) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function firstRecordingCommit(repoRoot, path) {
  const output = gitStdout(repoRoot, ["log", "--diff-filter=A", "--format=%H", "HEAD", "--", path]);
  if (!output) return null;
  const lines = output.split("\n").filter(Boolean);
  return lines[lines.length - 1] ?? null;
}

function authorizationIndexPath(changeDir, policy) {
  return resolve(changeDir, policy.repository_evidence.authorization_index_file);
}

function expectedIndexChangeId(changeDir, repoRoot, policy) {
  const name = basename(changeDir);
  const archivePrefix = `${policy.repository_evidence.archive_root}/`;
  if (relative(repoRoot, changeDir).startsWith(archivePrefix)) {
    const match = /^\d{4}-\d{2}-\d{2}-(.+)$/.exec(name);
    if (match) return match[1];
  }
  return name;
}

export function loadAuthorizationIndex(changeDir, repoRoot, policy) {
  const path = authorizationIndexPath(changeDir, policy);
  if (!existsSync(path)) return { path: relative(repoRoot, path), value: null, diagnostics: [] };
  const value = readJson(path);
  const diagnostics = [];
  if (value.schema !== policy.authorization_discovery.legacy_index_schema) {
    diagnostics.push(diagnostic("authorization-index-schema-invalid", relative(repoRoot, path), String(value.schema)));
  }
  if (value.change_id !== expectedIndexChangeId(changeDir, repoRoot, policy)) {
    diagnostics.push(diagnostic("authorization-index-change-mismatch", relative(repoRoot, path), String(value.change_id)));
  }
  const ids = value.records?.map((entry) => entry.id) ?? [];
  if (new Set(ids).size !== ids.length) diagnostics.push(diagnostic("authorization-index-id-duplicate", relative(repoRoot, path), "record IDs must be unique"));
  return { path: relative(repoRoot, path), value, diagnostics };
}

function recordHistoryProblems(repoRoot, record) {
  const diagnostics = [];
  if (gitObject(repoRoot, record.path) !== record.object) {
    diagnostics.push(diagnostic("authorization-record-object-mismatch", record.path, record.id));
  }
  if (introducingCommit(repoRoot, record.path) !== record.introducing_commit) {
    diagnostics.push(diagnostic("authorization-record-history-mismatch", record.path, record.id));
  }
  diagnostics.push(...dedicatedRecordProblems(repoRoot, record));
  return diagnostics;
}

function introducingCommitPaths(repoRoot, commit) {
  const parents = (gitStdout(repoRoot, ["show", "-s", "--format=%P", commit]) ?? "")
    .split(" ").filter(Boolean);
  return parents.length === 1 ? gitPathsBetween(repoRoot, parents[0], commit) : null;
}

function changesOnlyItsOwnPath(changed, path) {
  return Array.isArray(changed) && changed.length === 1 && changed[0] === path;
}

function dedicatedRecordProblems(repoRoot, record) {
  if (record.status !== "CURRENT" && record.record_format !== "SCHEMA_JSON") return [];
  const changed = introducingCommitPaths(repoRoot, record.introducing_commit);
  if (changesOnlyItsOwnPath(changed, record.path)) return [];
  const diagnostics = [diagnostic("authorization-record-not-dedicated", record.path, record.id)];
  if (record.record_format === "SCHEMA_JSON") {
    diagnostics.push(diagnostic("non-dedicated-introducing-commit", record.path,
      `authorization introducing commit for "${record.id}" modified paths other than its own record`));
  }
  return diagnostics;
}

function schemaRecordPaths(changeDir, policy) {
  const directory = resolve(changeDir, policy.repository_evidence.authorization_records_directory);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => resolve(directory, entry.name))
    .sort(byCodePoint);
}

function loadSchemaRecords(changeDir, repoRoot, policy) {
  const schema = readJson(resolve(repoRoot, policy.authorization_discovery.record_schema));
  return schemaRecordPaths(changeDir, policy).map((path) => {
    const rawBytes = readFileSync(path);
    const value = JSON.parse(rawBytes.toString("utf8"));
    const relativePath = relative(repoRoot, path);
    const introduced = introducingCommit(repoRoot, relativePath);
    const firstCommit = firstRecordingCommit(repoRoot, relativePath) ?? introduced;
    const initial = firstCommit ? jsonAt(repoRoot, firstCommit, relativePath) : null;
    return {
      ...value,
      initial_status: initial?.status ?? value.status,
      path: relativePath,
      object: gitObject(repoRoot, relativePath),
      blob_sha256: createHash("sha256").update(rawBytes).digest("hex"),
      introducing_commit: introduced,
      record_format: "SCHEMA_JSON",
      diagnostics: validatePolicySchema(value, schema, relativePath, schema),
    };
  });
}

function bootstrapRegistryDiagnostics(repoRoot, registry, path) {
  const diagnostics = [];
  const bootstrap = registry.bootstrap ?? {};
  const principal = registry.principals?.find((entry) => entry.id === "nandohdc");
  if (gitStdout(repoRoot, ["show", "-s", "--format=%P", bootstrap.authorization_commit]) !== bootstrap.expected_parent) {
    diagnostics.push(diagnostic("authority-registry-bootstrap-parent-mismatch", path, String(bootstrap.authorization_commit)));
  }
  if (bootstrap.expected_parent !== bootstrap.authorized_proposal_commit) {
    diagnostics.push(diagnostic("authority-registry-bootstrap-proposal-mismatch", path, String(bootstrap.authorized_proposal_commit)));
  }
  if (!bootstrapRecordBinds(repoRoot, bootstrap, principal)) {
    diagnostics.push(diagnostic("authority-registry-bootstrap-binding-invalid", path,
      "bootstrap record does not bind the registry principal, proposal, and scope"));
  }
  return diagnostics;
}

function bootstrapRecordBinds(repoRoot, bootstrap, principal) {
  const record = gitStdout(repoRoot, ["show", `${bootstrap.authorization_commit}:${bootstrap.authorization_path}`]);
  if (!record || !principal) return false;
  return [
    bootstrap.authorized_proposal_commit,
    "AUTHORIZATION_SCOPE=CB-001-REVISION-3-IMPLEMENTATION",
  ].every((needle) => record.includes(needle));
}

export function loadTrustedAuthorityRegistry(repoRoot, policy, baseCommit) {
  const path = policy.repository_evidence.authority_registry_path;
  const schemaPath = "openspec/governance/schemas/governance-authority-registry.schema.json";
  const schema = readJson(resolve(repoRoot, schemaPath));
  const protectedValue = baseCommit ? jsonAt(repoRoot, baseCommit, path) : null;
  const value = protectedValue ?? readJson(resolve(repoRoot, path));
  const diagnostics = validatePolicySchema(value, schema, path, schema);
  if (protectedValue === null) diagnostics.push(...bootstrapRegistryDiagnostics(repoRoot, value, path));
  if (protectedValue !== null) diagnostics.push(...protectedRegistryDiagnostics(
    gitObjectAt(repoRoot, baseCommit, path), gitObject(repoRoot, path), path));
  return { path, value, source: protectedValue === null ? "BOOTSTRAP_AUTHORIZATION" : "PROTECTED_BASELINE", diagnostics };
}

export function protectedRegistryDiagnostics(protectedObject, candidateObject, path = "authority_registry") {
  if (protectedObject === candidateObject) return [];
  return [diagnostic("authorization-self-enrolled-signer", path,
    "candidate registry differs from the protected baseline registry")];
}

function indexRecords(changeDir, repoRoot, policy) {
  const index = loadAuthorizationIndex(changeDir, repoRoot, policy);
  if (!index.value) return { index, records: [] };
  return {
    index,
    records: index.value.records.map((record) => ({
      ...record,
      change_id: index.value.change_id,
      diagnostics: recordHistoryProblems(repoRoot, record),
    })),
  };
}

function validateBoundaryParent(repoRoot, record) {
  if (Object.hasOwn(record, "supersession") && !record.boundary_parent) {
    return [diagnostic(
      "boundary-anchor-mismatch",
      record.path,
      `successor authorization "${record.id}" must declare a boundary_parent commit`
    )];
  }
  if (!record.boundary_parent || !record.introducing_commit) return [];
  const parents = (gitStdout(repoRoot, ["show", "-s", "--format=%P", record.introducing_commit]) ?? "")
    .split(" ").filter(Boolean);
  if (parents.length !== 1) {
    return [diagnostic(
      "boundary-anchor-mismatch",
      record.path,
      `expected exactly 1 parent for introducing commit, got ${parents.length}`
    )];
  }
  if (parents[0] !== record.boundary_parent) {
    return [diagnostic(
      "boundary-anchor-mismatch",
      record.path,
      `declared boundary_parent "${record.boundary_parent}" does not match sole parent "${parents[0] ?? "none"}"`
    )];
  }
  return [];
}

function tamperAndStatusDiagnostics(repoRoot, record) {
  const firstCommit = firstRecordingCommit(repoRoot, record.path) ?? record.introducing_commit;
  const diskDiffers = record.object !== gitObjectAt(repoRoot, record.introducing_commit, record.path);
  const modifiedAfterIntro = gitObjectAt(repoRoot, `${record.introducing_commit}^`, record.path) !== null;
  if (!diskDiffers && !modifiedAfterIntro) return [];
  const diagnostics = [
    diagnostic("authorization-record-history-mismatch", record.path,
      diskDiffers
        ? "authorization record bytes on disk differ from its introducing commit"
        : "current authorization record was modified after its first recording"),
    diagnostic("historical-record-tampered", record.path,
      `authorization record "${record.id}" bytes differ from its first-recorded git blob`)
  ];
  const initial = firstCommit ? jsonAt(repoRoot, firstCommit, record.path) : null;
  if (initial?.status === "CURRENT" && record.status !== "CURRENT") {
    diagnostics.push(diagnostic("historical-status-mutation", record.path,
      `historical authorization "${record.id}" status was mutated from CURRENT to "${record.status}"`));
  }
  return diagnostics;
}

function validateSchemaRecordHistory(repoRoot, record) {
  const diagnostics = [...(record.diagnostics ?? [])];
  if (!record.introducing_commit) {
    diagnostics.push(diagnostic("authorization-record-history-mismatch", record.path, record.id));
  } else {
    diagnostics.push(...tamperAndStatusDiagnostics(repoRoot, record));
  }
  diagnostics.push(...dedicatedRecordProblems(repoRoot, record));
  diagnostics.push(...validateBoundaryParent(repoRoot, record));
  return { ...record, diagnostics };
}

function recordIsCurrent(record, policy) {
  return policy.authorization_discovery.current_statuses.includes(record.status);
}

function currentOperationRecords(records, operation, policy) {
  return records.filter((record) => record.operation === operation && recordIsCurrent(record, policy));
}

function selectionDiagnostics(records, allOperationRecords, { operation, changeId, archived, policy }) {
  if (archived && allOperationRecords.length > 0) {
    return [diagnostic("authorization-archive-only", changeId, `${operation} authorization belongs to an archived change`)];
  }
  if (records.length === 0) {
    if (allOperationRecords.some((record) => !recordIsCurrent(record, policy))) {
      return [diagnostic("authorization-inactive", changeId, `${operation} has only inactive authorization records`)];
    }
    return [diagnostic("authorization-current-missing", changeId, `${operation} has no applicable valid current authorization`)];
  }
  if (records.length > 1) {
    return [diagnostic("authorization-current-conflict", changeId, `${operation} has ${records.length} current authorization records`)];
  }
  return [];
}

function indexContradictsDag(effective, indexCurrentId) {
  if (!effective || !indexCurrentId) return false;
  return effective.id !== indexCurrentId;
}

function isLegacyRecord(record) {
  return LEGACY_RECORD_FORMATS.includes(record.record_format);
}

function evaluateDagAuthorization(operationRecords, { changeId, operation, archived, indexCurrentId, isAncestor }) {
  if (archived && operationRecords.length > 0) {
    return {
      current: null,
      chain: [],
      diagnostics: [diagnostic("authorization-archive-only", changeId, `${operation} authorization belongs to an archived change`)]
    };
  }
  const dagRecords = operationRecords.filter((record) => !isLegacyRecord(record));
  const provenanceErrors = dagRecords.flatMap((record) => record.diagnostics ?? []);
  if (provenanceErrors.length > 0) {
    return { current: null, chain: [], diagnostics: provenanceErrors };
  }
  const graph = constructAuthorizationGraph(dagRecords);
  const resolved = resolveEffectiveAuthority(graph, { isAncestor });
  if (resolved.diagnostics.length > 0) {
    return { current: null, chain: [], diagnostics: resolved.diagnostics };
  }
  if (indexContradictsDag(resolved.effective, indexCurrentId)) {
    return {
      current: null,
      chain: [],
      diagnostics: [
        diagnostic("authorization-index-contradiction", changeId, `Legacy index specifies "${indexCurrentId}" but DAG resolved to "${resolved.effective.id}"`)
      ]
    };
  }
  return { current: resolved.effective, chain: resolved.chain, diagnostics: [] };
}

function evaluateStandardAuthorization(records, operationRecords, { operation, policy, changeId, archived }) {
  const current = currentOperationRecords(records, operation, policy)
    .filter((record) => (record.diagnostics ?? []).length === 0);
  const diagnostics = selectionDiagnostics(current, operationRecords, { operation, changeId, archived, policy });
  const selected = current.length === 1 && !archived ? current[0] : null;
  return { current: selected, chain: selected ? [selected] : [], diagnostics };
}

export function evaluateAuthorizationSet(records, operation, policy, { changeId = "change", archived = false, indexCurrentId = null, isAncestor = null } = {}) {
  const operationRecords = records.filter((record) => record.operation === operation);
  const usesSchemaDag = operationRecords.some((record) =>
    record.record_format === "SCHEMA_JSON" || Object.hasOwn(record, "supersession"));
  if (usesSchemaDag) {
    return evaluateDagAuthorization(operationRecords, { changeId, operation, archived, policy, indexCurrentId, isAncestor });
  }
  return evaluateStandardAuthorization(records, operationRecords, { operation, policy, changeId, archived });
}

function ownerDecisionProblems(record, repoRoot, registry, { isHistoricalPredecessor = false, legacyBaseline = null } = {}) {
  if (!AUTHORIZED_RECORD_FORMATS.includes(record.record_format)) return [];
  const principal = registry.principals?.find((entry) => entry.id === record.principal_id);
  if (!principal || !principal.roles?.includes(record.authority_role)) {
    return [diagnostic("authorization-authority-invalid", record.path, record.id)];
  }
  if (isLegacyAuthorizationRecord(repoRoot, record.path, record.object, legacyBaseline)) return [];
  const problems = validateOwnerDecisionEntry(record.owner_decision, record.path);
  if (problems.length === 0) return [];
  if (isHistoricalPredecessor) {
    return problems;
  }
  return [...problems];
}

function proposalBindingProblems(record, repoRoot) {
  if (!record.authorized_proposal_commit) return [];
  const diagnostics = [];
  if (gitStdout(repoRoot, ["rev-parse", `${record.authorized_base_commit}^{tree}`]) !== record.authorized_base_tree) {
    diagnostics.push(diagnostic("authorization-base-tree-mismatch", record.path, record.id));
  }
  if (gitStdout(repoRoot, ["rev-parse", `${record.authorized_proposal_commit}^{tree}`]) !== record.authorized_proposal_tree) {
    diagnostics.push(diagnostic("authorization-proposal-tree-mismatch", record.path, record.id));
  }
  const changePath = relative(repoRoot, resolve(repoRoot, policyChangePath(record.change_id)));
  if (gitObjectAt(repoRoot, record.authorized_proposal_commit, changePath) !== record.authorized_change_subtree) {
    diagnostics.push(diagnostic("authorization-proposal-subtree-mismatch", record.path, record.id));
  }
  if (!isAncestorCommit(repoRoot, record.authorized_proposal_commit, "HEAD")) {
    diagnostics.push(diagnostic("authorization-proposal-not-ancestor", record.path, record.id));
  }
  return diagnostics;
}

function currentRecordDiagnostics(record, repoRoot, registry, options = {}) {
  return [
    ...(record.diagnostics ?? []),
    ...ownerDecisionProblems(record, repoRoot, registry, options),
    ...proposalBindingProblems(record, repoRoot),
  ];
}

function policyChangePath(changeId) {
  return `openspec/changes/${changeId}`;
}

function appendUniqueDiagnostics(target, entries) {
  const seen = new Set(target.map((d) => `${d.code}\0${d.path}\0${d.message}`));
  for (const entry of entries) {
    const key = `${entry.code}\0${entry.path}\0${entry.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      target.push(entry);
    }
  }
}

export function discoverAuthorizations(changeDir, repoRoot, policy, { operation, baseCommit = null } = {}) {
  const diagnostics = [];
  const indexed = indexRecords(changeDir, repoRoot, policy);
  diagnostics.push(...indexed.index.diagnostics);
  const schemaRecords = loadSchemaRecords(changeDir, repoRoot, policy).map((record) => validateSchemaRecordHistory(repoRoot, record));
  const records = [...indexed.records, ...schemaRecords];
  for (const record of indexed.records) diagnostics.push(...(record.diagnostics ?? []));
  const registry = loadTrustedAuthorityRegistry(repoRoot, policy, baseCommit);
  diagnostics.push(...registry.diagnostics);
  const legacyBaseline = loadTrustedLegacyBaseline(repoRoot, baseCommit);
  diagnostics.push(...legacyBaseline.diagnostics);
  const predecessorIds = new Set(
    schemaRecords
      .filter((record) => record.operation === operation)
      .map((record) => record.supersession?.predecessor_id)
      .filter(Boolean)
  );
  const evaluated = records.map((record) => {
    const mustValidate = recordIsCurrent(record, policy)
      || (record.record_format === "SCHEMA_JSON" && record.operation === operation);
    if (!mustValidate) return record;
    const isHistoricalPredecessor = predecessorIds.has(record.id);
    const recordDiagnostics = currentRecordDiagnostics(record, repoRoot, registry.value, {
      isHistoricalPredecessor,
      legacyBaseline: legacyBaseline.commit,
    });
    diagnostics.push(...recordDiagnostics);
    return { ...record, diagnostics: recordDiagnostics };
  });
  const archived = relative(repoRoot, changeDir).startsWith(`${policy.repository_evidence.archive_root}/`);
  const indexCurrentId = indexed.records.find((record) => record.operation === operation && recordIsCurrent(record, policy))?.id ?? null;
  const selection = evaluateAuthorizationSet(evaluated, operation, policy, {
    changeId: basename(changeDir),
    archived,
    indexCurrentId,
    isAncestor: (ancestor, descendant) => isAncestorCommit(repoRoot, ancestor, descendant)
  });
  appendUniqueDiagnostics(diagnostics, selection.diagnostics);
  return { records: evaluated, current: selection.current, chain: selection.chain, registry, diagnostics };
}

export function authorizationCoversDelta(authorization, capabilityId, deltaObject) {
  if (!authorization) return false;
  if (!(authorization.authorized_capabilities ?? []).includes(capabilityId)) return false;
  return authorization.authorized_delta_objects?.[capabilityId] === deltaObject;
}

function archivedRecordActivePath(record, changeRoot, archivedRoot) {
  if (!archivedRoot || !record.path?.startsWith(`${archivedRoot}/`)) return record.path;
  return `${changeRoot}${record.path.slice(archivedRoot.length)}`;
}

function preArchiveAddedCommit(repoRoot, activePath) {
  const output = gitStdout(repoRoot, ["log", "--diff-filter=A", "--format=%H", "HEAD", "--", activePath]);
  const lines = output ? output.split("\n").filter(Boolean) : [];
  return lines.length === 1 ? lines[0] : null;
}

export function resolveArchivedImplementAuthorization(repoRoot, policy, records, archivedRoot) {
  const implementRecords = (records ?? []).filter((record) => record.operation === "IMPLEMENT");
  const dagRecords = implementRecords.filter((record) => !isLegacyRecord(record));
  if (dagRecords.length > 0) {
    const changeRoot = `${policy.repository_evidence.active_changes_root}/${policy.change_id}`;
    const normalized = dagRecords.map((record) => {
      const activePath = archivedRecordActivePath(record, changeRoot, archivedRoot);
      return {
        ...record,
        path: activePath,
        introducing_commit: preArchiveAddedCommit(repoRoot, activePath) ?? record.introducing_commit,
      };
    });
    const resolved = resolveEffectiveAuthority(constructAuthorizationGraph(normalized), {
      isAncestor: (ancestor, descendant) => isAncestorCommit(repoRoot, ancestor, descendant),
    });
    if (resolved.diagnostics.length === 0 && resolved.effective) return resolved.effective;
  }
  return implementRecords.find((record) => record.status === "CURRENT") ?? null;
}
