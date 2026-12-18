// API-key authenticator tests at seams S1 (CollectorIngress.submit) and S3 (loadConfig)
// for task 3.1 (#981).
//
// Proves:
// - `keys.json` loading via `loadConfig` validates application names, SHA-256 hex
//   digests, non-empty key sets, unique hashes across applications, and never echoes
//   key hashes or raw file contents on error;
// - missing, malformed, or unknown API keys are rejected before any body byte is read;
// - authenticated requests resolve senderIdentity to the configured application name
//   (including during dual-hash key rotation);
// - no API key sentinel value or hash appears in any outcome, diagnostic, or metric.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";

import {
  CollectorIngress,
  DIAGNOSTIC_CODES,
  SqliteStorage,
  type StorageOwners,
} from "@bloodtrail/security-audit-collector";

import {
  ServerConfigurationError,
  createApiKeyAuthenticator,
  loadConfig,
} from "../dist/index.js";

const KEYS_PATH = "/etc/collector/keys.json";
const SENTINEL_KEY_ALPHA = "sentinel-api-key-alpha-981-do-not-leak";
const SENTINEL_KEY_ROTATED = "sentinel-api-key-alpha-rotated-981-do-not-leak";
const SENTINEL_KEY_BETA = "sentinel-api-key-beta-981-do-not-leak";
const SENTINEL_KEY_UNKNOWN = "sentinel-api-key-unknown-981-do-not-leak";

