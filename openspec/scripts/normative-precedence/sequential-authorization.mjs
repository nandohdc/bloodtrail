import { diagnostic } from "./shared.mjs";

export const GOVERNED_OPERATIONS = Object.freeze([
  "PROPOSE",
  "IMPLEMENT",
  "VERIFY",
  "RESOLVE_DEBT",
  "FOLD",
  "ACTIVATE",
  "RELEASE"
]);

const REQUIRED_SUPERSESSION_FIELDS = Object.freeze([
  "predecessor_id",
  "predecessor_path",
  "predecessor_blob_sha256",
  "predecessor_commit",
  "change_id",
  "operation"
]);

function pathMatchesPrefix(path, prefix) {
  return path === prefix || (prefix.endsWith("/") && path.startsWith(prefix));
}

export function authorizedPathMatches(path, declared) {
  if (declared.endsWith("/**")) return path === declared.slice(0, -3) || path.startsWith(declared.slice(0, -2));
  return pathMatchesPrefix(path, declared);
}

function hasCompleteSupersessionBinding(binding) {
  if (!binding || typeof binding !== "object") return false;
  return REQUIRED_SUPERSESSION_FIELDS.every((field) => typeof binding[field] === "string" && binding[field].length > 0);
}

function checkNamespaceAndOperation(record, predecessor, binding) {
  const diagnostics = [];
  if (binding.change_id !== record.change_id || binding.change_id !== predecessor.change_id) {
    diagnostics.push(diagnostic(
      "predecessor-binding-mismatch",
      record.path,
      `Change namespace mismatch: successor declares "${binding.change_id}", predecessor has "${predecessor.change_id}"`
    ));
  }
  if (binding.operation !== record.operation || binding.operation !== predecessor.operation) {
    diagnostics.push(diagnostic(
      "predecessor-binding-mismatch",
      record.path,
      `Operation mismatch: successor declares "${binding.operation}", predecessor has "${predecessor.operation}"`
    ));
  }
  return diagnostics;
}

function checkPathBlobAndCommit(record, predecessor, binding) {
  const diagnostics = [];
  if (binding.predecessor_path !== predecessor.path) {
    diagnostics.push(diagnostic(
      "predecessor-binding-mismatch",
      record.path,
      `Predecessor path mismatch: expected "${predecessor.path}", got "${binding.predecessor_path}"`
    ));
  }
  if (predecessor.blob_sha256 && binding.predecessor_blob_sha256 !== predecessor.blob_sha256) {
    diagnostics.push(diagnostic(
      "predecessor-binding-mismatch",
      record.path,
      `Predecessor blob SHA-256 mismatch: expected "${predecessor.blob_sha256}", got "${binding.predecessor_blob_sha256}"`
    ));
  }
  if (predecessor.introducing_commit && binding.predecessor_commit !== predecessor.introducing_commit) {
    diagnostics.push(diagnostic(
      "predecessor-binding-mismatch",
      record.path,
      `Predecessor introducing commit mismatch: expected "${predecessor.introducing_commit}", got "${binding.predecessor_commit}"`
    ));
  }
  return diagnostics;
}

function checkCommitAncestry(record, predecessor, isAncestor) {
  if (!isAncestor) return [];
  const predCommit = predecessor.introducing_commit;
  if (!predCommit) return [];
  const diagnostics = [];
  const succCommit = record.introducing_commit;
  if (succCommit && !isAncestor(predCommit, succCommit)) {
    diagnostics.push(diagnostic(
      "predecessor-binding-mismatch",
      record.path,
      `Predecessor commit "${predCommit}" is not an ancestor of successor commit "${succCommit}"`
    ));
  }
  if (record.boundary_parent && !isAncestor(predCommit, record.boundary_parent)) {
    diagnostics.push(diagnostic(
      "boundary-anchor-mismatch",
      record.path,
      `Boundary parent "${record.boundary_parent}" is not a descendant of predecessor commit "${predCommit}"`
    ));
  }
  return diagnostics;
}

