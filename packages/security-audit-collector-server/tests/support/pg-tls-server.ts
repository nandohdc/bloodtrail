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

function runOpenssl(args: ReadonlyArray<string>, cwd: string): void {
  execFileSync("openssl", [...args], { cwd, stdio: "pipe" });
}

function createCa(dir: string, name: string, cn: string): CertificateBundle {
  const keyPath = resolve(dir, `${name}.key`);
  const certPath = resolve(dir, `${name}.crt`);
  const cfgPath = resolve(dir, `${name}.cnf`);
  writeFileSync(
    cfgPath,
    [
      "[req]",
      "distinguished_name = dn",
      "x509_extensions = v3_ca",
      "prompt = no",
      "[dn]",
      `CN = ${cn}`,
      "[v3_ca]",
      "basicConstraints = critical, CA:TRUE",
      "keyUsage = critical, keyCertSign, cRLSign",
      "subjectKeyIdentifier = hash",
    ].join("\n") + "\n",
  );
  runOpenssl(
    ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-keyout", keyPath, "-out", certPath, "-config", cfgPath],
    dir,
  );
  return {
    cert: readFileSync(certPath, "utf8"),
    key: readFileSync(keyPath, "utf8"),
  };
}

function createLeafCert(
  dir: string,
  name: string,
  cn: string,
  san: string,
  caName: string,
): CertificateBundle {
  const keyPath = resolve(dir, `${name}.key`);
  const csrPath = resolve(dir, `${name}.csr`);
  const certPath = resolve(dir, `${name}.crt`);
  const extPath = resolve(dir, `${name}.ext`);
  const caCertPath = resolve(dir, `${caName}.crt`);
  const caKeyPath = resolve(dir, `${caName}.key`);
  writeFileSync(
    extPath,
    [
      "basicConstraints = critical, CA:FALSE",
      "keyUsage = critical, digitalSignature, keyEncipherment",
      "extendedKeyUsage = serverAuth",
      `subjectAltName = ${san}`,
    ].join("\n") + "\n",
  );
  runOpenssl(["req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", keyPath, "-out", csrPath, "-subj", `/CN=${cn}`], dir);
  runOpenssl(
    [
      "x509",
      "-req",
      "-in",
      csrPath,
      "-CA",
      caCertPath,
      "-CAkey",
      caKeyPath,
      "-CAcreateserial",
      "-out",
      certPath,
      "-days",
      "2",
      "-extfile",
      extPath,
    ],
    dir,
  );
  return {
    cert: readFileSync(certPath, "utf8"),
    key: readFileSync(keyPath, "utf8"),
  };
}

