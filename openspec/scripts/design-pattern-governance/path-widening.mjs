/**
 * R14 — benign path-class widening enforcement.
 *
 * The scenario: candidate policy broadens an exempt or benign path class
 * without acknowledgement, baseline verification SHALL reject the change.
 * `documentation_only` is the exempt/benign class. This rule compares the
 * candidate policy against the baseline policy at the merge base over the
 * tracked-path universe, and demands an exactly-bound reviewer acknowledgement
 * on the signed governance record for every widening event it detects.
 *
 * The rule lives in checker code — not in the policy it judges — so the
 * dual check's trusted baseline checker evaluates it too, and a future change
 * that edits the rule away is itself judged by the baseline copy that still
 * has it. Nothing here consults commit messages, task checkboxes, or PR state.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { blobAt, isAncestor, objectAtPath, resolveCommit, trackedPaths } from "./git.mjs";
import { classifyPath } from "./perimeter.mjs";
import { longestMatch } from "./paths.mjs";
import { byCodePoint } from "./diagnostics.mjs";

const BENIGN_CLASS = "documentation_only";
const ACK_FIELD = "pathClassWideningAcknowledgement";
const ACK_KEYS = Object.freeze(["acknowledged", "baselineCommit", "reason", "paths"]);
const OWNER_DECISION_KEYS = Object.freeze(["quote", "kind", "link", "question", "session"]);
const OWNER_DECISION_KINDS = Object.freeze(["typed", "selected"]);
const OWNER_DECISION_LINK = /^https:\/\/github\.com\/nandohdc\/bloodtrail\/(issues|pull)\/[1-9][0-9]*#issuecomment-[1-9][0-9]*$/;
const DP_POLICY_PATH = "openspec/governance/design-pattern-policy.json";
const OBJECT_ID = /^[0-9a-f]{40}$/;
const MIN_REASON_LENGTH = 20;
const PATTERN_KEY = /^pattern:/;

/**
 * @param {{ base: string, policyPath: string, policy: object, cwd: string, sink: object }} args
 */
export function checkPathClassWidening({ base, policyPath, policy, cwd, sink }) {
  if (typeof base !== "string" || base.length === 0) return;

  const baselinePolicy = readBaselinePolicy(base, policyPath, cwd, sink);
  if (baselinePolicy === null) return;

  const events = detectWideningEvents({ baselinePolicy, candidatePolicy: policy, cwd, base, policyPath, sink });
  if (events === null || events.length === 0) return;

  const acknowledgement = resolveAcknowledgement(policy, base, cwd, sink);
  if (acknowledgement === null) {
    reportUnacknowledged(events, policyPath, sink);
    return;
  }

  reportAcknowledgementFailures(acknowledgement, { events, base, policyPath, sink });
}

/**
 * The baseline policy at the merge base, or null. A null blob means the policy
 * did not exist at the base — there is nothing to widen from, mirroring the
 * schema-evolution precedent. Unparseable baseline bytes fail closed with a
 * distinct id rather than reading as "no widening possible".
 */
function readBaselinePolicy(base, policyPath, cwd, sink) {
  const text = blobAt(base, policyPath, cwd);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    sink.fail("baseline-policy-invalid-json", policyPath,
      "the baseline copy of the policy does not parse; widening cannot be judged");
    return null;
  }
}

/**
 * Widening events, sorted by key for determinism, or null when the tracked
 * universe is unreadable. Two event kinds: a path that existed at the base and
 * was reclassified into `documentation_only`, and a `documentation_only`
 * pattern added by the candidate policy that matches no tracked path — the one
 * case the path events cannot see. A path introduced together with its benign
 * classification is normal flow, not a widening: it had no prior scrutiny to
 * weaken, so it produces no event. A pattern that reclassifies tracked paths
 * is judged through those paths; a pattern matching nothing today is judged at
 * the moment the benign class broadens, not the day a future path matches it.
 */
function detectWideningEvents({ baselinePolicy, candidatePolicy, cwd, base, policyPath, sink }) {
  const paths = trackedPaths(cwd);
  if (paths === null) {
    sink.fail("history-unavailable", policyPath,
      "cannot enumerate tracked paths to compare path classifications");
    return null;
  }
  const events = [
    ...pathReclassificationEvents(paths, { baselinePolicy, candidatePolicy, base, cwd }),
    ...unmatchedBenignPatternEvents(paths, { baselinePolicy, candidatePolicy }),
  ];
  return events.sort((left, right) => byCodePoint(left.key, right.key));
}

