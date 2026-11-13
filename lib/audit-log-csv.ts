import { api } from "@/lib/api";
import {
  PHASE_ORDER,
  type ConversationTurn,
  type ExperianData,
  type ExperianSource,
  type KbbData,
  type RepairOrderDetails,
  type RepairOrderListResponse,
  type WorkflowEvent,
  type SnowflakeData,
  type WorkflowEventActor,
  type VehicleHistoryOutcome,
  type VehicleTitleStatus,
  type WorkflowPhaseType,
  type WorkflowRun,
  EXPERIAN_SOURCES,
  VEHICLE_HISTORY_OUTCOMES,
  VEHICLE_TITLE_STATUSES,
} from "@/types/workflow";
import {
  DEFAULT_QUIET_TIME_ZONE,
  formatStoreLocalDateTimeWithOffset,
} from "@/lib/outreach-config";

/** Anything that can occupy a single CSV cell before it is stringified. */
type CsvValue = string | number | boolean | null | undefined;

function escapeCsvCell(value: string): string {
  if (value.includes('"') || value.includes(",") || value.includes("\n") || value.includes("\r")) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  return escapeCsvCell(String(value));
}

function collectEvents(run: WorkflowRun): WorkflowEvent[] {
  if (run.events.length > 0) return run.events;
  return run.phases.flatMap((phase) => phase.events);
}

function findRepairOrderDetails(run: WorkflowRun): RepairOrderDetails | null {
  for (const event of collectEvents(run)) {
    if (event.meta?.repairOrderDetails) {
      return event.meta.repairOrderDetails;
    }
  }
  return null;
}

interface CsvEventFields {
  id: string;
  occurredAt: string;
  phase: WorkflowPhaseType | "";
  actor: WorkflowEventActor | "";
  eventType: string;
  title: string;
  detail: string;
  message: string | null;
  deliveryStatus: string | null;
  workflowLabel: string | null;
}

interface CsvMessageFields {
  at: string;
  direction: "inbound" | "outbound" | "";
  body: string;
  deliveryStatus: string | null;
  workflowName: string | null;
}

const EVENT_FIELD_KEYS = [
  "id",
  "occurred_at",
  "phase",
  "actor",
  "type",
  "title",
  "detail",
  "message",
  "delivery_status",
  "workflow_label",
] as const;

const MESSAGE_FIELD_KEYS = [
  "at",
  "direction",
  "body",
  "delivery_status",
  "workflow_name",
] as const;

const BASE_CSV_HEADERS = [
  "repair_order_id",
  "rooftop_id",
  "customer_name",
  "customer_email",
  "customer_phone",
  "preferred_contact_type",
  "opt_out",
  "year",
  "make",
  "model",
  "vin",
  "license_plate",
  "mileage_in",
  "title_status",
  "has_active_service_contract",
  "store",
  "workflow_status",
  "blocked_reason",
  "state",
  "status_code",
  "status_label",
  "status_reason",
  "last_updated_at",
  "created_at",
  "updated_at",
  "valuation_low",
  "valuation_high",
  "valuation_range",
  "recall_count",
  // `*_state` (not the old `*_status`): these now carry the API's 9-value phase state
  // rather than a locally derived 4-value approximation.
  "trigger_reached",
  "trigger_state",
  "trigger_event_count",
  "compliance_reached",
  "compliance_state",
  "compliance_event_count",
  "sms_reached",
  "sms_state",
  "sms_event_count",
  "classification_reached",
  "classification_state",
  "classification_event_count",
  "event_count",
  "message_count",
] as const;

function eventToCsvFields(event: WorkflowEvent): CsvEventFields {
  return {
    id: event.id,
    occurredAt: event.occurredAt,
    phase: event.phase,
    actor: event.actor,
    eventType: event.eventType,
    title: event.title,
    detail: event.detail,
    message: event.message ?? null,
    deliveryStatus: event.meta?.deliveryStatus ?? null,
    workflowLabel: event.meta?.workflowLabel ?? null,
  };
}

function conversationTurnToCsvFields(turn: ConversationTurn): CsvEventFields {
  return {
    id: "",
    occurredAt: turn.at,
    phase: "sms",
    actor: turn.direction === "outbound" ? "system" : "customer",
    eventType: `conversation.${turn.direction}`,
    title: "",
    detail: "",
    message: turn.body ?? null,
    deliveryStatus: turn.deliveryStatus ?? null,
    workflowLabel: turn.workflowName ?? null,
  };
}

function smsEventTypeForDirection(
  direction: ConversationTurn["direction"],
): string {
  return direction === "outbound" ? "sms.sent" : "sms.received";
}

