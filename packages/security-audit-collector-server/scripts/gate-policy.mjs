// The server workspace's gate policy, shared by the dependency and scope gates.
//
// The server is the one workspace allowed to be a network service with
// storage, so its gates do not forbid that. They pin what it may reach
// instead: exactly three runtime packages, and Node built-ins only from an
// explicit allowlist that each slice widens on purpose, in review.

import { isBuiltin } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import ts from "typescript";

// The design caps third-party runtime dependencies at `pg` and
// `@aws-sdk/rds-signer`; the collector library is the one first-party one.
export const RUNTIME_DEPENDENCIES = Object.freeze([
  "@aws-sdk/rds-signer",
  "@bloodtrail/security-audit-collector",
  "pg",
]);

// Node built-ins authored runtime code may import. Empty while the workspace
// holds only storage; the HTTP slice adds what it needs.
export const APPROVED_BUILTINS = new Set([]);

// Integrations that stay unauthorized even here: no exporter, SIEM, analytics,
// detection, browser telemetry, queue, outbox, cryptographic chaining or
// framework. `storage` stays forbidden everywhere except the exact backend file
// `add-collector-live-poc-deployment` authorizes (`src/postgres-storage.ts`).
export const FORBIDDEN_NAME_TERMS = Object.freeze([
  "exporter", "siem", "analytics", "detection", "browser", "telemetry", "queue",
  "outbox", "storage", "cryptographic-chain", "express", "nestjs", "fastify", "nextjs",
]);

export const AUTHORIZED_STORAGE_FILES = new Set(["src/postgres-storage.ts"]);
export const AUTHORIZED_STORAGE_DIST_ARTIFACTS = new Set(["postgres-storage.js"]);
export const FORBIDDEN_EXPORT_TERMS = Object.freeze([
  "exporter", "siem", "analytics", "detection", "browser", "telemetry", "queue", "outbox", "storage",
]);

const CODE_ARTIFACT = /\.(?:[cm]?js|d\.[cm]?ts)$/;
const JS_ARTIFACT = /\.[cm]?js$/;
const DECLARATION_ARTIFACT = /\.d\.[cm]?ts$/;
const FORBIDDEN_BUILTIN_LOADERS = new Set([
  "getBuiltinModule",
  "binding",
  "_linkedBinding",
  "dlopen",
]);
const FORBIDDEN_DYNAMIC_GLOBALS = new Set(["eval", "Function", "globalThis"]);
const NON_REFERENCE_PARENT_KINDS = new Set([
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.VariableDeclaration,
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.Parameter,
  ts.SyntaxKind.BindingElement,
]);

export function forbiddenNamePattern(terms) {
  return new RegExp(`(?:^|[./_-])(${terms.join("|")})(?:[./_-]|$)`, "i");
}

function scriptKindFor(file) {
  return JS_ARTIFACT.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
}

function stringLiteralText(node) {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return null;
}

function isPropertyLabelIdentifier(node) {
  const parent = node.parent;
  if (!parent) return false;
  if (ts.isPropertyAccessExpression(parent)) return parent.name === node;
  if (ts.isQualifiedName(parent)) return parent.right === node;
  if (NON_REFERENCE_PARENT_KINDS.has(parent.kind)) return parent.name === node;
  return false;
}

function recordModuleSpecifier(node, label, specifiers, violations) {
  const literal = stringLiteralText(node);
  if (literal !== null) {
    specifiers.push(literal);
    return;
  }
  violations.push(`${label} with non-literal specifier`);
}

function callLabel(node) {
  if (node.expression.kind === ts.SyntaxKind.ImportKeyword) return "dynamic import";
  if (ts.isIdentifier(node.expression) && node.expression.text === "require") return "require()";
  return null;
}

function inspectCallExpression(node, specifiers, violations) {
  const label = callLabel(node);
  if (label === null) return;
  const specifier = node.arguments.length === 1 ? node.arguments[0] : undefined;
  recordModuleSpecifier(specifier, label, specifiers, violations);
}

function inspectPropertyAccess(node, violations) {
  const loader = node.name.text;
  if (FORBIDDEN_BUILTIN_LOADERS.has(loader)) {
    violations.push(`forbidden built-in loader "${loader}"`);
  }
}

function inspectElementAccess(node, violations) {
  const key = stringLiteralText(node.argumentExpression);
  if (key !== null && FORBIDDEN_BUILTIN_LOADERS.has(key)) {
    violations.push(`forbidden built-in loader "${key}"`);
  }
}

function inspectIdentifier(node, violations) {
  if (!FORBIDDEN_DYNAMIC_GLOBALS.has(node.text)) return;
  if (isPropertyLabelIdentifier(node)) return;
  violations.push(`forbidden dynamic global "${node.text}"`);
}

function inspectModuleNode(node, specifiers, violations) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    if (node.moduleSpecifier) recordModuleSpecifier(node.moduleSpecifier, "module declaration", specifiers, violations);
    return;
  }
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
    recordModuleSpecifier(node.moduleReference.expression, "import=", specifiers, violations);
    return;
  }
  if (ts.isImportTypeNode(node)) {
    recordModuleSpecifier(node.argument, "import-type", specifiers, violations);
  }
}

function inspectRuntimeNode(node, isDeclaration, specifiers, violations) {
  if (ts.isCallExpression(node)) {
    inspectCallExpression(node, specifiers, violations);
    return;
  }
  if (isDeclaration) return;
  if (ts.isPropertyAccessExpression(node)) {
    inspectPropertyAccess(node, violations);
    return;
  }
  if (ts.isElementAccessExpression(node)) {
    inspectElementAccess(node, violations);
    return;
  }
  if (ts.isIdentifier(node)) {
    inspectIdentifier(node, violations);
  }
}

export function inspectShippedArtifact(file, content) {
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.ESNext, true, scriptKindFor(file));
  const isDeclaration = DECLARATION_ARTIFACT.test(file);
  const specifiers = [];
  const violations = [];

  function visit(node) {
    inspectModuleNode(node, specifiers, violations);
    inspectRuntimeNode(node, isDeclaration, specifiers, violations);
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return { specifiers, violations };
}

// Classifies one specifier: "relative", "package" (an approved runtime
// dependency), "builtin" (approved), or a violation.
export function classifySpecifier(specifier) {
  if (specifier.startsWith(".")) return { kind: "relative" };
  if (RUNTIME_DEPENDENCIES.includes(specifier)) return { kind: "package" };
  if (isBuiltin(specifier)) {
    return APPROVED_BUILTINS.has(specifier)
      ? { kind: "builtin" }
      : { kind: "violation", reason: `forbidden built-in "${specifier}"` };
  }
  return { kind: "violation", reason: `undeclared dependency "${specifier}"` };
}

// Every shipped artifact under dist/ with the specifiers and violations found in its AST.
export async function shippedImports(packageRoot) {
  const distDir = resolve(packageRoot, "dist");
  const files = (await readdir(distDir, { recursive: true }))
    .map((file) => file.split("\\").join("/"))
    .filter((file) => CODE_ARTIFACT.test(file));
  const artifacts = [];
  for (const file of files) {
    const content = await readFile(resolve(distDir, file), "utf8");
    const parsed = inspectShippedArtifact(file, content);
    artifacts.push({ file, specifiers: parsed.specifiers, violations: parsed.violations });
  }
  return artifacts;
}

export function sameMembers(actual, expected) {
  const left = [...actual].sort();
  const right = [...expected].sort();
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
