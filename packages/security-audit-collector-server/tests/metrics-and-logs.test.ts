// Observability tests over real sockets at seam S3 (`loadConfig` and
// `startCollectorServer`) for task 3.4 (#982, design D9).
//
// Proves:
// - Prometheus text format counters for all 15 `IngressMetrics` keys are served
//   on a separate metrics port (`metricsAddress`) with zero labels;
// - the ingress port never serves `/metrics` (404), and the metrics port never
//   serves `/v1/events` or `/healthz` (404) or non-GET methods (405);
// - `loadConfig` and `startCollectorServer` validate `COLLECTOR_METRICS_HOST`
//   and `COLLECTOR_METRICS_PORT`, reject identical non-zero ingress/metrics
//   ports, keep both ports closed on D10 refusal, and close the ingress port if
//   binding the metrics port fails;
// - every request emits one JSON line containing strictly `outcome`, `status`,
//   and `latency_ms` (including 408 timeouts, 400 client errors, and 500 faults);
// - sentinel values in the body, API key (and hash), sender, tenant, owners,
//   error messages, and URL paths appear in no response, log line, or metric.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer as createNetServer, connect as netConnect } from "node:net";
import { describe, test } from "node:test";

import {
  DIAGNOSTIC_CODES,
  SqliteStorage,
  type IngressMetrics,
  type PutResult,
  type StorageOwners,
  type StoragePort,
} from "@bloodtrail/security-audit-collector";

import {
  ServerConfigurationError,
  loadConfig,
  startCollectorServer,
  type CollectorServerAddress,
  type CollectorServerConfig,
  type CollectorServerHandle,
  type RequestLogEntry,
} from "../dist/index.js";
import { deliverSyntheticEvent } from "../scripts/deliver-synthetic-event.mjs";

const KEYS_PATH = "/etc/collector/keys.json";
const SENTINEL_API_KEY = "sentinel-api-key-982-secret";
const SENTINEL_UNKNOWN_KEY = "sentinel-unknown-key-982-secret";
const SENTINEL_KEY_HASH = createHash("sha256").update(SENTINEL_API_KEY, "utf8").digest("hex");
const SENTINEL_SENDER = "sentinel-sender-app-982";
const SENTINEL_TENANT = "sentinel_tenant_982";
const SENTINEL_BODY = "sentinel-body-payload-982";
const SENTINEL_OWNER_DATA = "sentinel-data-owner-982";
const SENTINEL_OWNER_RETENTION = "sentinel-retention-owner-982";
const SENTINEL_OWNER_KEY = "sentinel-key-owner-982";
const SENTINEL_PATH_TOKEN = "sentinel-path-token-982";
const SENTINEL_FAULT_MESSAGE = "sentinel-internal-fault-982";
const EVENT_MAX_BYTES = 65_536;

interface RawSocketRequest {
  readonly address: CollectorServerAddress;
  readonly payload: string;
}

interface JsonPostSpec {
  readonly endpoint: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

interface OutcomesTarget {
  readonly eventsUrl: string;
  readonly idPrefix: string;
}

interface MetricsExpectation {
  readonly text: string;
  readonly expected: Readonly<IngressMetrics>;
}

interface ParsedLogLine {
  readonly outcome: string;
  readonly status: number;
  readonly latency_ms: number;
}

interface SentinelCapture {
  readonly logLines: string[];
  readonly logEntries: RequestLogEntry[];
  readonly responseBodies: string[];
  readonly metricScrapes: string[];
  readonly log: (entry: RequestLogEntry) => void;
  readonly writeLogLine: (line: string) => void;
  readonly recordFetch: (spec: { readonly endpoint: string; readonly init?: RequestInit }) => Promise<number>;
}

const ALL_SENTINELS: ReadonlyArray<string> = [
  SENTINEL_API_KEY,
  SENTINEL_UNKNOWN_KEY,
  SENTINEL_KEY_HASH,
  SENTINEL_SENDER,
  SENTINEL_TENANT,
  SENTINEL_BODY,
  SENTINEL_OWNER_DATA,
  SENTINEL_OWNER_RETENTION,
  SENTINEL_OWNER_KEY,
  SENTINEL_PATH_TOKEN,
  SENTINEL_FAULT_MESSAGE,
];

const EXPECTED_METRIC_NAMES: Readonly<Record<keyof IngressMetrics, string>> = {
  accepted: "bloodtrail_collector_accepted_total",
  persisted: "bloodtrail_collector_persisted_total",
  deduplicated: "bloodtrail_collector_deduplicated_total",
  rejectedAuthentication: "bloodtrail_collector_rejected_authentication_total",
  rejectedDeduplicationCapacity: "bloodtrail_collector_rejected_deduplication_capacity_total",
  rejectedDuplicateConflict: "bloodtrail_collector_rejected_duplicate_conflict_total",
  rejectedSize: "bloodtrail_collector_rejected_size_total",
  rejectedParse: "bloodtrail_collector_rejected_parse_total",
  rejectedSchema: "bloodtrail_collector_rejected_schema_total",
  rejectedVersion: "bloodtrail_collector_rejected_version_total",
  rejectedRetentionDeclined: "bloodtrail_collector_rejected_retention_declined_total",
  rejectedStorageScope: "bloodtrail_collector_rejected_storage_scope_total",
  rejectedStorageConflict: "bloodtrail_collector_rejected_storage_conflict_total",
  rejectedStorageWrite: "bloodtrail_collector_rejected_storage_write_total",
  rejectedStorageIndeterminate: "bloodtrail_collector_rejected_storage_indeterminate_total",
};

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
    [KEYS_PATH]: JSON.stringify({ [SENTINEL_SENDER]: SENTINEL_KEY_HASH }),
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
      id: overrides.eventId ?? "00000000-0000-4000-8000-000000000901",
      name: "bloodtrail.audit.authentication.succeeded",
      category: "authentication",
      action: "authenticate",
      lifecycle_phase: "completed",
      outcome: "success",
      timestamp: "2026-12-27T01:00:00.000Z",
      observed_at: "2026-12-27T01:00:00.000Z",
      delivery_class: "security_significant",
    },
    schema: { name: "security-audit-event", version: overrides.schemaVersion ?? "2.1.0" },
    producer: { name: SENTINEL_BODY, version: "1.0.0" },
    environment: { name: "synthetic" },
    service: { name: `svc-${SENTINEL_BODY}` },
    tenant: overrides.tenant ?? { scope: "tenant", effective_tenant_id: SENTINEL_TENANT },
    actor: { type: "service_account" },
    initiator: { type: "service", id: `init-${SENTINEL_BODY}` },
    resource: { operation_type: "read" },
    correlation: { correlation_id: overrides.correlationId ?? `corr-${SENTINEL_BODY}`, operation_id: `op-${SENTINEL_BODY}` },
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

