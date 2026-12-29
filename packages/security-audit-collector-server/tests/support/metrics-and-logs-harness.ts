// Shared test fixtures, sentinel values, and Prometheus/log-line validators
// for seam-S3 observability suites (`metrics-and-logs.test.ts` and
// `request-log-lifecycle.test.ts`, task 3.4 / #982).

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { connect as netConnect } from "node:net";

import type {
  IngressMetrics,
  PutResult,
  StoragePort,
} from "@bloodtrail/security-audit-collector";

import {
  loadConfig,
  type CollectorServerAddress,
  type CollectorServerConfig,
  type CollectorServerHandle,
} from "../../dist/index.js";

export const KEYS_PATH = "/etc/collector/keys.json";
export const SENTINEL_API_KEY = "sentinel-api-key-982-secret";
export const SENTINEL_UNKNOWN_KEY = "sentinel-unknown-key-982-secret";
export const SENTINEL_KEY_HASH = createHash("sha256").update(SENTINEL_API_KEY, "utf8").digest("hex");
export const SENTINEL_SENDER = "sentinel-sender-app-982";
export const SENTINEL_TENANT = "sentinel_tenant_982";
export const SENTINEL_BODY = "sentinel-body-payload-982";
export const SENTINEL_OWNER_DATA = "sentinel-data-owner-982";
export const SENTINEL_OWNER_RETENTION = "sentinel-retention-owner-982";
export const SENTINEL_OWNER_KEY = "sentinel-key-owner-982";
export const SENTINEL_PATH_TOKEN = "sentinel-path-token-982";
export const SENTINEL_FAULT_MESSAGE = "sentinel-internal-fault-982";
export const EVENT_MAX_BYTES = 65_536;

export interface RawSocketRequest {
  readonly address: CollectorServerAddress;
  readonly payload: string;
}

export interface JsonPostSpec {
  readonly endpoint: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

export interface MetricsExpectation {
  readonly text: string;
  readonly expected: Readonly<IngressMetrics>;
}

export interface ParsedLogLine {
  readonly outcome: string;
  readonly status: number;
  readonly latency_ms: number;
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

export function validEnv(
  overrides: Readonly<Record<string, string | undefined>> = {},
): Record<string, string | undefined> {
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

export function loadValidConfig(
  overrides: Readonly<Record<string, string | undefined>> = {},
): CollectorServerConfig {
  const result = loadConfig(validEnv(overrides), {
    [KEYS_PATH]: JSON.stringify({ [SENTINEL_SENDER]: SENTINEL_KEY_HASH }),
  });
  assert.equal(result.ok, true, result.ok ? "" : result.error.message);
  return result.value;
}

export function makeEvent(overrides: {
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
    correlation: {
      correlation_id: overrides.correlationId ?? `corr-${SENTINEL_BODY}`,
      operation_id: `op-${SENTINEL_BODY}`,
    },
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

export function stubStorage(putResult: PutResult): StoragePort {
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

function recordPrometheusLine(
  line: string,
  values: Map<string, number>,
  helpNames: Set<string>,
  typeNames: Set<string>,
): void {
  if (line.startsWith("# HELP ")) {
    helpNames.add(line.slice("# HELP ".length).split(" ")[0] ?? "");
    return;
  }
  if (line.startsWith("# TYPE ")) {
    const parts = line.slice("# TYPE ".length).split(" ");
    assert.equal(parts.length, 2, `unexpected # TYPE line: ${line}`);
    assert.equal(parts[1], "counter", `expected counter type in: ${line}`);
    typeNames.add(parts[0]!);
    return;
  }
  assert.equal(line.includes("{"), false, `metric line must not contain labels: ${line}`);
  const match = /^([a-z][a-z0-9_]*) ([0-9]+)$/.exec(line);
  assert.ok(match, `invalid Prometheus sample line: ${line}`);
  values.set(match[1]!, Number(match[2]!));
}

export function parsePrometheusCounters(payload: { readonly text: string }): ReadonlyMap<string, number> {
  const { text } = payload;
  assert.ok(text.endsWith("\n"), "Prometheus text exposition must end with a newline");
  const lines = text.slice(0, -1).split("\n");
  const values = new Map<string, number>();
  const helpNames = new Set<string>();
  const typeNames = new Set<string>();

  for (const line of lines) {
    recordPrometheusLine(line, values, helpNames, typeNames);
  }
  for (const name of values.keys()) {
    assert.ok(helpNames.has(name), `missing # HELP for ${name}`);
    assert.ok(typeNames.has(name), `missing # TYPE for ${name}`);
  }
  return values;
}

export function assertPrometheusMatchesMetrics(expectation: MetricsExpectation): void {
  const parsed = parsePrometheusCounters({ text: expectation.text });
  const expectedEntries = Object.entries(EXPECTED_METRIC_NAMES) as Array<[keyof IngressMetrics, string]>;
  assert.equal(parsed.size, expectedEntries.length, `expected ${expectedEntries.length} Prometheus counters, got ${parsed.size}`);
  for (const [key, metricName] of expectedEntries) {
    assert.equal(parsed.get(metricName), expectation.expected[key], `counter ${metricName} mismatch`);
  }
}

export function sendRawSocketRequest(spec: RawSocketRequest): Promise<number> {
  return new Promise((resolveStatus, rejectStatus) => {
    const socket = netConnect({ host: spec.address.host, port: spec.address.port });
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
    socket.once("connect", () => socket.write(spec.payload));
    socket.on("data", (chunk: Buffer) => chunks.push(chunk));
    socket.once("end", finish);
    socket.once("close", finish);
    socket.once("error", () => finish());
  });
}

export function parseValidatedLogLines(lines: ReadonlyArray<string>): ReadonlyArray<ParsedLogLine> {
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

export function metricsUrlOf(server: CollectorServerHandle): string {
  assert.ok(server.metricsAddress !== undefined, "server.metricsAddress must be defined");
  return `http://${server.metricsAddress.host}:${server.metricsAddress.port}/metrics`;
}

export async function postJson(spec: JsonPostSpec): Promise<number> {
  const res = await fetch(spec.endpoint, { method: "POST", headers: spec.headers, body: spec.body });
  await res.text();
  return res.status;
}

export function assertNoSentinelsLeaked(channels: ReadonlyArray<readonly [string, string]>): void {
  for (const [channel, content] of channels) {
    const lowered = content.toLowerCase();
    for (const sentinel of ALL_SENTINELS) {
      assert.equal(lowered.includes(sentinel.toLowerCase()), false, `sentinel ${sentinel} leaked into ${channel}`);
    }
  }
}
