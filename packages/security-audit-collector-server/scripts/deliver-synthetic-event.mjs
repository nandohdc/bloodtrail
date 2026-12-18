// Shared dev-only synthetic event delivery module (design D11, D13).
//
// Imports `@bloodtrail/security-audit-sdk-core` and `@bloodtrail/security-audit-sdk-node`
// by package name only so the same module drives:
// - server conformance tests (task 3.3);
// - the local PoC target (task 4.3);
// - the packed SDK tarball proof outside the repository (task 4.6).

import {
  anonymousActor,
  authenticatedHumanActor,
  authenticatedPrincipal,
  authenticationEvidence,
  authoritativeTenant,
  credentialReference,
  dataPolicyContext,
  observedSource,
  sessionEvidence,
} from "@bloodtrail/security-audit-sdk-core";
import {
  createBoundedDeliveryRetry,
  createFetchHttpExchange,
  createHttpDeliveryHandoff,
  createNodeSecurityAuditSdk,
  nodeTimers,
} from "@bloodtrail/security-audit-sdk-node";

const DEFAULT_EVENT_KIND = "authentication.succeeded";
const DEFAULT_RETENTION_CLASS = "operational_short";
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 50;
const DEFAULT_MAX_DELAY_MS = 500;
const DEFAULT_TIMEOUT_MS = 5_000;
const SYNTHETIC_TIMESTAMP = "2026-12-17T12:00:00.000Z";
const SYNTHETIC_IDP = "https://idp.synthetic.invalid";

function syntheticTenant(tenantId) {
  return authoritativeTenant({
    scope: "tenant",
    actor_tenant_id: tenantId,
    effective_tenant_id: tenantId,
    resource_tenant_id: tenantId,
  });
}

function syntheticSource() {
  return observedSource({
    observed: {
      address: "192.0.2.10",
      port: 443,
    },
  });
}

function syntheticAuthSucceededEvidence() {
  return authenticationEvidence({
    method: "password_mfa",
    assurance_level: "aal2",
    mfa_state: "satisfied",
    credential_type: "session",
    authenticated_at: SYNTHETIC_TIMESTAMP,
    identity_provider: SYNTHETIC_IDP,
    delegated: false,
    impersonated: false,
  });
}

function syntheticAuthFailedEvidence() {
  return authenticationEvidence({
    method: "password_mfa",
    assurance_level: "aal1",
    mfa_state: "not_used",
    credential_type: "password",
    identity_provider: SYNTHETIC_IDP,
    delegated: false,
    impersonated: false,
  });
}

function syntheticHumanContext() {
  return {
    actor: authenticatedHumanActor({
      id: "synthetic-actor-1",
      displayName: "Synthetic User",
    }),
    principal: authenticatedPrincipal({
      type: "human_user",
      id: "synthetic-principal-1",
      issuer: SYNTHETIC_IDP,
    }),
    session: sessionEvidence({
      id: "synthetic-session-1",
      created_at: SYNTHETIC_TIMESTAMP,
      age_seconds: 10,
      assurance_level: "aal2",
    }),
    credential: credentialReference({
      type: "session",
      reference: "synthetic-cred-1",
      key_id: "synthetic-key-v1",
    }),
  };
}

async function emitSelectedEvent(sdk, eventKind, tenant, retentionClass) {
  const source = syntheticSource();
  const data = dataPolicyContext({ retention_class: retentionClass });
  if (eventKind === "authentication.failed") {
    const actor = anonymousActor("request_boundary");
    return sdk.runWithContext(
      { actor, tenant, data },
      () =>
        sdk.authenticationFailed({
          actor,
          authentication: syntheticAuthFailedEvidence(),
          source,
          request: { id: "req-synthetic-failed", method: "POST", route: "/v1/login" },
          event: { outcome_reason: { code: "credential_invalid" } },
        }),
    );
  }
  const human = syntheticHumanContext();
  const auth = syntheticAuthSucceededEvidence();
  if (eventKind === "session.created") {
    return sdk.runWithContext(
      { actor: human.actor, tenant, data },
      () =>
        sdk.sessionCreated({
          actor: human.actor,
          tenant,
          authenticated_principal: human.principal,
          authentication: auth,
          session: human.session,
          source,
        }),
    );
  }
  if (eventKind !== "authentication.succeeded") {
    throw new TypeError(`unsupported synthetic live PoC event kind: ${String(eventKind)}`);
  }
  return sdk.runWithContext(
    { actor: human.actor, tenant, data },
    () =>
      sdk.authenticationSucceeded({
        actor: human.actor,
        tenant,
        authenticated_principal: human.principal,
        authentication: auth,
        credential: human.credential,
        session: human.session,
        source,
      }),
  );
}

/**
 * Builds one synthetic live PoC authentication event with `@bloodtrail/security-audit-sdk-core`,
 * defaulting `data.retention_class` to `"operational_short"` (design D11).
 */
export async function buildSyntheticEvent(options) {
  const tenantId = options.tenant;
  const eventKind = options.eventKind ?? DEFAULT_EVENT_KIND;
  const retentionClass = options.retentionClass ?? DEFAULT_RETENTION_CLASS;

  const captured = [];
  const sdk = createNodeSecurityAuditSdk({
    contractVersion: "2.1.0",
    producer: { name: "synthetic-delivery-probe", version: "0.1.0" },
    environment: { name: "synthetic" },
    service: { name: "synthetic-business-app" },
    sink: {
      async emit(event) {
        captured.push(event);
        return { status: "accepted" };
      },
    },
  });

  try {
    const emitResult = await emitSelectedEvent(sdk, eventKind, syntheticTenant(tenantId), retentionClass);
    if (!emitResult.ok) {
      throw new Error(`failed to build synthetic event (${emitResult.error.code} at ${emitResult.error.path})`);
    }
    const event = captured[0];
    if (event === undefined) {
      throw new Error("SDK did not emit the synthetic event to the capturing sink");
    }
    return event;
  } finally {
    await sdk.shutdown();
  }
}

/**
 * Delivers one synthetic event to `endpoint` using the frozen Node binding
 * composition (`createHttpDeliveryHandoff` over `createFetchHttpExchange` with
 * `createBoundedDeliveryRetry`) and returns the delivery report and event.
 */
export async function deliverSyntheticEvent(options) {
  const parsed = new URL(options.endpoint);
  const event =
    options.event
    ?? (await buildSyntheticEvent({
      tenant: options.tenant,
      eventKind: options.eventKind ?? DEFAULT_EVENT_KIND,
      retentionClass: options.retentionClass ?? DEFAULT_RETENTION_CLASS,
    }));

  const exchange = createFetchHttpExchange({
    origin: parsed.origin,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    headers: { authorization: `ApiKey ${options.apiKey}` },
  });
  const handoff = createHttpDeliveryHandoff({
    path: parsed.pathname,
    exchange,
  });
  const retry = createBoundedDeliveryRetry({
    handoff,
    maxAttempts: options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
    baseDelayMs: options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS,
    maxDelayMs: options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS,
    jitterSource: options.jitterSource ?? Math.random,
    timers: nodeTimers,
    ...(options.onAttemptScheduled !== undefined
      ? { observability: { onAttemptScheduled: options.onAttemptScheduled } }
      : {}),
  });

  const result = await retry.deliver(event);
  return Object.freeze({ result, event });
}