function orphanConversationTurns(
  events: readonly WorkflowEvent[],
  turns: readonly ConversationTurn[] | null,
): ConversationTurn[] {
  if (!turns || turns.length === 0) return [];

  const usedEventIds = new Set<string>();

  return turns.filter((turn) => {
    const expectedType = smsEventTypeForDirection(turn.direction);
    const match = events.find(
      (event) =>
        !usedEventIds.has(event.id) &&
        event.eventType === expectedType &&
        event.message === turn.body,
    );

    if (match) {
      usedEventIds.add(match.id);
      return false;
    }

    return true;
  });
}

/** Timeline events plus orphan conversation turns (not already mirrored by sms.* events). */
function collectCsvEventFields(run: WorkflowRun): CsvEventFields[] {
  const events = collectEvents(run);
  const fields = events.map(eventToCsvFields);
  for (const turn of orphanConversationTurns(events, run.conversation)) {
    fields.push(conversationTurnToCsvFields(turn));
  }
  return fields;
}

/**
 * SMS bodies as first-class columns. Prefer `conversation` when present;
 * otherwise derive from events that carry a message.
 */
function collectCsvMessageFields(run: WorkflowRun): CsvMessageFields[] {
  if (run.conversation && run.conversation.length > 0) {
    return run.conversation.map((turn) => ({
      at: turn.at,
      direction: turn.direction,
      body: turn.body ?? "",
      deliveryStatus: turn.deliveryStatus ?? null,
      workflowName: turn.workflowName ?? null,
    }));
  }

  return collectCsvEventFields(run)
    .filter(
      (event) =>
        typeof event.message === "string" && event.message.length > 0,
    )
    .map((event) => {
      let direction: CsvMessageFields["direction"] = "";
      if (
        event.eventType === "sms.sent" ||
        event.eventType === "conversation.outbound"
      ) {
        direction = "outbound";
      } else if (
        event.eventType === "sms.received" ||
        event.eventType === "conversation.inbound"
      ) {
        direction = "inbound";
      }

      return {
        at: event.occurredAt,
        direction,
        body: event.message ?? "",
        deliveryStatus: event.deliveryStatus,
        workflowName: event.workflowLabel,
      };
    });
}

function eventSlotHeaders(index: number): string[] {
  const n = index + 1;
  return EVENT_FIELD_KEYS.map((key) => `event_${n}_${key}`);
}

function messageSlotHeaders(index: number): string[] {
  const n = index + 1;
  return MESSAGE_FIELD_KEYS.map((key) => `message_${n}_${key}`);
}

function buildCsvHeaders(maxEvents: number, maxMessages: number): string[] {
  const headers: string[] = [...BASE_CSV_HEADERS];
  for (let i = 0; i < maxEvents; i++) {
    headers.push(...eventSlotHeaders(i));
  }
  for (let i = 0; i < maxMessages; i++) {
    headers.push(...messageSlotHeaders(i));
  }
  headers.push(...INTEGRATION_CSV_HEADERS);
  return headers;
}

function eventSlotValues(
  event: CsvEventFields | undefined,
): CsvValue[] {
  if (!event) {
    return EVENT_FIELD_KEYS.map(() => null);
  }
  return [
    event.id,
    event.occurredAt,
    event.phase,
    event.actor,
    event.eventType,
    event.title,
    event.detail,
    event.message,
    event.deliveryStatus,
    event.workflowLabel,
  ];
}

function messageSlotValues(
  message: CsvMessageFields | undefined,
): CsvValue[] {
  if (!message) {
    return MESSAGE_FIELD_KEYS.map(() => null);
  }
  return [
    message.at,
    message.direction,
    message.body,
    message.deliveryStatus,
    message.workflowName,
  ];
}

function runIdentityValues(
  run: WorkflowRun,
  details: RepairOrderDetails | null,
): CsvValue[] {
  const phaseColumns = PHASE_ORDER.flatMap((phaseType) => {
    const phase = run.phases.find((p) => p.phase === phaseType);
    if (!phase) {
      return [null, null, null] as const;
    }
    // The API's own phase state — richer and more accurate than the coarse 4-value
    // status this used to derive, and it now matches what the UI shows.
    return [phase.reached, phase.state, phase.eventCount] as const;
  });

  return [
    run.repairOrderId,
    run.rooftopId,
    run.customerName,
    details?.customer.email,
    details?.customer.phone,
    details?.customer.preferredContactType,
    details?.customer.optOut,
    run.year ?? details?.vehicle.year,
    run.make ?? details?.vehicle.make,
    run.model ?? details?.vehicle.model,
    details?.vehicle.vin,
    details?.vehicle.licensePlate,
    details?.vehicle.mileageIn,
    details?.vehicle.titleStatus,
    details?.vehicle.hasActiveServiceContract,
    details?.store,
    details?.workflowStatus,
    details?.blockedReason,
    run.state,
    run.status.code,
    run.status.label,
    run.status.reason,
    run.lastUpdatedAt,
    details?.metadata.createdAt,
    details?.metadata.updatedAt,
    run.valuation?.low,
    run.valuation?.high,
    run.valuation?.rangeText,
    run.valuation?.recallCount,
    ...phaseColumns,
  ];
}

