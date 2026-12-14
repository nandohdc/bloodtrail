// Dependency gate: the server reaches exactly its three runtime packages and
// the approved built-ins, and nothing else, in its manifest, its lockfile, its
// production install and every shipped artifact.

import { resolve } from "node:path";

import { RUNTIME_DEPENDENCIES, classifySpecifier, sameMembers, shippedImports } from "./gate-policy.mjs";
import { assert, packageRoot, readJson } from "./verification-helpers.mjs";

const pkg = await readJson(resolve(packageRoot, "package.json"));
const lock = await readJson(resolve(packageRoot, "package-lock.json"));

assert(pkg.private === true, "package must remain private");
assert(pkg.license === "UNLICENSED", "package license must remain UNLICENSED");
assert(
  sameMembers(Object.keys(pkg.dependencies ?? {}), RUNTIME_DEPENDENCIES),
  `runtime dependencies must be exactly ${RUNTIME_DEPENDENCIES.join(", ")}`,
);
assert(
  pkg.dependencies["@bloodtrail/security-audit-collector"] === "file:../security-audit-collector",
  "the collector library must be referenced by file:, never from a registry",
);
for (const field of ["optionalDependencies", "peerDependencies", "bundleDependencies", "bundledDependencies"]) {
  assert(Object.keys(pkg[field] ?? {}).length === 0, `${field} must remain empty`);
}

assert(lock.lockfileVersion === 3, "package-lock.json must use lockfileVersion 3");
assert(
  sameMembers(Object.keys(lock.packages?.[""]?.dependencies ?? {}), RUNTIME_DEPENDENCIES),
  "lockfile root dependencies must match the manifest's runtime dependencies",
);

const artifacts = await shippedImports(packageRoot);
assert(artifacts.length > 0, "no shipped artifacts found in dist/");
const violations = [];
let inspected = 0;
for (const { file, specifiers, violations: astViolations } of artifacts) {
  for (const reason of astViolations) {
    violations.push(`dist/${file}: ${reason}`);
  }
  for (const specifier of specifiers) {
    inspected += 1;
    const verdict = classifySpecifier(specifier);
    if (verdict.kind === "violation") violations.push(`dist/${file}: ${verdict.reason}`);
  }
}
assert(violations.length === 0, `dependency violations:\n${violations.join("\n")}`);

// The production install itself is proven by check-package-contents.mjs, from
// packed tarballs installed outside the repository.
process.stdout.write(
  `dependency policy passed: runtime dependencies ${RUNTIME_DEPENDENCIES.join(", ")}; ${artifacts.length} shipped artifacts with ${inspected} inspected specifiers\n`,
);
