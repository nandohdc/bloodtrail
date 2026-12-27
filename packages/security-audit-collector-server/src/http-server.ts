// Plain `node:http` collector ingress server (design D6, D10, D13).
//
// Exposes `POST /v1/events` and `GET /healthz`. Passes each submission's
// Authorization header and raw request byte stream straight to
// `CollectorIngress.submit()` so authenticate-before-read and `event_max_bytes`
// stay owned by the collector library. Refuses to start (and never opens its
// listening port) unless storage and all three owner roles are configured.

import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerOptions,
  type ServerResponse,
} from "node:http";

import {
  CollectorIngress,
  DIAGNOSTIC_CODES,
  type IngressMetrics,
  type IngressResult,
  type StoragePort,
} from "@bloodtrail/security-audit-collector";

import { createApiKeyAuthenticator } from "./api-key-authenticator.js";
import { ServerConfigurationError, type CollectorServerConfig } from "./config.js";
import { PROMETHEUS_CONTENT_TYPE, formatPrometheusMetrics } from "./prometheus-metrics.js";
import {
  emitRequestLog,
  type RequestLogEntry,
  type RequestLogSink,
} from "./request-log.js";

export type { RequestLogEntry } from "./request-log.js";

export interface CollectorServerDependencies {
  readonly storage: StoragePort;
  readonly log?: (entry: RequestLogEntry) => void;
  readonly writeLogLine?: (line: string) => void;
  readonly now?: () => number;
}

export interface CollectorServerAddress {
  readonly host: string;
  readonly port: number;
}

export interface CollectorServerHandle {
  readonly address: CollectorServerAddress;
  readonly metricsAddress: CollectorServerAddress;
  metrics(): Readonly<IngressMetrics>;
  close(): Promise<void>;
}

interface HttpReply {
  readonly status: number;
  readonly outcome: string;
  readonly contentType?: string;
  readonly rawBody?: string;
  readonly body?: unknown;
  readonly closeConnection: boolean;
  readonly headers?: Readonly<Record<string, string>>;
}

interface RequestContext {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly sink: RequestLogSink;
  readonly startedAt: number;
}

const EVENTS_PATH = "/v1/events";
const HEALTHZ_PATH = "/healthz";
const METRICS_PATH = "/metrics";
const MIN_REQUEST_TIMEOUT_MS = 100;
const MAX_REQUEST_TIMEOUT_MS = 60_000;
const MAX_CONNECTION_CHECK_INTERVAL_MS = 1_000;
const UTF8_ENCODER = new TextEncoder();

const STATUS_BY_DIAGNOSTIC_CODE: Readonly<Record<string, number>> = Object.freeze({
  [DIAGNOSTIC_CODES.AUTH_MISSING]: 401,
  [DIAGNOSTIC_CODES.AUTH_MALFORMED]: 401,
  [DIAGNOSTIC_CODES.AUTH_REJECTED]: 401,
  [DIAGNOSTIC_CODES.SIZE_EXCEEDED]: 413,
  [DIAGNOSTIC_CODES.PARSE_INVALID]: 400,
  [DIAGNOSTIC_CODES.SCHEMA_INVALID]: 422,
  [DIAGNOSTIC_CODES.VERSION_UNSUPPORTED]: 422,
  [DIAGNOSTIC_CODES.RETENTION_CLASS_DECLINED]: 422,
  [DIAGNOSTIC_CODES.STORAGE_SCOPE_UNRESOLVED]: 422,
  [DIAGNOSTIC_CODES.STORAGE_CONFLICT]: 409,
  [DIAGNOSTIC_CODES.DUPLICATE_CONFLICT]: 409,
  [DIAGNOSTIC_CODES.DEDUPLICATION_CAPACITY]: 429,
  [DIAGNOSTIC_CODES.STORAGE_WRITE_FAILED]: 503,
  [DIAGNOSTIC_CODES.STORAGE_WRITE_INDETERMINATE]: 503,
});

