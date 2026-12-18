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
  if (typeof value !== "string") return false;
  return APPLICATION_NAME_PATTERN.test(value);
}

export function isValidSha256Hex(value: unknown): value is string {
  if (typeof value !== "string") return false;
  return SHA256_HEX_PATTERN.test(value);
}

function decodeHexDigest(hex: string): Uint8Array {
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function compileSingleEntry(entry: ApiKeyHashEntry, seenHashes: Set<string>): CompiledKeyEntry {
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
  return { application: entry.application, digest: decodeHexDigest(normalizedHex) };
}

function compileEntries(entries: ReadonlyArray<ApiKeyHashEntry>): ReadonlyArray<CompiledKeyEntry> {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error("at least one API key entry is required");
  }
  const seenHashes = new Set<string>();
  return entries.map((entry) => compileSingleEntry(entry, seenHashes));
}

type ParsedAuthorization =
  | { readonly kind: "ok"; readonly rawKey: string }
  | { readonly kind: "rejected"; readonly reason: "missing" | "malformed" };

function isValidKeyToken(rawKey: string): boolean {
  if (rawKey.length === 0) return false;
  if (rawKey.length > MAX_KEY_LENGTH) return false;
  return !INVALID_TOKEN_CHARS.test(rawKey);
}

function parseAuthorizationHeader(header: string): ParsedAuthorization {
  const separator = header.indexOf(" ");
  if (separator === -1) return { kind: "rejected", reason: "malformed" };
  const scheme = header.slice(0, separator).toLowerCase();
  if (scheme !== API_KEY_SCHEME) return { kind: "rejected", reason: "malformed" };
  const rawKey = header.slice(separator + 1);
  if (!isValidKeyToken(rawKey)) return { kind: "rejected", reason: "malformed" };
  return { kind: "ok", rawKey };
}

function isAuthorizationCarrier(credentials: unknown): credentials is { readonly authorization?: unknown } {
  if (typeof credentials !== "object") return false;
  if (credentials === null) return false;
  return "authorization" in credentials;
}

function extractAuthorization(credentials: unknown): ParsedAuthorization {
  if (credentials === undefined || credentials === null) {
    return { kind: "rejected", reason: "missing" };
  }
  if (!isAuthorizationCarrier(credentials)) {
    return { kind: "rejected", reason: "malformed" };
  }
  const header = credentials.authorization;
  if (header === undefined) {
    return { kind: "rejected", reason: "missing" };
  }
  if (typeof header !== "string") {
    return { kind: "rejected", reason: "malformed" };
  }
  return parseAuthorizationHeader(header);
}

function matchConstantTime(
  presentedDigest: Uint8Array,
  entries: ReadonlyArray<CompiledKeyEntry>,
): string | undefined {
  let matchedApplication: string | undefined;
  for (const entry of entries) {
    if (timingSafeEqual(presentedDigest, entry.digest)) {
      matchedApplication = entry.application;
    }
  }
  return matchedApplication;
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
    const matched = matchConstantTime(presentedDigest, this.#entries);
    if (matched === undefined) {
      return { kind: "rejected", reason: "invalid" };
    }
    return { kind: "verified", identity: matched };
  }
}

export function createApiKeyAuthenticator(entries: ReadonlyArray<ApiKeyHashEntry>): Authenticator {
  return new ApiKeyAuthenticator(entries);
}
