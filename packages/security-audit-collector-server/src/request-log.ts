// Content-free per-request JSON line logger (design D9).
//
// Each completed request emits one JSON line containing strictly three fields:
// `outcome` (from the closed vocabulary below), `status` (HTTP status code),
// and `latency_ms` (non-negative integer milliseconds). No request body,
// payload field, API key, sender identity, tenant, or URL path can enter.

import { DIAGNOSTIC_CODES } from "@bloodtrail/security-audit-collector";

export interface RequestLogEntry {
  readonly outcome: string;
  readonly status: number;
  readonly latencyMs: number;
}

export interface SerializedRequestLog {
  readonly outcome: string;
  readonly status: number;
  readonly latency_ms: number;
}

export interface RequestLogSink {
  readonly log?: (entry: RequestLogEntry) => void;
  readonly writeLogLine?: (line: string) => void;
}

const ALLOWED_LOG_OUTCOMES: ReadonlySet<string> = new Set([
  "persisted",
  "duplicate",
  "healthz",
  "metrics",
  "not_found",
  "method_not_allowed",
  "request_timeout",
  "header_fields_too_large",
  "expectation_failed",
  "bad_request",
  "client_abort",
  "internal_error",
  ...Object.values(DIAGNOSTIC_CODES),
]);

function safeOutcome(outcome: string): string {
  return ALLOWED_LOG_OUTCOMES.has(outcome) ? outcome : "unknown";
}

function safeStatus(status: number): number {
  if (!Number.isSafeInteger(status)) return 500;
  if (status < 100 || status > 599) return 500;
  return status;
}

function safeLatencyMs(latencyMs: number): number {
  if (typeof latencyMs !== "number") return 0;
  if (!Number.isFinite(latencyMs)) return 0;
  if (latencyMs < 0) return 0;
  return Math.round(latencyMs);
}

export function formatRequestLogLine(entry: RequestLogEntry): string {
  const record: SerializedRequestLog = {
    outcome: safeOutcome(entry.outcome),
    status: safeStatus(entry.status),
    latency_ms: safeLatencyMs(entry.latencyMs),
  };
  return `${JSON.stringify(record)}\n`;
}

function invokeQuietly(callback: () => void): void {
  try {
    callback();
  } catch {
    // Logging callbacks must not break request completion.
  }
}

export function emitRequestLog(sink: RequestLogSink, entry: RequestLogEntry): void {
  if (sink.log !== undefined) {
    const log = sink.log;
    invokeQuietly(() => log(entry));
  }
  if (sink.writeLogLine !== undefined) {
    const writeLogLine = sink.writeLogLine;
    const line = formatRequestLogLine(entry);
    invokeQuietly(() => writeLogLine(line));
  }
}