function pathReclassificationEvents(paths, { baselinePolicy, candidatePolicy, base, cwd }) {
  const events = [];
  for (const path of paths) {
    const event = reclassificationEvent(path, { baselinePolicy, candidatePolicy, base, cwd });
    if (event !== null) events.push(event);
  }
  return events;
}

function reclassificationEvent(path, { baselinePolicy, candidatePolicy, base, cwd }) {
  if (objectAtPath(base, path, cwd) === null) return null;
  const before = classifyPath(path, baselinePolicy);
  const after = classifyPath(path, candidatePolicy);
  if (after !== BENIGN_CLASS) return null;
  if (before === BENIGN_CLASS) return null;
  return { key: path, kind: "path", before };
}

function unmatchedBenignPatternEvents(paths, { baselinePolicy, candidatePolicy }) {
  const before = new Set(documentationPatterns(baselinePolicy));
  const events = [];
  for (const pattern of documentationPatterns(candidatePolicy)) {
    if (before.has(pattern)) continue;
    if (patternMatchesTrackedPath(paths, pattern)) continue;
    events.push({ key: `pattern:${pattern}`, kind: "pattern" });
  }
  return events;
}

function patternMatchesTrackedPath(paths, pattern) {
  return paths.some((path) => longestMatch(path, [pattern]) !== null);
}

function documentationPatterns(policy) {
  const entry = (policy?.path_classes ?? []).find((candidate) => candidate.class === BENIGN_CLASS);
  return Array.isArray(entry?.patterns) ? entry.patterns : [];
}

/**
 * The signed record carrying the acknowledgement field, or null after a
 * diagnostic. Exactly one signed record may carry it; its shape must be the
 * exact closed field set. The record's binding to an exact technical commit is
 * the review-freshness verifier's job — this rule only consumes the field.
 */
function resolveAcknowledgement(policy, base, cwd, sink) {
  const recordPath = policy?.review_freshness?.record_path;
  const source = readRecordSource(recordPath, cwd, sink);
  if (source === null) return null;

  const carriers = source.records.filter((record) => isRecord(record) && record[ACK_FIELD] !== undefined);
  if (carriers.length === 0) {
    sink.fail("path-class-widening-acknowledgement-absent", recordPath,
      "path classifications were widened and no signed governance record carries an acknowledgement");
    return null;
  }
  if (carriers.length > 1) {
    sink.fail("path-class-widening-acknowledgement-ambiguous", recordPath,
      `exactly one signed governance record may carry ${ACK_FIELD}, found ${carriers.length}`);
    return null;
  }

  const shapeProblem = acknowledgementShapeProblem(carriers[0], { base, cwd, policy, recordPath });
  if (shapeProblem !== null) {
    sink.fail("path-class-widening-acknowledgement-invalid", recordPath, shapeProblem);
    return null;
  }
  return { acknowledgement: carriers[0][ACK_FIELD], recordPath };
}

function readRecordSource(recordPath, cwd, sink) {
  if (typeof recordPath !== "string" || recordPath.length === 0) {
    sink.fail("path-class-widening-acknowledgement-absent", "review_freshness",
      "the policy names no signed-record source; widening cannot be acknowledged");
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(blobAt("HEAD", recordPath, cwd) ?? "");
  } catch {
    sink.fail("path-class-widening-acknowledgement-absent", recordPath,
      "the signed-record source is unreadable; a widening it cannot acknowledge is unacknowledged");
    return null;
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.governanceRecords)) return null;
  return { records: parsed.governanceRecords };
}

/** Shape checks in declaration order: the first violation reported is the first one. */
const SHAPE_CHECKS = Object.freeze([
  fieldIsObjectProblem,
  unknownKeyProblem,
  ownerDecisionCarrierProblem,
  acknowledgedProblem,
  baselineCommitProblem,
  reasonProblem,
  pathsProblem,
]);

/** A human-readable shape violation, or null when the field is exactly right. */
function acknowledgementShapeProblem(record, context) {
  const field = record[ACK_FIELD];
  for (const check of SHAPE_CHECKS) {
    const problem = check(field, record, context);
    if (problem !== null) return problem;
  }
  return null;
}

function fieldIsObjectProblem(field) {
  return isRecord(field) ? null : `${ACK_FIELD} must be an object`;
}

function unknownKeyProblem(field) {
  const unknown = Object.keys(field).find((key) => !ACK_KEYS.includes(key));
  return unknown === undefined ? null : `${ACK_FIELD} carries undeclared field ${unknown}`;
}

function ownerDecisionCarrierProblem(_field, record, context) {
  const problemCode = governanceDecisionProblemCode({
    cwd: context.cwd,
    record,
    recordPath: context.recordPath,
    base: context.base,
    policy: context.policy,
  });
  if (problemCode === null) return null;
  return `${ACK_FIELD} must sit on a governance record carrying a valid ownerDecision (${problemCode})`;
}