export function createTestPki(): TestPki {
  const dir = mkdtempSync(resolve(tmpdir(), "bloodtrail-pg-tls-pki-"));
  const trustedCa = createCa(dir, "ca-trusted", "Bloodtrail Test Trusted CA");
  const untrustedCa = createCa(dir, "ca-untrusted", "Bloodtrail Test Untrusted CA");
  const validIpCert = createLeafCert(dir, "leaf-ip", "127.0.0.1", "IP:127.0.0.1", "ca-trusted");
  const validLocalhostCert = createLeafCert(dir, "leaf-localhost", "localhost", "DNS:localhost", "ca-trusted");
  const mismatchedHostCert = createLeafCert(
    dir,
    "leaf-mismatch",
    "wrong-db.rds.internal",
    "DNS:wrong-db.rds.internal",
    "ca-trusted",
  );
  const untrustedCert = createLeafCert(
    dir,
    "leaf-untrusted",
    "localhost",
    "IP:127.0.0.1, DNS:localhost",
    "ca-untrusted",
  );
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

function pgMessage(type: string, payload: Buffer): Buffer {
  const out = Buffer.alloc(1 + 4 + payload.length);
  out.write(type, 0, 1, "ascii");
  out.writeInt32BE(4 + payload.length, 1);
  payload.copy(out, 5);
  return out;
}

function authCleartextMessage(): Buffer {
  const payload = Buffer.alloc(4);
  payload.writeInt32BE(3, 0); // AuthenticationCleartextPassword
  return pgMessage("R", payload);
}

function authOkAndReady(): Buffer {
  const authOk = Buffer.alloc(4);
  authOk.writeInt32BE(0, 0);
  const ready = Buffer.from("I", "ascii");
  return Buffer.concat([pgMessage("R", authOk), pgMessage("Z", ready)]);
}

function authFailedErrorResponse(): Buffer {
  const body = Buffer.from("SERROR\0VERROR\0C28P01\0Mpassword authentication failed\0\0", "utf8");
  return pgMessage("E", body);
}

function insertReturningRowResponse(): Buffer {
  // ParseComplete, BindComplete, RowDescription(1 col event_id), DataRow(1 col), CommandComplete, ReadyForQuery
  const parseComplete = pgMessage("1", Buffer.alloc(0));
  const bindComplete = pgMessage("2", Buffer.alloc(0));

  const colName = Buffer.from("event_id\0", "utf8");
  const colMeta = Buffer.alloc(18);
  colMeta.writeInt32BE(0, 0); // table oid
  colMeta.writeInt16BE(0, 4); // attr num
  colMeta.writeInt32BE(25, 6); // text oid
  colMeta.writeInt16BE(-1, 10); // typlen
  colMeta.writeInt32BE(-1, 12); // typmod
  colMeta.writeInt16BE(0, 16); // format text
  const colCount = Buffer.alloc(2);
  colCount.writeInt16BE(1, 0);
  const rowDesc = pgMessage("T", Buffer.concat([colCount, colName, colMeta]));

  const valBytes = Buffer.from("synthetic-event", "utf8");
  const dataRow = Buffer.alloc(2 + 4 + valBytes.length);
  dataRow.writeInt16BE(1, 0);
  dataRow.writeInt32BE(valBytes.length, 2);
  valBytes.copy(dataRow, 6);
  const rowMsg = pgMessage("D", dataRow);

  const cmdComplete = pgMessage("C", Buffer.from("INSERT 0 1\0", "utf8"));
  const ready = pgMessage("Z", Buffer.from("I", "ascii"));
  return Buffer.concat([parseComplete, bindComplete, rowDesc, rowMsg, cmdComplete, ready]);
}

function readNextMessage(buffer: Buffer): { type: string; payload: Buffer; rest: Buffer } | null {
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

export async function startPgTlsServer(options: PgTlsServerOptions): Promise<PgTlsServerHandle> {
  const listenHost = options.host ?? "127.0.0.1";
  const sockets = new Set<net.Socket>();
  const state = {
    sslRequests: 0,
    tlsHandshakesSucceeded: 0,
    startupMessages: 0,
    receivedTokens: [] as string[],
    queriesReceived: 0,
  };
  let connectionCounter = 0;

  const server = net.createServer((rawSocket) => {
    sockets.add(rawSocket);
    rawSocket.on("close", () => sockets.delete(rawSocket));
    rawSocket.on("error", () => {});

    let initialBuffer = Buffer.alloc(0);

    const onInitialData = (chunk: Buffer): void => {
      initialBuffer = Buffer.concat([initialBuffer, chunk]);
      if (initialBuffer.length < 8) return;
      const len = initialBuffer.readInt32BE(0);
      const code = initialBuffer.readInt32BE(4);
      if (len === 8 && code === PG_SSL_REQUEST_CODE) {
        state.sslRequests += 1;
        rawSocket.off("data", onInitialData);
        const remaining = initialBuffer.subarray(8);
        if (options.tls === "refuse") {
          rawSocket.write("N");
          rawSocket.end();
          return;
        }
        rawSocket.write("S");
        const tlsSocket = new tls.TLSSocket(rawSocket, {
          isServer: true,
          key: options.tls.key,
          cert: options.tls.cert,
        });
        sockets.add(tlsSocket);
        tlsSocket.on("close", () => sockets.delete(tlsSocket));
        tlsSocket.on("error", () => {});
        tlsSocket.on("secure", () => {
          state.tlsHandshakesSucceeded += 1;
        });
        handlePostTls(tlsSocket, remaining);
      } else {
        // Plaintext startup without SSLRequest: reject immediately.
        rawSocket.end();
      }
    };

    rawSocket.on("data", onInitialData);
  });

  function handlePostTls(stream: tls.TLSSocket, prebuffered: Buffer): void {
    let phase: "startup" | "password" | "ready" | "proxied" = "startup";
    let buffer: Buffer<ArrayBufferLike> = prebuffered;
    let savedStartupFrame: Buffer = Buffer.alloc(0);

    const processBuffer = (): void => {
      while (phase !== "proxied") {
        if (phase === "startup") {
          if (buffer.length < 4) return;
          const length = buffer.readInt32BE(0);
          if (length < 8 || buffer.length < length) return;
          savedStartupFrame = Buffer.from(buffer.subarray(0, length));
          buffer = buffer.subarray(length);
          state.startupMessages += 1;
          phase = "password";
          stream.write(authCleartextMessage());
          continue;
        }

        if (phase === "password") {
          const msg = readNextMessage(buffer);
          if (!msg) return;
          buffer = msg.rest;
          if (msg.type !== "p") {
            stream.end();
            return;
          }
          const nulIndex = msg.payload.indexOf(0);
          const token = (nulIndex >= 0 ? msg.payload.subarray(0, nulIndex) : msg.payload).toString("utf8");
          connectionCounter += 1;
          state.receivedTokens.push(token);
          const accepted = options.acceptToken ? options.acceptToken(token, connectionCounter) : true;
          if (!accepted) {
            stream.write(authFailedErrorResponse());
            stream.end();
            return;
          }
          if (options.upstreamUrl !== undefined) {
            phase = "proxied";
            bridgeToUpstream(stream, options.upstreamUrl, savedStartupFrame, buffer);
            return;
          }
          phase = "ready";
          stream.write(authOkAndReady());
          continue;
        }

        const msg = readNextMessage(buffer);
        if (!msg) return;
        buffer = msg.rest;
        if (msg.type === "X") {
          stream.end();
          return;
        }
        if (msg.type === "S") {
          state.queriesReceived += 1;
          const respond = (): void => {
            if (!stream.destroyed) {
              stream.write(insertReturningRowResponse());
            }
          };
          if (options.beforeQuery) {
            void options.beforeQuery().then(respond, () => stream.destroy());
          } else {
            respond();
          }
        }
      }
    };

    stream.on("data", (chunk: Buffer) => {
      if (phase === "proxied") return;
      buffer = Buffer.concat([buffer, chunk]);
      processBuffer();
    });
    if (buffer.length > 0) processBuffer();
  }

  function bridgeToUpstream(
    clientStream: tls.TLSSocket,
    upstreamUrl: string,
    startupFrame: Buffer,
    trailing: Buffer,
  ): void {
    const parsed = new URL(upstreamUrl);
    const upstream = net.connect({
      host: parsed.hostname,
      port: Number(parsed.port || "5432"),
    });
    sockets.add(upstream);
    upstream.on("close", () => sockets.delete(upstream));
    upstream.on("error", () => clientStream.destroy());
    clientStream.on("error", () => upstream.destroy());
    clientStream.on("close", () => upstream.destroy());
    upstream.on("connect", () => {
      upstream.write(startupFrame);
      if (trailing.length > 0) upstream.write(trailing);
      clientStream.pipe(upstream);
      upstream.pipe(clientStream);
    });
  }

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
    get sslRequests() {
      return state.sslRequests;
    },
    get tlsHandshakesSucceeded() {
      return state.tlsHandshakesSucceeded;
    },
    get startupMessages() {
      return state.startupMessages;
    },
    get receivedTokens() {
      return [...state.receivedTokens];
    },
    get queriesReceived() {
      return state.queriesReceived;
    },
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    },
  };
}