function sha256Hex(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

const HASH_ALPHA = sha256Hex(SENTINEL_KEY_ALPHA);
const HASH_ROTATED = sha256Hex(SENTINEL_KEY_ROTATED);
const HASH_BETA = sha256Hex(SENTINEL_KEY_BETA);

const OWNERS: StorageOwners = {
  dataOwner: "security-owner-test",
  retentionAuthority: "retention-owner-test",
  keyOwner: "key-owner-test",
};

function baseEnv(overrides: Readonly<Record<string, string | undefined>> = {}): Record<string, string | undefined> {
  return {
    COLLECTOR_ENV: "local",
    COLLECTOR_DB_MODE: "local",
    COLLECTOR_DB_URL: "postgres://collector_writer@127.0.0.1:5432/audit",
    COLLECTOR_API_KEYS_FILE: KEYS_PATH,
    COLLECTOR_DATA_OWNER: OWNERS.dataOwner,
    COLLECTOR_RETENTION_AUTHORITY: OWNERS.retentionAuthority,
    COLLECTOR_KEY_OWNER: OWNERS.keyOwner,
    ...overrides,
  };
}

function validOperationalShortBody(eventId = "00000000-0000-4000-8000-000000000301"): string {
  return JSON.stringify({
    event: {
      id: eventId,
      name: "bloodtrail.audit.authentication.succeeded",
      category: "authentication",
      action: "authenticate",
      lifecycle_phase: "completed",
      outcome: "success",
      timestamp: "2026-12-17T12:00:00.000Z",
      observed_at: "2026-12-17T12:00:00.000Z",
      delivery_class: "security_significant",
    },
    schema: { name: "security-audit-event", version: "2.1.0" },
    producer: { name: "business-app", version: "1.0.0" },
    environment: { name: "synthetic" },
    service: { name: "auth-service" },
    tenant: { scope: "tenant", effective_tenant_id: "tenant_synthetic_1" },
    actor: { type: "service_account" },
    initiator: { type: "service", id: "init-1" },
    resource: { operation_type: "read" },
    correlation: { correlation_id: "c-301", operation_id: "op-301" },
    data: {
      classification: "internal",
      retention_class: "operational_short",
      field_policy_version: "2.1.0",
    },
  });
}

function countingStream(payload: string): {
  readonly stream: AsyncIterable<Uint8Array>;
  readonly state: { iterated: boolean; pulls: number };
} {
  const bytes = new TextEncoder().encode(payload);
  const state = { iterated: false, pulls: 0 };
  const stream: AsyncIterable<Uint8Array> = {
    [Symbol.asyncIterator]() {
      state.iterated = true;
      let done = false;
      return {
        async next() {
          state.pulls += 1;
          if (done) return { done: true, value: undefined };
          done = true;
          return { done: false, value: bytes };
        },
      };
    },
  };
  return { stream, state };
}

describe("API-key authenticator (task 3.1)", () => {
  test("A1 loadConfig validates keys.json and rejects malformed or duplicate entries without echoing secrets", () => {
    const validFiles = {
      [KEYS_PATH]: JSON.stringify({
        "billing-app": [HASH_ALPHA, HASH_ROTATED],
        "admin-portal": HASH_BETA.toUpperCase(),
      }),
    };
    const okResult = loadConfig(baseEnv(), validFiles);
    assert.equal(okResult.ok, true);
    if (!okResult.ok) return;
    assert.equal(okResult.value.apiKeys.length, 3);

    const invalidCases: ReadonlyArray<{ readonly name: string; readonly files: Record<string, string>; readonly env?: Record<string, string | undefined> }> = [
      { name: "missing env var", files: validFiles, env: { COLLECTOR_API_KEYS_FILE: undefined } },
      { name: "unreadable file", files: {} },
      { name: "invalid json", files: { [KEYS_PATH]: `{"bad": ${HASH_ALPHA}` } },
      { name: "array root", files: { [KEYS_PATH]: JSON.stringify([HASH_ALPHA]) } },
      { name: "empty object", files: { [KEYS_PATH]: "{}" } },
      { name: "empty hash array", files: { [KEYS_PATH]: JSON.stringify({ "billing-app": [] }) } },
      { name: "bad app name", files: { [KEYS_PATH]: JSON.stringify({ "bad app name!": HASH_ALPHA }) } },
      { name: "non-hex hash", files: { [KEYS_PATH]: JSON.stringify({ "billing-app": "z".repeat(64) }) } },
      { name: "short hash", files: { [KEYS_PATH]: JSON.stringify({ "billing-app": "abcd" }) } },
      { name: "non-string hash", files: { [KEYS_PATH]: JSON.stringify({ "billing-app": 12345 }) } },
      {
        name: "duplicate hash across applications",
        files: { [KEYS_PATH]: JSON.stringify({ "app-one": HASH_ALPHA, "app-two": HASH_ALPHA }) },
      },
    ];

    for (const item of invalidCases) {
      const result = loadConfig(baseEnv(item.env), item.files);
      assert.equal(result.ok, false, `expected failure for ${item.name}`);
      if (result.ok) continue;
      assert.ok(result.error instanceof ServerConfigurationError, `expected ServerConfigurationError for ${item.name}`);
      assert.equal(result.error.message.includes(HASH_ALPHA), false, `hash leaked for ${item.name}`);
      assert.equal(result.error.message.includes(SENTINEL_KEY_ALPHA), false, `key leaked for ${item.name}`);
    }
  });

  test("A2 missing credentials reject with COLLECTOR_AUTH_MISSING before any body byte is read", async () => {
    const loaded = loadConfig(baseEnv(), { [KEYS_PATH]: JSON.stringify({ "billing-app": HASH_ALPHA }) });
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;

    const storage = new SqliteStorage({ location: ":memory:" });
    try {
      const ingress = new CollectorIngress({
        authenticator: createApiKeyAuthenticator(loaded.value.apiKeys),
        storage: { port: storage, owners: OWNERS, storedRetentionClasses: ["operational_short"] },
      });

      for (const credentials of [undefined, null, { authorization: undefined }]) {
        const probe = countingStream(validOperationalShortBody());
        const result = await ingress.submit({ credentials, body: probe.stream });
        assert.equal(result.kind, "rejected");
        if (result.kind !== "rejected") continue;
        assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.AUTH_MISSING);
        assert.equal(result.diagnostic.category, "authentication");
        assert.equal(probe.state.iterated, false);
        assert.equal(probe.state.pulls, 0);
      }
    } finally {
      storage.close();
    }
  });

  test("A3 malformed credentials reject with COLLECTOR_AUTH_MALFORMED before any body byte is read", async () => {
    const loaded = loadConfig(baseEnv(), { [KEYS_PATH]: JSON.stringify({ "billing-app": HASH_ALPHA }) });
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;

    const storage = new SqliteStorage({ location: ":memory:" });
    try {
      const ingress = new CollectorIngress({
        authenticator: createApiKeyAuthenticator(loaded.value.apiKeys),
        storage: { port: storage, owners: OWNERS, storedRetentionClasses: ["operational_short"] },
      });

      const malformedCredentials: ReadonlyArray<unknown> = [
        "raw-string",
        {},
        { authorization: null },
        { authorization: "" },
        { authorization: "ApiKey" },
        { authorization: "ApiKey " },
        { authorization: `Bearer ${SENTINEL_KEY_ALPHA}` },
        { authorization: `ApiKey  ${SENTINEL_KEY_ALPHA}` },
        { authorization: `ApiKey ${SENTINEL_KEY_ALPHA} extra` },
        { authorization: `ApiKey ${SENTINEL_KEY_ALPHA}\r\n` },
      ];

      for (const credentials of malformedCredentials) {
        const probe = countingStream(validOperationalShortBody());
        const result = await ingress.submit({ credentials, body: probe.stream });
        assert.equal(result.kind, "rejected");
        if (result.kind !== "rejected") continue;
        assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.AUTH_MALFORMED);
        assert.equal(probe.state.iterated, false);
        assert.equal(probe.state.pulls, 0);
      }
    } finally {
      storage.close();
    }
  });

  test("A4 unknown keys and hash-as-key reject with COLLECTOR_AUTH_REJECTED before any body byte is read", async () => {
    const loaded = loadConfig(baseEnv(), {
      [KEYS_PATH]: JSON.stringify({
        "billing-app": [HASH_ALPHA, HASH_ROTATED],
        "admin-portal": HASH_BETA,
      }),
    });
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;

    const storage = new SqliteStorage({ location: ":memory:" });
    try {
      const ingress = new CollectorIngress({
        authenticator: createApiKeyAuthenticator(loaded.value.apiKeys),
        storage: { port: storage, owners: OWNERS, storedRetentionClasses: ["operational_short"] },
      });

      const unknownKeys = [
        SENTINEL_KEY_UNKNOWN,
        SENTINEL_KEY_ALPHA.slice(0, -1),
        `${SENTINEL_KEY_ALPHA}x`,
        HASH_ALPHA, // presenting the stored SHA-256 hash itself must never authenticate
      ];

      for (const key of unknownKeys) {
        const probe = countingStream(validOperationalShortBody());
        const result = await ingress.submit({
          credentials: { authorization: `ApiKey ${key}` },
          body: probe.stream,
        });
        assert.equal(result.kind, "rejected");
        if (result.kind !== "rejected") continue;
        assert.equal(result.diagnostic.code, DIAGNOSTIC_CODES.AUTH_REJECTED);
        assert.equal(probe.state.iterated, false);
        assert.equal(probe.state.pulls, 0);
      }
    } finally {
      storage.close();
    }
  });

  test("A5 valid keys yield the configured application name as senderIdentity across single and rotated keys", async () => {
    const loaded = loadConfig(baseEnv(), {
      [KEYS_PATH]: JSON.stringify({
        "billing-app": [HASH_ALPHA, HASH_ROTATED],
        "admin-portal": HASH_BETA,
      }),
    });
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;

    const storage = new SqliteStorage({ location: ":memory:" });
    try {
      const ingress = new CollectorIngress({
        authenticator: createApiKeyAuthenticator(loaded.value.apiKeys),
        storage: { port: storage, owners: OWNERS, storedRetentionClasses: ["operational_short"] },
      });

      const r1 = await ingress.submit({
        credentials: { authorization: `ApiKey ${SENTINEL_KEY_ALPHA}` },
        body: validOperationalShortBody("00000000-0000-4000-8000-000000000311"),
      });
      assert.equal(r1.kind, "persisted");
      if (r1.kind === "persisted") assert.equal(r1.senderIdentity, "billing-app");

      const r2 = await ingress.submit({
        credentials: { authorization: `apikey ${SENTINEL_KEY_ROTATED}` },
        body: validOperationalShortBody("00000000-0000-4000-8000-000000000312"),
      });
      assert.equal(r2.kind, "persisted");
      if (r2.kind === "persisted") assert.equal(r2.senderIdentity, "billing-app");

      const r3 = await ingress.submit({
        credentials: { authorization: `ApiKey ${SENTINEL_KEY_BETA}` },
        body: validOperationalShortBody("00000000-0000-4000-8000-000000000313"),
      });
      assert.equal(r3.kind, "persisted");
      if (r3.kind === "persisted") assert.equal(r3.senderIdentity, "admin-portal");
    } finally {
      storage.close();
    }
  });

  test("A6 no API key sentinel or hash appears in any outcome, diagnostic, or metric", async () => {
    const loaded = loadConfig(baseEnv(), { [KEYS_PATH]: JSON.stringify({ "billing-app": HASH_ALPHA }) });
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;

    const storage = new SqliteStorage({ location: ":memory:" });
    try {
      const ingress = new CollectorIngress({
        authenticator: createApiKeyAuthenticator(loaded.value.apiKeys),
        storage: { port: storage, owners: OWNERS, storedRetentionClasses: ["operational_short"] },
      });

      const outcomes = [
        await ingress.submit({
          credentials: { authorization: `ApiKey ${SENTINEL_KEY_ALPHA}` },
          body: validOperationalShortBody("00000000-0000-4000-8000-000000000321"),
        }),
        await ingress.submit({
          credentials: { authorization: `ApiKey ${SENTINEL_KEY_UNKNOWN}` },
          body: validOperationalShortBody("00000000-0000-4000-8000-000000000322"),
        }),
        await ingress.submit({
          credentials: { authorization: `Bearer ${SENTINEL_KEY_ALPHA}` },
          body: validOperationalShortBody("00000000-0000-4000-8000-000000000323"),
        }),
      ];

      const serialized = JSON.stringify({ outcomes, metrics: ingress.metrics() });
      for (const secret of [SENTINEL_KEY_ALPHA, SENTINEL_KEY_UNKNOWN, HASH_ALPHA]) {
        assert.equal(serialized.includes(secret), false, `secret value leaked in output: ${secret}`);
      }
    } finally {
      storage.close();
    }
  });
});
