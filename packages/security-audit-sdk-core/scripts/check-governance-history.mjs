import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { byCodePoint, git, packageRoot, repositoryRoot } from "./verification-helpers.mjs";
import { boundedFailure, lifecycleMetadata } from "./lifecycle-policy.mjs";
import { repositoryPathProblem } from "./repository-path.mjs";

const OBJECT_ID = /^[0-9a-f]{40}$/;
const OWNER_DECISION_KEYS = Object.freeze(["quote", "kind", "link", "question", "session"]);
const OWNER_DECISION_KINDS = Object.freeze(["typed", "selected"]);
const OWNER_DECISION_LINK = /^https:\/\/github\.com\/nandohdc\/bloodtrail\/(issues|pull)\/[1-9][0-9]*#issuecomment-[1-9][0-9]*$/;
const DP_POLICY_PATH = "openspec/governance/design-pattern-policy.json";
// Declared above RECORD_PATH, which resolves it: a const is not initialised until
// its own line runs.
const MANIFEST_FILE = "verification-lifecycle.json";
// The file that carries the records themselves. A reviewed path containing it
// would alter the reviewed content.
const RECORD_PATH = relative(repositoryRoot, resolve(packageRoot, MANIFEST_FILE)).replaceAll("\\", "/");
const BASE_OPTION = parseBaseOption(process.argv.slice(2));
const failures = [];
const verified = { governed: 0, bound: 0, merges: 0, content: 0, candidateRoots: 0 };
const records = lifecycleMetadata.governanceRecords;
const legacyRecords = loadLegacyGovernanceRecordSet();

if (records === undefined) {
  fail("governance-manifest-missing", MANIFEST_FILE, "governanceRecords is absent; governance bindings must be declared as structured data");
} else if (!Array.isArray(records) || records.length === 0) {
  fail("governance-manifest-missing", MANIFEST_FILE, `governanceRecords must be a non-empty array, found ${describe(records)}`);
} else {
  for (const [index, record] of records.entries()) checkRecord(record, labelFor(record, index));
}

if (failures.length > 0) {
  const lines = failures.map((failure) => `[${failure.id}] ${failure.file}: ${failure.message}`);
  throw new Error(`governance merge and history integrity failed:\n${[...new Set(lines)].sort(byCodePoint).join("\n")}`);
}

process.stdout.write(
  `governance history passed: ${records.length} record(s); ${verified.governed} governed commit(s) resolve; ${verified.bound} bound commit(s) are ancestors of HEAD; ${verified.merges} declared merge commit(s) have their expected parent count; ${verified.content} reviewed content object(s) bound to their declared path; ${verified.candidateRoots} candidate root tree(s) resolve\n`,
);

function fail(id, label, message) {
  failures.push(boundedFailure(id, label, message));
}

function checkRecord(record, label) {
  if (!isPlainObject(record)) {
    fail("governance-record-shape", label, `record must be an object, found ${describe(record)}`);
    return;
  }
  if (!isNonEmptyString(record.change)) {
    fail("governance-record-shape", label, "change must be a non-empty string naming the governed change");
  }
  checkCommitList(label, record, "governedCommits", false);
  checkCommitList(label, record, "boundCommits", true);
  checkMergeCommits(label, record);
  checkReviewedContent(label, record);
  checkReviewedCommit(label, record);
  checkAuthorizations(label, record);
  checkGovernanceDecision(label, record);
}

// Every declared commit must resolve. Bound commits carry the stronger property:
// they must still be reachable from HEAD, which is what a squash merge silently
// breaks and what no prose review has ever caught here.
function checkCommitList(label, record, field, requireAncestor) {
  const value = record[field];
  if (value === undefined && !requireAncestor) return;
  if (!Array.isArray(value)) {
    fail("governance-record-shape", label, `${field} must be an array of full Git commits, found ${describe(value)}`);
    return;
  }
  for (const [index, commit] of value.entries()) {
    if (!checkDeclaredCommit(label, `${field}[${index}]`, commit, requireAncestor)) continue;
    if (requireAncestor) verified.bound += 1;
    else verified.governed += 1;
  }
}

function checkDeclaredCommit(label, property, commit, requireAncestor) {
  if (!isObjectId(commit)) {
    fail("governance-commit-format", label, `${property} must be a full 40-character lowercase hexadecimal Git commit, found ${describe(commit)}`);
    return false;
  }
  if (!commitResolves(commit)) {
    fail("governance-commit-unresolvable", label, `${property} ${commit} does not resolve to a commit in this repository`);
    return false;
  }
  if (requireAncestor && !isAncestorOfHead(commit)) {
    fail("governance-commit-not-ancestor", label, `${property} ${commit} is not an ancestor of HEAD: expected reachable from HEAD, found unreachable`);
    return false;
  }
  return true;
}

