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

interface GuardedSocket {
  readonly writable: boolean;
  readonly writableEnded: boolean;
  readonly destroyed: boolean;
  readonly bytesRead?: number;
  on(event: "error", listener: () => void): unknown;
  end(chunk: string, callback?: () => void): void;
  destroy(): void;
}

interface SocketState {
  readonly connectedAt: number;
  readonly openContexts: Set<RequestContext>;
  requestsCompleted: number;
  lastCompletedAt: number;
  accountedBytesRead: number;
  closingAfterReply: boolean;
  preHeaderClosed: boolean;
}

interface RequestContext {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly sink: RequestLogSink;
  readonly startedAt: number;
  readonly socketState: SocketState;
  logged: boolean;
}

interface ClientErrorReply {
  readonly packet: string;
  readonly outcome: string;
  readonly status: number;
  readonly isTimeout: boolean;
}

interface ClientErrorHandlingContext {
  readonly error: Error;
  readonly socket: GuardedSocket;
  readonly state: SocketState;
  readonly sink: RequestLogSink;
  readonly requestTimeoutMs: number;
}

const EVENTS_PATH = "/v1/events";
const HEALTHZ_PATH = "/healthz";
const METRICS_PATH = "/metrics";
const MIN_REQUEST_TIMEOUT_MS = 100;
const MAX_REQUEST_TIMEOUT_MS = 60_000;
const MAX_CONNECTION_CHECK_INTERVAL_MS = 1_000;
const SOCKET_DESTROY_GRACE_MS = 250;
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

function isValidHostString(host: unknown): host is string {
  if (typeof host !== "string") return false;
  if (host.length === 0) return false;
  if (host.trim() !== host) return false;
  return !host.includes("\0");
}

function assertValidHostValue(host: unknown, label: string): void {
  if (!isValidHostString(host)) {
    throw new ServerConfigurationError(`collector server ${label} must be a non-empty string`);
  }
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
    requireHostHeader: false,
    requestTimeout: config.requestTimeoutMs,
    headersTimeout: config.requestTimeoutMs,
    connectionsCheckingInterval: Math.min(MAX_CONNECTION_CHECK_INTERVAL_MS, config.requestTimeoutMs),
  };
}

function countHeader(
  rawHeaders: ReadonlyArray<string>,
  targetLower: string,
): { readonly count: number; readonly value: string | undefined } {
  let count = 0;
  let value: string | undefined;
  for (let i = 0; i < rawHeaders.length; i += 2) {
    const name = rawHeaders[i];
    if (name !== undefined && name.toLowerCase() === targetLower) {
      count += 1;
      value = rawHeaders[i + 1];
    }
  }
  return { count, value };
}

function requiresHostHeader(req: IncomingMessage): boolean {
  if (req.httpVersionMajor > 1) return true;
  return req.httpVersionMajor === 1 && req.httpVersionMinor >= 1;
}

function hasValidHostHeader(req: IncomingMessage): boolean {
  const { count } = countHeader(req.rawHeaders, "host");
  if (requiresHostHeader(req)) return count === 1;
  return count <= 1;
}

