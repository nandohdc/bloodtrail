// HTTP server tests over real sockets at seam S3 (`loadConfig` and `startCollectorServer`)
// for task 3.2 (#981) and README configuration verification for task 3.5.
//
// Proves:
// - `GET /healthz` returns 200 with minimal liveness JSON and discloses no config,
//   owner names, credentials, or stored data;
// - every ingress outcome maps to its fixed D6 HTTP status and body;
// - oversized bodies (> 65,536 bytes) are rejected 413 without buffering past the cap;
// - unauthenticated requests are rejected 401 with zero body bytes sent;
// - D10: `loadConfig` and `startCollectorServer` refuse to start and never bind a
//   listening socket when storage or any of the three owner roles is missing;
// - every configuration variable documented in README.md is read by `loadConfig`.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request as httpRequest, type ClientRequest } from "node:http";
import { createServer as createNetServer, connect as netConnect } from "node:net";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  DIAGNOSTIC_CODES,
  SqliteStorage,
  type PutResult,
  type StorageOwners,
  type StoragePort,
  type StorageScope,
} from "@bloodtrail/security-audit-collector";

import {
  ServerConfigurationError,
  loadConfig,
  startCollectorServer,
  type CollectorServerConfig,
  type CollectorServerHandle,
  type RequestLogEntry,
} from "../dist/index.js";

const KEYS_PATH = "/etc/collector/keys.json";
const SENTINEL_API_KEY = "sentinel-http-key-981-secret";
const SENTINEL_KEY_HASH = createHash("sha256").update(SENTINEL_API_KEY, "utf8").digest("hex");
const SENTINEL_OWNER_DATA = "sentinel-data-owner-981";
const SENTINEL_OWNER_RETENTION = "sentinel-retention-owner-981";
const SENTINEL_OWNER_KEY = "sentinel-key-owner-981";
const SENTINEL_TENANT = "sentinel_tenant_981";
const SENTINEL_PAYLOAD_MARKER = "sentinel-body-marker-981";
const EVENT_MAX_BYTES = 65_536;

interface StreamPostRequest {
  readonly host: string;
  readonly port: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly declaredLength: number;
  readonly sendChunks: boolean;
}

interface StreamPostResponse {
  readonly status: number;
  readonly body: string;
  readonly bytesWritten: number;
}

function validEnv(overrides: Readonly<Record<string, string | undefined>> = {}): Record<string, string | undefined> {
  return {
    COLLECTOR_ENV: "local",
    COLLECTOR_DB_MODE: "local",
    COLLECTOR_DB_URL: "postgres://collector_writer@127.0.0.1:5432/audit",
    COLLECTOR_HOST: "127.0.0.1",
    COLLECTOR_PORT: "0",
    COLLECTOR_METRICS_HOST: "127.0.0.1",
    COLLECTOR_METRICS_PORT: "0",
    COLLECTOR_API_KEYS_FILE: KEYS_PATH,
    COLLECTOR_DATA_OWNER: SENTINEL_OWNER_DATA,
    COLLECTOR_RETENTION_AUTHORITY: SENTINEL_OWNER_RETENTION,
    COLLECTOR_KEY_OWNER: SENTINEL_OWNER_KEY,
    COLLECTOR_STORED_RETENTION_CLASSES: "operational_short",
    ...overrides,
  };
}

function loadValidConfig(overrides: Readonly<Record<string, string | undefined>> = {}): CollectorServerConfig {
  const result = loadConfig(validEnv(overrides), {
    [KEYS_PATH]: JSON.stringify({ "business-backend": SENTINEL_KEY_HASH }),
  });
  assert.equal(result.ok, true, result.ok ? "" : result.error.message);
  return result.value;
}

