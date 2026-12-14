// Scope gate: the server grows no integration the authorization leaves out,
// exposes one entry point, and reaches only approved built-ins.

import { readdir } from "node:fs/promises";
import { posix, resolve } from "node:path";

import {
  AUTHORIZED_STORAGE_DIST_ARTIFACTS,
  AUTHORIZED_STORAGE_FILES,
  FORBIDDEN_EXPORT_TERMS,
  FORBIDDEN_NAME_TERMS,
  RUNTIME_DEPENDENCIES,
  classifySpecifier,
  forbiddenNamePattern,
  sameMembers,
  shippedImports,
} from "./gate-policy.mjs";
import { packageRoot, readJson } from "./verification-helpers.mjs";

const pkg = await readJson(resolve(packageRoot, "package.json"));
const sourceFiles = (await readdir(resolve(packageRoot, "src"), { recursive: true }))
  .filter((file) => file.endsWith(".ts"))
  .map((file) => `src/${file.split("\\").join("/")}`);
const violations = [];

if (sourceFiles.length === 0) violations.push("src/: no source files found");

const forbiddenName = forbiddenNamePattern(FORBIDDEN_NAME_TERMS);
const forbiddenExceptStorage = forbiddenNamePattern(FORBIDDEN_NAME_TERMS.filter((term) => term !== "storage"));
const storageToken = forbiddenNamePattern(["storage"]);
for (const file of sourceFiles) {
  const pattern = AUTHORIZED_STORAGE_FILES.has(file) ? forbiddenExceptStorage : forbiddenName;
  if (pattern.test(file)) violations.push(`${file}: forbidden integration filename`);
}

if (!sameMembers(Object.keys(pkg.dependencies ?? {}), RUNTIME_DEPENDENCIES)) {
  violations.push(`package.json: runtime dependencies must be exactly ${RUNTIME_DEPENDENCIES.join(", ")}`);
}
if (!sameMembers(Object.keys(pkg.exports ?? {}), ["."])) {
  violations.push("package.json: the package exports only its root entry point");
}
const exportsText = JSON.stringify(pkg.exports ?? "").toLowerCase();
for (const term of FORBIDDEN_EXPORT_TERMS) {
  if (exportsText.includes(term)) violations.push(`package.json: forbidden ${term} export`);
}
if (pkg.bin !== undefined) violations.push("package.json: the package ships no bin entry");

for (const { file, specifiers, violations: astViolations } of await shippedImports(packageRoot)) {
  const normalizedFile = file.split("\\").join("/");
  for (const reason of astViolations) {
    violations.push(`dist/${normalizedFile}: ${reason}`);
  }
  for (const specifier of specifiers) {
    const verdict = classifySpecifier(specifier);
    if (verdict.kind === "violation") {
      violations.push(`dist/${normalizedFile}: ${verdict.reason}`);
    } else if (verdict.kind === "relative") {
      const resolvedTarget = posix.normalize(posix.join(posix.dirname(normalizedFile), specifier));
      if (storageToken.test(resolvedTarget) && !AUTHORIZED_STORAGE_DIST_ARTIFACTS.has(resolvedTarget)) {
        violations.push(`dist/${normalizedFile}: forbidden storage import "${specifier}"`);
      }
    }
  }
}

if (violations.length > 0) {
  throw new Error(`scope violations:\n${violations.join("\n")}`);
}

process.stdout.write(
  `scope passed: ${sourceFiles.length} server source files, one entry point, no unauthorized integration, no unapproved built-in\n`,
);