const CLOSE_ON_REJECTION_CATEGORIES: ReadonlySet<string> = new Set(["authentication", "size"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object") return false;
  return value !== null;
}

function isStoragePort(value: unknown): value is StoragePort {
  if (!isRecord(value)) return false;
  if (typeof value["put"] !== "function") return false;
  if (typeof value["get"] !== "function") return false;
  return typeof value["deleteExpired"] === "function";
}

function assertValidHostValue(host: unknown, label: string): void {
  const message = `collector server ${label} must be a non-empty string`;
  if (typeof host !== "string") throw new ServerConfigurationError(message);
  if (host.length === 0) throw new ServerConfigurationError(message);
  if (host.trim() !== host) throw new ServerConfigurationError(message);
  if (host.includes("\0")) throw new ServerConfigurationError(message);
}

function assertValidPortValue(port: number, label: string): void {
  const message = `collector server ${label} must be an integer between 0 and 65535`;
  if (!Number.isSafeInteger(port)) throw new ServerConfigurationError(message);
  if (port < 0 || port > 65_535) throw new ServerConfigurationError(message);
}

function assertValidRequestTimeout(config: CollectorServerConfig): void {
  const timeoutMs = config.requestTimeoutMs;
  if (!Number.isSafeInteger(timeoutMs)) {
    throw new ServerConfigurationError("collector server requestTimeoutMs is out of range");
  }
  if (timeoutMs < MIN_REQUEST_TIMEOUT_MS || timeoutMs > MAX_REQUEST_TIMEOUT_MS) {
    throw new ServerConfigurationError("collector server requestTimeoutMs is out of range");
  }
}

function assertDistinctServerPorts(config: CollectorServerConfig): void {
  if (config.port !== 0 && config.port === config.metricsPort) {
    throw new ServerConfigurationError("collector server metricsPort must differ from port");
  }
}

function validateServerParameters(
  config: CollectorServerConfig,
  dependencies: CollectorServerDependencies,
): void {
  if (!isRecord(dependencies) || !isStoragePort(dependencies["storage"])) {
    throw new ServerConfigurationError("storage is required before starting the collector server");
  }
  if (!isRecord(config)) {
    throw new ServerConfigurationError("collector server configuration is required");
  }
  assertValidHostValue(config.host, "host");
  assertValidPortValue(config.port, "port");
  assertValidHostValue(config.metricsHost, "metricsHost");
  assertValidPortValue(config.metricsPort, "metricsPort");
  assertDistinctServerPorts(config);
  assertValidRequestTimeout(config);
}

function buildIngress(
  config: CollectorServerConfig,
  dependencies: CollectorServerDependencies,
): CollectorIngress {
  try {
    const authenticator = createApiKeyAuthenticator(config.apiKeys);
    return new CollectorIngress({
      authenticator,
      ...(dependencies.now !== undefined ? { now: dependencies.now } : {}),
      storage: {
        port: dependencies.storage,
        owners: config.owners,
        storedRetentionClasses: config.storedRetentionClasses,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid collector server configuration";
    throw new ServerConfigurationError(message);
  }
}

function buildServerOptions(config: CollectorServerConfig): ServerOptions {
  return {
    requestTimeout: config.requestTimeoutMs,
    headersTimeout: config.requestTimeoutMs,
    connectionsCheckingInterval: Math.min(MAX_CONNECTION_CHECK_INTERVAL_MS, config.requestTimeoutMs),
  };
}

function extractCredentials(req: IncomingMessage): unknown {
  let count = 0;
  let value: string | undefined;
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    const name = req.rawHeaders[i];
    if (name !== undefined && name.toLowerCase() === "authorization") {
      count += 1;
      value = req.rawHeaders[i + 1];
    }
  }
  if (count === 0) return undefined;
  if (count > 1) return { authorization: null };
  return { authorization: value };
}

function acknowledgmentReply(status: 200 | 201, outcome: "persisted" | "duplicate", eventId: string): HttpReply {
  return {
    status,
    outcome,
    body: { acknowledgments: [{ event_id: eventId, outcome: "accepted" }] },
    closeConnection: false,
  };
}

function internalErrorReply(): HttpReply {
  return {
    status: 500,
    outcome: "internal_error",
    body: { error: "internal_error" },
    closeConnection: true,
  };
}

function mapIngressResult(result: IngressResult): HttpReply {
  if (result.kind === "persisted") {
    return acknowledgmentReply(201, "persisted", result.eventId);
  }
  if (result.kind === "duplicate" && result.acknowledgment === "persisted") {
    return acknowledgmentReply(200, "duplicate", result.eventId);
  }
  if (result.kind !== "rejected") {
    return internalErrorReply();
  }
  const status = STATUS_BY_DIAGNOSTIC_CODE[result.diagnostic.code];
  if (status === undefined) {
    return internalErrorReply();
  }
  return {
    status,
    outcome: result.diagnostic.code,
    body: {
      error: {
        code: result.diagnostic.code,
        category: result.diagnostic.category,
        path: result.diagnostic.path,
      },
    },
    closeConnection: CLOSE_ON_REJECTION_CATEGORIES.has(result.diagnostic.category),
  };
}

function healthzReply(method: string | undefined): HttpReply {
  if (method === "GET") {
    return {
      status: 200,
      outcome: "healthz",
      body: { status: "ok" },
      closeConnection: false,
      headers: { "cache-control": "no-store" },
    };
  }
  return {
    status: 405,
    outcome: "method_not_allowed",
    body: { error: "method_not_allowed" },
    closeConnection: true,
    headers: { allow: "GET" },
  };
}

function routeRefusal(req: IncomingMessage): HttpReply | null {
  if (req.url === HEALTHZ_PATH) return healthzReply(req.method);
  if (req.url !== EVENTS_PATH) {
    return {
      status: 404,
      outcome: "not_found",
      body: { error: "not_found" },
      closeConnection: true,
    };
  }
  if (req.method !== "POST") {
    return {
      status: 405,
      outcome: "method_not_allowed",
      body: { error: "method_not_allowed" },
      closeConnection: true,
      headers: { allow: "POST" },
    };
  }
  return null;
}

function metricsReply(req: IncomingMessage, ingress: CollectorIngress): HttpReply {
  if (req.url !== METRICS_PATH) {
    return {
      status: 404,
      outcome: "not_found",
      body: { error: "not_found" },
      closeConnection: true,
    };
  }
  if (req.method !== "GET") {
    return {
      status: 405,
      outcome: "method_not_allowed",
      body: { error: "method_not_allowed" },
      closeConnection: true,
      headers: { allow: "GET" },
    };
  }
  return {
    status: 200,
    outcome: "metrics",
    contentType: PROMETHEUS_CONTENT_TYPE,
    rawBody: formatPrometheusMetrics(ingress.metrics()),
    closeConnection: false,
    headers: { "cache-control": "no-store" },
  };
}

function writeReply(req: IncomingMessage, res: ServerResponse, reply: HttpReply): void {
  const payload = reply.rawBody ?? JSON.stringify(reply.body);
  const payloadBytes = UTF8_ENCODER.encode(payload);
  const headers: Record<string, string> = {
    "content-type": reply.contentType ?? "application/json",
    "content-length": String(payloadBytes.byteLength),
    ...reply.headers,
  };
  if (reply.closeConnection) {
    req.pause();
    headers["connection"] = "close";
  }
  res.writeHead(reply.status, headers);
  res.end(payloadBytes);
}

function isClientAbort(req: IncomingMessage, error: unknown): boolean {
  if (!req.complete) return true;
  const code = (error as { readonly code?: unknown } | null)?.code;
  return code === "ECONNRESET" || code === "ERR_STREAM_PREMATURE_CLOSE";
}

function emitLog(ctx: RequestContext, reply: HttpReply): void {
  emitRequestLog(ctx.sink, {
    outcome: reply.outcome,
    status: reply.status,
    latencyMs: Math.max(0, Date.now() - ctx.startedAt),
  });
}

function sendIfOpen(ctx: RequestContext, reply: HttpReply): void {
  if (ctx.res.headersSent || ctx.res.destroyed) return;
  writeReply(ctx.req, ctx.res, reply);
  emitLog(ctx, reply);
}

function createRequestHandler(
  ingress: CollectorIngress,
  sink: RequestLogSink,
  socketStartTimes: WeakMap<object, number>,
): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    const startedAt = Date.now();
    socketStartTimes.set(req.socket, startedAt);
    void handleRequest(ingress, { req, res, sink, startedAt });
  };
}

function createMetricsHandler(
  ingress: CollectorIngress,
  sink: RequestLogSink,
  socketStartTimes: WeakMap<object, number>,
): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    const startedAt = Date.now();
    socketStartTimes.set(req.socket, startedAt);
    sendIfOpen({ req, res, sink, startedAt }, metricsReply(req, ingress));
  };
}