function checkMergeCommits(label, record) {
  const value = record.mergeCommits;
  if (!Array.isArray(value)) {
    fail("governance-record-shape", label, `mergeCommits must be an array, empty when the change declares no merge commit, found ${describe(value)}`);
    return;
  }
  for (const [index, entry] of value.entries()) {
    if (checkMergeCommit(label, `mergeCommits[${index}]`, entry)) verified.merges += 1;
  }
}

function checkMergeCommit(label, property, entry) {
  if (!hasMergeCommitShape(entry)) {
    fail("governance-record-shape", label, `${property} must be an object with a full Git commit and an expectedParents integer of at least 1, found ${describe(entry)}`);
    return false;
  }
  if (!commitResolves(entry.commit)) {
    fail("governance-commit-unresolvable", label, `${property}.commit ${entry.commit} does not resolve to a commit in this repository`);
    return false;
  }
  const actualParents = parentCount(entry.commit);
  if (actualParents !== entry.expectedParents) {
    fail("governance-merge-parent-count", label, `${property} ${entry.commit}: expected ${entry.expectedParents} parents, found ${actualParents}`);
    return false;
  }
  return true;
}

// A tree identifier survives squash merge, rebase, and cherry-pick, and can be
// named by a later commit without the self-reference a commit hash would need.
//
// Resolving it is what makes the binding mean something. The declared object must
// be the object the declared path resolves to — first inside the candidate root
// tree the record names, and always somewhere in history reachable from HEAD.
// Only the second is mandatory: the candidate commit is not the commit that signs
// it, so a squash merge lands the signing commit's tree on the mainline and
// orphans the candidate's root tree. Requiring that root to resolve forever would
// turn the mainline red; requiring the path-to-object binding to be carried by
// history is what actually survives.
function checkReviewedContent(label, record) {
  const value = record.reviewedContent;
  if (value === undefined) return;
  if (!hasReviewedContentShape(value)) {
    fail("governance-record-shape", label, `reviewedContent must be an object with kind "tree", an optional candidateRoot object id, and a non-empty entries array of {path, object}, found ${describe(value)}`);
    return;
  }
  const candidateRoot = resolveCandidateRoot(label, value);
  for (const [index, entry] of value.entries.entries()) {
    checkReviewedEntry(label, `reviewedContent.entries[${index}]`, entry, candidateRoot);
  }
}

/** Returns the root tree to resolve paths against, or null when unavailable. */
function resolveCandidateRoot(label, value) {
  if (value.candidateRoot === undefined) return null;
  const type = objectType(value.candidateRoot);
  if (type === null) {
    // Reported, not silently skipped: this is the expected post-squash state.
    process.stdout.write(`governance content: candidate root ${value.candidateRoot} for ${label} is absent from this repository; path bindings are verified against history only\n`);
    return null;
  }
  if (type !== "tree") {
    fail("governance-content-root-not-tree", label, `reviewedContent.candidateRoot ${value.candidateRoot}: expected object type tree, found ${type}`);
    return null;
  }
  verified.candidateRoots += 1;
  return value.candidateRoot;
}

function checkReviewedEntry(label, property, entry, candidateRoot) {
  if (!hasReviewedEntryShape(entry)) {
    fail("governance-record-shape", label, `${property} must be an object with a repository-relative path and a full object id, found ${describe(entry)}`);
    return;
  }
  const problem = repositoryPathProblem(entry.path);
  if (problem) {
    fail("governance-content-path-invalid", label, `${property}.path ${JSON.stringify(entry.path)} ${problem}`);
    return;
  }
  if (containsRecord(entry.path)) {
    fail("governance-content-self-referential", label, `${property}.path ${entry.path} contains ${RECORD_PATH}, the record that binds it: signing would change the reviewed content`);
    return;
  }
  if (!checkReviewedObject(label, property, entry, candidateRoot)) return;
  verified.content += 1;
}

