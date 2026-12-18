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

// Node built-ins authored runtime code may import. Widened explicitly per slice
// in review: task 2.7 (#980) adds `node:fs` (reading the bundled RDS global CA
// PEM and mounted API keys) and `node:url` (resolving the bundled PEM path and
// validating local DB connection URLs); tasks 3.1-3.2 (#981) add `node:crypto`
// (SHA-256 and `timingSafeEqual` for API-key authentication) and `node:http`
// (plain HTTP ingress server).
export const APPROVED_BUILTINS = new Set(["node:crypto", "node:fs", "node:http", "node:url"]);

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

// Built-in loader properties and dynamic-code globals are checked alongside the
// global allowlist so computed-property, Reflect, and globalThis/global evasions
// all fail closed.
const FORBIDDEN_BUILTIN_LOADERS = new Set([
  "getBuiltinModule",
  "binding",
  "_linkedBinding",
  "dlopen",
]);

// Safe ECMAScript + WHATWG globals only (mirrors the collector library's
// platform-coupling policy, deliberately omitting `globalThis`, `global`, `eval`,
// `Function`, `process`, `require`, `module`, `Buffer`, `fetch`, etc.).
export const LANGUAGE_GLOBALS = new Set([
  "Array", "ArrayBuffer", "AsyncFunction", "AsyncGenerator", "AsyncGeneratorFunction",
  "AsyncIterator", "Atomics", "BigInt", "BigInt64Array", "BigUint64Array", "Boolean",
  "DataView", "Date", "Error", "EvalError", "Float16Array", "Float32Array", "Float64Array",
  "Generator", "GeneratorFunction", "Int8Array", "Int16Array", "Int32Array",
  "Intl", "Iterator", "JSON", "Map", "Math", "Number", "Object", "Promise", "Proxy",
  "RangeError", "ReferenceError", "Reflect", "RegExp", "Set", "SharedArrayBuffer",
  "String", "Symbol", "SyntaxError", "TextDecoder", "TextEncoder", "TypeError", "URIError",
  "Uint8Array", "Uint8ClampedArray", "Uint16Array", "Uint32Array", "WeakMap", "WeakRef",
  "WeakSet", "decodeURI", "decodeURIComponent", "encodeURI", "encodeURIComponent", "escape",
  "isFinite", "isNaN", "parseFloat", "parseInt", "structuredClone", "unescape", "undefined",
  "setTimeout", "clearTimeout",
]);

// Host globals authored runtime code may read. Empty while only storage lives
// here; later slices widen it explicitly in review when reading config/env.
export const APPROVED_HOST_GLOBALS = new Set([]);