/**
 * Integration payloads are appended at the very END of each row, after the dynamic
 * event/message slots, so every existing column keeps its index for downstream
 * importers. Absent integrations export as an empty cell — never "null".
 */
const INTEGRATION_CSV_HEADERS = [
  "kbbData",
  "snowflakeData",
  "snowflakeQuery",
  // Raw payload, alongside the other integrations. The mapped `title_check_*` columns
  // below stay: JSON preserves the distinctions for a machine, but a human scanning a
  // spreadsheet still needs "Branded (type not specified)" spelled out rather than
  // `"titleStatus":"branded"` buried in a blob.
  "experianData",
  // NOTE: `title_check_*`, not `title_status` — that name is already taken by the
  // vehicle's own `vehicle.titleStatus` column above, which carries no provenance.
  // These five are the verified lookup and must stay distinguishable from it.
  "title_check_status",
  "title_check_outcome",
  "title_check_source",
  "title_check_detail",
  "title_checked_at",
] as const;


/**
 * Vehicle-history (Experian) columns.
 *
 * Three distinctions the export exists to preserve — do not collapse them:
 *
 *  1. `branded` is NEVER rendered as "Salvage". Experian asserts that a brand EXISTS
 *     and never says which one. Naming a specific brand puts a claim nobody made in
 *     front of an operator who may repeat it to a customer or an appraiser.
 *  2. `vin_rejected` and `error` are neither `clean` nor each other. Both leave
 *     `titleStatus: "unknown"`, so `outcome` is the only thing separating "checked and
 *     fine" from "never found out".
 *  3. A `mock` source is stated loudly. Dev and UAT answer from a mock, and a mocked
 *     "clean" must not read like a real one in a spreadsheet someone decides from.
 *
 * A `null` `experianData` means NOT CHECKED — never a passing title check.
 */
const TITLE_STATUS_LABEL: Record<VehicleTitleStatus, string> = {
  clean: "Clean",
  // Deliberately not "Salvage" — see (1) above.
  branded: "Branded (type not specified)",
  salvage: "Salvage",
  flood: "Flood",
  fire: "Fire",
  major_accident: "Major accident",
  unknown: "Not verified",
};

const TITLE_CHECK_LABEL: Record<VehicleHistoryOutcome, string> = {
  clean: "Checked — clean",
  branded: "Checked — branded",
  vin_rejected: "VIN rejected",
  error: "Lookup failed",
  // Credentials absent: nothing was attempted, same meaning as a null payload.
  not_configured: "Not checked",
};

const TITLE_SOURCE_LABEL: Record<ExperianSource, string> = {
  experian: "Experian",
  mock: "MOCK — not a real title record",
  // The refusing production client — nothing was attempted, so claim nothing.
  none: "",
};

const TITLE_STATUS_VALUES: readonly string[] = VEHICLE_TITLE_STATUSES;
const TITLE_OUTCOME_VALUES: readonly string[] = VEHICLE_HISTORY_OUTCOMES;
const TITLE_SOURCE_VALUES: readonly string[] = EXPERIAN_SOURCES;

/** Unknown wire values are surfaced verbatim rather than guessed into a known label. */
function titleStatusCell(experianData: ExperianData | null | undefined): string {
  if (!experianData) {
    return "";
  }
  const value: string = experianData.titleStatus;
  return TITLE_STATUS_VALUES.includes(value)
    ? TITLE_STATUS_LABEL[experianData.titleStatus]
    : value;
}

function titleCheckCell(experianData: ExperianData | null | undefined): string {
  if (!experianData) {
    return "Not checked";
  }
  const value: string = experianData.outcome;
  return TITLE_OUTCOME_VALUES.includes(value)
    ? TITLE_CHECK_LABEL[experianData.outcome]
    : value;
}

function titleSourceCell(experianData: ExperianData | null | undefined): string {
  if (!experianData) {
    return "";
  }
  const value: string = experianData.source;
  return TITLE_SOURCE_VALUES.includes(value)
    ? TITLE_SOURCE_LABEL[experianData.source]
    : value;
}

/** Rendered in the STORE's zone (with offset), not the browser's. */
function titleCheckedAtCell(run: WorkflowRun): string {
  const at = run.experianData?.at;
  if (at === undefined || at.length === 0) {
    return "";
  }
  return formatStoreLocalDateTimeWithOffset(
    at,
    run.timeZone || DEFAULT_QUIET_TIME_ZONE,
  );
}