function isTimeoutErrorCode(code: unknown): boolean {
  return code === "ERR_HTTP_REQUEST_TIMEOUT" || code === "ERR_HTTP_HEADERS_TIMEOUT";
}

function isWritableClientSocket(
  code: unknown,
  socket: { readonly writable: boolean; readonly writableEnded: boolean; readonly destroyed: boolean },
): boolean {
  if (code === "ECONNRESET") return false;
  if (!socket.writable) return false;
  if (socket.writableEnded) return false;
  return !socket.destroyed;
}

function clientErrorLatencyMs(
  socket: object,
  socketStartTimes: WeakMap<object, number>,
  fallbackMs: number,
): number {
  const startedAt = socketStartTimes.get(socket);
  return startedAt !== undefined ? Math.max(0, Date.now() - startedAt) : fallbackMs;
}

function attachClientErrorHandler(
  server: Server,
  sink: RequestLogSink,
  socketStartTimes: WeakMap<object, number>,
  requestTimeoutMs: number,
): void {
  server.on("clientError", (error, socket) => {
    const code = (error as { readonly code?: unknown }).code;
    if (!isWritableClientSocket(code, socket)) return;
    const latencyMs = clientErrorLatencyMs(socket, socketStartTimes, requestTimeoutMs);
    if (isTimeoutErrorCode(code)) {
      socket.end("HTTP/1.1 408 Request Timeout\r\nConnection: close\r\n\r\n");
      emitRequestLog(sink, { outcome: "request_timeout", status: 408, latencyMs });
      return;
    }
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
    emitRequestLog(sink, { outcome: "bad_request", status: 400, latencyMs });
  });
}

