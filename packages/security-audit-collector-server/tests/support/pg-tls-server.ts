// Test-only TLS PostgreSQL wire-protocol server and proxy (task 2.7).
//
// Generates ephemeral X.509 certificate chains via OpenSSL and terminates
// PostgreSQL SSLRequest + TLS + AuthenticationCleartextPassword handshakes so
// tests can verify client TLS verification (`verify-full`), per-connection IAM
// token requests, token expiry refresh, and refused-token handling at the
// `createPostgresStorage` seam.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import tls from "node:tls";

export interface CertificateBundle {
  readonly cert: string;
  readonly key: string;
}

export interface TestPki {
  readonly trustedCaPem: string;
  readonly untrustedCaPem: string;
  readonly validIpCert: CertificateBundle;
  readonly validLocalhostCert: CertificateBundle;
  readonly mismatchedHostCert: CertificateBundle;
  readonly untrustedCert: CertificateBundle;
  dispose(): void;
}

interface CaSpec {
  readonly dir: string;
  readonly name: string;
  readonly cn: string;
}

interface LeafCertSpec {
  readonly dir: string;
  readonly name: string;
  readonly cn: string;
  readonly san: string;
  readonly caName: string;
}

interface PgFrame {
  readonly type: string;
  readonly payload: Buffer;
}

interface ParsedPgFrame extends PgFrame {
  readonly rest: Buffer;
}

interface ServerStats {
  sslRequests: number;
  tlsHandshakesSucceeded: number;
  startupMessages: number;
  readonly receivedTokens: string[];
  queriesReceived: number;
  connectionCounter: number;
}

interface UpstreamBridgeSpec {
  readonly clientStream: tls.TLSSocket;
  readonly upstreamUrl: string;
  readonly startupFrame: Buffer;
  readonly trailing: Buffer;
  readonly sockets: Set<net.Socket>;
}

function runOpenssl(spec: { readonly args: ReadonlyArray<string>; readonly cwd: string }): void {
  execFileSync("openssl", [...spec.args], { cwd: spec.cwd, stdio: "pipe" });
}

function createCa(spec: CaSpec): CertificateBundle {
  const keyPath = resolve(spec.dir, `${spec.name}.key`);
  const certPath = resolve(spec.dir, `${spec.name}.crt`);
  const cfgPath = resolve(spec.dir, `${spec.name}.cnf`);
  writeFileSync(
    cfgPath,
    [
      "[req]",
      "distinguished_name = dn",
      "x509_extensions = v3_ca",
      "prompt = no",
      "[dn]",
      `CN = ${spec.cn}`,
      "[v3_ca]",
      "basicConstraints = critical, CA:TRUE",
      "keyUsage = critical, keyCertSign, cRLSign",
      "subjectKeyIdentifier = hash",
    ].join("\n") + "\n",
  );
  runOpenssl({
    args: ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-keyout", keyPath, "-out", certPath, "-config", cfgPath],
    cwd: spec.dir,
  });
  return { cert: readFileSync(certPath, "utf8"), key: readFileSync(keyPath, "utf8") };
}

function createLeafCert(spec: LeafCertSpec): CertificateBundle {
  const keyPath = resolve(spec.dir, `${spec.name}.key`);
  const csrPath = resolve(spec.dir, `${spec.name}.csr`);
  const certPath = resolve(spec.dir, `${spec.name}.crt`);
  const extPath = resolve(spec.dir, `${spec.name}.ext`);
  const caCertPath = resolve(spec.dir, `${spec.caName}.crt`);
  const caKeyPath = resolve(spec.dir, `${spec.caName}.key`);
  writeFileSync(
    extPath,
    [
      "basicConstraints = critical, CA:FALSE",
      "keyUsage = critical, digitalSignature, keyEncipherment",
      "extendedKeyUsage = serverAuth",
      `subjectAltName = ${spec.san}`,
    ].join("\n") + "\n",
  );
  runOpenssl({
    args: ["req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", keyPath, "-out", csrPath, "-subj", `/CN=${spec.cn}`],
    cwd: spec.dir,
  });
  runOpenssl({
    args: [
      "x509", "-req", "-in", csrPath, "-CA", caCertPath, "-CAkey", caKeyPath,
      "-CAcreateserial", "-out", certPath, "-days", "2", "-extfile", extPath,
    ],
    cwd: spec.dir,
  });
  return { cert: readFileSync(certPath, "utf8"), key: readFileSync(keyPath, "utf8") };
}

