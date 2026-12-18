// Per-application API-key authenticator over mounted SHA-256 hashes (design D7).
//
// Reads parsed application-to-SHA-256 entries prepared at startup, hashes the
// presented `Authorization: ApiKey <key>` value with SHA-256, and compares the
// 32-byte digest with `timingSafeEqual` against every configured entry without
// short-circuiting. A match returns the application name as the sender identity.
// No raw key or hash ever appears in any error, diagnostic, or return value.

import { createHash, timingSafeEqual } from "node:crypto";

import type { AuthenticationResult, Authenticator } from "@bloodtrail/security-audit-collector";

export interface ApiKeyHashEntry {
  readonly application: string;
  readonly sha256Hex: string;
}

interface CompiledKeyEntry {
  readonly application: string;
  readonly digest: Uint8Array;
}

const APPLICATION_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const SHA256_HEX_PATTERN = /^[0-9a-fA-F]{64}$/;
const INVALID_TOKEN_CHARS = /[\s\x00-\x1f\x7f]/;
const MAX_KEY_LENGTH = 4_096;
const API_KEY_SCHEME = "apikey";

export function isValidApplicationName(value: unknown): value is string {
  return typeof value === "string" && APPLICATION_NAME_PATTERN.test(value);
}

export function isValidSha256Hex(value: unknown): value is string {
  return typeof value === "string" && SHA256_HEX_PATTERN.test(value);
}

function decodeHexDigest(hex: string): Uint8Array {
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function compileEntries(entries: ReadonlyArray<ApiKeyHashEntry>): ReadonlyArray<CompiledKeyEntry> {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error("at least one API key entry is required");
  }
  const seenHashes = new Set<string>();
  const compiled: CompiledKeyEntry[] = [];
  for (const entry of entries) {
    if (!isValidApplicationName(entry.application)) {
      throw new Error("API key application name is invalid");
    }
    if (!isValidSha256Hex(entry.sha256Hex)) {
      throw new Error("API key hash must be a 64-character hex SHA-256 digest");
    }
    const normalizedHex = entry.sha256Hex.toLowerCase();
    if (seenHashes.has(normalizedHex)) {
      throw new Error("duplicate API key hash is not permitted");
    }
    seenHashes.add(normalizedHex);
    compiled.push({ application: entry.application, digest: decodeHexDigest(normalizedHex) });
  }
  return compiled;
}

type ParsedAuthorization =
  | { readonly kind: "ok"; readonly rawKey: string }
  | { readonly kind: "rejected"; readonly reason: "missing" | "malformed" };

function parseAuthorizationHeader(header: string): ParsedAuthorization {
  const separator = header.indexOf(" ");
  if (separator === -1) return { kind: "rejected", reason: "malformed" };
  const scheme = header.slice(0, separator).toLowerCase();
  if (scheme !== API_KEY_SCHEME) return { kind: "rejected", reason: "malformed" };
  const rawKey = header.slice(separator + 1);
  if (rawKey.length === 0 || rawKey.length > MAX_KEY_LENGTH) {
    return { kind: "rejected", reason: "malformed" };
  }
  if (INVALID_TOKEN_CHARS.test(rawKey)) {
    return { kind: "rejected", reason: "malformed" };
  }
  return { kind: "ok", rawKey };
}

function extractAuthorization(credentials: unknown): ParsedAuthorization {
  if (credentials === undefined || credentials === null) {
    return { kind: "rejected", reason: "missing" };
  }
  if (typeof credentials !== "object" || !("authorization" in credentials)) {
    return { kind: "rejected", reason: "malformed" };
  }
  const header = (credentials as { readonly authorization?: unknown }).authorization;
  if (header === undefined) {
    return { kind: "rejected", reason: "missing" };
  }
  if (typeof header !== "string") {
    return { kind: "rejected", reason: "malformed" };
  }
  return parseAuthorizationHeader(header);
}

class ApiKeyAuthenticator implements Authenticator {
  readonly #entries: ReadonlyArray<CompiledKeyEntry>;

  constructor(entries: ReadonlyArray<ApiKeyHashEntry>) {
    this.#entries = compileEntries(entries);
  }

  verify(credentials: unknown): AuthenticationResult {
    const parsed = extractAuthorization(credentials);
    if (parsed.kind === "rejected") {
      return { kind: "rejected", reason: parsed.reason };
    }
    const presentedDigest = createHash("sha256").update(parsed.rawKey, "utf8").digest();
    let matchedApplication: string | undefined;
    for (const entry of this.#entries) {
      if (timingSafeEqual(presentedDigest, entry.digest)) {
        matchedApplication = entry.application;
      }
    }
    if (matchedApplication === undefined) {
      return { kind: "rejected", reason: "invalid" };
    }
    return { kind: "verified", identity: matchedApplication };
  }
}

export function createApiKeyAuthenticator(entries: ReadonlyArray<ApiKeyHashEntry>): Authenticator {
  return new ApiKeyAuthenticator(entries);
}