function integrationValues(run: WorkflowRun): CsvValue[] {
  return [
    kbbDataCell(run.kbbData),
    snowflakeDataCell(run.snowflakeData),
    snowflakeQueryCell(run.snowflakeData),
    experianDataCell(run.experianData),
    titleStatusCell(run.experianData),
    titleCheckCell(run.experianData),
    titleSourceCell(run.experianData),
    run.experianData?.detail ?? "",
    titleCheckedAtCell(run),
  ];
}

function kbbDataCell(kbbData: KbbData | null | undefined): string {
  return kbbData ? JSON.stringify(kbbData) : "";
}

/** Raw vehicle-history payload. Empty — never "null" — when never attempted. */
function experianDataCell(
  experianData: ExperianData | null | undefined,
): string {
  return experianData ? JSON.stringify(experianData) : "";
}

/** `queries` is dropped here so the SQL is not duplicated across two columns. */
function snowflakeDataCell(
  snowflakeData: SnowflakeData | null | undefined,
): string {
  if (!snowflakeData) {
    return "";
  }

  return JSON.stringify(snowflakeData, (key: string, value: unknown) =>
    key === "queries" ? undefined : value,
  );
}

function snowflakeQueryCell(
  snowflakeData: SnowflakeData | null | undefined,
): string {
  const queries = snowflakeData?.queries;
  if (!queries || queries.length === 0) {
    return "";
  }

  return queries
    .map((query) => `${query.label} (${String(query.rowCount)} rows): ${query.sql}`)
    .join("\n\n");
}

function workflowRunToCsvRow(
  run: WorkflowRun,
  maxEvents: number,
  maxMessages: number,
): string {
  const details = findRepairOrderDetails(run);
  const events = collectCsvEventFields(run);
  const messages = collectCsvMessageFields(run);

  const values: CsvValue[] = [
    ...runIdentityValues(run, details),
    events.length,
    messages.length,
  ];

  for (let i = 0; i < maxEvents; i++) {
    values.push(...eventSlotValues(events[i]));
  }
  for (let i = 0; i < maxMessages; i++) {
    values.push(...messageSlotValues(messages[i]));
  }
  values.push(...integrationValues(run));

  return values.map((value) => cell(value)).join(",");
}

export function buildAuditLogCsv(runs: readonly WorkflowRun[]): string {
  let maxEvents = 0;
  let maxMessages = 0;

  for (const run of runs) {
    maxEvents = Math.max(maxEvents, collectCsvEventFields(run).length);
    maxMessages = Math.max(maxMessages, collectCsvMessageFields(run).length);
  }

  const headers = buildCsvHeaders(maxEvents, maxMessages);
  const lines = [headers.join(",")];

  for (const run of runs) {
    lines.push(workflowRunToCsvRow(run, maxEvents, maxMessages));
  }

  return `${lines.join("\n")}\n`;
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function auditLogExportFilename(rooftopId: string, date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10);
  return `motiv-os-audit-log-${rooftopId}-${stamp}.csv`;
}

export function auditLogSingleExportFilename(
  run: Pick<WorkflowRun, "repairOrderId" | "rooftopId">,
  date = new Date(),
): string {
  const stamp = date.toISOString().slice(0, 10);
  // Some ROs come back without a rooftop (admin all-stores view) — skip the segment
  // rather than writing "undefined" into the filename.
  const scope = run.rooftopId === undefined ? "" : `${run.rooftopId}-`;
  return `motiv-os-audit-log-${scope}${run.repairOrderId}-${stamp}.csv`;
}

export function exportRepairOrderCsv(run: WorkflowRun): void {
  downloadCsv(auditLogSingleExportFilename(run), buildAuditLogCsv([run]));
}

/** Fetch every page for a rooftop without mutating the audit-log table store. */
export async function fetchAllRepairOrders(
  rooftopId: string,
): Promise<WorkflowRun[]> {
  const firstQs = new URLSearchParams({
    rooftopId,
    page: "1",
  });
  const first = await api.get<RepairOrderListResponse>(
    `/outreach/repair-orders?${firstQs}`,
    { cache: "no-store" },
  );

  const items = [...first.items];
  const totalPages = Math.max(1, first.totalPages);

  for (let page = 2; page <= totalPages; page++) {
    const qs = new URLSearchParams({
      rooftopId,
      page: String(page),
    });
    const data = await api.get<RepairOrderListResponse>(
      `/outreach/repair-orders?${qs}`,
      { cache: "no-store" },
    );
    items.push(...data.items);
  }

  return items;
}