function missingSupersessionDiagnostic(record) {
  return diagnostic(
    "missing-supersession-binding",
    record.path,
    `Successor record "${record.id}" carries a null or incomplete supersession binding`
  );
}

function missingPredecessorDiagnostic(record, binding) {
  return diagnostic(
    "predecessor-binding-mismatch",
    record.path,
    `Predecessor record with ID "${binding.predecessor_id}" does not exist`
  );
}

/**
 * Validates supersession preconditions linking a successor record to its predecessor.
 */
export function validatePredecessorBinding(record, recordsById, { isAncestor = null } = {}) {
  if (!Object.hasOwn(record, "supersession")) return [];
  const binding = record.supersession;
  if (!hasCompleteSupersessionBinding(binding)) return [missingSupersessionDiagnostic(record)];
  const predecessor = recordsById.get(binding.predecessor_id);
  if (!predecessor) return [missingPredecessorDiagnostic(record, binding)];
  return [
    ...checkNamespaceAndOperation(record, predecessor, binding),
    ...checkPathBlobAndCommit(record, predecessor, binding),
    ...checkCommitAncestry(record, predecessor, isAncestor)
  ];
}

function recordPredecessorEdge(record, edges, parents) {
  const predId = record.supersession.predecessor_id;
  edges.get(predId)?.push(record.id);
  parents.set(record.id, predId);
}

function indexAuthorizationRecord(record, state) {
  if (state.recordsById.has(record.id)) {
    state.duplicateIds.push(record);
    return;
  }
  state.recordsById.set(record.id, record);
  state.edges.set(record.id, []);
}

function linkAuthorizationRecord(record, state) {
  if (record.supersession && typeof record.supersession.predecessor_id === "string") {
    recordPredecessorEdge(record, state.edges, state.parents);
    return;
  }
  if (Object.hasOwn(record, "supersession")) {
    state.malformedSuccessors.push(record);
    return;
  }
  state.roots.push(record);
}

/**
 * Constructs a directed graph of authorization records for a given operation.
 */
export function constructAuthorizationGraph(records) {
  const state = {
    records,
    recordsById: new Map(),
    duplicateIds: [],
    malformedSuccessors: [],
    roots: [],
    edges: new Map(),
    parents: new Map()
  };
  for (const record of records) indexAuthorizationRecord(record, state);
  for (const record of records) linkAuthorizationRecord(record, state);
  return state;
}

function checkDuplicateIds(duplicateIds) {
  return (duplicateIds ?? []).map((record) => diagnostic(
    "authorization-duplicate-id",
    record.path ?? "",
    `Duplicate authorization record ID "${record.id}"`
  ));
}

function checkMalformedSuccessors(malformedSuccessors) {
  return (malformedSuccessors ?? []).map((record) => diagnostic(
    "missing-supersession-binding",
    record.path ?? "",
    `Authorization record "${record.id}" carries a null or incomplete supersession binding`
  ));
}

function checkRootCardinality(roots) {
  if (roots.length === 0) {
    return [diagnostic("authorization-no-root", "", "No root authorization found in lineage")];
  }
  if (roots.length > 1) {
    const ids = roots.map((r) => r.id).join(", ");
    return [
      diagnostic("authorization-multiple-leaves", "", `Multiple root authorizations detected (${ids})`),
      diagnostic("missing-supersession-binding", roots[1].path ?? "", `Subsequent authorization "${roots[1].id}" omits a supersession binding`)
    ];
  }
  return [];
}

function isSelfSupersession(record, binding) {
  if (binding.predecessor_id === record.id) return true;
  return Boolean(binding.predecessor_path) && binding.predecessor_path === record.path;
}