function parsePrometheusCounters(payload: { readonly text: string }): ReadonlyMap<string, number> {
  const { text } = payload;
  assert.ok(text.endsWith("\n"), "Prometheus text exposition must end with a newline");
  const lines = text.slice(0, -1).split("\n");
  const values = new Map<string, number>();
  const helpNames = new Set<string>();
  const typeNames = new Set<string>();

  for (const line of lines) {
    if (line.startsWith("# HELP ")) {
      helpNames.add(line.slice("# HELP ".length).split(" ")[0] ?? "");
      continue;
    }
    if (line.startsWith("# TYPE ")) {
      const parts = line.slice("# TYPE ".length).split(" ");
      assert.equal(parts.length, 2, `unexpected # TYPE line: ${line}`);
      assert.equal(parts[1], "counter", `expected counter type in: ${line}`);
      typeNames.add(parts[0]!);
      continue;
    }
    assert.equal(line.includes("{"), false, `metric line must not contain labels: ${line}`);
    const match = /^([a-z][a-z0-9_]*) ([0-9]+)$/.exec(line);
    assert.ok(match, `invalid Prometheus sample line: ${line}`);
    values.set(match[1]!, Number(match[2]!));
  }

  for (const name of values.keys()) {
    assert.ok(helpNames.has(name), `missing # HELP for ${name}`);
    assert.ok(typeNames.has(name), `missing # TYPE for ${name}`);
  }
  return values;
}

function assertPrometheusMatchesMetrics(expectation: MetricsExpectation): void {
  const parsed = parsePrometheusCounters({ text: expectation.text });
  const expectedEntries = Object.entries(EXPECTED_METRIC_NAMES) as Array<[keyof IngressMetrics, string]>;
  assert.equal(parsed.size, expectedEntries.length, `expected ${expectedEntries.length} Prometheus counters, got ${parsed.size}`);
  for (const [key, metricName] of expectedEntries) {
    assert.equal(parsed.get(metricName), expectation.expected[key], `counter ${metricName} mismatch`);
  }
}

async function allocateUnusedAddress(): Promise<CollectorServerAddress> {
  return new Promise((resolveAddr, rejectAddr) => {
    const probe = createNetServer();
    probe.once("error", rejectAddr);
    probe.listen(0, "127.0.0.1", () => {
      const addr = probe.address();
      if (addr === null || typeof addr === "string") {
        probe.close(() => rejectAddr(new Error("could not read ephemeral port")));
        return;
      }
      const address: CollectorServerAddress = { host: "127.0.0.1", port: addr.port };
      probe.close((err) => (err ? rejectAddr(err) : resolveAddr(address)));
    });
  });
}

async function assertAddressClosed(address: CollectorServerAddress): Promise<void> {
  await new Promise<void>((resolveClosed, rejectClosed) => {
    const socket = netConnect({ host: address.host, port: address.port });
    socket.once("connect", () => {
      socket.destroy();
      rejectClosed(new Error(`expected port ${address.port} to remain closed, but connection succeeded`));
    });
    socket.once("error", () => {
      socket.destroy();
      resolveClosed();
    });
  });
}

function sendRawSocketRequest(request: RawSocketRequest): Promise<number> {
  return new Promise((resolveStatus, rejectStatus) => {
    const socket = netConnect({ host: request.address.host, port: request.address.port });
    const chunks: Buffer[] = [];
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      const match = /^HTTP\/1\.[01] (\d{3})\b/.exec(Buffer.concat(chunks).toString("utf8"));
      resolveStatus(match ? Number(match[1]) : 0);
    };
    const guardTimer = setTimeout(() => {
      socket.destroy();
      if (!settled) {
        settled = true;
        rejectStatus(new Error("raw socket request did not complete within 4000ms"));
      }
    }, 4_000);
    socket.once("connect", () => socket.write(request.payload));
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.once("end", finish);
    socket.once("close", finish);
    socket.once("error", () => finish());
  });
}

function sendStalledRequest(address: CollectorServerAddress): Promise<number> {
  const payload = [
    "POST /v1/events HTTP/1.1",
    `Host: ${address.host}:${address.port}`,
    `Authorization: ApiKey ${SENTINEL_API_KEY}`,
    "Content-Type: application/json",
    "Content-Length: 1000",
    "",
    "{",
  ].join("\r\n");
  return sendRawSocketRequest({ address, payload });
}

function parseValidatedLogLines(lines: ReadonlyArray<string>): ReadonlyArray<ParsedLogLine> {
  return lines.map((line) => {
    assert.ok(line.endsWith("\n"), `log line must end with LF: ${JSON.stringify(line)}`);
    const trimmed = line.slice(0, -1);
    assert.equal(trimmed.includes("\n"), false, "log line must be a single line (no embedded LF)");
    assert.equal(trimmed.includes("\r"), false, "log line must not contain CR");
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    assert.deepEqual(Object.keys(parsed).sort(), ["latency_ms", "outcome", "status"]);
    assert.equal(typeof parsed["outcome"], "string");
    assert.ok((parsed["outcome"] as string).length > 0);
    assert.equal(Number.isSafeInteger(parsed["status"]), true);
    assert.equal(typeof parsed["latency_ms"], "number");
    assert.equal(Number.isFinite(parsed["latency_ms"]), true);
    assert.ok((parsed["latency_ms"] as number) >= 0);
    return {
      outcome: parsed["outcome"] as string,
      status: parsed["status"] as number,
      latency_ms: parsed["latency_ms"] as number,
    };
  });
}

function metricsUrlOf(server: CollectorServerHandle): string {
  assert.ok(server.metricsAddress !== undefined, "server.metricsAddress must be defined");
  return `http://${server.metricsAddress.host}:${server.metricsAddress.port}/metrics`;
}

async function postJson(spec: JsonPostSpec): Promise<number> {
  const res = await fetch(spec.endpoint, { method: "POST", headers: spec.headers, body: spec.body });
  await res.text();
  return res.status;
}

