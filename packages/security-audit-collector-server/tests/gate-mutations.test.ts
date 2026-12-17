// Mutation control for the server's dependency and scope gates (task 2.5).
//
// Each case copies the built package into a throwaway directory, never the
// live tree, plants one defect, and runs the real gate scripts there. The
// unmutated copy is the null control: both gates pass on it, so each failure
// below is the plant's doing.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const suiteRoot = mkdtempSync(resolve(tmpdir(), "bloodtrail-server-gates-"));
test.after(() => rmSync(suiteRoot, { recursive: true, force: true }));

const GATES = ["scripts/check-dependencies.mjs", "scripts/check-scope.mjs"] as const;
type Gate = (typeof GATES)[number];

interface GateRun {
  readonly status: number | null;
  readonly output: string;
}

let caseNumber = 0;

// A copy laid out like the repository, with the collector beside it, so the
// server's `file:../security-audit-collector` reference still resolves.
function copyPackage(): string {
  caseNumber += 1;
  const root = resolve(suiteRoot, `case-${caseNumber}`, "packages");
  const copy = resolve(root, "security-audit-collector-server");
  mkdirSync(copy, { recursive: true });
  for (const entry of ["dist", "src", "scripts", "package.json", "package-lock.json"]) {
    cpSync(resolve(packageRoot, entry), resolve(copy, entry), { recursive: true });
  }
  symlinkSync(resolve(packageRoot, "node_modules"), resolve(copy, "node_modules"), "dir");
  symlinkSync(resolve(packageRoot, "../security-audit-collector"), resolve(root, "security-audit-collector"), "dir");
  return copy;
}

