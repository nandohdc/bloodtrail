// Prometheus text exposition (0.0.4) for the collector's bounded counters
// (design D9). Every counter maps 1:1 from `IngressMetrics` with zero labels
// so no payload field, API key, sender identity, or tenant can ever appear.

import type { IngressMetrics } from "@bloodtrail/security-audit-collector";

export const PROMETHEUS_CONTENT_TYPE = "text/plain; version=0.0.4; charset=utf-8";

interface CounterDescriptor {
  readonly key: keyof IngressMetrics;
  readonly name: string;
  readonly help: string;
}

const COUNTER_DESCRIPTORS: ReadonlyArray<CounterDescriptor> = Object.freeze([
  {
    key: "accepted",
    name: "bloodtrail_collector_accepted_total",
    help: "Total events admitted without storage.",
  },
  {
    key: "persisted",
    name: "bloodtrail_collector_persisted_total",
    help: "Total events durably persisted to storage.",
  },
  {
    key: "deduplicated",
    name: "bloodtrail_collector_deduplicated_total",
    help: "Total duplicate events acknowledged.",
  },
  {
    key: "rejectedAuthentication",
    name: "bloodtrail_collector_rejected_authentication_total",
    help: "Total submissions rejected at authentication.",
  },
  {
    key: "rejectedDeduplicationCapacity",
    name: "bloodtrail_collector_rejected_deduplication_capacity_total",
    help: "Total submissions rejected due to deduplication capacity.",
  },
  {
    key: "rejectedDuplicateConflict",
    name: "bloodtrail_collector_rejected_duplicate_conflict_total",
    help: "Total submissions rejected due to in-memory duplicate conflict.",
  },
  {
    key: "rejectedSize",
    name: "bloodtrail_collector_rejected_size_total",
    help: "Total submissions rejected for exceeding size bounds.",
  },
  {
    key: "rejectedParse",
    name: "bloodtrail_collector_rejected_parse_total",
    help: "Total submissions rejected as malformed JSON or UTF-8.",
  },
  {
    key: "rejectedSchema",
    name: "bloodtrail_collector_rejected_schema_total",
    help: "Total submissions rejected by structural schema validation.",
  },
  {
    key: "rejectedVersion",
    name: "bloodtrail_collector_rejected_version_total",
    help: "Total submissions rejected for an unsupported schema version.",
  },
  {
    key: "rejectedRetentionDeclined",
    name: "bloodtrail_collector_rejected_retention_declined_total",
    help: "Total submissions rejected because their retention class is not stored.",
  },
  {
    key: "rejectedStorageScope",
    name: "bloodtrail_collector_rejected_storage_scope_total",
    help: "Total submissions rejected for an unresolvable tenant scope.",
  },
  {
    key: "rejectedStorageConflict",
    name: "bloodtrail_collector_rejected_storage_conflict_total",
    help: "Total submissions rejected for a stored event identity conflict.",
  },
  {
    key: "rejectedStorageWrite",
    name: "bloodtrail_collector_rejected_storage_write_total",
    help: "Total submissions rejected due to a failed storage write.",
  },
  {
    key: "rejectedStorageIndeterminate",
    name: "bloodtrail_collector_rejected_storage_indeterminate_total",
    help: "Total submissions rejected due to an indeterminate storage write.",
  },
]);

function safeCounterValue(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) return 0;
  return value;
}

export function formatPrometheusMetrics(metrics: Readonly<IngressMetrics>): string {
  const lines: string[] = [];
  for (const descriptor of COUNTER_DESCRIPTORS) {
    lines.push(`# HELP ${descriptor.name} ${descriptor.help}`);
    lines.push(`# TYPE ${descriptor.name} counter`);
    lines.push(`${descriptor.name} ${safeCounterValue(metrics[descriptor.key])}`);
  }
  return `${lines.join("\n")}\n`;
}