function makeEvent(overrides: {
  readonly eventId?: string;
  readonly schemaVersion?: string;
  readonly retentionClass?: string;
  readonly tenant?: Record<string, unknown>;
  readonly correlationId?: string;
  readonly dropRequiredField?: boolean;
} = {}): Record<string, unknown> {
  const base: Record<string, unknown> = {
    event: {
      id: overrides.eventId ?? "00000000-0000-4000-8000-000000000401",
      name: "bloodtrail.audit.authentication.succeeded",
      category: "authentication",
      action: "authenticate",
      lifecycle_phase: "completed",
      outcome: "success",
      timestamp: "2026-12-17T12:00:00.000Z",
      observed_at: "2026-12-17T12:00:00.000Z",
      delivery_class: "security_significant",
    },
    schema: { name: "security-audit-event", version: overrides.schemaVersion ?? "2.1.0" },
    producer: { name: SENTINEL_PAYLOAD_MARKER, version: "1.0.0" },
    environment: { name: "synthetic" },
    service: { name: "auth-service" },
    tenant: overrides.tenant ?? { scope: "tenant", effective_tenant_id: SENTINEL_TENANT },
    actor: { type: "service_account" },
    initiator: { type: "service", id: "init-1" },
    resource: { operation_type: "read" },
    correlation: { correlation_id: overrides.correlationId ?? "c-401", operation_id: "op-401" },
    data: {
      classification: "internal",
      retention_class: overrides.retentionClass ?? "operational_short",
      field_policy_version: "2.1.0",
    },
  };
  if (overrides.dropRequiredField) {
    delete base["service"];
  }
  return base;
}

function stubStorage(putResult: PutResult): StoragePort {
  return {
    async put() {
      return putResult;
    },
    async get() {
      return { kind: "absent" };
    },
    async deleteExpired() {
      return { kind: "deleted", count: 0 };
    },
  };
}

async function allocateUnusedPort(): Promise<number> {
  return new Promise((resolvePort, rejectPort) => {
    const probe = createNetServer();
    probe.once("error", rejectPort);
    probe.listen(0, "127.0.0.1", () => {
      const addr = probe.address();
      if (addr === null || typeof addr === "string") {
        probe.close(() => rejectPort(new Error("could not read ephemeral port")));
        return;
      }
      const port = addr.port;
      probe.close((err) => (err ? rejectPort(err) : resolvePort(port)));
    });
  });
}

async function assertPortClosed(port: number): Promise<void> {
  await new Promise<void>((resolveClosed, rejectClosed) => {
    const socket = netConnect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      rejectClosed(new Error(`expected port ${port} to remain closed, but connection succeeded`));
    });
    socket.once("error", () => {
      socket.destroy();
      resolveClosed();
    });
  });
}

interface PumpState {
  bytesWritten: number;
  responded: boolean;
  timer: NodeJS.Timeout | undefined;
}

function startChunkPump(req: ClientRequest, declaredLength: number, state: PumpState): void {
  const chunk = Buffer.alloc(16_384, 0x61);
  const writeNext = (): void => {
    if (state.responded || req.destroyed) return;
    if (state.bytesWritten >= declaredLength) return;
    const remaining = declaredLength - state.bytesWritten;
    const slice = remaining >= chunk.byteLength ? chunk : chunk.subarray(0, remaining);
    state.bytesWritten += slice.byteLength;
    req.write(slice);
    if (state.bytesWritten < declaredLength) {
      state.timer = setTimeout(writeNext, 5);
    } else {
      req.end();
    }
  };
  state.timer = setTimeout(writeNext, 5);
}