function checkReviewedObject(label, property, entry, candidateRoot) {
  const type = objectType(entry.object);
  if (type === null) {
    fail("governance-content-object-unresolvable", label, `${property}.object ${entry.object} does not resolve to an object in this repository`);
    return false;
  }
  if (type !== "tree") {
    fail("governance-content-object-not-tree", label, `${property}.object ${entry.object}: expected object type tree, found ${type}`);
    return false;
  }
  if (candidateRoot !== null) {
    const resolved = resolveInTree(candidateRoot, entry.path);
    if (resolved === null) {
      fail("governance-content-path-unresolved", label, `${property}.path ${entry.path} does not resolve under candidate root ${candidateRoot}`);
      return false;
    }
    if (resolved !== entry.object) {
      fail("governance-content-object-mismatch", label, `${property} ${entry.path} under candidate root ${candidateRoot}: expected ${resolved}, found ${entry.object}`);
      return false;
    }
  }
  if (!carriedAtPath(entry.path, entry.object)) {
    fail("governance-content-object-unreachable", label, `${property}.object ${entry.object} is not carried at ${entry.path} by any commit reachable from HEAD: expected a binding history preserves, found none`);
    return false;
  }
  return true;
}

// The durable half. HEAD is tried first because a record signed on top of its
// candidate binds subtrees the signing commit did not touch; the walk covers the
// case where the mainline has moved on since.
function carriedAtPath(path, object) {
  if (resolveInTree("HEAD", path) === object) return true;
  const commits = (quietGit(["rev-list", "HEAD", "--", path]) ?? "").split("\n").filter(Boolean);
  return commits.some((commit) => resolveInTree(commit, path) === object);
}

function containsRecord(path) {
  if (path === RECORD_PATH) return true;
  return RECORD_PATH.startsWith(`${path}/`);
}

function checkReviewedCommit(label, record) {
  const value = record.reviewedCommit;
  if (value === undefined) return;
  if (!isObjectId(value)) {
    fail("governance-commit-format", label, `reviewedCommit must be a full 40-character lowercase hexadecimal Git commit, found ${describe(value)}`);
    return;
  }
  if (!commitResolves(value)) {
    fail("governance-commit-unresolvable", label, `reviewedCommit ${value} does not resolve to a commit in this repository`);
  }
}

function checkAuthorizations(label, record) {
  const value = record.authorizations;
  if (!isPlainObject(value)) {
    fail("governance-authorization-missing", label, `authorizations must be an object with granted and withheld arrays, found ${describe(value)}`);
    return;
  }
  for (const field of ["granted", "withheld"]) {
    if (isStringArray(value[field])) continue;
    fail("governance-authorization-missing", label, `authorizations.${field} must be an array of non-empty strings, found ${describe(value[field])}`);
  }
  if (isEmptyArray(value.withheld)) {
    fail("governance-authorization-missing", label, "authorizations.withheld must state what remains unauthorized; an empty list asserts unlimited authorization");
  }
}

function checkGovernanceDecision(label, record) {
  if (!isNonEmptyStringArray(record.assuranceLimitations)) {
    fail("governance-record-shape", label, `assuranceLimitations must be a non-empty array of strings, found ${describe(record.assuranceLimitations)}`);
  }
  if (!hasReviewerShape(record.reviewer)) {
    fail("governance-reviewer-missing", label, `a governance record must name reviewer.name, found ${describe(record.reviewer)}`);
  }
  if (!bindsReviewedContent(record)) {
    fail("governance-content-binding-missing", label, "a governance record must bind reviewedContent, or declare legacyCommitBinding with a legacyReason; a commit hash alone is not an accepted binding");
  }
  if (isLegacyRecord(record)) return;
  checkOwnerDecisionField(label, record.ownerDecision);
}

function checkOwnerDecisionField(label, decision) {
  if (decision === undefined) {
    fail("owner-decision-missing", label, "non-legacy governance record must carry ownerDecision");
    return;
  }
  if (!isPlainObject(decision)) {
    fail("owner-decision-shape", label, "ownerDecision must be a closed object");
    return;
  }
  const extraKey = Object.keys(decision).find((key) => !OWNER_DECISION_KEYS.includes(key));
  if (extraKey !== undefined) {
    fail("owner-decision-shape", label, `ownerDecision carries undeclared key ${extraKey}`);
    return;
  }
  checkOwnerDecisionFields(label, decision);
}

function checkOwnerDecisionFields(label, decision) {
  if (!isNonEmptyTrimmed(decision.quote)) {
    fail("owner-decision-quote-invalid", label, "ownerDecision.quote must be a non-empty string without leading or trailing whitespace");
  }
  if (!OWNER_DECISION_KINDS.includes(decision.kind)) {
    fail("owner-decision-shape", label, "ownerDecision.kind must be typed or selected");
  } else {
    checkOwnerDecisionKindMeta(label, decision);
  }
  if (typeof decision.link !== "string" || !OWNER_DECISION_LINK.test(decision.link)) {
    fail("owner-decision-link-invalid", label, "ownerDecision.link must target an issue or pull-request comment on nandohdc/bloodtrail");
  }
}

