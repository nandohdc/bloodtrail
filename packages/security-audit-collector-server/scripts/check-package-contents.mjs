// Packed-install gate: the server's tarball holds only what it ships, and a
// production-only install of it, outside any workspace, resolves exactly the
// collector library, `pg` and `@aws-sdk/rds-signer`.
//
// The collector is packed too, and an `overrides` entry points the server's
// `file:` reference at that tarball, as a deployment build does.

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import { RUNTIME_DEPENDENCIES, sameMembers } from "./gate-policy.mjs";
import { assert, packageRoot, readJson, runChecked } from "./verification-helpers.mjs";

const COLLECTOR_NAME = "@bloodtrail/security-audit-collector";
const collectorRoot = resolve(packageRoot, "../security-audit-collector");

const REQUIRED_FILES = [
  "package.json",
  "README.md",
  "certs/rds-global-bundle.pem",
  "dist/index.js",
  "dist/index.d.ts",
  "dist/api-key-authenticator.js",
  "dist/api-key-authenticator.d.ts",
  "dist/config.js",
  "dist/config.d.ts",
  "dist/http-server.js",
  "dist/http-server.d.ts",
  "dist/prometheus-metrics.js",
  "dist/prometheus-metrics.d.ts",
  "dist/request-log.js",
  "dist/request-log.d.ts",
  "dist/postgres-connection.js",
  "dist/postgres-connection.d.ts",
  "dist/postgres-storage.js",
  "dist/postgres-storage.d.ts",
  "dist/rds-ca.js",
  "dist/rds-ca.d.ts",
  "dist/migrate.js",
  "dist/migrate.d.ts",
];
const FORBIDDEN_SEGMENTS = new Set([
  "src", "test", "tests", "script", "scripts", "dist-tests", "node_modules", "coverage", ".git",
]);

const pkg = await readJson(resolve(packageRoot, "package.json"));
assert(pkg.private === true, "package must remain private");
assert(pkg.license === "UNLICENSED", "package license must remain UNLICENSED");
assert(pkg.types === "./dist/index.d.ts", "package types must point to ./dist/index.d.ts");

const dryRun = JSON.parse(runChecked("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { capture: true }));
const packedPaths = new Set((Array.isArray(dryRun) ? dryRun[0] : dryRun).files.map((file) => file.path));
for (const required of REQUIRED_FILES) {
  assert(packedPaths.has(required), `required file ${required} missing from the packed tarball`);
}
for (const path of packedPaths) {
  const segments = path.split("/");
  assert(!segments.some((segment) => FORBIDDEN_SEGMENTS.has(segment)), `packed tarball must not contain ${path}`);
  assert(!path.endsWith(".map") || path.startsWith("dist/"), `unexpected source map ${path}`);
}

const scratch = await mkdtemp(resolve(tmpdir(), "bloodtrail-server-packed-"));
try {
  const collectorTarball = pack(collectorRoot, scratch);
  const serverTarball = pack(packageRoot, scratch);
  const consumer = resolve(scratch, "consumer");
  await mkdir(consumer, { recursive: true });
  await writeFile(
    resolve(consumer, "package.json"),
    `${JSON.stringify(
      {
        name: "packed-install-probe",
        private: true,
        type: "module",
        dependencies: { "@bloodtrail/security-audit-collector-server": `file:${serverTarball}` },
        overrides: { [COLLECTOR_NAME]: `file:${collectorTarball}` },
      },
      null,
      2,
    )}\n`,
  );
  runChecked("npm", ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], {
    cwd: consumer,
    capture: true,
  });

  const tree = JSON.parse(runChecked("npm", ["ls", "--omit=dev", "--all", "--json"], { cwd: consumer, capture: true }));
  const server = tree.dependencies?.["@bloodtrail/security-audit-collector-server"];
  assert(server !== undefined, "the packed server did not install");
  assert(
    sameMembers(Object.keys(server.dependencies ?? {}), RUNTIME_DEPENDENCIES),
    `the packed server must resolve exactly ${RUNTIME_DEPENDENCIES.join(", ")}`,
  );
  assert(
    Object.keys(server.dependencies[COLLECTOR_NAME]?.dependencies ?? {}).length === 0,
    "the packed collector must bring no dependency of its own",
  );

  runChecked(
    "node",
    [
      "--input-type=module",
      "-e",
      [
        "const m = await import('@bloodtrail/security-audit-collector-server');",
        "if (typeof m.createPostgresStorage !== 'function' || typeof m.migrate !== 'function' || typeof m.loadDatabaseConfig !== 'function' || typeof m.createApiKeyAuthenticator !== 'function' || typeof m.loadConfig !== 'function' || typeof m.startCollectorServer !== 'function' || typeof m.formatPrometheusMetrics !== 'function' || typeof m.formatRequestLogLine !== 'function') process.exit(1);",
        "const s = m.createPostgresStorage({ environment: 'live', mode: 'iam', host: 'collector.example.rds.amazonaws.com', port: 5432, database: 'audit', user: 'collector_writer', region: 'us-east-1' });",
        "await s.close();",
      ].join(" "),
    ],
    { cwd: consumer, capture: true },
  );
} finally {
  await rm(scratch, { recursive: true, force: true });
}

process.stdout.write(
  `package contents passed: ${packedPaths.size} packed files; production-only install resolves ${RUNTIME_DEPENDENCIES.join(", ")} and the entry point loads\n`,
);

function pack(directory, destination) {
  const report = JSON.parse(
    runChecked("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", destination], {
      cwd: directory,
      capture: true,
    }),
  );
  const filename = (Array.isArray(report) ? report[0] : report).filename;
  return resolve(destination, filename);
}