async function exerciseAllStandardOutcomes(target: OutcomesTarget): Promise<void> {
  const { eventsUrl, idPrefix } = target;
  const authHeaders = { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` };
  const validBody = JSON.stringify(makeEvent({ eventId: `${idPrefix}1` }));

  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: validBody }), 201);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: validBody }), 200);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: `${idPrefix}1`, correlationId: "diff" })) }), 409);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: {}, body: validBody }), 401);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: { authorization: `Bearer ${SENTINEL_API_KEY}` }, body: validBody }), 401);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: { authorization: `ApiKey ${SENTINEL_UNKNOWN_KEY}` }, body: validBody }), 401);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: "x".repeat(EVENT_MAX_BYTES + 1) }), 413);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: "{broken" }), 400);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: `${idPrefix}2`, dropRequiredField: true })) }), 422);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: `${idPrefix}3`, schemaVersion: "9.9.9" })) }), 422);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: `${idPrefix}4`, retentionClass: "security_standard" })) }), 422);
  assert.equal(await postJson({ endpoint: eventsUrl, headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: `${idPrefix}5`, tenant: { scope: "tenant" } })) }), 422);
}

async function exerciseStorageFailureMetrics(): Promise<void> {
  const cases: ReadonlyArray<readonly [PutResult, string]> = [
    [{ kind: "failed", reason: "backend" }, "bloodtrail_collector_rejected_storage_write_total"],
    [{ kind: "indeterminate" }, "bloodtrail_collector_rejected_storage_indeterminate_total"],
  ];
  for (const [putResult, counterName] of cases) {
    const server = await startCollectorServer(loadValidConfig(), { storage: stubStorage(putResult) });
    try {
      const status = await postJson({
        endpoint: `http://${server.address.host}:${server.address.port}/v1/events`,
        headers: { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` },
        body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000919" })),
      });
      assert.equal(status, 503);
      const text = await (await fetch(metricsUrlOf(server))).text();
      assertPrometheusMatchesMetrics({ text, expected: server.metrics() });
      assert.equal(parsePrometheusCounters({ text }).get(counterName), 1);
    } finally {
      await server.close();
    }
  }
}

async function exerciseStorageAndFaultLogging(writeLogLine: (line: string) => void): Promise<void> {
  const results: ReadonlyArray<PutResult> = [{ kind: "failed", reason: "backend" }, { kind: "indeterminate" }];
  for (const putResult of results) {
    const s = await startCollectorServer(loadValidConfig(), { storage: stubStorage(putResult), writeLogLine });
    try {
      const status = await postJson({
        endpoint: `http://${s.address.host}:${s.address.port}/v1/events`,
        headers: { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` },
        body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000946" })),
      });
      assert.equal(status, 503);
    } finally {
      await s.close();
    }
  }

  const faultStorage = new SqliteStorage({ location: ":memory:" });
  const faultServer = await startCollectorServer(loadValidConfig(), {
    storage: faultStorage,
    writeLogLine,
    now: () => {
      throw new Error(SENTINEL_FAULT_MESSAGE);
    },
  });
  try {
    const status = await postJson({
      endpoint: `http://${faultServer.address.host}:${faultServer.address.port}/v1/events`,
      headers: { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` },
      body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000947" })),
    });
    assert.equal(status, 500);
  } finally {
    await faultServer.close();
    faultStorage.close();
  }
}

function assertNoSentinelsLeaked(channels: ReadonlyArray<readonly [string, string]>): void {
  for (const [channel, content] of channels) {
    const lowered = content.toLowerCase();
    for (const sentinel of ALL_SENTINELS) {
      assert.equal(lowered.includes(sentinel.toLowerCase()), false, `sentinel ${sentinel} leaked into ${channel}`);
    }
  }
}

function createSentinelCapture(): SentinelCapture {
  const logLines: string[] = [];
  const logEntries: RequestLogEntry[] = [];
  const responseBodies: string[] = [];
  const metricScrapes: string[] = [];
  return {
    logLines,
    logEntries,
    responseBodies,
    metricScrapes,
    log: (entry) => logEntries.push(entry),
    writeLogLine: (line) => logLines.push(line),
    recordFetch: async (spec) => {
      const res = await fetch(spec.endpoint, spec.init);
      responseBodies.push(await res.text());
      return res.status;
    },
  };
}

async function exercisePrimarySentinelTraffic(server: CollectorServerHandle, capture: SentinelCapture): Promise<void> {
  const ingressBase = `http://${server.address.host}:${server.address.port}`;
  const eventsUrl = `${ingressBase}/v1/events`;
  const authHeaders = { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` };

  const delivered = await deliverSyntheticEvent({ endpoint: eventsUrl, apiKey: SENTINEL_API_KEY, tenant: SENTINEL_TENANT });
  assert.equal(delivered.result.status, "acknowledged");

  const validBody = JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000951" }));
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: validBody } }), 201);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: validBody } }), 200);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000951", correlationId: `conflict-${SENTINEL_BODY}` })) } }), 409);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: { authorization: `Bearer ${SENTINEL_API_KEY}` }, body: validBody } }), 401);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: { authorization: `ApiKey ${SENTINEL_UNKNOWN_KEY}` }, body: validBody } }), 401);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: `${SENTINEL_BODY}`.repeat(4_000) } }), 413);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: `{${SENTINEL_BODY}` } }), 400);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000952", dropRequiredField: true })) } }), 422);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000953", retentionClass: "security_standard" })) } }), 422);
  assert.equal(await capture.recordFetch({ endpoint: eventsUrl, init: { method: "POST", headers: authHeaders, body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000954", tenant: { scope: "tenant" } })) } }), 422);
  assert.equal(await capture.recordFetch({ endpoint: `${ingressBase}/healthz`, init: { headers: { authorization: `ApiKey ${SENTINEL_API_KEY}` } } }), 200);
  assert.equal(await capture.recordFetch({ endpoint: `${ingressBase}/v1/${SENTINEL_PATH_TOKEN}?tenant=${SENTINEL_TENANT}`, init: { method: "POST", headers: authHeaders, body: SENTINEL_BODY } }), 404);
  assert.equal(await capture.recordFetch({ endpoint: `${ingressBase}/metrics`, init: { headers: authHeaders } }), 404);

  const mUrl = metricsUrlOf(server);
  const metricsOrigin = mUrl.slice(0, -"/metrics".length);
  assert.equal(await capture.recordFetch({ endpoint: `${metricsOrigin}/${SENTINEL_PATH_TOKEN}?tenant=${SENTINEL_TENANT}`, init: { headers: authHeaders } }), 404);
  const scrapeRes = await fetch(mUrl, { headers: { authorization: `ApiKey ${SENTINEL_API_KEY}` } });
  assert.equal(scrapeRes.status, 200);
  capture.metricScrapes.push(await scrapeRes.text());
}

async function exerciseSecondarySentinelServers(capture: SentinelCapture): Promise<void> {
  const failedServer = await startCollectorServer(loadValidConfig(), {
    storage: stubStorage({ kind: "failed", reason: "backend" }),
    log: capture.log,
    writeLogLine: capture.writeLogLine,
  });
  try {
    const status = await capture.recordFetch({
      endpoint: `http://${failedServer.address.host}:${failedServer.address.port}/v1/events`,
      init: {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` },
        body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000955" })),
      },
    });
    assert.equal(status, 503);
    capture.metricScrapes.push(await (await fetch(metricsUrlOf(failedServer))).text());
  } finally {
    await failedServer.close();
  }

  const faultStorage = new SqliteStorage({ location: ":memory:" });
  const faultServer = await startCollectorServer(loadValidConfig(), {
    storage: faultStorage,
    log: capture.log,
    writeLogLine: capture.writeLogLine,
    now: () => {
      throw new Error(`${SENTINEL_FAULT_MESSAGE}:${SENTINEL_API_KEY}:${SENTINEL_TENANT}:${SENTINEL_BODY}`);
    },
  });
  try {
    const status = await capture.recordFetch({
      endpoint: `http://${faultServer.address.host}:${faultServer.address.port}/v1/events`,
      init: {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` },
        body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000956" })),
      },
    });
    assert.equal(status, 500);
    capture.metricScrapes.push(await (await fetch(metricsUrlOf(faultServer))).text());
  } finally {
    await faultServer.close();
    faultStorage.close();
  }
}

interface HalfOpenClientResult {
  readonly status: number;
  readonly destroyClient: () => void;
}

function openHalfOpenStall(spec: RawSocketRequest): Promise<HalfOpenClientResult> {
  return new Promise((resolveReply, rejectReply) => {
    const socket = netConnect({ host: spec.address.host, port: spec.address.port, allowHalfOpen: true });
    const chunks: Buffer[] = [];
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const match = /^HTTP\/1\.[01] (\d{3})\b/.exec(Buffer.concat(chunks).toString("utf8"));
      resolveReply({
        status: match ? Number(match[1]) : 0,
        destroyClient: () => {
          if (!socket.destroyed) socket.destroy();
        },
      });
    };
    const timer = setTimeout(() => {
      socket.destroy();
      if (!settled) {
        settled = true;
        rejectReply(new Error("server did not terminate half-open request within 1500ms"));
      }
    }, 1_500);
    socket.once("connect", () => socket.write(spec.payload));
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.once("end", finish);
    socket.once("close", finish);
    socket.once("error", () => finish());
  });
}

function createGatedStorage(): {
  readonly port: StoragePort;
  readonly putEntered: Promise<void>;
  readonly releasePut: () => void;
} {
  let notifyPutEntered!: () => void;
  const putEntered = new Promise<void>((resolveEntered) => {
    notifyPutEntered = resolveEntered;
  });
  let releasePut!: () => void;
  const putGate = new Promise<void>((resolveGate) => {
    releasePut = resolveGate;
  });
  return {
    putEntered,
    releasePut,
    port: {
      async put() {
        notifyPutEntered();
        await putGate;
        return { kind: "written" };
      },
      async get() {
        return { kind: "absent" };
      },
      async deleteExpired() {
        return { kind: "deleted", count: 0 };
      },
    },
  };
}

function sendAndResetSocket(spec: RawSocketRequest): Promise<void> {
  return new Promise((resolveReset) => {
    const socket = netConnect({ host: spec.address.host, port: spec.address.port });
    socket.on("error", () => undefined);
    socket.once("connect", () => {
      socket.write(spec.payload, () => {
        socket.resetAndDestroy();
        setTimeout(resolveReset, 5);
      });
    });
  });
}

function sendPipelinedRequests(spec: { readonly address: CollectorServerAddress; readonly payloads: ReadonlyArray<string> }): Promise<ReadonlyArray<number>> {
  return new Promise((resolveStatuses, rejectStatuses) => {
    const socket = netConnect({ host: spec.address.host, port: spec.address.port });
    const chunks: Buffer[] = [];
    const expectedCount = spec.payloads.length;
    const timer = setTimeout(() => {
      socket.destroy();
      rejectStatuses(new Error("pipelined responses timed out"));
    }, 4_000);
    socket.once("error", (err) => {
      clearTimeout(timer);
      rejectStatuses(err);
    });
    socket.once("connect", () => {
      socket.write(spec.payloads.join(""));
    });
    socket.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
      const raw = Buffer.concat(chunks).toString("utf8");
      const matches = Array.from(raw.matchAll(/HTTP\/1\.1 (\d{3}) /g), (m) => Number(m[1]));
      if (matches.length >= expectedCount) {
        clearTimeout(timer);
        socket.end();
        resolveStatuses(matches);
      }
    });
  });
}

function terminateClientSocket(socket: ReturnType<typeof netConnect>, useReset: boolean, onSettled: () => void): void {
  if (useReset) socket.resetAndDestroy();
  else socket.end();
  setTimeout(onSettled, 25);
}

async function reuseKeepAliveThenAbort(spec: {
  readonly address: CollectorServerAddress;
  readonly secondPayload: string;
  readonly useReset: boolean;
}): Promise<void> {
  await new Promise<void>((resolveDone, rejectDone) => {
    const socket = netConnect({ host: spec.address.host, port: spec.address.port });
    let sawFirstReply = false;
    socket.on("error", () => undefined);
    socket.once("connect", () => {
      socket.write("GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: keep-alive\r\n\r\n");
    });
    socket.on("data", () => {
      if (sawFirstReply) return;
      sawFirstReply = true;
      if (spec.secondPayload.length === 0) {
        terminateClientSocket(socket, spec.useReset, resolveDone);
        return;
      }
      socket.write(spec.secondPayload, () => {
        setTimeout(() => terminateClientSocket(socket, spec.useReset, resolveDone), 10);
      });
    });
    setTimeout(() => {
      if (!sawFirstReply) {
        socket.destroy();
        rejectDone(new Error("first keep-alive response did not arrive"));
      }
    }, 2_000).unref();
  });
}

async function assertResetDuringStorageWriteLogsPersisted(): Promise<void> {
  const gatedLines: string[] = [];
  const gated = createGatedStorage();
  const gatedServer = await startCollectorServer(loadValidConfig(), {
    storage: gated.port,
    writeLogLine: (line) => gatedLines.push(line),
  });
  try {
    const body = JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000001201" }));
    const rawPost = [
      "POST /v1/events HTTP/1.1",
      `Host: ${gatedServer.address.host}:${gatedServer.address.port}`,
      `Authorization: ApiKey ${SENTINEL_API_KEY}`,
      "Content-Type: application/json",
      `Content-Length: ${Buffer.byteLength(body)}`,
      "",
      body,
    ].join("\r\n");
    const rstSocket = netConnect({ host: gatedServer.address.host, port: gatedServer.address.port });
    rstSocket.on("error", () => undefined);
    rstSocket.once("connect", () => rstSocket.write(rawPost));
    await gated.putEntered;
    rstSocket.resetAndDestroy();
    await new Promise((r) => setTimeout(r, 25));
    gated.releasePut();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(gatedServer.metrics().persisted, 1);
    assert.deepEqual(
      parseValidatedLogLines(gatedLines).map((entry) => [entry.outcome, entry.status]),
      [["persisted", 201]],
    );
  } finally {
    gated.releasePut();
    await gatedServer.close();
  }
}

describe("Metrics port and content-free request logs (task 3.4 / #982)", () => {
  test("M1 metrics port serves all 15 IngressMetrics counters in label-free Prometheus text format", async () => {
    const defaultLoaded = loadConfig(
      validEnv({ COLLECTOR_METRICS_HOST: undefined, COLLECTOR_METRICS_PORT: undefined }),
      { [KEYS_PATH]: JSON.stringify({ [SENTINEL_SENDER]: SENTINEL_KEY_HASH }) },
    );
    assert.equal(defaultLoaded.ok, true, defaultLoaded.ok ? "" : defaultLoaded.error.message);
    assert.equal(defaultLoaded.value.metricsHost, "0.0.0.0");
    assert.equal(defaultLoaded.value.metricsPort, 9090);

    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig(), { storage });
    try {
      const mUrl = metricsUrlOf(server);
      const initialRes = await fetch(mUrl);
      assert.equal(initialRes.status, 200);
      assert.equal(initialRes.headers.get("content-type"), "text/plain; version=0.0.4; charset=utf-8");
      assert.equal(initialRes.headers.get("cache-control"), "no-store");
      assertPrometheusMatchesMetrics({ text: await initialRes.text(), expected: server.metrics() });

      await exerciseAllStandardOutcomes({
        eventsUrl: `http://${server.address.host}:${server.address.port}/v1/events`,
        idPrefix: "00000000-0000-4000-8000-00000000091",
      });

      const updatedText = await (await fetch(mUrl)).text();
      assertPrometheusMatchesMetrics({ text: updatedText, expected: server.metrics() });
      const parsed = parsePrometheusCounters({ text: updatedText });
      assert.equal(parsed.get("bloodtrail_collector_persisted_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_deduplicated_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_authentication_total"), 3);
      assert.equal(parsed.get("bloodtrail_collector_rejected_size_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_parse_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_schema_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_version_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_retention_declined_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_storage_scope_total"), 1);
      assert.equal(parsed.get("bloodtrail_collector_rejected_storage_conflict_total"), 1);
    } finally {
      await server.close();
      storage.close();
    }

    await exerciseStorageFailureMetrics();
  });

  test("M2 port isolation: ingress port never serves /metrics and metrics port serves only GET /metrics", async () => {
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig(), { storage });
    try {
      assert.ok(server.metricsAddress !== undefined, "server.metricsAddress must be defined");
      assert.notEqual(server.metricsAddress.port, server.address.port);

      const ingressBase = `http://${server.address.host}:${server.address.port}`;
      const metricsBase = `http://${server.metricsAddress.host}:${server.metricsAddress.port}`;

      const metricsOnIngress = await fetch(`${ingressBase}/metrics`);
      assert.equal(metricsOnIngress.status, 404);
      assert.deepEqual(await metricsOnIngress.json(), { error: "not_found" });

      const eventsOnMetrics = await fetch(`${metricsBase}/v1/events`, {
        method: "POST",
        headers: { authorization: `ApiKey ${SENTINEL_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify(makeEvent()),
      });
      assert.equal(eventsOnMetrics.status, 404);
      assert.deepEqual(await eventsOnMetrics.json(), { error: "not_found" });

      const healthzOnMetrics = await fetch(`${metricsBase}/healthz`);
      assert.equal(healthzOnMetrics.status, 404);
      assert.deepEqual(await healthzOnMetrics.json(), { error: "not_found" });

      const queryOnMetrics = await fetch(`${metricsBase}/metrics?tenant=${SENTINEL_TENANT}`);
      assert.equal(queryOnMetrics.status, 404);
      assert.deepEqual(await queryOnMetrics.json(), { error: "not_found" });

      const postMetrics = await fetch(`${metricsBase}/metrics`, { method: "POST", body: SENTINEL_BODY });
      assert.equal(postMetrics.status, 405);
      assert.equal(postMetrics.headers.get("allow"), "GET");
      assert.deepEqual(await postMetrics.json(), { error: "method_not_allowed" });

      const beforeScrape = server.metrics();
      const okScrape = await fetch(`${metricsBase}/metrics`);
      assert.equal(okScrape.status, 200);
      assert.deepEqual(server.metrics(), beforeScrape);
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("M3 metrics config validation, distinct-port enforcement, and startup failure rollback", async () => {
    const files = { [KEYS_PATH]: JSON.stringify({ [SENTINEL_SENDER]: SENTINEL_KEY_HASH }) };

    for (const badOverrides of [
      { COLLECTOR_METRICS_HOST: "" },
      { COLLECTOR_METRICS_HOST: "  127.0.0.1" },
      { COLLECTOR_METRICS_HOST: "127.0.0.1\0" },
      { COLLECTOR_METRICS_PORT: "-1" },
      { COLLECTOR_METRICS_PORT: "65536" },
      { COLLECTOR_METRICS_PORT: "not-a-port" },
      { COLLECTOR_PORT: "8080", COLLECTOR_METRICS_PORT: "8080" },
    ]) {
      assert.equal(loadConfig(validEnv(badOverrides), files).ok, false);
    }

    const ingressAddr = await allocateUnusedAddress();
    const metricsAddr = await allocateUnusedAddress();
    const valid = loadValidConfig({
      COLLECTOR_PORT: String(ingressAddr.port),
      COLLECTOR_METRICS_PORT: String(metricsAddr.port),
    });
    const storage = new SqliteStorage({ location: ":memory:" });

    try {
      await assert.rejects(
        () => startCollectorServer({ ...valid, port: ingressAddr.port, metricsPort: ingressAddr.port }, { storage }),
        ServerConfigurationError,
      );
      await assertAddressClosed(ingressAddr);

      await assert.rejects(
        () => startCollectorServer(valid, { storage: undefined as unknown as StoragePort }),
        ServerConfigurationError,
      );
      await assertAddressClosed(ingressAddr);
      await assertAddressClosed(metricsAddr);

      const badOwners: StorageOwners = { dataOwner: SENTINEL_OWNER_DATA, retentionAuthority: " ", keyOwner: SENTINEL_OWNER_KEY };
      await assert.rejects(() => startCollectorServer({ ...valid, owners: badOwners }, { storage }), ServerConfigurationError);
      await assertAddressClosed(ingressAddr);
      await assertAddressClosed(metricsAddr);

      const blocker = createNetServer();
      await new Promise<void>((resolveListen, rejectListen) => {
        blocker.once("error", rejectListen);
        blocker.listen(metricsAddr.port, metricsAddr.host, () => resolveListen());
      });
      try {
        await assert.rejects(() => startCollectorServer(valid, { storage }));
        await assertAddressClosed(ingressAddr);
      } finally {
        await new Promise<void>((resolveClose) => blocker.close(() => resolveClose()));
      }
    } finally {
      storage.close();
    }
  });

  test("M4 every request emits one JSON line with strictly outcome, status, and latency_ms (including 408, 400, and 500)", async () => {
    const lines: string[] = [];
    const writeLogLine = (line: string): void => {
      lines.push(line);
    };

    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig({ COLLECTOR_REQUEST_TIMEOUT_MS: "400" }), {
      storage,
      writeLogLine,
    });
    try {
      const ingressBase = `http://${server.address.host}:${server.address.port}`;
      await exerciseAllStandardOutcomes({
        eventsUrl: `${ingressBase}/v1/events`,
        idPrefix: "00000000-0000-4000-8000-00000000094",
      });
      assert.equal((await fetch(`${ingressBase}/healthz`)).status, 200);
      assert.equal((await fetch(`${ingressBase}/v1/missing`)).status, 404);
      assert.equal((await fetch(`${ingressBase}/v1/events`, { method: "GET" })).status, 405);
      assert.equal((await fetch(metricsUrlOf(server))).status, 200);
      assert.equal(await sendStalledRequest(server.address), 408);
      assert.equal(await sendRawSocketRequest({ address: server.address, payload: "NOT-HTTP\r\n\r\n" }), 400);
    } finally {
      await server.close();
      storage.close();
    }

    await exerciseStorageAndFaultLogging(writeLogLine);

    const parsed = parseValidatedLogLines(lines);
    assert.deepEqual(
      parsed.map((entry) => [entry.outcome, entry.status]),
      [
        ["persisted", 201],
        ["duplicate", 200],
        [DIAGNOSTIC_CODES.STORAGE_CONFLICT, 409],
        [DIAGNOSTIC_CODES.AUTH_MISSING, 401],
        [DIAGNOSTIC_CODES.AUTH_MALFORMED, 401],
        [DIAGNOSTIC_CODES.AUTH_REJECTED, 401],
        [DIAGNOSTIC_CODES.SIZE_EXCEEDED, 413],
        [DIAGNOSTIC_CODES.PARSE_INVALID, 400],
        [DIAGNOSTIC_CODES.SCHEMA_INVALID, 422],
        [DIAGNOSTIC_CODES.VERSION_UNSUPPORTED, 422],
        [DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED, 422],
        [DIAGNOSTIC_CODES.STORAGE_SCOPE_UNRESOLVED, 422],
        ["healthz", 200],
        ["not_found", 404],
        ["method_not_allowed", 405],
        ["metrics", 200],
        ["request_timeout", 408],
        ["bad_request", 400],
        [DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED, 503],
        [DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE, 503],
        ["internal_error", 500],
      ],
    );
  });

  test("M5 no sentinel value in body, API key, sender, tenant, owners, path, or error appears in any response, log line, or metric", async () => {
    const capture = createSentinelCapture();
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig(), {
      storage,
      log: capture.log,
      writeLogLine: capture.writeLogLine,
    });
    try {
      await exercisePrimarySentinelTraffic(server, capture);
    } finally {
      await server.close();
      storage.close();
    }

    await exerciseSecondarySentinelServers(capture);

    assert.ok(capture.logLines.length >= 16, `expected at least 16 JSON log lines, got ${capture.logLines.length}`);
    assert.equal(capture.logLines.length, capture.logEntries.length);
    parseValidatedLogLines(capture.logLines);
    assertNoSentinelsLeaked([
      ["HTTP responses", capture.responseBodies.join("\n")],
      ["JSON log lines", capture.logLines.join("")],
      ["structured log entries", JSON.stringify(capture.logEntries)],
      ["Prometheus metrics", capture.metricScrapes.join("\n")],
    ]);
  });

  test("M6 throwing writeLogLine and log callbacks never break ingress responses or metrics scrapes", async () => {
    let logCalls = 0;
    let writeLineCalls = 0;
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig(), {
      storage,
      log: () => {
        logCalls += 1;
        throw new Error("structured log fault");
      },
      writeLogLine: () => {
        writeLineCalls += 1;
        throw new Error("json log sink fault");
      },
    });
    try {
      const ingressBase = `http://${server.address.host}:${server.address.port}`;
      assert.equal(
        await postJson({
          endpoint: `${ingressBase}/v1/events`,
          headers: { "content-type": "application/json", authorization: `ApiKey ${SENTINEL_API_KEY}` },
          body: JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000961" })),
        }),
        201,
      );
      assert.equal((await fetch(`${ingressBase}/healthz`)).status, 200);
      const metricsRes = await fetch(metricsUrlOf(server));
      assert.equal(metricsRes.status, 200);
      assert.equal(parsePrometheusCounters({ text: await metricsRes.text() }).get("bloodtrail_collector_persisted_total"), 1);
      assert.equal(logCalls, 3);
      assert.equal(writeLineCalls, 3);
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("M7 half-open stalled and malformed sockets are destroyed promptly so connections do not leak and close() resolves", async () => {
    const lines: string[] = [];
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig({ COLLECTOR_REQUEST_TIMEOUT_MS: "250" }), {
      storage,
      writeLogLine: (line) => lines.push(line),
    });
    const clients: HalfOpenClientResult[] = [];
    try {
      const stalledHeaders = "GET /v1/events HTTP/1.1\r\nHost: 127.0.0.1\r\n";
      const stalledBody = `POST /v1/events HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: ApiKey ${SENTINEL_API_KEY}\r\nContent-Length: 500\r\n\r\n{`;
      const batches: Array<Promise<HalfOpenClientResult>> = [];
      for (let i = 0; i < 10; i += 1) {
        batches.push(openHalfOpenStall({ address: server.address, payload: stalledHeaders }));
        batches.push(openHalfOpenStall({ address: server.address, payload: stalledBody }));
      }
      batches.push(openHalfOpenStall({ address: server.metricsAddress, payload: "GET /metrics HTTP/1.1\r\nHost: 127.0.0.1\r\n" }));
      batches.push(openHalfOpenStall({ address: server.metricsAddress, payload: "NOT-HTTP\r\n\r\n" }));

      clients.push(...(await Promise.all(batches)));
      assert.equal(clients.filter((item) => item.status === 408).length, 21);
      assert.equal(clients.filter((item) => item.status === 400).length, 1);

      // Clients deliberately keep their half-open write sides open here;
      // server.close() only resolves if the server destroyed all 22 sockets.
      const closeStarted = Date.now();
      await Promise.race([
        server.close(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("server.close() hung on half-open clients")), 1_000)),
      ]);
      assert.ok(Date.now() - closeStarted < 1_000, "server.close() must resolve promptly while clients stay half-open");
      assert.equal(parseValidatedLogLines(lines).length, 22);
    } finally {
      for (const client of clients) client.destroyClient();
      await Promise.race([server.close(), new Promise<void>((r) => setTimeout(r, 200))]);
      storage.close();
    }
  });

  test("M8 disconnected-during-write requests, mid-body aborts, and missing-Host HTTP/1.1 requests each emit one log line", async () => {
    const lines: string[] = [];
    const gated = createGatedStorage();
    const server = await startCollectorServer(loadValidConfig(), {
      storage: gated.port,
      writeLogLine: (line) => lines.push(line),
    });
    try {
      const body = JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000000981" }));
      const rawValid = [
        "POST /v1/events HTTP/1.1",
        `Host: ${server.address.host}:${server.address.port}`,
        `Authorization: ApiKey ${SENTINEL_API_KEY}`,
        "Content-Type: application/json",
        `Content-Length: ${Buffer.byteLength(body)}`,
        "",
        body,
      ].join("\r\n");
      const dropSocket = netConnect({ host: server.address.host, port: server.address.port }, () => dropSocket.write(rawValid));
      await gated.putEntered;
      dropSocket.destroy();
      await new Promise((resolveTick) => setTimeout(resolveTick, 25));
      gated.releasePut();
      await new Promise((resolveTick) => setTimeout(resolveTick, 25));
      assert.equal(server.metrics().persisted, 1);

      await new Promise<void>((resolveAbort) => {
        const abortSocket = netConnect({ host: server.address.host, port: server.address.port }, () => {
          abortSocket.write(
            `POST /v1/events HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: ApiKey ${SENTINEL_API_KEY}\r\nContent-Length: 500\r\n\r\n{"partial":`,
            () => {
              abortSocket.destroy();
              setTimeout(resolveAbort, 30);
            },
          );
        });
      });

      assert.equal(await sendRawSocketRequest({ address: server.address, payload: "GET /healthz HTTP/1.1\r\n\r\n" }), 400);
      assert.equal(await sendRawSocketRequest({ address: server.metricsAddress, payload: "GET /metrics HTTP/1.1\r\n\r\n" }), 400);
      assert.equal(
        await sendRawSocketRequest({ address: server.address, payload: "GET /healthz HTTP/1.1\r\nHost: a\r\nHost: b\r\n\r\n" }),
        400,
      );

      const parsed = parseValidatedLogLines(lines);
      assert.deepEqual(
        parsed.map((entry) => [entry.outcome, entry.status]),
        [
          ["persisted", 201],
          ["client_abort", 499],
          ["bad_request", 400],
          ["bad_request", 400],
          ["bad_request", 400],
        ],
      );
      assertNoSentinelsLeaked([["M8 JSON log lines", lines.join("")]]);
    } finally {
      gated.releasePut();
      await server.close();
    }
  });

  test("M9 malformed requests log real sub-second latency on fresh and reused sockets, and oversized headers return 431", async () => {
    const lines: string[] = [];
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig({ COLLECTOR_REQUEST_TIMEOUT_MS: "10000" }), {
      storage,
      writeLogLine: (line) => lines.push(line),
    });
    try {
      assert.equal(await sendRawSocketRequest({ address: server.address, payload: "NOT-HTTP\r\n\r\n" }), 400);

      await new Promise<void>((resolveReuse, rejectReuse) => {
        const socket = netConnect({ host: server.address.host, port: server.address.port });
        let stage: "healthz" | "malformed" = "healthz";
        socket.once("error", rejectReuse);
        socket.once("connect", () => {
          socket.write("GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: keep-alive\r\n\r\n");
        });
        socket.on("data", () => {
          if (stage === "healthz") {
            stage = "malformed";
            setTimeout(() => socket.write("NOT-HTTP\r\n\r\n"), 350);
          }
        });
        socket.once("close", () => resolveReuse());
      });

      const oversizedPayload = `GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Big: ${"a".repeat(20_000)}\r\n\r\n`;
      assert.equal(await sendRawSocketRequest({ address: server.address, payload: oversizedPayload }), 431);

      const parsed = parseValidatedLogLines(lines);
      assert.deepEqual(
        parsed.map((entry) => [entry.outcome, entry.status]),
        [
          ["bad_request", 400],
          ["healthz", 200],
          ["bad_request", 400],
          ["header_fields_too_large", 431],
        ],
      );
      assert.ok(parsed[0]!.latency_ms < 500, `fresh malformed request logged inflated latency: ${parsed[0]!.latency_ms}ms`);
      assert.ok(parsed[2]!.latency_ms < 150, `reused malformed request included idle gap: ${parsed[2]!.latency_ms}ms`);
      assert.ok(parsed[3]!.latency_ms < 500, `oversized-header 431 logged inflated latency: ${parsed[3]!.latency_ms}ms`);
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("M10 CONNECT and Upgrade resets never crash the server, and valid requests with Upgrade: h2c succeed normally", async () => {
    const lines: string[] = [];
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig(), {
      storage,
      writeLogLine: (line) => lines.push(line),
    });
    try {
      const connectPayload = "CONNECT example.invalid:443 HTTP/1.1\r\nHost: example.invalid:443\r\n\r\n";
      const upgradePayload = "GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: Upgrade\r\nUpgrade: h2c\r\n\r\n";
      for (let i = 0; i < 15; i += 1) {
        await sendAndResetSocket({ address: server.address, payload: connectPayload });
        await sendAndResetSocket({ address: server.address, payload: upgradePayload });
        await sendAndResetSocket({ address: server.metricsAddress, payload: connectPayload });
        await sendAndResetSocket({ address: server.metricsAddress, payload: upgradePayload });
      }

      assert.equal(await sendRawSocketRequest({ address: server.address, payload: connectPayload }), 405);
      assert.equal(await sendRawSocketRequest({ address: server.metricsAddress, payload: connectPayload }), 405);

      const eventBody = JSON.stringify(makeEvent({ eventId: "00000000-0000-4000-8000-000000001001" }));
      const rawUpgradePost = [
        "POST /v1/events HTTP/1.1",
        `Host: ${server.address.host}:${server.address.port}`,
        `Authorization: ApiKey ${SENTINEL_API_KEY}`,
        "Connection: Upgrade, HTTP2-Settings, close",
        "Upgrade: h2c",
        "Content-Type: application/json",
        `Content-Length: ${Buffer.byteLength(eventBody)}`,
        "",
        eventBody,
      ].join("\r\n");
      assert.equal(await sendRawSocketRequest({ address: server.address, payload: rawUpgradePost }), 201);
      assert.equal(server.metrics().persisted, 1);

      const rawUpgradeHealthz = "GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: Upgrade, close\r\nUpgrade: h2c\r\n\r\n";
      assert.equal(await sendRawSocketRequest({ address: server.address, payload: rawUpgradeHealthz }), 200);

      const rawUpgradeMetrics = "GET /metrics HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: Upgrade, close\r\nUpgrade: h2c\r\n\r\n";
      assert.equal(await sendRawSocketRequest({ address: server.metricsAddress, payload: rawUpgradeMetrics }), 200);

      const parsed = parseValidatedLogLines(lines);
      const tail = parsed.slice(-5).map((entry) => [entry.outcome, entry.status]);
      assert.deepEqual(tail, [
        ["method_not_allowed", 405],
        ["method_not_allowed", 405],
        ["persisted", 201],
        ["healthz", 200],
        ["metrics", 200],
      ]);
    } finally {
      await server.close();
      storage.close();
    }
  });

  test("M11 pipelined requests on one connection each emit their own JSON log line", async () => {
    const lines: string[] = [];
    const sqlite = new SqliteStorage({ location: ":memory:" });
    const asyncStorage: StoragePort = {
      async put(scope, record) {
        await new Promise((resolveTick) => setTimeout(resolveTick, 5));
        return sqlite.put(scope, record);
      },
      get: (scope, eventId) => sqlite.get(scope, eventId),
      deleteExpired: (scope, now) => sqlite.deleteExpired(scope, now),
    };
    const server = await startCollectorServer(loadValidConfig(), {
      storage: asyncStorage,
      writeLogLine: (line) => lines.push(line),
    });
    try {
      const makeRawPost = (eventId: string): string => {
        const body = JSON.stringify(makeEvent({ eventId }));
        return [
          "POST /v1/events HTTP/1.1",
          `Host: ${server.address.host}:${server.address.port}`,
          `Authorization: ApiKey ${SENTINEL_API_KEY}`,
          "Content-Type: application/json",
          `Content-Length: ${Buffer.byteLength(body)}`,
          "",
          body,
        ].join("\r\n");
      };

      const fivePosts = [1, 2, 3, 4, 5].map((i) => makeRawPost(`00000000-0000-4000-8000-00000000110${i}`));
      assert.deepEqual(await sendPipelinedRequests({ address: server.address, payloads: fivePosts }), [201, 201, 201, 201, 201]);
      assert.equal(server.metrics().persisted, 5);
      assert.deepEqual(
        parseValidatedLogLines(lines).map((entry) => [entry.outcome, entry.status]),
        [
          ["persisted", 201],
          ["persisted", 201],
          ["persisted", 201],
          ["persisted", 201],
          ["persisted", 201],
        ],
      );

      const postThenHealthz = [
        makeRawPost("00000000-0000-4000-8000-000000001106"),
        `GET /healthz HTTP/1.1\r\nHost: ${server.address.host}:${server.address.port}\r\n\r\n`,
      ];
      assert.deepEqual(await sendPipelinedRequests({ address: server.address, payloads: postThenHealthz }), [201, 200]);
      assert.equal(server.metrics().persisted, 6);

      const parsed = parseValidatedLogLines(lines);
      assert.equal(parsed.length, 7);
      assert.equal(parsed.filter((entry) => entry.outcome === "persisted" && entry.status === 201).length, 6);
      assert.equal(parsed.filter((entry) => entry.outcome === "healthz" && entry.status === 200).length, 1);
    } finally {
      await server.close();
      sqlite.close();
    }
  });

  test("M12 TCP reset during write logs real outcome, GET with unfinished body logs once, and reused mid-header aborts log 499", async () => {
    await assertResetDuringStorageWriteLogsPersisted();

    const edgeLines: string[] = [];
    const storage = new SqliteStorage({ location: ":memory:" });
    const server = await startCollectorServer(loadValidConfig({ COLLECTOR_REQUEST_TIMEOUT_MS: "250" }), {
      storage,
      writeLogLine: (line) => edgeLines.push(line),
    });
    try {
      const getWithUnfinishedBody = "GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 1000\r\n\r\n";
      const unfinishedClient = await openHalfOpenStall({ address: server.address, payload: getWithUnfinishedBody });
      assert.equal(unfinishedClient.status, 200);
      await new Promise((r) => setTimeout(r, 450));
      unfinishedClient.destroyClient();

      await reuseKeepAliveThenAbort({ address: server.address, secondPayload: "GET /v1/events HTTP/1.1\r\nHost: 127.0.0.1", useReset: false });
      await reuseKeepAliveThenAbort({ address: server.address, secondPayload: "GET /v1/events HTTP/1.1\r\nHost: 127.0.0.1", useReset: true });
      await reuseKeepAliveThenAbort({ address: server.address, secondPayload: "", useReset: false });
      await reuseKeepAliveThenAbort({ address: server.address, secondPayload: "", useReset: true });

      assert.deepEqual(
        parseValidatedLogLines(edgeLines).map((entry) => [entry.outcome, entry.status]),
        [
          ["healthz", 200],
          ["healthz", 200],
          ["client_abort", 499],
          ["healthz", 200],
          ["client_abort", 499],
          ["healthz", 200],
          ["healthz", 200],
        ],
      );
    } finally {
      await server.close();
      storage.close();
    }
  });
});