function checkOwnerDecisionKindMeta(label, decision) {
  if (decision.question !== undefined && !isNonEmptyTrimmed(decision.question)) {
    fail("owner-decision-shape", label, "ownerDecision.question must be a non-empty trimmed string");
  }
  if (decision.kind === "selected" && !isNonEmptyTrimmed(decision.question)) {
    fail("owner-decision-shape", label, "selected ownerDecision must carry question");
  }
  if (decision.session !== undefined && !isNonEmptyTrimmed(decision.session)) {
    fail("owner-decision-shape", label, "ownerDecision.session must be a non-empty trimmed string");
  }
}

function isLegacyRecord(record) {
  if (legacyRecords.size === 0) return false;
  return legacyRecords.has(canonicalJson(record));
}

function loadLegacyGovernanceRecordSet() {
  const baseline = resolveTrustedLegacyBaselineCommit();
  if (!baseline) return new Set();
  const baselineText = quietGit(["show", `${baseline}:${RECORD_PATH}`]);
  if (!baselineText) return new Set();
  try {
    const parsed = JSON.parse(baselineText);
    const list = Array.isArray(parsed?.governanceRecords) ? parsed.governanceRecords : [];
    return new Set(list.map(canonicalJson));
  } catch {
    return new Set();
  }
}

function parseBaseOption(args) {
  const index = args.indexOf("--base");
  if (index === -1 || index + 1 >= args.length) return null;
  return args[index + 1];
}

function resolveCommitRef(ref) {
  const out = quietGit(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  return out ? out.trim() : null;
}

function candidateBaseRefs() {
  const ghBase = process.env.GITHUB_BASE_REF;
  const refs = ["refs/remotes/origin/main", "refs/heads/main"];
  return ghBase ? [`refs/remotes/origin/${ghBase}`, ...refs] : refs;
}

function isUsableBaseCandidate(ref, resolved, head) {
  if (!resolved) return false;
  if (ref !== "refs/heads/main") return true;
  return resolved !== head;
}

function resolveProtectedBaseCommit() {
  if (BASE_OPTION) return resolveCommitRef(BASE_OPTION);
  const head = resolveCommitRef("HEAD");
  for (const ref of candidateBaseRefs()) {
    const resolved = resolveCommitRef(ref);
    if (!isUsableBaseCandidate(ref, resolved, head)) continue;
    return quietGit(["merge-base", "HEAD", resolved])?.trim() ?? resolved;
  }
  return null;
}

function readCandidateOwnerRule() {
  const policyPath = resolve(repositoryRoot, DP_POLICY_PATH);
  if (!existsSync(policyPath)) return undefined;
  try {
    return JSON.parse(readFileSync(policyPath, "utf8"))?.owner_decision_rule;
  } catch {
    return null;
  }
}

function readOwnerRuleAtCommit(commit) {
  const raw = quietGit(["show", `${commit}:${DP_POLICY_PATH}`]);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw)?.owner_decision_rule;
  } catch {
    return null;
  }
}

function findEarliestOwnerRule() {
  const commitsText = quietGit(["log", "--reverse", "--format=%H", "HEAD", "--", DP_POLICY_PATH]);
  if (!commitsText) return null;
  for (const commit of commitsText.split(/\r?\n/).filter(Boolean)) {
    const rule = readOwnerRuleAtCommit(commit);
    if (rule !== undefined) return { anchor: resolveCommitRef("HEAD"), rule };
  }
  return null;
}

function validPinOnCommit(pin, anchorCommit) {
  if (!anchorCommit || !isObjectId(pin)) return null;
  return quietGit(["merge-base", "--is-ancestor", pin, anchorCommit]) !== null ? pin : null;
}

function findTrustedRule(protectedBase) {
  const protectedRule = protectedBase ? readOwnerRuleAtCommit(protectedBase) : undefined;
  if (protectedRule !== undefined) return { anchor: protectedBase, rule: protectedRule };
  return protectedBase === null ? findEarliestOwnerRule() : null;
}