export function createTestPki(): TestPki {
  const dir = mkdtempSync(resolve(tmpdir(), "bloodtrail-pg-tls-pki-"));
  const trustedCa = createCa({ dir, name: "ca-trusted", cn: "Bloodtrail Test Trusted CA" });
  const untrustedCa = createCa({ dir, name: "ca-untrusted", cn: "Bloodtrail Test Untrusted CA" });
  const validIpCert = createLeafCert({ dir, name: "leaf-ip", cn: "127.0.0.1", san: "IP:127.0.0.1", caName: "ca-trusted" });
  const validLocalhostCert = createLeafCert({
    dir, name: "leaf-localhost", cn: "localhost", san: "DNS:localhost", caName: "ca-trusted",
  });
  const mismatchedHostCert = createLeafCert({
    dir, name: "leaf-mismatch", cn: "wrong-db.rds.internal", san: "DNS:wrong-db.rds.internal", caName: "ca-trusted",
  });
  const untrustedCert = createLeafCert({
    dir, name: "leaf-untrusted", cn: "localhost", san: "IP:127.0.0.1, DNS:localhost", caName: "ca-untrusted",
  });
  return {
    trustedCaPem: trustedCa.cert,
    untrustedCaPem: untrustedCa.cert,
    validIpCert,
    validLocalhostCert,
    mismatchedHostCert,
    untrustedCert,
    dispose() {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export interface PgTlsServerOptions {
  readonly host?: string;
  readonly tls: CertificateBundle | "refuse";
  readonly acceptToken?: (token: string, connectionNumber: number) => boolean;
  readonly upstreamUrl?: string;
  readonly beforeQuery?: () => Promise<void>;
}

export interface PgTlsServerHandle {
  readonly host: string;
  readonly port: number;
  readonly sslRequests: number;
  readonly tlsHandshakesSucceeded: number;
  readonly startupMessages: number;
  readonly receivedTokens: ReadonlyArray<string>;
  readonly queriesReceived: number;
  close(): Promise<void>;
}

const PG_SSL_REQUEST_CODE = 80877103; // 0x04d2162f

function pgMessage(frame: PgFrame): Buffer {
  const out = Buffer.alloc(1 + 4 + frame.payload.length);
  out.write(frame.type, 0, 1, "ascii");
  out.writeInt32BE(4 + frame.payload.length, 1);
  frame.payload.copy(out, 5);
  return out;
}

function authCleartextMessage(): Buffer {
  const payload = Buffer.alloc(4);
  payload.writeInt32BE(3, 0);
  return pgMessage({ type: "R", payload });
}

function authOkAndReady(): Buffer {
  const authOk = Buffer.alloc(4);
  authOk.writeInt32BE(0, 0);
  return Buffer.concat([
    pgMessage({ type: "R", payload: authOk }),
    pgMessage({ type: "Z", payload: Buffer.from("I", "ascii") }),
  ]);
}

function authFailedErrorResponse(): Buffer {
  const payload = Buffer.from("SERROR\0VERROR\0C28P01\0Mpassword authentication failed\0\0", "utf8");
  return pgMessage({ type: "E", payload });
}

function insertReturningRowResponse(): Buffer {
  const colName = Buffer.from("event_id\0", "utf8");
  const colMeta = Buffer.alloc(18);
  colMeta.writeInt32BE(25, 6);
  colMeta.writeInt16BE(-1, 10);
  colMeta.writeInt32BE(-1, 12);
  const colCount = Buffer.alloc(2);
  colCount.writeInt16BE(1, 0);

  const valBytes = Buffer.from("synthetic-event", "utf8");
  const dataRow = Buffer.alloc(2 + 4 + valBytes.length);
  dataRow.writeInt16BE(1, 0);
  dataRow.writeInt32BE(valBytes.length, 2);
  valBytes.copy(dataRow, 6);

  return Buffer.concat([
    pgMessage({ type: "1", payload: Buffer.alloc(0) }),
    pgMessage({ type: "2", payload: Buffer.alloc(0) }),
    pgMessage({ type: "T", payload: Buffer.concat([colCount, colName, colMeta]) }),
    pgMessage({ type: "D", payload: dataRow }),
    pgMessage({ type: "C", payload: Buffer.from("INSERT 0 1\0", "utf8") }),
    pgMessage({ type: "Z", payload: Buffer.from("I", "ascii") }),
  ]);
}

function readNextMessage(buffer: Buffer): ParsedPgFrame | null {
  if (buffer.length < 5) return null;
  const type = buffer.subarray(0, 1).toString("ascii");
  const length = buffer.readInt32BE(1);
  if (length < 4 || buffer.length < 1 + length) return null;
  return {
    type,
    payload: buffer.subarray(5, 1 + length),
    rest: buffer.subarray(1 + length),
  };
}

function extractNullTerminatedText(payload: Buffer): string {
  const nulIndex = payload.indexOf(0);
  const slice = nulIndex >= 0 ? payload.subarray(0, nulIndex) : payload;
  return slice.toString("utf8");
}

function bridgeToUpstream(spec: UpstreamBridgeSpec): void {
  const parsed = new URL(spec.upstreamUrl);
  const upstream = net.connect({ host: parsed.hostname, port: Number(parsed.port || "5432") });
  spec.sockets.add(upstream);
  upstream.on("close", () => spec.sockets.delete(upstream));
  upstream.on("error", () => spec.clientStream.destroy());
  spec.clientStream.on("error", () => upstream.destroy());
  spec.clientStream.on("close", () => upstream.destroy());
  upstream.on("connect", () => {
    upstream.write(spec.startupFrame);
    if (spec.trailing.length > 0) upstream.write(spec.trailing);
    spec.clientStream.pipe(upstream);
    upstream.pipe(spec.clientStream);
  });
}

interface SessionInit {
  readonly stream: tls.TLSSocket;
  readonly options: PgTlsServerOptions;
  readonly stats: ServerStats;
  readonly sockets: Set<net.Socket>;
  readonly prebuffered: Buffer;
}

class PgTlsSession {
  readonly #stream: tls.TLSSocket;
  readonly #options: PgTlsServerOptions;
  readonly #stats: ServerStats;
  readonly #sockets: Set<net.Socket>;
  #phase: "startup" | "password" | "ready" | "proxied" = "startup";
  #buffer: Buffer<ArrayBufferLike>;
  #savedStartupFrame: Buffer = Buffer.alloc(0);

  constructor(init: SessionInit) {
    this.#stream = init.stream;
    this.#options = init.options;
    this.#stats = init.stats;
    this.#sockets = init.sockets;
    this.#buffer = init.prebuffered;
    this.#stream.on("data", (chunk: Buffer) => {
      if (this.#phase === "proxied") return;
      this.#buffer = Buffer.concat([this.#buffer, chunk]);
      this.#drain();
    });
    if (this.#buffer.length > 0) this.#drain();
  }

  #drain(): void {
    while (this.#phase !== "proxied") {
      if (!this.#step()) return;
    }
  }

  #step(): boolean {
    if (this.#phase === "startup") return this.#handleStartup();
    if (this.#phase === "password") return this.#handlePassword();
    return this.#handleReady();
  }

  #handleStartup(): boolean {
    if (this.#buffer.length < 4) return false;
    const length = this.#buffer.readInt32BE(0);
    if (length < 8 || this.#buffer.length < length) return false;
    this.#savedStartupFrame = Buffer.from(this.#buffer.subarray(0, length));
    this.#buffer = this.#buffer.subarray(length);
    this.#stats.startupMessages += 1;
    this.#phase = "password";
    this.#stream.write(authCleartextMessage());
    return true;
  }

  #handlePassword(): boolean {
    const msg = readNextMessage(this.#buffer);
    if (!msg) return false;
    this.#buffer = msg.rest;
    if (msg.type !== "p") {
      this.#stream.end();
      return false;
    }
    const token = extractNullTerminatedText(msg.payload);
    this.#stats.connectionCounter += 1;
    this.#stats.receivedTokens.push(token);
    const accepted = this.#options.acceptToken ? this.#options.acceptToken(token, this.#stats.connectionCounter) : true;
    if (!accepted) {
      this.#stream.write(authFailedErrorResponse());
      this.#stream.end();
      return false;
    }
    return this.#completeAuth();
  }

  #completeAuth(): boolean {
    if (this.#options.upstreamUrl !== undefined) {
      this.#phase = "proxied";
      bridgeToUpstream({
        clientStream: this.#stream,
        upstreamUrl: this.#options.upstreamUrl,
        startupFrame: this.#savedStartupFrame,
        trailing: this.#buffer,
        sockets: this.#sockets,
      });
      return false;
    }
    this.#phase = "ready";
    this.#stream.write(authOkAndReady());
    return true;
  }

  #handleReady(): boolean {
    const msg = readNextMessage(this.#buffer);
    if (!msg) return false;
    this.#buffer = msg.rest;
    if (msg.type === "X") {
      this.#stream.end();
      return false;
    }
    if (msg.type === "S") this.#respondToSync();
    return true;
  }

  #respondToSync(): void {
    this.#stats.queriesReceived += 1;
    const sendRow = (): void => {
      if (!this.#stream.destroyed) this.#stream.write(insertReturningRowResponse());
    };
    if (!this.#options.beforeQuery) {
      sendRow();
      return;
    }
    void this.#options.beforeQuery().then(sendRow, () => this.#stream.destroy());
  }
}

function attachSslNegotiator(
  rawSocket: net.Socket,
  options: PgTlsServerOptions,
  stats: ServerStats,
  sockets: Set<net.Socket>,
): void {
  let initialBuffer = Buffer.alloc(0);
  const onInitialData = (chunk: Buffer): void => {
    initialBuffer = Buffer.concat([initialBuffer, chunk]);
    if (initialBuffer.length < 8) return;
    rawSocket.off("data", onInitialData);
    const isSslRequest = initialBuffer.readInt32BE(0) === 8 && initialBuffer.readInt32BE(4) === PG_SSL_REQUEST_CODE;
    if (!isSslRequest) {
      rawSocket.end();
      return;
    }
    stats.sslRequests += 1;
    if (options.tls === "refuse") {
      rawSocket.write("N");
      rawSocket.end();
      return;
    }
    rawSocket.write("S");
    const tlsSocket = new tls.TLSSocket(rawSocket, { isServer: true, key: options.tls.key, cert: options.tls.cert });
    sockets.add(tlsSocket);
    tlsSocket.on("close", () => sockets.delete(tlsSocket));
    tlsSocket.on("error", () => {});
    tlsSocket.on("secure", () => {
      stats.tlsHandshakesSucceeded += 1;
    });
    new PgTlsSession({
      stream: tlsSocket,
      options,
      stats,
      sockets,
      prebuffered: initialBuffer.subarray(8),
    });
  };
  rawSocket.on("data", onInitialData);
}

export async function startPgTlsServer(options: PgTlsServerOptions): Promise<PgTlsServerHandle> {
  const listenHost = options.host ?? "127.0.0.1";
  const sockets = new Set<net.Socket>();
  const stats: ServerStats = {
    sslRequests: 0,
    tlsHandshakesSucceeded: 0,
    startupMessages: 0,
    receivedTokens: [],
    queriesReceived: 0,
    connectionCounter: 0,
  };

  const server = net.createServer((rawSocket) => {
    sockets.add(rawSocket);
    rawSocket.on("close", () => sockets.delete(rawSocket));
    rawSocket.on("error", () => {});
    attachSslNegotiator(rawSocket, options, stats, sockets);
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, listenHost, () => {
      server.off("error", rejectListen);
      resolveListen();
    });
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("expected a TCP socket address");
  }

  return {
    host: listenHost,
    port: address.port,
    get sslRequests() { return stats.sslRequests; },
    get tlsHandshakesSucceeded() { return stats.tlsHandshakesSucceeded; },
    get startupMessages() { return stats.startupMessages; },
    get receivedTokens() { return [...stats.receivedTokens]; },
    get queriesReceived() { return stats.queriesReceived; },
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    },
  };
}