const NAME_DECLARATION_KINDS = new Set([
  ts.SyntaxKind.VariableDeclaration,
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.FunctionExpression,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.ClassExpression,
  ts.SyntaxKind.Parameter,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.PropertySignature,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.MethodSignature,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.EnumDeclaration,
  ts.SyntaxKind.EnumMember,
  ts.SyntaxKind.TypeAliasDeclaration,
  ts.SyntaxKind.InterfaceDeclaration,
  ts.SyntaxKind.TypeParameter,
  ts.SyntaxKind.ModuleDeclaration,
  ts.SyntaxKind.NamespaceImport,
  ts.SyntaxKind.ImportEqualsDeclaration,
  ts.SyntaxKind.BindingElement,
]);
const HOISTED_NAME_KINDS = new Set([
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.ImportEqualsDeclaration,
]);
const LABEL_KINDS = new Set([
  ts.SyntaxKind.BreakStatement,
  ts.SyntaxKind.ContinueStatement,
  ts.SyntaxKind.LabeledStatement,
]);
const FUNCTION_LIKE_KINDS = new Set([
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.FunctionExpression,
  ts.SyntaxKind.ArrowFunction,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.Constructor,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
]);
const LOOP_KINDS = new Set([
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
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

class ScopeTracker {
  constructor() {
    this.scopes = [new Set()];
  }

  push() {
    this.scopes.push(new Set());
  }

  pop() {
    this.scopes.pop();
  }

  bindName(name) {
    if (typeof name === "string" && name.length > 0) {
      this.scopes.at(-1).add(name);
    }
  }

  bindIdentifier(node) {
    if (node && ts.isIdentifier(node)) {
      this.bindName(node.text);
    }
  }

  bindPattern(node) {
    if (!node) return;
    if (ts.isIdentifier(node)) {
      this.bindName(node.text);
      return;
    }
    if (ts.isBindingElement(node)) {
      this.bindPattern(node.name);
      return;
    }
    if (ts.isObjectBindingPattern(node) || ts.isArrayBindingPattern(node)) {
      this.bindElements(node.elements);
    }
  }

  bindElements(elements) {
    for (const element of elements) {
      if (!ts.isOmittedExpression(element)) {
        this.bindPattern(element);
      }
    }
  }

  isBound(name) {
    for (let i = this.scopes.length - 1; i >= 0; i -= 1) {
      if (this.scopes[i].has(name)) return true;
    }
    return false;
  }
}

function hoistImportClause(clause, tracker) {
  if (clause.name) tracker.bindName(clause.name.text);
  const bindings = clause.namedBindings;
  if (!bindings) return;
  if (ts.isNamespaceImport(bindings)) {
    tracker.bindName(bindings.name.text);
    return;
  }
  if (ts.isNamedImports(bindings)) {
    for (const element of bindings.elements) {
      tracker.bindName(element.name.text);
    }
  }
}

function hoistVariables(declarations, tracker) {
  for (const declaration of declarations) {
    tracker.bindPattern(declaration.name);
  }
}

function hoistStatement(stmt, tracker) {
  if (HOISTED_NAME_KINDS.has(stmt.kind)) {
    tracker.bindIdentifier(stmt.name);
    return;
  }
  if (ts.isImportDeclaration(stmt) && stmt.importClause) {
    hoistImportClause(stmt.importClause, tracker);
    return;
  }
  if (ts.isVariableStatement(stmt)) {
    hoistVariables(stmt.declarationList.declarations, tracker);
  }
}

function hoistDeclarations(statements, tracker) {
  if (!statements) return;
  for (const stmt of statements) {
    hoistStatement(stmt, tracker);
  }
}

function isReExport(specifier) {
  const exportDecl = specifier.parent?.parent;
  if (!exportDecl || !ts.isExportDeclaration(exportDecl)) return false;
  return Boolean(exportDecl.moduleSpecifier);
}

function isExportSpecifierValue(specifier, node) {
  if (isReExport(specifier)) return false;
  if (specifier.propertyName && specifier.name === node) return false;
  return true;
}

function isDeclarationName(parent, node) {
  if (NAME_DECLARATION_KINDS.has(parent.kind)) {
    return "name" in parent && parent.name === node;
  }
  if (ts.isImportClause(parent)) {
    return parent.name === node;
  }
  if (ts.isImportSpecifier(parent)) {
    return parent.name === node || parent.propertyName === node;
  }
  return false;
}

function isPropertyPosition(parent, node) {
  if (ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent)) {
    return parent.name === node;
  }
  if (ts.isMetaProperty(parent)) {
    return parent.name === node;
  }
  if (ts.isQualifiedName(parent)) {
    return parent.right === node;
  }
  if (ts.isBindingElement(parent)) {
    return parent.propertyName === node;
  }
  return false;
}

function isLabelReference(parent, node) {
  if (!LABEL_KINDS.has(parent.kind)) return false;
  return "label" in parent && parent.label === node;
}

function isValueIdentifier(node) {
  const parent = node.parent;
  if (!parent) return false;
  if (ts.isExportSpecifier(parent)) return isExportSpecifierValue(parent, node);
  if (isDeclarationName(parent, node)) return false;
  if (isPropertyPosition(parent, node)) return false;
  if (isLabelReference(parent, node)) return false;
  return true;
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

function isAllowedGlobal(name) {
  return LANGUAGE_GLOBALS.has(name) || APPROVED_HOST_GLOBALS.has(name);
}

function inspectIdentifier(node, tracker, violations) {
  if (!isValueIdentifier(node)) return;
  if (tracker.isBound(node.text)) return;
  if (isAllowedGlobal(node.text)) return;
  violations.push(`forbidden undeclared global "${node.text}"`);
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

function inspectRuntimeNode(node, tracker, specifiers, violations) {
  if (ts.isCallExpression(node)) {
    inspectCallExpression(node, specifiers, violations);
    return;
  }
  if (ts.isPropertyAccessExpression(node)) {
    inspectPropertyAccess(node, violations);
    return;
  }
  if (ts.isElementAccessExpression(node)) {
    inspectElementAccess(node, violations);
    return;
  }
  if (ts.isIdentifier(node)) {
    inspectIdentifier(node, tracker, violations);
  }
}

function enterScopedBlock(node, tracker, visitChildren) {
  tracker.push();
  hoistDeclarations(node.statements, tracker);
  visitChildren(node);
  tracker.pop();
}

function enterFunctionScope(node, tracker, visitChildren) {
  tracker.push();
  if (ts.isFunctionExpression(node)) tracker.bindIdentifier(node.name);
  for (const param of node.parameters) tracker.bindPattern(param.name);
  if (node.body && ts.isBlock(node.body)) hoistDeclarations(node.body.statements, tracker);
  visitChildren(node);
  tracker.pop();
}

function enterCatchScope(node, tracker, visitChildren) {
  tracker.push();
  if (node.variableDeclaration) tracker.bindPattern(node.variableDeclaration.name);
  hoistDeclarations(node.block.statements, tracker);
  visitChildren(node);
  tracker.pop();
}

function enterLoopScope(node, tracker, visitChildren) {
  tracker.push();
  if (node.initializer && ts.isVariableDeclarationList(node.initializer)) {
    hoistVariables(node.initializer.declarations, tracker);
  }
  visitChildren(node);
  tracker.pop();
}

function enterCaseBlockScope(node, tracker, visitChildren) {
  tracker.push();
  for (const clause of node.clauses) hoistDeclarations(clause.statements, tracker);
  visitChildren(node);
  tracker.pop();
}

function scopeEntrantFor(node) {
  if (ts.isBlock(node) || ts.isModuleBlock(node)) return enterScopedBlock;
  if (FUNCTION_LIKE_KINDS.has(node.kind)) return enterFunctionScope;
  if (ts.isCatchClause(node)) return enterCatchScope;
  if (LOOP_KINDS.has(node.kind)) return enterLoopScope;
  if (ts.isCaseBlock(node)) return enterCaseBlockScope;
  return null;
}

export function inspectShippedArtifact(file, content) {
  const sourceFile = ts.createSourceFile(file, content, ts.ScriptTarget.ESNext, true, scriptKindFor(file));
  const isDeclaration = DECLARATION_ARTIFACT.test(file);
  const tracker = new ScopeTracker();
  const specifiers = [];
  const violations = [];

  function visit(node) {
    inspectModuleNode(node, specifiers, violations);
    if (!isDeclaration) inspectRuntimeNode(node, tracker, specifiers, violations);
    if (ts.isSourceFile(node)) {
      hoistDeclarations(node.statements, tracker);
      ts.forEachChild(node, visit);
      return;
    }
    const enterScope = !isDeclaration ? scopeEntrantFor(node) : null;
    if (enterScope) {
      enterScope(node, tracker, (child) => ts.forEachChild(child, visit));
      return;
    }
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
