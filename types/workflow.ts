// types/workflow.ts
export type OutreachState =
  | "new"
  | "eligible"
  | "contacted"
  | "awaiting_reply"
  | "blocked"
  | "workflow2_routed"
  | "workflow3_routed"
  | "converted"
  | "closed";

export type WorkflowPhaseType = "trigger" | "compliance" | "sms" | "classification";
export type WorkflowEventFootprint = "system" | "conversation";
export type WorkflowEventActor = "system" | "customer" | "agent";

export interface RepairOrderCustomerDetails {
  name: string;
  email: string;
  phone: string;
  preferredContactType: string;
  optOut: boolean;
}

export interface RepairOrderVehicleDetails {
  year: string;
  make: string;
  model: string;
  vin: string;
  licensePlate: string;
  mileageIn: number;
  titleStatus: string;
  hasActiveServiceContract: boolean;
}

export interface RepairOrderMetadataDetails {
  createdAt: string;
  updatedAt: string;
}

export interface RepairOrderDetails {
  repairOrderId: string;
  workflowStatus: string;
  blockedReason: string;
  store: string;
  customer: RepairOrderCustomerDetails;
  vehicle: RepairOrderVehicleDetails;
  metadata: RepairOrderMetadataDetails;
}

export interface RepairOrderStatus {
  code: string;
  label: string;
  reason: string;
}

/** Job/operation snapshot on `opportunity.detected` — no PII, pay types as sent. */
export interface OpportunityDetectionJobOperation {
  payType: string | null;
  deleted: boolean;
}

export interface OpportunityDetectionJob {
  payType: string | null;
  deleted: boolean;
  operations: OpportunityDetectionJobOperation[];
}

export interface OpportunityDetectionInputs {
  acceptedPayTypes: string[];
  /** False when Tekion sent no jobs array. */
  jobsProvided: boolean;
  jobs: OpportunityDetectionJob[];
}

export interface WorkflowEventMeta {
  code?: string;
  passed?: boolean;
  kind?: string;
  fromState?: string;
  toState?: string;
  workflowLabel?: string;
  deliveryStatus?: string;
  intent?: string;
  /** Lead / compliance / opportunity outcome from motivos-api timeline serialization. */
  outcome?: string;
  decidedBy?: string;
  /** High-value escalation / valuation range text from the API. */
  rangeText?: string;
  /** Human-readable reason for `opportunity.detected` (and similar decisions). */
  reason?: string;
  /** Pay-type inputs for `opportunity.detected`. */
  inputs?: OpportunityDetectionInputs;
  repairOrderDetails?: RepairOrderDetails;
}

/**
 * Stepper state of one funnel phase, straight from motivos-api. Declared as a runtime
 * array so the union cannot drift from the values we actually style.
 * `blocked` is a ROUTINE compliance stop (slate, not red); `failed` is an internal
 * error and owns red alone.
 */
export const WORKFLOW_PHASE_STATES = [
  "pending",
  "in_progress",
  "completed",
  "blocked",
  "opted_out",
  "needs_review",
  "failed",
  "skipped",
  "merged",
] as const;

export type WorkflowPhaseState = (typeof WORKFLOW_PHASE_STATES)[number];

/**
 * Per-row outcome of one timeline event, straight from motivos-api. `flagged` is a
 * soft-stop advisory (tracked, never enforced) — distinct from both pass and fail.
 */
export const WORKFLOW_EVENT_STATES = [
  "completed",
  "failed",
  "blocked",
  "opted_out",
  "flagged",
  "needs_review",
] as const;

export type WorkflowEventState = (typeof WORKFLOW_EVENT_STATES)[number];

export interface WorkflowEvent {
  id: string;
  eventType: string;
  phase: WorkflowPhaseType;
  /** Drives the leading row icon + colour. Authoritative — never re-derive it. */
  state: WorkflowEventState;
  occurredAt: string;
  footprint: WorkflowEventFootprint;
  actor: WorkflowEventActor;
  viewed: boolean;
  title: string;
  detail: string;
  message: string | null;
  meta: WorkflowEventMeta | null;
}

export interface WorkflowPhase {
  phase: WorkflowPhaseType;
  label: string;
  /** Drives the stepper node + phase chip. Authoritative — never re-derive it. */
  state: WorkflowPhaseState;
  eventCount: number;
  reached: boolean;
  /**
   * Compliance phase only, and OMITTED (not `[]`) when nothing tripped. Soft stops are
   * advisory, so these never change `state` — render them as amber advisory chips.
   */
  softStopFlags?: string[];
  events: WorkflowEvent[];
}

