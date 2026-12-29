// Raw-socket connection lifecycle and per-request JSON log invariants M7–M12
// at seam S3 (`loadConfig` and `startCollectorServer`) for task 3.4 (#982).
//
// Proves:
// - half-open stalled and malformed connections are destroyed promptly so
//   sockets never leak and `server.close()` resolves promptly;
// - client disconnects and TCP resets during `storage.put()` still emit the
//   completed ingress outcome (`persisted` 201), while mid-header and mid-body
//   aborts on fresh and reused keep-alive sockets emit `client_abort` 499;
// - malformed requests log real elapsed milliseconds (without idle keep-alive
//   time or `requestTimeoutMs`) and oversized headers return 431;
// - `CONNECT` and `Upgrade` resets never crash the server, and valid requests
//   carrying `Upgrade: h2c` execute normally;
// - HTTP/1.1 pipelined requests and `GET` requests with unfinished declared
//   bodies each emit exactly one JSON log line.

import assert from "node:assert/strict";
import { connect as netConnect } from "node:net";
import { describe, test } from "node:test";

import { SqliteStorage, type StoragePort } from "@bloodtrail/security-audit-collector";

import { startCollectorServer, type CollectorServerAddress } from "../dist/index.js";
import {
  SENTINEL_API_KEY,
  assertNoSentinelsLeaked,
  loadValidConfig,
  makeEvent,
  parseValidatedLogLines,
  sendRawSocketRequest,
  type RawSocketRequest,
} from "./support/metrics-and-logs-harness.js";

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

function sendPipelinedRequests(spec: {
  readonly address: CollectorServerAddress;
  readonly payloads: ReadonlyArray<string>;
}): Promise<ReadonlyArray<number>> {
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

function terminateClientSocket(
  socket: ReturnType<typeof netConnect>,
  useReset: boolean,
  onSettled: () => void,
): void {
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

describe("Request log socket lifecycle and protocol resilience (task 3.4 / #982)", () => {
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
