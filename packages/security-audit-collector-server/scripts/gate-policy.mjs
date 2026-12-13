// The server workspace's gate policy, shared by the dependency and scope gates.
//
// The server is the one workspace allowed to be a network service with
// storage, so its gates do not forbid that. They pin what it may reach
// instead: exactly three runtime packages, and Node built-ins only from an
// explicit allowlist that each slice widens on purpose, in review.

import { isBuiltin } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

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

export function forbiddenNamePattern(terms) {
  return new RegExp(`(?:^|[./_-])(${terms.join("|")})(?:[./_-]|$)`, "i");
}

// TypeScript emits each static import or export declaration on one line of the
// shipped JavaScript and declaration files, so the emitted syntax is read
// directly, line by line.
function quotedSpecifierAt(text, start) {
  const quote = text[start];
  if (quote !== "\"" && quote !== "'") return null;
  const end = text.indexOf(quote, start + 1);
  return end > start + 1 ? text.slice(start + 1, end) : null;
}

function staticImportSpecifier(line) {
  const declaration = line.trimStart();
  const isImport = declaration.startsWith("import ");
  if (!isImport && !declaration.startsWith("export ")) return null;
  const bare = isImport ? quotedSpecifierAt(declaration, "import ".length) : null;
  if (bare !== null) return bare;
  const fromIndex = declaration.lastIndexOf(" from ");
  return fromIndex === -1 ? null : quotedSpecifierAt(declaration, fromIndex + " from ".length);
}

export function staticImportSpecifiers(content) {
  return content
    .split("\n")
    .map((line) => staticImportSpecifier(line.endsWith("\r") ? line.slice(0, -1) : line))
    .filter((specifier) => specifier !== null);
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

// Every authored artifact under dist/ with the specifiers it imports.
export async function shippedImports(packageRoot) {
  const distDir = resolve(packageRoot, "dist");
  const files = (await readdir(distDir, { recursive: true }))
    .filter((file) => file.endsWith(".js") || file.endsWith(".d.ts"));
  const artifacts = [];
  for (const file of files) {
    const content = await readFile(resolve(distDir, file), "utf8");
    artifacts.push({ file, specifiers: staticImportSpecifiers(content) });
  }
  return artifacts;
}

export function sameMembers(actual, expected) {
  const left = [...actual].sort();
  const right = [...expected].sort();
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