function resolveTrustedLegacyBaselineCommit() {
  const candidateRule = readCandidateOwnerRule();
  const protectedBase = resolveProtectedBaseCommit();
  const trusted = findTrustedRule(protectedBase);
  if (trusted !== null) {
    if (canonicalJson(candidateRule) !== canonicalJson(trusted.rule)) {
      fail("legacy-baseline-tampered", DP_POLICY_PATH, "candidate owner_decision_rule differs from the protected baseline");
    }
    return validPinOnCommit(trusted.rule?.legacy_baseline_commit, trusted.anchor);
  }
  if (candidateRule === undefined) return null;
  const bootstrapPin = validPinOnBaseCommit(candidateRule, protectedBase);
  if (bootstrapPin !== null) return bootstrapPin;
  fail("legacy-baseline-invalid", DP_POLICY_PATH, "legacy_baseline_commit must resolve as an ancestor of the protected base");
  return null;
}

function validPinOnBaseCommit(candidateRule, protectedBase) {
  return validPinOnCommit(candidateRule?.legacy_baseline_commit, protectedBase);
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (isPlainObject(value)) {
    const entries = Object.keys(value).sort(byCodePoint).map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

function bindsReviewedContent(record) {
  if (record.reviewedContent !== undefined) return true;
  if (record.legacyCommitBinding !== true) return false;
  return isNonEmptyString(record.legacyReason);
}

function hasMergeCommitShape(entry) {
  if (!isPlainObject(entry)) return false;
  if (!isObjectId(entry.commit)) return false;
  if (!Number.isInteger(entry.expectedParents)) return false;
  return entry.expectedParents >= 1;
}

function hasReviewedContentShape(value) {
  if (!isPlainObject(value)) return false;
  if (value.kind !== "tree") return false;
  if (value.candidateRoot !== undefined && !isObjectId(value.candidateRoot)) return false;
  if (!Array.isArray(value.entries)) return false;
  return value.entries.length > 0;
}

function hasReviewedEntryShape(entry) {
  if (!isPlainObject(entry)) return false;
  if (typeof entry.path !== "string") return false;
  return isObjectId(entry.object);
}

function hasReviewerShape(reviewer) {
  if (!isPlainObject(reviewer)) return false;
  return isNonEmptyString(reviewer.name);
}

function labelFor(record, index) {
  if (!isPlainObject(record)) return `governanceRecords[${index}]`;
  if (!isNonEmptyString(record.change)) return `governanceRecords[${index}]`;
  return record.change;
}

function isPlainObject(value) {
  if (value === null) return false;
  if (Array.isArray(value)) return false;
  return typeof value === "object";
}

function isNonEmptyString(value) {
  if (typeof value !== "string") return false;
  return value.length > 0;
}

function isNonEmptyTrimmed(value) {
  if (typeof value !== "string") return false;
  if (value.length === 0) return false;
  return value.trim() === value;
}

function isObjectId(value) {
  if (typeof value !== "string") return false;
  return OBJECT_ID.test(value);
}

function isStringArray(value) {
  if (!Array.isArray(value)) return false;
  return value.every(isNonEmptyString);
}

function isNonEmptyStringArray(value) {
  if (!isStringArray(value)) return false;
  return value.length > 0;
}

function isEmptyArray(value) {
  if (!Array.isArray(value)) return false;
  return value.length === 0;
}

function commitResolves(commit) {
  return quietGit(["rev-parse", "--verify", "--quiet", `${commit}^{commit}`]) !== null;
}

function isAncestorOfHead(commit) {
  return quietGit(["merge-base", "--is-ancestor", commit, "HEAD"]) !== null;
}

function parentCount(commit) {
  return git(["rev-list", "--parents", "-n", "1", commit]).trim().split(/\s+/).filter(Boolean).length - 1;
}

function objectType(object) {
  return quietGit(["cat-file", "-t", object])?.trim() ?? null;
}

/** The object a path resolves to inside a revision or tree, or null. */
function resolveInTree(revision, path) {
  return quietGit(["rev-parse", "--verify", "--quiet", `${revision}:${path}`])?.trim() ?? null;
}

// Git reports "this is not true" as a non-zero exit, which the shared helper
// raises. These probes ask questions whose negative answer is a finding rather
// than an error, so a rejection is caught and reported as null — the same
// shape check-git-state.mjs uses for its empty-index probe.
function quietGit(args) {
  try {
    return git(args);
  } catch {
    return null;
  }
}

function describe(value) {
  if (value === undefined) return "nothing";
  if (value === null) return "null";
  if (Array.isArray(value)) return `an array of ${value.length}`;
  if (typeof value === "object") return "an object";
  return JSON.stringify(value);
}