async function handleRequest(ingress: CollectorIngress, ctx: RequestContext): Promise<void> {
  const immediate = routeRefusal(ctx.req);
  if (immediate !== null) {
    sendIfOpen(ctx, immediate);
    return;
  }
  try {
    const credentials = extractCredentials(ctx.req);
    const body = ctx.req.iterator({ destroyOnReturn: false }) as AsyncIterable<Uint8Array>;
    const reply = mapIngressResult(await ingress.submit({ credentials, body }));
    sendIfOpen(ctx, reply);
  } catch (error) {
    if (isClientAbort(ctx.req, error)) {
      if (!ctx.res.destroyed) ctx.res.destroy();
      return;
    }
    sendIfOpen(ctx, internalErrorReply());
  }
}

function listenServer(server: Server, host: string, port: number): Promise<CollectorServerAddress> {
  return new Promise((resolveAddress, rejectAddress) => {
    const onError = (error: Error): void => {
      server.off("listening", onListening);
      rejectAddress(error);
    };
    const onListening = (): void => {
      server.off("error", onError);
      const addr = server.address();
      if (addr === null || typeof addr === "string") {
        server.close(() => rejectAddress(new Error("HTTP server bound to unexpected address type")));
        return;
      }
      resolveAddress({ host: addr.address, port: addr.port });
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolveClose, rejectClose) => {
    server.closeIdleConnections();
    server.close((error) => {
      if (error) rejectClose(error);
      else resolveClose();
    });
  });
}

async function closeBothServers(ingressServer: Server, metricsServer: Server): Promise<void> {
  const results = await Promise.allSettled([closeServer(ingressServer), closeServer(metricsServer)]);
  for (const result of results) {
    if (result.status === "rejected") {
      throw result.reason;
    }
  }
}

function buildLogSink(dependencies: CollectorServerDependencies): RequestLogSink {
  return {
    ...(dependencies.log !== undefined ? { log: dependencies.log } : {}),
    ...(dependencies.writeLogLine !== undefined ? { writeLogLine: dependencies.writeLogLine } : {}),
  };
}

async function bindBothServers(
  ingressServer: Server,
  metricsServer: Server,
  config: CollectorServerConfig,
): Promise<{ readonly address: CollectorServerAddress; readonly metricsAddress: CollectorServerAddress }> {
  const address = await listenServer(ingressServer, config.host, config.port);
  try {
    const metricsAddress = await listenServer(metricsServer, config.metricsHost, config.metricsPort);
    return { address, metricsAddress };
  } catch (error) {
    await closeServer(ingressServer).catch(() => undefined);
    throw error;
  }
}

export async function startCollectorServer(
  config: CollectorServerConfig,
  dependencies: CollectorServerDependencies,
): Promise<CollectorServerHandle> {
  validateServerParameters(config, dependencies);
  const ingress = buildIngress(config, dependencies);
  const options = buildServerOptions(config);
  const sink = buildLogSink(dependencies);
  const socketStartTimes = new WeakMap<object, number>();
  const ingressServer = createServer(options, createRequestHandler(ingress, sink, socketStartTimes));
  const metricsServer = createServer(options, createMetricsHandler(ingress, sink, socketStartTimes));
  attachClientErrorHandler(ingressServer, sink, socketStartTimes, config.requestTimeoutMs);
  attachClientErrorHandler(metricsServer, sink, socketStartTimes, config.requestTimeoutMs);
  const { address, metricsAddress } = await bindBothServers(ingressServer, metricsServer, config);
  let closed = false;
  return {
    address,
    metricsAddress,
    metrics: () => ingress.metrics(),
    close: async () => {
      if (closed) return;
      closed = true;
      await closeBothServers(ingressServer, metricsServer);
    },
  };
}
