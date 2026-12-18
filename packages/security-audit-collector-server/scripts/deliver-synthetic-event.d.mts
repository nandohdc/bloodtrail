import type { SecurityAuditEvent } from "@bloodtrail/security-audit-sdk-core";
import type { DeliveryRetryJitterSource, DeliveryRetryResult } from "@bloodtrail/security-audit-sdk-node";

export type SyntheticLivePocEventKind =
  | "authentication.succeeded"
  | "authentication.failed"
  | "session.created";

export type SyntheticRetentionClass =
  | "operational_short"
  | "security_standard"
  | "security_elevated";

export interface BuildSyntheticEventOptions {
  readonly tenant: string;
  readonly eventKind?: SyntheticLivePocEventKind;
  readonly retentionClass?: SyntheticRetentionClass;
}

export interface DeliverSyntheticEventOptions {
  readonly endpoint: string;
  readonly apiKey: string;
  readonly tenant: string;
  readonly eventKind?: SyntheticLivePocEventKind;
  readonly retentionClass?: SyntheticRetentionClass;
  readonly event?: Readonly<SecurityAuditEvent>;
  readonly maxAttempts?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly timeoutMs?: number;
  readonly jitterSource?: DeliveryRetryJitterSource;
  readonly onAttemptScheduled?: (nextAttempt: number, delayMs: number) => void;
}

export interface DeliverSyntheticEventReport {
  readonly result: DeliveryRetryResult;
  readonly event: Readonly<SecurityAuditEvent>;
}

export function buildSyntheticEvent(
  options: BuildSyntheticEventOptions,
): Promise<Readonly<SecurityAuditEvent>>;

export function deliverSyntheticEvent(
  options: DeliverSyntheticEventOptions,
): Promise<DeliverSyntheticEventReport>;