/** Returns null when an ownerDecision entry is valid, or the bounded diagnostic code on failure. */
export function ownerDecisionProblemCode(entry) {
  const shapeCode = ownerDecisionEntryShapeCode(entry);
  if (shapeCode !== null) return shapeCode;
  if (!isTrimmedText(entry.quote)) return "owner-decision-quote-invalid";
  return ownerDecisionMetaCode(entry);
}

function ownerDecisionEntryShapeCode(entry) {
  if (entry === undefined) return "owner-decision-missing";
  if (!isRecord(entry)) return "owner-decision-shape";
  return Object.keys(entry).some((key) => !OWNER_DECISION_KEYS.includes(key)) ? "owner-decision-shape" : null;
}

function ownerDecisionMetaCode(entry) {
  if (!OWNER_DECISION_KINDS.includes(entry.kind)) return "owner-decision-shape";
  if (!isOptionalTrimmedText(entry.question)) return "owner-decision-shape";
  if (entry.kind === "selected" && !isTrimmedText(entry.question)) return "owner-decision-shape";
  if (!isOptionalTrimmedText(entry.session)) return "owner-decision-shape";
  return isOwnerDecisionLink(entry.link) ? null : "owner-decision-link-invalid";
}

function isOptionalTrimmedText(value) {
  return value === undefined || isTrimmedText(value);
}

function isOwnerDecisionLink(link) {
  return typeof link === "string" && OWNER_DECISION_LINK.test(link);
}

/** Returns null when a governanceRecords[] entry is either legacy at baseline or has a valid ownerDecision. */
export function governanceDecisionProblemCode({ cwd, record, recordPath, base = null, policy = null }) {
  const trusted = readTrustedLegacyBaseline({ cwd, base, policy });
  if (trusted.problemCode !== null) return trusted.problemCode;
  if (matchesLegacyRecord(cwd, record, recordPath, trusted.commit)) return null;
  return ownerDecisionProblemCode(record?.ownerDecision);
}

function isTrimmedText(value) {
  return typeof value === "string" && value.length > 0 && value.trim() === value;
}

function readCandidateOwnerRule(cwd, policyOverride) {
  if (policyOverride?.owner_decision_rule !== undefined) return policyOverride.owner_decision_rule;
  const policyFile = resolve(cwd, DP_POLICY_PATH);
  if (!existsSync(policyFile)) return undefined;
  try {
    return JSON.parse(readFileSync(policyFile, "utf8"))?.owner_decision_rule;
  } catch {
    return null;
  }
}

function resolveExplicitBase(cwd, base) {
  if (typeof base !== "string" || base.length === 0) return null;
  return resolveCommit(base, cwd);
}

function resolveFallbackMainBase(cwd) {
  const localMain = resolveCommit("refs/heads/main", cwd);
  if (!localMain) return null;
  const head = resolveCommit("HEAD", cwd);
  return localMain === head ? null : localMain;
}

function resolveProtectedBase(cwd, base) {
  const argBase = resolveExplicitBase(cwd, base);
  const originMain = resolveCommit("refs/remotes/origin/main", cwd);
  if (argBase) {
    if (originMain && isAncestor(argBase, originMain, cwd)) return originMain;
    return argBase;
  }
  return originMain ?? resolveFallbackMainBase(cwd);
}

function readProtectedOwnerRule(cwd, protectedBase) {
  if (!protectedBase) return undefined;
  const raw = blobAt(protectedBase, DP_POLICY_PATH, cwd);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw)?.owner_decision_rule;
  } catch {
    return null;
  }
}

function validPinOnBase(cwd, pin, protectedBase) {
  if (!protectedBase) return null;
  if (typeof pin !== "string") return null;
  if (!OBJECT_ID.test(pin)) return null;
  return isAncestor(pin, protectedBase, cwd) ? pin : null;
}

function readTrustedLegacyBaseline({ cwd, base, policy }) {
  const candidateRule = readCandidateOwnerRule(cwd, policy);
  const protectedBase = resolveProtectedBase(cwd, base);
  const protectedRule = readProtectedOwnerRule(cwd, protectedBase);
  if (protectedRule !== undefined) {
    const problemCode = canonicalValueJson(candidateRule) === canonicalValueJson(protectedRule)
      ? null
      : "legacy-baseline-tampered";
    return { commit: validPinOnBase(cwd, protectedRule?.legacy_baseline_commit, protectedBase), problemCode };
  }
  if (candidateRule === undefined) return { commit: null, problemCode: null };
  const bootstrapPin = validPinOnBase(cwd, candidateRule?.legacy_baseline_commit, protectedBase);
  return bootstrapPin !== null
    ? { commit: bootstrapPin, problemCode: null }
    : { commit: null, problemCode: "legacy-baseline-invalid" };
}