async function streamChunkedPost(options: StreamPostRequest): Promise<StreamPostResponse> {
  return new Promise((resolveResponse, rejectResponse) => {
    const state: PumpState = { bytesWritten: 0, responded: false, timer: undefined };
    const req = httpRequest(
      {
        host: options.host,
        port: options.port,
        method: "POST",
        path: "/v1/events",
        headers: {
          "content-type": "application/json",
          "content-length": String(options.declaredLength),
          ...options.headers,
        },
      },
      (res) => {
        state.responded = true;
        clearTimeout(state.timer);
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolveResponse({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
            bytesWritten: state.bytesWritten,
          });
        });
      },
    );
    req.on("error", (error: NodeJS.ErrnoException) => {
      if (state.responded) return;
      clearTimeout(state.timer);
      rejectResponse(error);
    });
    req.flushHeaders();
    if (options.sendChunks) {
      startChunkPump(req, options.declaredLength, state);
    }
  });
}

async function rawDuplicateAuthPost(
  host: string,
  port: number,
  headers: ReadonlyArray<string>,
  body: string,
): Promise<{ readonly status: number; readonly body: string }> {
  return new Promise((resolveResponse, rejectResponse) => {
    const bodyBytes = Buffer.from(body, "utf8");
    const socket = netConnect({ host, port });
    const chunks: Buffer[] = [];
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8");
      const splitIndex = raw.indexOf("\r\n\r\n");
      const head = splitIndex === -1 ? raw : raw.slice(0, splitIndex);
      const text = splitIndex === -1 ? "" : raw.slice(splitIndex + 4);
      const match = /^HTTP\/1\.[01] (\d{3})\b/.exec(head);
      resolveResponse({ status: match ? Number(match[1]) : 0, body: text });
    };
    socket.once("connect", () => {
      const headerBlock = [
        "POST /v1/events HTTP/1.1",
        `Host: ${host}:${port}`,
        `Content-Length: ${bodyBytes.byteLength}`,
        "Content-Type: application/json",
        ...headers,
        "",
        "",
      ].join("\r\n");
      socket.write(Buffer.concat([Buffer.from(headerBlock, "utf8"), bodyBytes]));
    });
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.once("end", finish);
    socket.once("close", finish);
    socket.once("error", (error: NodeJS.ErrnoException) => {
      if (chunks.length > 0 && error.code === "ECONNRESET") {
        finish();
        return;
      }
      if (!settled) {
        settled = true;
        rejectResponse(error);
      }
    });
  });
}

async function assertPersistDuplicateConflict(
  url: string,
  authHeaders: Readonly<Record<string, string>>,
  storage: StoragePort,
): Promise<string> {
  const eventId = "00000000-0000-4000-8000-000000000411";
  const validBody = JSON.stringify(makeEvent({ eventId }));

  const persistedRes = await fetch(url, { method: "POST", headers: authHeaders, body: validBody });
  assert.equal(persistedRes.status, 201);
  assert.deepEqual(await persistedRes.json(), {
    acknowledgments: [{ event_id: eventId, outcome: "accepted" }],
  });

  const scope: StorageScope = { kind: "tenant", tenantId: SENTINEL_TENANT };
  assert.equal((await storage.get(scope, eventId)).kind, "found");

  const duplicateRes = await fetch(url, { method: "POST", headers: authHeaders, body: validBody });
  assert.equal(duplicateRes.status, 200);
  assert.deepEqual(await duplicateRes.json(), {
    acknowledgments: [{ event_id: eventId, outcome: "accepted" }],
  });

  const conflictBody = JSON.stringify(makeEvent({ eventId, correlationId: "different-correlation" }));
  const conflictRes = await fetch(url, { method: "POST", headers: authHeaders, body: conflictBody });
  assert.equal(conflictRes.status, 409);
  assert.deepEqual(await conflictRes.json(), {
    error: { code: DIAGNOSTIC_CODES.STORAGE_CONFLICT, category: "storage", path: "/event/id" },
  });
  return validBody;
}