export type WorkflowPhaseVisualStatus = "completed" | "failed" | "pending" | "skipped";

// ── Ajouts pour combler les types référencés mais non définis ──

export type WorkflowRunState = OutreachState;

export interface ConversationTurn {
  direction: "inbound" | "outbound";
  body: string;
  at: string;
  workflowName: string | null;
  deliveryStatus: string | null;
}

/** Trade-in valuation from motivos-api timeline (`buildValuation`). */
export interface WorkflowValuationSummary {
  low: number;
  high: number;
  rangeText: string;
  recallCount: number;
}

/** One KBB condition band. Keys of `conditions` are whatever KBB returned. */
export interface KbbConditionValue {
  rangeLow: number;
  rangeHigh: number;
  configuredValue: number;
}

/**
 * Raw KBB valuation response, recorded per repair order. Surfaced in the CSV export
 * only — nothing in the UI reads it.
 *
 * On `outcome: "error"` every pricing field below is ABSENT and `error` says why, so a
 * failed valuation is distinguishable from an RO that was simply never valued (`null`).
 */
export interface KbbData {
  outcome: "priced" | "error";
  /** Populated only when `outcome === "error"`. */
  error: string;
  /** ISO timestamp of the integration response. */
  at: string;
  vehicleId?: number;
  vehicleOptionIds?: number[];
  configurationValid?: boolean;
  mileage?: number;
  zipCode?: string;
  /** ISO date the valuation was requested for. */
  valuationDate?: string;
  /** Absent when KBB returns none. */
  typicalMileage?: number;
  low?: number;
  high?: number;
  rangeText?: string;
  conditions?: Record<string, KbbConditionValue>;
}

export type SnowflakeQueryLabel = "purchase" | "serviceHistory" | "demand";

export interface SnowflakeQueryRecord {
  label: SnowflakeQueryLabel;
  /** Bindings already substituted — contains commas AND newlines. */
  sql: string;
  rowCount: number;
}

/**
 * Raw Snowflake enrichment response, recorded per repair order. CSV export only.
 * `not_configured` means credentials were absent, so nothing was attempted.
 */
export interface SnowflakeData {
  outcome: "not_configured" | "matched" | "no_match" | "error";
  lastPurchaseDate: string | null;
  hasActiveServiceContract: boolean;
  /** Empty string when unknown. */
  marketClassCategory: string;
  /** Absent when unknown. */
  serviceYears?: number;
  loyal: boolean;
  highDemand: boolean;
  /** Empty string unless `outcome === "error"`. */
  error: string;
  /** ISO timestamp of the integration response. */
  at: string;
  /** 0-3 entries — a lookup that was skipped is ABSENT, not empty. */
  queries: SnowflakeQueryRecord[];
}

/**
 * What HS-2 read for the title. `branded` means a brand EXISTS — never which one:
 * Experian's product asserts the existence of a brand and does not name it. The
 * specific values only appear when a source actually named the brand.
 */
export const VEHICLE_TITLE_STATUSES = [
  "clean",
  "branded",
  "salvage",
  "flood",
  "fire",
  "major_accident",
  "unknown",
] as const;

export type VehicleTitleStatus = (typeof VEHICLE_TITLE_STATUSES)[number];

/**
 * What the lookup ESTABLISHED, kept distinct from the value itself.
 *
 * `vin_rejected` and `error` both leave `titleStatus: "unknown"`, which is exactly why
 * this exists: it is the only thing separating "we checked and it is fine" from "we
 * never found out". Neither is `clean`, and they are not each other.
 */
export const VEHICLE_HISTORY_OUTCOMES = [
  "not_configured",
  "branded",
  "clean",
  "vin_rejected",
  "error",
] as const;

export type VehicleHistoryOutcome = (typeof VEHICLE_HISTORY_OUTCOMES)[number];

/** Which client answered. A real answer and a mocked one are NOT equal. */
export const EXPERIAN_SOURCES = ["experian", "mock", "none"] as const;

export type ExperianSource = (typeof EXPERIAN_SOURCES)[number];

/**
 * Vehicle-history (Experian) lookup result. Surfaced in the CSV export only.
 * `null` on the run means the feed was never attempted.
 */
export interface ExperianData {
  outcome: VehicleHistoryOutcome;
  titleStatus: VehicleTitleStatus;
  source: ExperianSource;
  /** Vendor rejection message or failure reason; `""` when it answered. Free text. */
  detail: string;
  /** ISO timestamp of the integration response. */
  at: string;
}