function runGate(copy: string, gate: Gate): GateRun {
  const result = spawnSync(process.execPath, [gate], { cwd: copy, encoding: "utf8" });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

// Adds a statement on a line of its own. A shipped file ends with its
// source-map comment and no newline, so a bare append would land inside that
// comment and plant nothing.
function plant(copy: string, file: string, statement: string): void {
  appendFileSync(resolve(copy, file), `\n${statement}\n`);
}

function editManifest(copy: string, edit: (manifest: Record<string, unknown>) => void): void {
  const path = resolve(copy, "package.json");
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  edit(manifest);
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
}

function assertFails(copy: string, gate: Gate, expected: RegExp): void {
  const run = runGate(copy, gate);
  assert.notEqual(run.status, 0, `${gate} passed on a planted defect`);
  assert.match(run.output, expected, `${gate} failed for an unexpected reason:\n${run.output}`);
}

test("G0 null control: both gates pass on the unmutated package", () => {
  const copy = copyPackage();
  for (const gate of GATES) {
    const run = runGate(copy, gate);
    assert.equal(run.status, 0, `${gate} failed on the unmutated package:\n${run.output}`);
  }
});

test("G1 a planted third runtime dependency fails both gates", () => {
  const copy = copyPackage();
  editManifest(copy, (manifest) => {
    (manifest["dependencies"] as Record<string, string>)["left-pad"] = "1.3.0";
  });
  plant(copy, "dist/index.js", 'import "left-pad";');
  assertFails(copy, "scripts/check-dependencies.mjs", /runtime dependencies must be exactly/);
  assertFails(copy, "scripts/check-scope.mjs", /runtime dependencies must be exactly/);
});

test("G2 an undeclared package imported by a shipped artifact fails both gates", () => {
  const copy = copyPackage();
  plant(copy, "dist/migrate.js", 'import "left-pad";');
  assertFails(copy, "scripts/check-dependencies.mjs", /dist\/migrate\.js: undeclared dependency "left-pad"/);
  assertFails(copy, "scripts/check-scope.mjs", /dist\/migrate\.js: undeclared dependency "left-pad"/);
});

test("G3 a planted forbidden built-in fails both gates", () => {
  const copy = copyPackage();
  plant(copy, "dist/postgres-storage.js", 'import { exec } from "node:child_process";');
  assertFails(copy, "scripts/check-dependencies.mjs", /forbidden built-in "node:child_process"/);
  assertFails(copy, "scripts/check-scope.mjs", /forbidden built-in "node:child_process"/);
});

test("G4 a planted unauthorized integration fails the scope gate", () => {
  const copy = copyPackage();
  writeFileSync(resolve(copy, "src/siem-exporter.ts"), "export const planted = true;\n");
  assertFails(copy, "scripts/check-scope.mjs", /src\/siem-exporter\.ts: forbidden integration filename/);
});

test("G5 a second entry point fails the scope gate", () => {
  const copy = copyPackage();
  editManifest(copy, (manifest) => {
    (manifest["exports"] as Record<string, unknown>)["./internal"] = "./dist/postgres-storage.js";
  });
  assertFails(copy, "scripts/check-scope.mjs", /exports only its root entry point/);
});

test("G6 the storage token is permitted for src/postgres-storage.ts alone", () => {
  const filenameCopy = copyPackage();
  writeFileSync(resolve(filenameCopy, "src/s3-storage.ts"), "export const planted = true;\n");
  assertFails(filenameCopy, "scripts/check-scope.mjs", /src\/s3-storage\.ts: forbidden integration filename/);

  const importCopy = copyPackage();
  plant(importCopy, "dist/index.js", 'export * from "./s3-storage.js";');
  assertFails(importCopy, "scripts/check-scope.mjs", /dist\/index\.js: forbidden storage import "\.\/s3-storage\.js"/);

  const exportCopy = copyPackage();
  editManifest(exportCopy, (manifest) => {
    manifest["exports"] = { ".": "./dist/postgres-storage.js" };
  });
  assertFails(exportCopy, "scripts/check-scope.mjs", /package\.json: forbidden storage export/);
});

test("G7 dynamic imports of forbidden built-ins, undeclared packages, or non-literals fail both gates", () => {
  const builtinCopy = copyPackage();
  plant(builtinCopy, "dist/index.js", 'export const loadChild = () => import("node:child_process");');
  assertFails(builtinCopy, "scripts/check-dependencies.mjs", /forbidden built-in "node:child_process"/);
  assertFails(builtinCopy, "scripts/check-scope.mjs", /forbidden built-in "node:child_process"/);

  const pkgCopy = copyPackage();
  plant(pkgCopy, "dist/migrate.js", 'export const loadPad = () => import("left-pad");');
  assertFails(pkgCopy, "scripts/check-dependencies.mjs", /undeclared dependency "left-pad"/);
  assertFails(pkgCopy, "scripts/check-scope.mjs", /undeclared dependency "left-pad"/);

  const nonLiteralCopy = copyPackage();
  plant(nonLiteralCopy, "dist/index.js", 'export const loadDynamic = (name) => import(name);');
  assertFails(nonLiteralCopy, "scripts/check-dependencies.mjs", /dynamic import with non-literal specifier/);
  assertFails(nonLiteralCopy, "scripts/check-scope.mjs", /dynamic import with non-literal specifier/);
});

test("G8 process.getBuiltinModule and dynamic global loaders fail both gates", () => {
  const getterCopy = copyPackage();
  plant(getterCopy, "dist/index.js", 'export const mod = process.getBuiltinModule("node:child_process");');
  assertFails(getterCopy, "scripts/check-dependencies.mjs", /forbidden built-in loader "getBuiltinModule"/);
  assertFails(getterCopy, "scripts/check-scope.mjs", /forbidden built-in loader "getBuiltinModule"/);

  const aliasedCopy = copyPackage();
  plant(aliasedCopy, "dist/migrate.js", 'const getMod = process.getBuiltinModule; export { getMod };');
  assertFails(aliasedCopy, "scripts/check-dependencies.mjs", /forbidden built-in loader "getBuiltinModule"/);
  assertFails(aliasedCopy, "scripts/check-scope.mjs", /forbidden built-in loader "getBuiltinModule"/);

  const bracketCopy = copyPackage();
  plant(bracketCopy, "dist/index.js", 'export const m = process["getBuiltinModule"]("node:fs");');
  assertFails(bracketCopy, "scripts/check-dependencies.mjs", /forbidden built-in loader "getBuiltinModule"/);
  assertFails(bracketCopy, "scripts/check-scope.mjs", /forbidden built-in loader "getBuiltinModule"/);

  const globalCopy = copyPackage();
  plant(globalCopy, "dist/index.js", 'export const ev = globalThis.eval;');
  assertFails(globalCopy, "scripts/check-dependencies.mjs", /forbidden undeclared global "globalThis"/);
  assertFails(globalCopy, "scripts/check-scope.mjs", /forbidden undeclared global "globalThis"/);
});

test("G9 require() and dynamic relative storage imports fail their gates", () => {
  const requireCopy = copyPackage();
  plant(requireCopy, "dist/index.js", 'const req = require("node:os"); export { req };');
  assertFails(requireCopy, "scripts/check-dependencies.mjs", /forbidden built-in "node:os"/);
  assertFails(requireCopy, "scripts/check-scope.mjs", /forbidden built-in "node:os"/);

  const storageCopy = copyPackage();
  plant(storageCopy, "dist/index.js", 'export const s = () => import("./s3-storage.js");');
  assertFails(storageCopy, "scripts/check-scope.mjs", /dist\/index\.js: forbidden storage import "\.\/s3-storage\.js"/);
});

test("G10 computed-property, Reflect, and global evasion of process fail both gates", () => {
  const concatCopy = copyPackage();
  plant(concatCopy, "dist/index.js", 'export const m = process["getBuiltin" + "Module"]("node:child_process");');
  assertFails(concatCopy, "scripts/check-dependencies.mjs", /forbidden undeclared global "process"/);
  assertFails(concatCopy, "scripts/check-scope.mjs", /forbidden undeclared global "process"/);

  const keyVarCopy = copyPackage();
  plant(keyVarCopy, "dist/index.js", 'const k = "getBuiltinModule"; export const m = process[k]("node:child_process");');
  assertFails(keyVarCopy, "scripts/check-dependencies.mjs", /forbidden undeclared global "process"/);
  assertFails(keyVarCopy, "scripts/check-scope.mjs", /forbidden undeclared global "process"/);

  const reflectCopy = copyPackage();
  plant(reflectCopy, "dist/index.js", 'export const m = Reflect.get(process, "getBuiltinModule")("node:child_process");');
  assertFails(reflectCopy, "scripts/check-dependencies.mjs", /forbidden undeclared global "process"/);
  assertFails(reflectCopy, "scripts/check-scope.mjs", /forbidden undeclared global "process"/);

  const globalCopy = copyPackage();
  plant(globalCopy, "dist/index.js", 'export const m = global["proc" + "ess"]["getBuiltin" + "Module"]("node:child_process");');
  assertFails(globalCopy, "scripts/check-dependencies.mjs", /forbidden undeclared global "global"/);
  assertFails(globalCopy, "scripts/check-scope.mjs", /forbidden undeclared global "global"/);
});