async function assertAuthRejections(url: string, validBody: string): Promise<void> {
  const cases: ReadonlyArray<{ readonly headers: Record<string, string>; readonly code: string }> = [
    { headers: {}, code: DIAGNOSTIC_CODES.AUTH_MISSING },
    { headers: { authorization: `Bearer ${SENTINEL_API_KEY}` }, code: DIAGNOSTIC_CODES.AUTH_MALFORMED },
    { headers: { authorization: "ApiKey wrong-key-value" }, code: DIAGNOSTIC_CODES.AUTH_REJECTED },
  ];
  for (const item of cases) {
    const res = await fetch(url, { method: "POST", headers: item.headers, body: validBody });
    assert.equal(res.status, 401);
    assert.deepEqual(await res.json(), {
      error: { code: item.code, category: "authentication", path: "/credentials" },
    });
  }
}

async function assertPayloadAndPolicyRejections(
  url: string,
  authHeaders: Readonly<Record<string, string>>,
): Promise<void> {
  const parseRes = await fetch(url, { method: "POST", headers: authHeaders, body: "{not-json" });
  assert.equal(parseRes.status, 400);
  assert.deepEqual(await parseRes.json(), {
    error: { code: DIAGNOSTIC_CODES.PARSE_INVALID, category: "parse", path: "/" },
  });

  const schemaRes = await fetch(url, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000412", dropRequiredField: true })),
  });
  assert.equal(schemaRes.status, 422);
  const schemaBody = (await schemaRes.json()) as { error: { code: string; category: string } };
  assert.equal(schemaBody.error.code, DIAGNOSTIC_CODES.SCHEMA_INVALID);
  assert.equal(schemaBody.error.category, "validation");

  const versionRes = await fetch(url, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000413", schemaVersion: "9.9.9" })),
  });
  assert.equal(versionRes.status, 422);

  const retentionRes = await fetch(url, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify(
      makeEvent({ eventId: "00000000-0000-4000-8000-000000000414", retentionClass: "security_standard" }),
    ),
  });
  assert.equal(retentionRes.status, 422);
  assert.deepEqual(await retentionRes.json(), {
    error: { code: DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED, category: "storage", path: "/data/retention_class" },
  });

  const scopeRes = await fetch(url, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000415", tenant: { scope: "tenant" } })),
  });
  assert.equal(scopeRes.status, 422);
  assert.deepEqual(await scopeRes.json(), {
    error: { code: DIAGNOSTIC_CODES.STORAGE_SCOPE_UNRESOLVED, category: "storage", path: "/tenant" },
  });
}

async function assertRouteRefusalsAndNoLeaks(
  server: CollectorServerHandle,
  authHeaders: Readonly<Record<string, string>>,
  logs: ReadonlyArray<RequestLogEntry>,
): Promise<void> {
  const base = `http://${server.address.host}:${server.address.port}`;
  const notFoundRes = await fetch(`${base}/v1/unknown`, { method: "POST", headers: authHeaders, body: "{}" });
  assert.equal(notFoundRes.status, 404);
  assert.deepEqual(await notFoundRes.json(), { error: "not_found" });

  const badMethodRes = await fetch(`${base}/v1/events`, { method: "GET", headers: authHeaders });
  assert.equal(badMethodRes.status, 405);
  assert.equal(badMethodRes.headers.get("allow"), "POST");
  assert.deepEqual(await badMethodRes.json(), { error: "method_not_allowed" });

  const observed = JSON.stringify({ logs, metrics: server.metrics() });
  for (const secret of [
    SENTINEL_API_KEY,
    SENTINEL_KEY_HASH,
    SENTINEL_OWNER_DATA,
    SENTINEL_OWNER_RETENTION,
    SENTINEL_OWNER_KEY,
    SENTINEL_TENANT,
    SENTINEL_PAYLOAD_MARKER,
    "business-backend",
  ]) {
    assert.equal(observed.includes(secret), false, `sentinel leaked into logs/metrics: ${secret}`);
  }
}