export interface WorkflowRun {
  repairOrderId: string;
  customerName: string;
  /**
   * Absent on ROs the API has not scoped to a store — they surface only in the admin
   * all-stores view. Prefer `timeZone` over deriving anything from this.
   */
  rooftopId?: string;
  make?: string;
  model?: string;
  year?: string;
  /** IANA zone of the store. Render every `occurredAt` / `lastUpdatedAt` in THIS zone. */
  timeZone: string;
  state: WorkflowRunState;
  status: { code: string; label: string; reason: string };
  lastUpdatedAt: string;
  phases: WorkflowPhase[];
  events: WorkflowEvent[];
  conversation: ConversationTurn[] | null;
  /** Present when the API computed a trade-in value; null/absent if not valued. */
  valuation?: WorkflowValuationSummary | null;
  /** Store appraisal amount; null until the desk sets one. */
  storeAppraised?: number | null;
  /** Closed deal price; null until entered. */
  actualClosePrice?: number | null;
  /** Raw KBB response; `null` when the integration was never attempted. */
  kbbData: KbbData | null;
  /** Raw Snowflake response; `null` when the integration was never attempted. */
  snowflakeData: SnowflakeData | null;
  /** Vehicle-history lookup; `null` when the feed was never attempted. */
  experianData: ExperianData | null;
  /** Demo: staged data flow (free screen → preliminary → paid pull → deal). */
  dataStages?: import("@/lib/data-stages").DataStages;
}

export const PHASE_ORDER: readonly WorkflowPhaseType[] = [
  "trigger",
  "compliance",
  "sms",
  "classification",
] as const;

export const WORKFLOW_PHASE_META: readonly {
  phase: WorkflowPhaseType;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    phase: "trigger",
    label: "Trigger",
    shortLabel: "Trigger",
    description: "Repair order ingested from the DMS.",
  },
  {
    phase: "compliance",
    label: "Compliance",
    shortLabel: "Comply",
    description: "Hard-stop and eligibility gates.",
  },
  {
    phase: "sms",
    label: "SMS",
    shortLabel: "SMS",
    description: "First-contact outreach delivered.",
  },
  {
    phase: "classification",
    label: "Classification",
    shortLabel: "Classify",
    description: "Customer reply scored and routed.",
  },
] as const;

const TERMINAL_STATES: readonly OutreachState[] = ["converted", "closed", "blocked"];

function phaseHasFailureSignal(phase: WorkflowPhase): boolean {
  return phase.events.some((event) => {
    if (event.eventType === "hard_stop.suppression") return true;
    if (event.eventType === "outreach.opt_out") return true;
    if (event.meta?.passed === false) return true;
    return false;
  });
}

/**
 * LEGACY, canvas-only. Derives a coarse 4-value status from event signals.
 *
 * The audit log no longer uses this: phases carry an authoritative `state` from
 * motivos-api, rendered via `lib/timeline-state.ts`. This remains solely because
 * `lib/map-run-to-flow-status.ts` (the workflow-canvas node mapper) is built on it.
 * Migrating that mapper onto `phase.state` — and deleting this — is a follow-up.
 *
 * Do NOT call this for new UI. Read `phase.state`.
 */
export function getPhaseVisualStatus(
  phase: WorkflowPhase,
  run: Pick<WorkflowRun, "state" | "phases" | "status">,
): WorkflowPhaseVisualStatus {
  if (!phase.reached) {
    const isTerminal = TERMINAL_STATES.includes(run.state);
    const isNextUnreached = !isTerminal && run.phases.find((p) => !p.reached)?.phase === phase.phase;
    return isNextUnreached ? "pending" : "skipped";
  }
  if (phaseHasFailureSignal(phase)) return "failed";
  // Terminal closed outcomes (explicit decline OR nurture timeout) both serialize as
  // status.code "declined" — never paint classification as a green success.
  if (phase.phase === "classification" && run.status.code === "declined") {
    return "failed";
  }
  return "completed";
}

export function getPhaseStartedAt(phase: WorkflowPhase): string | null {
  return phase.events[0]?.occurredAt ?? null;
}

/** How many phases have been reached, for the progress dots. */
export function getPhaseProgress(run: Pick<WorkflowRun, "phases">): {
  reached: number;
  total: number;
} {
  return {
    reached: run.phases.filter((p) => p.reached).length,
    total: run.phases.length,
  };
}

export interface RepairOrderListResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  items: WorkflowRun[];
}