function checkSupersessionValidity(record, recordsById) {
  if (!record.supersession) return [];
  const binding = record.supersession;
  const predId = binding.predecessor_id;
  const diagnostics = [];
  if (isSelfSupersession(record, binding)) {
    diagnostics.push(diagnostic("self-supersession", record.path, `Record "${record.id}" cannot supersede itself`));
  }
  if (!recordsById.has(predId)) {
    diagnostics.push(diagnostic("predecessor-binding-mismatch", record.path, `Record "${record.id}" supersedes non-existent predecessor "${predId}"`));
  }
  return diagnostics;
}

function checkDirectSupersessionInvariants(records, recordsById) {
  return records.flatMap((record) => checkSupersessionValidity(record, recordsById));
}

function checkTopologyForks(edges) {
  const diagnostics = [];
  for (const [predId, succIds] of edges.entries()) {
    if (succIds.length > 1) {
      diagnostics.push(diagnostic(
        "authorization-multiple-leaves",
        predId,
        `Predecessor "${predId}" forks into multiple successors: ${succIds.join(", ")}`
      ));
    }
  }
  return diagnostics;
}

function detectGraphCycles(records, edges) {
  const visiting = new Set();
  const visited = new Set();
  const diagnostics = [];

  function dfs(nodeId) {
    if (diagnostics.length > 0) return;
    if (visiting.has(nodeId)) {
      diagnostics.push(diagnostic("cyclic-supersession", nodeId, `Cycle detected involving node "${nodeId}"`));
      return;
    }
    if (visited.has(nodeId)) return;

    visiting.add(nodeId);
    const successors = edges.get(nodeId) ?? [];
    for (const nextId of successors) dfs(nextId);
    visiting.delete(nodeId);
    visited.add(nodeId);
  }

  for (const record of records) {
    if (!visited.has(record.id)) dfs(record.id);
  }
  return diagnostics;
}

/**
 * Validates topological invariants: unique IDs, single root, no self-supersession, no forks, no cycles, no orphans.
 */
export function validateGraphInvariants(graph) {
  return [
    ...checkDuplicateIds(graph.duplicateIds),
    ...checkMalformedSuccessors(graph.malformedSuccessors),
    ...checkRootCardinality(graph.roots),
    ...checkDirectSupersessionInvariants(graph.records, graph.recordsById),
    ...checkTopologyForks(graph.edges),
    ...detectGraphCycles(graph.records, graph.edges)
  ];
}

function findBindingError(records, recordsById, options) {
  const successors = records.filter((record) => Object.hasOwn(record, "supersession"));
  for (const record of successors) {
    const bindingDiags = validatePredecessorBinding(record, recordsById, options);
    if (bindingDiags.length > 0) return bindingDiags;
  }
  return null;
}

function findRevocationError(records) {
  const revoked = records.find((record) => record.status === "REVOKED");
  if (!revoked) return null;
  return [diagnostic("authorization-lineage-revoked", revoked.path, `Authorization lineage revoked at node "${revoked.id}"`)];
}

function findStatusMutationError(records) {
  const mutated = records.find((record) =>
    record.initial_status === "CURRENT" && record.status && record.status !== "CURRENT");
  if (!mutated) return null;
  return [diagnostic(
    "historical-status-mutation",
    mutated.path ?? "",
    `Authorization record "${mutated.id}" carries mutated non-CURRENT status "${mutated.status}"`
  )];
}

function findInactiveStatusError(records) {
  const inactive = records.find((record) => record.status && record.status !== "CURRENT");
  if (!inactive) return null;
  return [diagnostic(
    "authorization-inactive",
    inactive.path ?? "",
    `Authorization record "${inactive.id}" is inactive with status "${inactive.status}"`
  )];
}

function resolveSingleLeaf(edges, recordsById) {
  const leaves = [];
  for (const [nodeId, succIds] of edges.entries()) {
    if (succIds.length === 0) leaves.push(recordsById.get(nodeId));
  }
  if (leaves.length === 0) {
    return { leaf: null, diagnostic: diagnostic("authorization-no-leaf", "", "No active leaf found in authorization graph") };
  }
  if (leaves.length > 1) {
    return {
      leaf: null,
      diagnostic: diagnostic("authorization-multiple-leaves", "", `Multiple un-superseded leaves detected (${leaves.map((l) => l.id).join(", ")})`)
    };
  }
  return { leaf: leaves[0], diagnostic: null };
}