function extractDocumentedConfigVars(): ReadonlyArray<string> {
  const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const readme = readFileSync(resolve(packageRoot, "README.md"), "utf8");
  const configSection = readme.split("## Configuration")[1]?.split("\n## ")[0] ?? "";
  const documented = Array.from(configSection.matchAll(/^\|\s*`([A-Z][A-Z0-9_]+)`\s*\|/gm), (m) => m[1]!);
  assert.ok(documented.length >= 15, "README Configuration table must list server variables");
  return documented;
}

function sendStalledRequest(
  host: string,
  port: number,
): Promise<{ readonly status: number; readonly elapsedMs: number }> {
  const startedAt = Date.now();
  return new Promise((resolveStalled, rejectStalled) => {
    const socket = netConnect({ host, port });
    const chunks: Buffer[] = [];
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      const match = /^HTTP\/1\.[01] (\d{3})\b/.exec(Buffer.concat(chunks).toString("utf8"));
      resolveStalled({ status: match ? Number(match[1]) : 0, elapsedMs: Date.now() - startedAt });
    };
    const guardTimer = setTimeout(() => {
      socket.destroy();
      if (!settled) {
        settled = true;
        rejectStalled(new Error("stalled request was not timed out within 4000ms"));
      }
    }, 4_000);
    socket.once("connect", () => {
      socket.write(
        [
          "POST /v1/events HTTP/1.1",
          `Host: ${host}:${port}`,
          `Authorization: ApiKey ${SENTINEL_API_KEY}`,
          "Content-Type: application/json",
          "Content-Length: 1000",
          "",
          "{",
        ].join("\r\n"),
      );
    });
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.once("end", finish);
    socket.once("close", finish);
    socket.once("error", () => finish());
  });
}