function extractCredentials(req: IncomingMessage): unknown {
  const { count, value } = countHeader(req.rawHeaders, "authorization");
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

function badRequestReply(): HttpReply {
  return {
    status: 400,
    outcome: "bad_request",
    body: { error: "bad_request" },
    closeConnection: true,
  };
}

function expectationFailedReply(): HttpReply {
  return {
    status: 417,
    outcome: "expectation_failed",
    body: { error: "expectation_failed" },
    closeConnection: true,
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

function hasDeclaredBodyHeader(req: IncomingMessage): boolean {
  if (req.headers["transfer-encoding"] !== undefined) return true;
  const rawLength = req.headers["content-length"];
  if (rawLength === undefined) return false;
  return rawLength.trim() !== "0";
}

function healthzReply(req: IncomingMessage): HttpReply {
  if (req.method === "GET") {
    return {
      status: 200,
      outcome: "healthz",
      body: { status: "ok" },
      closeConnection: hasDeclaredBodyHeader(req),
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
  if (!hasValidHostHeader(req)) return badRequestReply();
  if (req.url === HEALTHZ_PATH) return healthzReply(req);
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
  if (!hasValidHostHeader(req)) return badRequestReply();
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
    closeConnection: hasDeclaredBodyHeader(req),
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

function ignoreSocketError(): void {
  // Absorbs late EPIPE / ECONNRESET after Node detaches its internal socket error listener.
}

function readSocketBytes(socket: GuardedSocket): number {
  return typeof socket.bytesRead === "number" ? socket.bytesRead : 0;
}

function isWritableSocket(socket: GuardedSocket): boolean {
  if (!socket.writable) return false;
  if (socket.writableEnded) return false;
  return !socket.destroyed;
}

function scheduleSocketDestroy(socket: GuardedSocket): void {
  const timer = setTimeout(() => {
    if (!socket.destroyed) socket.destroy();
  }, SOCKET_DESTROY_GRACE_MS);
  timer.unref();
}

function getOrCreateSocketState(
  socket: GuardedSocket,
  socketStates: WeakMap<object, SocketState>,
): SocketState {
  const existing = socketStates.get(socket);
  if (existing !== undefined) return existing;
  socket.on("error", ignoreSocketError);
  const now = Date.now();
  const created: SocketState = {
    connectedAt: now,
    openContexts: new Set(),
    requestsCompleted: 0,
    lastCompletedAt: now,
    accountedBytesRead: 0,
    closingAfterReply: false,
    preHeaderClosed: false,
  };
  socketStates.set(socket, created);
  return created;
}

function beginRequestContext(
  req: IncomingMessage,
  res: ServerResponse,
  sink: RequestLogSink,
  socketStates: WeakMap<object, SocketState>,
): RequestContext {
  const socketState = getOrCreateSocketState(req.socket, socketStates);
  const ctx: RequestContext = {
    req,
    res,
    sink,
    startedAt: Date.now(),
    socketState,
    logged: false,
  };
  socketState.openContexts.add(ctx);
  return ctx;
}

function isResponseOpen(res: ServerResponse): boolean {
  if (res.headersSent) return false;
  return !res.destroyed;
}

function canWriteResponse(req: IncomingMessage, res: ServerResponse): boolean {
  if (!isResponseOpen(res)) return false;
  return isWritableSocket(req.socket);
}

function deliverReplyIfOpen(ctx: RequestContext, reply: HttpReply): void {
  if (reply.closeConnection) {
    ctx.socketState.closingAfterReply = true;
  }
  if (!canWriteResponse(ctx.req, ctx.res)) return;
  writeReply(ctx.req, ctx.res, reply);
  if (reply.closeConnection) {
    scheduleSocketDestroy(ctx.req.socket);
  }
}

function completeRequest(ctx: RequestContext, reply: HttpReply): void {
  ctx.socketState.openContexts.delete(ctx);
  deliverReplyIfOpen(ctx, reply);
  ctx.socketState.accountedBytesRead = readSocketBytes(ctx.req.socket);
  if (ctx.logged) return;
  const finishedAt = Date.now();
  ctx.logged = true;
  ctx.socketState.requestsCompleted += 1;
  ctx.socketState.lastCompletedAt = finishedAt;
  emitRequestLog(ctx.sink, {
    outcome: reply.outcome,
    status: reply.status,
    latencyMs: Math.max(0, finishedAt - ctx.startedAt),
  });
}

function completeClientAbort(ctx: RequestContext): void {
  ctx.socketState.openContexts.delete(ctx);
  ctx.socketState.accountedBytesRead = readSocketBytes(ctx.req.socket);
  if (!ctx.res.destroyed) ctx.res.destroy();
  if (ctx.logged) return;
  ctx.logged = true;
  emitRequestLog(ctx.sink, {
    outcome: "client_abort",
    status: 499,
    latencyMs: Math.max(0, Date.now() - ctx.startedAt),
  });
}

function createRequestHandler(
  ingress: CollectorIngress,
  sink: RequestLogSink,
  socketStates: WeakMap<object, SocketState>,
): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    void handleRequest(ingress, beginRequestContext(req, res, sink, socketStates));
  };
}

function createMetricsHandler(
  ingress: CollectorIngress,
  sink: RequestLogSink,
  socketStates: WeakMap<object, SocketState>,
): (req: IncomingMessage, res: ServerResponse) => void {
  return (req, res) => {
    completeRequest(beginRequestContext(req, res, sink, socketStates), metricsReply(req, ingress));
  };
}

function classifyClientError(code: unknown): ClientErrorReply {
  if (code === "ERR_HTTP_REQUEST_TIMEOUT" || code === "ERR_HTTP_HEADERS_TIMEOUT") {
    return {
      packet: "HTTP/1.1 408 Request Timeout\r\nConnection: close\r\n\r\n",
      outcome: "request_timeout",
      status: 408,
      isTimeout: true,
    };
  }
  if (code === "HPE_HEADER_OVERFLOW") {
    return {
      packet: "HTTP/1.1 431 Request Header Fields Too Large\r\nConnection: close\r\n\r\n",
      outcome: "header_fields_too_large",
      status: 431,
      isTimeout: false,
    };
  }
  return {
    packet: "HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n",
    outcome: "bad_request",
    status: 400,
    isTimeout: false,
  };
}

function computePreHeaderLatencyMs(
  state: SocketState,
  isTimeout: boolean,
  requestTimeoutMs: number,
): number {
  const now = Date.now();
  if (state.requestsCompleted === 0) {
    return Math.max(0, now - state.connectedAt);
  }
  if (isTimeout) {
    return Math.min(Math.max(0, now - state.lastCompletedAt), requestTimeoutMs);
  }
  return 0;
}

function endAndDestroySocket(socket: GuardedSocket, packet: string): void {
  const timer = setTimeout(() => {
    if (!socket.destroyed) socket.destroy();
  }, SOCKET_DESTROY_GRACE_MS);
  timer.unref();
  socket.end(packet, () => {
    clearTimeout(timer);
    if (!socket.destroyed) socket.destroy();
  });
}

function abortSingleIncompleteRequest(ctx: RequestContext, error: Error): void {
  if (ctx.req.complete) return;
  if (ctx.req.destroyed) return;
  ctx.req.destroy(error);
}

function abortIncompleteOpenRequests(state: SocketState, error: Error): void {
  for (const ctx of state.openContexts) {
    abortSingleIncompleteRequest(ctx, error);
  }
}

function isUnloggedIncompleteContext(ctx: RequestContext): boolean {
  if (ctx.logged) return false;
  return !ctx.req.complete;
}

function findIncompleteContext(state: SocketState): RequestContext | undefined {
  for (const ctx of state.openContexts) {
    if (isUnloggedIncompleteContext(ctx)) return ctx;
  }
  return undefined;
}

function isAlreadyClosingSocket(state: SocketState): boolean {
  return state.closingAfterReply || state.preHeaderClosed;
}

function isClientAbortSocketEvent(code: unknown, socket: GuardedSocket): boolean {
  if (code === "HPE_INVALID_EOF_STATE" || code === "ECONNRESET") return true;
  return !isWritableSocket(socket);
}

function shouldLogPreHeaderAbort(code: unknown, socket: GuardedSocket, state: SocketState): boolean {
  if (state.openContexts.size > 0) return false;
  if (code === "HPE_INVALID_EOF_STATE") return true;
  return readSocketBytes(socket) > state.accountedBytesRead;
}

function handleAbortedClientSocket(event: ClientErrorHandlingContext, code: unknown): boolean {
  if (!isClientAbortSocketEvent(code, event.socket)) {
    return false;
  }
  const shouldLog = shouldLogPreHeaderAbort(code, event.socket, event.state);
  event.state.accountedBytesRead = readSocketBytes(event.socket);
  abortIncompleteOpenRequests(event.state, event.error);
  if (!event.socket.destroyed) event.socket.destroy();
  if (shouldLog) {
    event.state.preHeaderClosed = true;
    const latencyMs = computePreHeaderLatencyMs(event.state, false, 0);
    emitRequestLog(event.sink, { outcome: "client_abort", status: 499, latencyMs });
  }
  return true;
}

function resolveClientErrorLatency(
  event: ClientErrorHandlingContext,
  targetCtx: RequestContext | undefined,
  isTimeout: boolean,
): number {
  if (targetCtx !== undefined) {
    targetCtx.logged = true;
    event.state.openContexts.delete(targetCtx);
    return Math.max(0, Date.now() - targetCtx.startedAt);
  }
  return computePreHeaderLatencyMs(event.state, isTimeout, event.requestTimeoutMs);
}

function handleClientError(event: ClientErrorHandlingContext): void {
  if (isAlreadyClosingSocket(event.state)) {
    if (!event.socket.destroyed) event.socket.destroy();
    return;
  }
  const code = (event.error as { readonly code?: unknown }).code;
  if (handleAbortedClientSocket(event, code)) {
    return;
  }
  const reply = classifyClientError(code);
  const targetCtx = findIncompleteContext(event.state);
  const latencyMs = resolveClientErrorLatency(event, targetCtx, reply.isTimeout);
  event.state.preHeaderClosed = true;
  event.state.accountedBytesRead = readSocketBytes(event.socket);
  endAndDestroySocket(event.socket, reply.packet);
  emitRequestLog(event.sink, { outcome: reply.outcome, status: reply.status, latencyMs });
}

function rejectConnect(
  socket: GuardedSocket,
  sink: RequestLogSink,
  socketStates: WeakMap<object, SocketState>,
): void {
  const state = getOrCreateSocketState(socket, socketStates);
  const latencyMs = computePreHeaderLatencyMs(state, false, 0);
  state.preHeaderClosed = true;
  state.accountedBytesRead = readSocketBytes(socket);
  if (isWritableSocket(socket)) {
    endAndDestroySocket(socket, "HTTP/1.1 405 Method Not Allowed\r\nConnection: close\r\n\r\n");
  } else if (!socket.destroyed) {
    socket.destroy();
  }
  emitRequestLog(sink, { outcome: "method_not_allowed", status: 405, latencyMs });
}

function attachServerLifecycleHandlers(
  server: Server,
  sink: RequestLogSink,
  socketStates: WeakMap<object, SocketState>,
  requestTimeoutMs: number,
): void {
  server.on("connection", (socket) => {
    getOrCreateSocketState(socket, socketStates);
  });
  server.on("checkExpectation", (req, res) => {
    completeRequest(beginRequestContext(req, res, sink, socketStates), expectationFailedReply());
  });
  server.on("connect", (_req, socket) => {
    rejectConnect(socket, sink, socketStates);
  });
  server.on("clientError", (error, socket) => {
    handleClientError({
      error,
      socket,
      state: getOrCreateSocketState(socket, socketStates),
      sink,
      requestTimeoutMs,
    });
  });
}

async function handleRequest(ingress: CollectorIngress, ctx: RequestContext): Promise<void> {
  const immediate = routeRefusal(ctx.req);
  if (immediate !== null) {
    completeRequest(ctx, immediate);
    return;
  }
  try {
    const credentials = extractCredentials(ctx.req);
    const body = ctx.req.iterator({ destroyOnReturn: false }) as AsyncIterable<Uint8Array>;
    const reply = mapIngressResult(await ingress.submit({ credentials, body }));
    completeRequest(ctx, reply);
  } catch (error) {
    if (isClientAbort(ctx.req, error)) {
      completeClientAbort(ctx);
      return;
    }
    completeRequest(ctx, internalErrorReply());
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
  const socketStates = new WeakMap<object, SocketState>();
  const ingressServer = createServer(options, createRequestHandler(ingress, sink, socketStates));
  const metricsServer = createServer(options, createMetricsHandler(ingress, sink, socketStates));
  attachServerLifecycleHandlers(ingressServer, sink, socketStates, config.requestTimeoutMs);
  attachServerLifecycleHandlers(metricsServer, sink, socketStates, config.requestTimeoutMs);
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