function matchesLegacyRecord(cwd, record, recordPath, legacyBaseline) {
  if (!legacyBaseline || !isRecord(record)) return false;
  const raw = blobAt(legacyBaseline, recordPath, cwd);
  if (raw === null) return false;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.governanceRecords)) return false;
    const target = canonicalValueJson(record);
    return parsed.governanceRecords.some((entry) => canonicalValueJson(entry) === target);
  } catch {
    return false;
  }
}

function canonicalValueJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalValueJson).join(",")}]`;
  if (isRecord(value)) {
    const entries = Object.keys(value).sort(byCodePoint).map((k) => `${JSON.stringify(k)}:${canonicalValueJson(value[k])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

function acknowledgedProblem(field) {
  return field.acknowledged === true ? null : `${ACK_FIELD}.acknowledged must be true; a recorded denial is not an acknowledgement`;
}

function baselineCommitProblem(field) {
  const wellFormed = typeof field.baselineCommit === "string" && OBJECT_ID.test(field.baselineCommit);
  return wellFormed ? null : `${ACK_FIELD}.baselineCommit must be a full Git commit id`;
}

function reasonProblem(field) {
  const substantive = typeof field.reason === "string" && field.reason.trim().length >= MIN_REASON_LENGTH;
  return substantive ? null : `${ACK_FIELD}.reason must be reviewer prose of at least ${MIN_REASON_LENGTH} characters`;
}

function pathsProblem(field) {
  if (!Array.isArray(field.paths) || field.paths.length === 0) {
    return `${ACK_FIELD}.paths must be a non-empty array`;
  }
  for (const path of field.paths) {
    const problem = pathEntryProblem(path);
    if (problem !== null) return problem;
  }
  return null;
}

function pathEntryProblem(path) {
  if (typeof path !== "string" || path.length === 0) return `${ACK_FIELD}.paths carries an empty entry`;
  if (PATTERN_KEY.test(path)) return null;
  if (path.includes("..")) return malformedPathEntry(path);
  if (path.startsWith("/")) return malformedPathEntry(path);
  if (path.includes("\\")) return malformedPathEntry(path);
  return null;
}

function malformedPathEntry(path) {
  return `${ACK_FIELD}.paths carries a malformed entry ${path}`;
}

/**
 * Compares the acknowledgement against what the rule actually detected. The
 * declared baseline must be the one actually compared, and the declared path
 * keys must equal the detected event keys as an exact set — a superset cannot
 * pre-approve widens nobody reviewed, and a subset leaves widens unacknowledged.
 */
function reportAcknowledgementFailures({ acknowledgement, recordPath }, { events, base, policyPath, sink }) {
  let matched = true;
  if (acknowledgement.baselineCommit !== base) {
    matched = false;
    sink.fail("path-class-widening-acknowledgement-stale", recordPath,
      `the acknowledgement names baseline ${acknowledgement.baselineCommit.slice(0, 12)}, not ${base.slice(0, 12)}`);
  }
  if (!pathKeysMatch(acknowledgement.paths, events)) {
    matched = false;
    sink.fail("path-class-widening-acknowledgement-incomplete", recordPath,
      "the acknowledged paths are not exactly the widening events the comparison detected");
  }
  if (matched) return;
  // An unmatched acknowledgement acknowledges nothing; every event still stands.
  for (const event of events) {
    sink.fail("path-class-widening-unacknowledged", diagnosticPath(event, policyPath), eventMessage(event));
  }
}

function pathKeysMatch(declaredPaths, events) {
  const declared = new Set(declaredPaths);
  const detected = events.map((event) => event.key);
  if (declared.size !== detected.length) return false;
  return detected.every((key) => declared.has(key));
}

function reportUnacknowledged(events, policyPath, sink) {
  for (const event of events) {
    sink.fail("path-class-widening-unacknowledged", diagnosticPath(event, policyPath), eventMessage(event));
  }
}

function diagnosticPath(event, policyPath) {
  return event.kind === "path" ? event.key : policyPath;
}

function eventMessage(event) {
  if (event.kind === "pattern") {
    return `${BENIGN_CLASS} gains ${event.key}, broadening the benign class without acknowledgement`;
  }
  return `${event.key} moves from ${event.before} to ${BENIGN_CLASS} without acknowledgement`;
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