function assertDiskAndReaderKeyLoading(): void {
  const dir = mkdtempSync(resolve(tmpdir(), "bloodtrail-config-"));
  try {
    const diskPath = resolve(dir, "keys.json");
    writeFileSync(diskPath, JSON.stringify({ "business-backend": SENTINEL_KEY_HASH }));
    assert.equal(loadConfig(validEnv({ COLLECTOR_API_KEYS_FILE: diskPath })).ok, true);

    const readerOk = loadConfig(validEnv(), {
      readFile: (path) => {
        assert.equal(path, KEYS_PATH);
        return JSON.stringify({ "business-backend": SENTINEL_KEY_HASH });
      },
    });
    assert.equal(readerOk.ok, true);

    const readerFail = loadConfig(validEnv(), {
      readFile: () => {
        throw new Error("ENOENT");
      },
    });
    assert.equal(readerFail.ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("HTTP server (task 3.2)", () => {
  test("H1 GET /healthz returns 200 liveness only and discloses no config, owners, credentials, or stored data", async () => {
    const config = loadValidConfig();
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(config, { storage });
    try {
      const res = await fetch(`http://${server.address.host}:${server.address.port}/healthz`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      const text = await res.text();
      assert.deepEqual(JSON.parse(text), { status: "ok" });
      for (const secret of [
        SENTINEL_API_KEY,
        SENTINEL_KEY_HASH,
        SENTINEL_OWNER_DATA,
        SENTINEL_OWNER_RETENTION,
        SENTINEL_OWNER_KEY,
        "business-backend",
        "postgres",
      ]) {
        assert.equal(text.includes(secret), false, `/healthz leaked ${secret}`);
      }

      const methodNotAllowed = await fetch(`http://${server.address.host}:${server.address.port}/healthz`, {
        method: "POST",
      });
      assert.equal(methodNotAllowed.status, 405);
      assert.equal(methodNotAllowed.headers.get("allow"), "GET");
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("H2 every D6 ingress outcome maps to its fixed status and body over a real socket", async () => {
    const config = loadValidConfig();
    const storage = new SqliteStorage({ location: ":memory:" });
    const logs: RequestLogEntry[] = [];
    const server = await startCollectorServer(config, {
      storage,
      log: (entry) => logs.push(entry),
    });
    const url = `http://${server.address.host}:${server.address.port}/v1/events`;
    const authHeaders = {
      "content-type": "application/json",
      authorization: `ApiKey ${SENTINEL_API_KEY}`,
    };

    try {
      const validBody = await assertPersistDuplicateConflict(url, authHeaders, storage);
      await assertAuthRejections(url, validBody);
      await assertPayloadAndPolicyRejections(url, authHeaders);
      await assertRouteRefusalsAndNoLeaks(server, authHeaders, logs);
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("H3 storage failure and indeterminate outcomes map to 503 with bounded diagnostics", async () => {
    const config = loadValidConfig();
    const cases: ReadonlyArray<{ readonly label: string; readonly putResult: PutResult; readonly expectedCode: string }> = [
      { label: "failed backend", putResult: { kind: "failed", reason: "backend" }, expectedCode: DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED },
      { label: "indeterminate", putResult: { kind: "indeterminate" }, expectedCode: DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE },
    ];

    for (const item of cases) {
      const server = await startCollectorServer(config, { storage: stubStorage(item.putResult) });
      try {
        const res = await fetch(`http://${server.address.host}:${server.address.port}/v1/events`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `ApiKey ${SENTINEL_API_KEY}`,
          },
          body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000421" })),
        });
        assert.equal(res.status, 503, `expected 503 for ${item.label}`);
        assert.deepEqual(await res.json(), {
          error: { code: item.expectedCode, category: "storage", path: "/" },
        });
      } finally {
        await server.close();
      }
    }
  });

  test("H4 oversized body (> 65,536 bytes) returns 413 and stops reading without buffering past the cap", async () => {
    const config = loadValidConfig();
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(config, { storage });
    try {
      const fetchRes = await fetch(`http://${server.address.host}:${server.address.port}/v1/events`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `ApiKey ${SENTINEL_API_KEY}`,
        },
        body: "x".repeat(EVENT_MAX_BYTES + 1),
      });
      assert.equal(fetchRes.status, 413);
      assert.deepEqual(await fetchRes.json(), {
        error: { code: DIAGNOSTIC_CODES.SIZE_EXCEEDED, category: "size", path: "/" },
      });

      const streamRes = await streamChunkedPost({
        host: server.address.host,
        port: server.address.port,
        headers: { authorization: `ApiKey ${SENTINEL_API_KEY}` },
        declaredLength: 4 * 1024 * 1024,
        sendChunks: true,
      });
      assert.equal(streamRes.status, 413);
      assert.deepEqual(JSON.parse(streamRes.body), {
        error: { code: DIAGNOSTIC_CODES.SIZE_EXCEEDED, category: "size", path: "/" },
      });
      assert.ok(
        streamRes.bytesWritten <= EVENT_MAX_BYTES + 32_768,
        `expected server to reject right after crossing ${EVENT_MAX_BYTES} bytes, wrote ${streamRes.bytesWritten}`,
      );
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("H5 unauthenticated request returns 401 with zero body bytes sent and duplicate Authorization header is malformed", async () => {
    const config = loadValidConfig();
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(config, { storage });
    try {
      const authRes = await streamChunkedPost({
        host: server.address.host,
        port: server.address.port,
        headers: { authorization: "ApiKey unknown-key" },
        declaredLength: 4 * 1024 * 1024,
        sendChunks: false,
      });
      assert.equal(authRes.status, 401);
      assert.deepEqual(JSON.parse(authRes.body), {
        error: { code: DIAGNOSTIC_CODES.AUTH_REJECTED, category: "authentication", path: "/credentials" },
      });
      assert.equal(authRes.bytesWritten, 0);

      const dupRes = await rawDuplicateAuthPost(
        server.address.host,
        server.address.port,
        [`Authorization: ApiKey ${SENTINEL_API_KEY}`, `Authorization: ApiKey ${SENTINEL_API_KEY}`],
        JSON.stringify(makeEvent()),
      );
      assert.equal(dupRes.status, 401);
      assert.deepEqual(JSON.parse(dupRes.body), {
        error: { code: DIAGNOSTIC_CODES.AUTH_MALFORMED, category: "authentication", path: "/credentials" },
      });
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("H6 D10 startup refusal: missing storage or any unnamed owner fails before opening the listening port", async () => {
    const files = { [KEYS_PATH]: JSON.stringify({ "business-backend": SENTINEL_KEY_HASH }) };
    assert.equal(loadConfig(validEnv({ COLLECTOR_DB_URL: undefined }), files).ok, false);

    for (const ownerVar of ["COLLECTOR_DATA_OWNER", "COLLECTOR_RETENTION_AUTHORITY", "COLLECTOR_KEY_OWNER"]) {
      assert.equal(loadConfig(validEnv({ [ownerVar]: undefined }), files).ok, false);
      assert.equal(loadConfig(validEnv({ [ownerVar]: "   " }), files).ok, false);
    }

    const unusedPort = await allocateUnusedPort();
    const configWithPort = loadValidConfig({ COLLECTOR_PORT: String(unusedPort) });
    await assert.rejects(
      () => startCollectorServer(configWithPort, { storage: undefined as unknown as StoragePort }),
      ServerConfigurationError,
    );
    await assertPortClosed(unusedPort);

    const badOwners: StorageOwners = {
      dataOwner: SENTINEL_OWNER_DATA,
      retentionAuthority: "",
      keyOwner: SENTINEL_OWNER_KEY,
    };
    const storage = new SqliteStorage({ location: ":memory:" });
    try {
      await assert.rejects(
        () => startCollectorServer({ ...configWithPort, owners: badOwners }, { storage }),
        ServerConfigurationError,
      );
      await assertPortClosed(unusedPort);
    } finally {
      storage.close();
    }
  });

  test("H7 client abort mid-body does not crash or poison subsequent valid requests", async () => {
    const config = loadValidConfig();
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(config, { storage });
    try {
      await new Promise<void>((resolveAbort) => {
        const socket = netConnect({ host: server.address.host, port: server.address.port });
        socket.once("connect", () => {
          socket.write(
            [
              "POST /v1/events HTTP/1.1",
              `Host: ${server.address.host}:${server.address.port}`,
              `Authorization: ApiKey ${SENTINEL_API_KEY}`,
              "Content-Type: application/json",
              "Content-Length: 1000",
              "",
              '{"partial":',
            ].join("\r\n"),
            () => {
              socket.destroy();
              setTimeout(resolveAbort, 20);
            },
          );
        });
      });

      const validId = "00000000-0000-4000-8000-000000000477";
      const res = await fetch(`http://${server.address.host}:${server.address.port}/v1/events`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `ApiKey ${SENTINEL_API_KEY}`,
        },
        body: JSON.stringify(makeEvent({ eventId: validId })),
      });
      assert.equal(res.status, 201);
      assert.deepEqual(await res.json(), {
        acknowledgments: [{ event_id: validId, outcome: "accepted" }],
      });
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("H8 loadConfig reads every configuration variable documented in README.md and enforces bounds", () => {
    const documentedVars = extractDocumentedConfigVars();
    const readKeys = new Set<string>();
    const trackEnv = (raw: Readonly<Record<string, string | undefined>>): Readonly<Record<string, string | undefined>> =>
      new Proxy(raw, {
        get(target, prop, receiver) {
          if (typeof prop === "string") readKeys.add(prop);
          return Reflect.get(target, prop, receiver) as string | undefined;
        },
      });
    const files = { [KEYS_PATH]: JSON.stringify({ "business-backend": SENTINEL_KEY_HASH }) };

    assert.equal(loadConfig(trackEnv(validEnv()), files).ok, true);
    assert.equal(
      loadConfig(
        trackEnv({
          COLLECTOR_ENV: "live",
          COLLECTOR_DB_MODE: "iam",
          COLLECTOR_DB_HOST: "collector.example.rds.amazonaws.com",
          COLLECTOR_DB_PORT: "5432",
          COLLECTOR_DB_NAME: "audit",
          COLLECTOR_DB_USER: "collector_writer",
          AWS_REGION: "us-east-1",
          COLLECTOR_DB_MAX_LIFETIME_SECONDS: "600",
          COLLECTOR_HOST: "127.0.0.1",
          COLLECTOR_PORT: "8080",
          COLLECTOR_METRICS_HOST: "127.0.0.1",
          COLLECTOR_METRICS_PORT: "9090",
          COLLECTOR_API_KEYS_FILE: KEYS_PATH,
          COLLECTOR_DATA_OWNER: SENTINEL_OWNER_DATA,
          COLLECTOR_RETENTION_AUTHORITY: SENTINEL_OWNER_RETENTION,
          COLLECTOR_KEY_OWNER: SENTINEL_OWNER_KEY,
          COLLECTOR_STORED_RETENTION_CLASSES: "operational_short,security_standard",
          COLLECTOR_REQUEST_TIMEOUT_MS: "5000",
        }),
        files,
      ).ok,
      true,
    );

    for (const variable of documentedVars) {
      assert.ok(readKeys.has(variable), `README documents ${variable}, but loadConfig never reads it`);
    }

    assertDiskAndReaderKeyLoading();

    for (const badOverrides of [
      { COLLECTOR_HOST: "  " },
      { COLLECTOR_PORT: "70000" },
      { COLLECTOR_PORT: "abc" },
      { COLLECTOR_METRICS_HOST: "  " },
      { COLLECTOR_METRICS_PORT: "70000" },
      { COLLECTOR_METRICS_PORT: "abc" },
      { COLLECTOR_PORT: "8080", COLLECTOR_METRICS_PORT: "8080" },
      { COLLECTOR_REQUEST_TIMEOUT_MS: "50" },
      { COLLECTOR_REQUEST_TIMEOUT_MS: "99999" },
      { COLLECTOR_STORED_RETENTION_CLASSES: "" },
      { COLLECTOR_STORED_RETENTION_CLASSES: "policy_governed" },
    ]) {
      assert.equal(loadConfig(validEnv(badOverrides), files).ok, false);
    }
  });

  test("H9 COLLECTOR_REQUEST_TIMEOUT_MS bounds a stalled request stream and closes promptly", async () => {
    const config = loadValidConfig({ COLLECTOR_REQUEST_TIMEOUT_MS: "500" });
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(config, { storage });
    try {
      const stalled = await sendStalledRequest(server.address.host, server.address.port);
      assert.equal(stalled.status, 408, `expected 408 Request Timeout, got ${stalled.status}`);
      assert.ok(stalled.elapsedMs < 3_000, `expected timeout well under 3000ms, took ${stalled.elapsedMs}ms`);
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("H10 unexpected server error after body read returns 500 internal_error and logs the fault", async () => {
    const config = loadValidConfig();
    const storage = new SqliteStorage({ location: ":memory:" });
    const logs: RequestLogEntry[] = [];
    const server = await startCollectorServer(config, {
      storage,
      log: (entry) => logs.push(entry),
      now: () => {
        throw new Error("simulated clock fault");
      },
    });
    try {
      const res = await fetch(`http://${server.address.host}:${server.address.port}/v1/events`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `ApiKey ${SENTINEL_API_KEY}`,
        },
        body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000490" })),
      });
      assert.equal(res.status, 500);
      assert.deepEqual(await res.json(), { error: "internal_error" });
      assert.equal(logs.length, 1);
      assert.equal(logs[0]?.outcome, "internal_error");
      assert.equal(logs[0]?.status, 500);
    } finally {
      await server.close();
      storage.close();
    }
  });
});
