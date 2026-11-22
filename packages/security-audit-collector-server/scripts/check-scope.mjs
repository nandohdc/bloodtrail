// Scope gate: the server grows no integration the authorization leaves out,
// exposes one entry point, and reaches only approved built-ins.

import { readdir } from "node:fs/promises";
import { resolve } from "node:path";

import {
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
for (const file of sourceFiles) {
  if (forbiddenName.test(file)) violations.push(`${file}: forbidden integration filename`);
}

if (!sameMembers(Object.keys(pkg.dependencies ?? {}), RUNTIME_DEPENDENCIES)) {
  violations.push(`package.json: runtime dependencies must be exactly ${RUNTIME_DEPENDENCIES.join(", ")}`);
}
if (!sameMembers(Object.keys(pkg.exports ?? {}), ["."])) {
  violations.push("package.json: the package exports only its root entry point");
}
if (pkg.bin !== undefined) violations.push("package.json: the package ships no bin entry");

for (const { file, specifiers } of await shippedImports(packageRoot)) {
  for (const specifier of specifiers) {
    const verdict = classifySpecifier(specifier);
    if (verdict.kind === "violation") violations.push(`dist/${file}: ${verdict.reason}`);
  }
}

if (violations.length > 0) {
  throw new Error(`scope violations:\n${violations.join("\n")}`);
}

process.stdout.write(
  `scope passed: ${sourceFiles.length} server source files, one entry point, no unauthorized integration, no unapproved built-in\n`,
);