function copyMissingCapabilities(effective, pred) {
  if (!effective.authorized_capabilities && pred.authorized_capabilities) {
    effective.authorized_capabilities = pred.authorized_capabilities;
  }
  if (!effective.authorized_delta_objects && pred.authorized_delta_objects) {
    effective.authorized_delta_objects = pred.authorized_delta_objects;
  }
}

function hasAllCapabilities(effective) {
  return Boolean(effective.authorized_capabilities && effective.authorized_delta_objects);
}

function resolvePredecessorRecord(curr, recordsById) {
  const predId = curr.supersession?.predecessor_id;
  return predId ? recordsById.get(predId) ?? null : null;
}

function inheritCapabilities(leaf, recordsById) {
  const effective = { ...leaf };
  let curr = leaf;
  while (!hasAllCapabilities(effective)) {
    const pred = resolvePredecessorRecord(curr, recordsById);
    if (!pred) break;
    copyMissingCapabilities(effective, pred);
    curr = pred;
  }
  return effective;
}

function orderedChainFromLeaf(leaf, recordsById) {
  const chain = [];
  let curr = leaf;
  while (curr) {
    chain.push(curr);
    curr = resolvePredecessorRecord(curr, recordsById);
  }
  return chain.reverse();
}

/**
 * Resolves the unique operative leaf authorization and ordered root-to-leaf chain for an operation lineage.
 */
export function resolveEffectiveAuthority(graph, { isAncestor = null } = {}) {
  const invariantDiagnostics = validateGraphInvariants(graph);
  if (invariantDiagnostics.length > 0) {
    return { effective: null, chain: [], diagnostics: invariantDiagnostics };
  }
  const bindingError = findBindingError(graph.records, graph.recordsById, { isAncestor });
  if (bindingError) {
    return { effective: null, chain: [], diagnostics: bindingError };
  }
  const revocationError = findRevocationError(graph.records);
  if (revocationError) {
    return { effective: null, chain: [], diagnostics: revocationError };
  }
  const statusError = findStatusMutationError(graph.records) ?? findInactiveStatusError(graph.records);
  if (statusError) {
    return { effective: null, chain: [], diagnostics: statusError };
  }
  const { leaf, diagnostic: leafDiag } = resolveSingleLeaf(graph.edges, graph.recordsById);
  if (leafDiag) {
    return { effective: null, chain: [], diagnostics: [leafDiag] };
  }
  return {
    effective: inheritCapabilities(leaf, graph.recordsById),
    chain: orderedChainFromLeaf(leaf, graph.recordsById),
    diagnostics: []
  };
}

/**
 * Classifies a commit within the closed 7-operation governance taxonomy based on its changed paths.
 */
export function classifyCommitOperation(commit) {
  const paths = commit.changed_paths || [];
  if (paths.length > 0 && paths.every((p) => p.startsWith("openspec/governance/normative-precedence-pins/"))) {
    return "RESOLVE_DEBT";
  }
  return "IMPLEMENT";
}

function pathMatchesScope(path, scopePatterns) {
  if (!scopePatterns || scopePatterns.length === 0) return false;
  return scopePatterns.some((pattern) => authorizedPathMatches(path, pattern));
}

function classifyIntervalViolation(path, index, activeChain, fallbackCode) {
  const inLaterScope = activeChain.slice(index + 1).some((auth) => pathMatchesScope(path, auth.scope_paths));
  if (inLaterScope) return "retroactive-scope-violation";
  const inEarlierScope = activeChain.slice(0, index).some((auth) => pathMatchesScope(path, auth.scope_paths));
  if (inEarlierScope) return "successor-scope-violation";
  return fallbackCode;
}

function checkCommitScope(entry, activeChain, singleRootCode, diagnostics) {
  const { commit, activeAuth, index, kind } = entry;
  const paths = commit.changed_paths || [];
  const unauthorized = paths.filter((path) => !pathMatchesScope(path, activeAuth.scope_paths));
  for (const path of unauthorized) {
    const code = classifyIntervalViolation(path, index, activeChain, singleRootCode);
    const message = kind
      ? `Path "${path}" in ${kind} interval commit "${commit.hash}" not covered by ${kind} scope`
      : `Path "${path}" in commit "${commit.hash}" outside root authorization scope`;
    diagnostics.push(diagnostic(code, path, message));
  }
}

function intervalKindForIndex(index, chainLength) {
  if (chainLength <= 1) return null;
  return index === chainLength - 1 ? "successor" : "root";
}

function boundaryCommitForNextAuth(nextAuth) {
  return nextAuth.boundary_parent ?? nextAuth.introducing_commit ?? null;
}

/**
 * Maps a commit to its discrete half-open interval using set semantics:
 *   Interval i (0 <= i < k-1): Ancestors(P_{i+1}) \ Ancestors(C_i)
 *   Leaf interval (k-1):       Ancestors(HEAD) \ Ancestors(C_{k-1})
 * A commit on a side branch forked before C_B and merged after C_B is NOT an ancestor of P_B,
 * so it falls into Ancestors(HEAD) \ Ancestors(C_B) (the successor interval).
 */
function activeAuthorizationIndexByAncestry(commitHash, activeChain, isAncestor) {
  for (let index = 0; index < activeChain.length - 1; index += 1) {
    const boundary = boundaryCommitForNextAuth(activeChain[index + 1]);
    if (boundary && isAncestor(commitHash, boundary)) {
      return index;
    }
  }
  return activeChain.length - 1;
}

function partitionCommitsByAncestry(commits, activeChain, isAncestor) {
  const introducingCommits = new Set(activeChain.map((auth) => auth.introducing_commit).filter(Boolean));
  const entries = [];
  for (const commit of commits) {
    if (introducingCommits.has(commit.hash)) continue;
    const index = activeAuthorizationIndexByAncestry(commit.hash, activeChain, isAncestor);
    entries.push({
      commit,
      activeAuth: activeChain[index],
      index,
      kind: intervalKindForIndex(index, activeChain.length)
    });
  }
  return entries;
}

function partitionCommitsLinearly(commits, activeChain) {
  const rootCommit = activeChain[0]?.introducing_commit;
  const entries = [];
  let activeIndex = 0;
  for (const commit of commits) {
    if (commit.hash === rootCommit) continue;
    const nextAuth = activeChain[activeIndex + 1];
    if (nextAuth && commit.hash === nextAuth.introducing_commit) {
      activeIndex += 1;
      continue;
    }
    entries.push({
      commit,
      activeAuth: activeChain[activeIndex],
      index: activeIndex,
      kind: intervalKindForIndex(activeIndex, activeChain.length)
    });
  }
  return entries;
}

/**
 * Evaluates discrete half-open commit intervals (C_A, P_B] and (C_B, HEAD] against authorization scope paths.
 */
export function evaluateCommitIntervals(commits, rootAuth, successorAuth = null, options = {}) {
  const { isAncestor = null, diagnosticCode = "apply-scope-unauthorized", chain = null } = options;
  const activeChain = Array.isArray(chain) && chain.length > 0
    ? chain
    : [rootAuth, ...(successorAuth ? [successorAuth] : [])];
  const entries = isAncestor
    ? partitionCommitsByAncestry(commits, activeChain, isAncestor)
    : partitionCommitsLinearly(commits, activeChain);
  const diagnostics = [];
  for (const entry of entries) {
    checkCommitScope(entry, activeChain, diagnosticCode, diagnostics);
  }
  return diagnostics;
}
