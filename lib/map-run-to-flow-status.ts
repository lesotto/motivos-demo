import {
  FLOW_EDGES,
  FLOW_NODES,
  type FlowNodeId,
} from "@/components/configuration/workflow-flow-data";
import { HARD_STOP_OPTIONS } from "@/lib/hard-stops";
import {
  isOpportunityDetectedEvent,
  resolveOpportunityDetectedNode,
} from "@/lib/opportunity-detected";
import { SOFT_STOP_OPTIONS } from "@/lib/soft-stops";
import {
  getPhaseVisualStatus,
  type WorkflowEvent,
  type WorkflowPhase,
  type WorkflowPhaseType,
  type WorkflowPhaseVisualStatus,
  type WorkflowRun,
} from "@/types/workflow";

/**
 * Per-node run status for the audit-log workflow viewer.
 * `flagged` = soft-stop advisory (track-only, not a hard block).
 */
export type FlowNodeRunStatus = WorkflowPhaseVisualStatus | "flagged";

/** Decline-path nodes — reached outcomes, shown as completed (teal), never failed.
 * After first-contact / valuation no → firstNo; after follow-up (Yes-2) no → declined.
 * Hot lead is the only terminal lead node on the canvas (no nurture lead).
 */
type DeclineNodeId = "firstNo" | "declined";

type LeadOutcome = "hot" | "nurture" | "not_interested";

const ALL_FLOW_NODE_IDS = Object.keys(FLOW_NODES) as FlowNodeId[];

/**
 * Level 1 — coarse phase → happy-path / main-line nodes.
 * Compliance / classification are special-cased.
 */
export const PHASE_TO_MAIN_NODES: Readonly<
  Record<
    Exclude<WorkflowPhaseType, "compliance" | "classification">,
    readonly FlowNodeId[]
  >
> = {
  trigger: ["trigger", "scope", "priorOutreach"],
  sms: ["firstContact"],
};

/**
 * Level 2 — motivos-api `eventType` / `meta.code` → canvas node.
 * Decline / opt-out outcomes are path-aware (see resolvePathAwareDeclineNode).
 */
export const EVENT_CODE_TO_NODE: Readonly<Record<string, FlowNodeId>> = {
  "repair_order.received": "trigger",
  "repair_order.ingested": "trigger",
  "opportunity.detected": "scope",

  "hard_stop.suppression": "hardStops",
  "soft_stop.flagged": "softStops",
  "soft_stop.flag": "softStops",

  "high_value.escalation": "escalation",

  "sms.sent": "firstContact",
  "outreach.window_opened": "evaluation",

  "outreach.lead_created": "hotLead",
};

const STATUS_RANK: Record<FlowNodeRunStatus, number> = {
  skipped: 0,
  pending: 1,
  completed: 2,
  flagged: 3,
  failed: 4,
};

function isSoftStopEvent(event: WorkflowEvent): boolean {
  if (
    event.eventType === "soft_stop.flagged" ||
    event.eventType === "soft_stop.flag"
  ) {
    return true;
  }
  if (event.meta?.kind === "soft") return true;
  if (event.meta?.code?.startsWith("SS-") === true) return true;
  return false;
}

/** Soft stops are track-only — never treat as hard failures. */
function isSoftFlagEvent(event: WorkflowEvent): boolean {
  if (
    event.eventType === "soft_stop.flagged" ||
    event.eventType === "soft_stop.flag"
  ) {
    return true;
  }
  if (!isSoftStopEvent(event)) return false;
  return event.meta?.passed === false;
}

function isHardFailureEvent(event: WorkflowEvent): boolean {
  if (isOpportunityDetectedEvent(event)) return false;
  if (event.eventType === "hard_stop.suppression") return true;
  if (event.meta?.outcome === "blocked") return true;
  if (isSoftStopEvent(event)) return false;
  if (event.meta?.kind === "hard" && event.meta?.passed === false) return true;
  if (
    event.meta?.code?.startsWith("HS-") === true &&
    event.meta?.passed === false
  ) {
    return true;
  }
  if (event.meta?.passed === false) return true;
  return false;
}

function resolveEventStatus(
  event: WorkflowEvent,
  nodeId: FlowNodeId,
): FlowNodeRunStatus {
  if (nodeId === "softStops" && isSoftFlagEvent(event)) {
    return "flagged";
  }
  // Decline path outcomes are always "reached" (teal), never failed red
  if (nodeId === "firstNo" || nodeId === "declined") {
    return "completed";
  }
  if (event.eventType === "high_value.escalation") {
    return "failed";
  }
  // Opportunity detection is a named ingest decision — never a hard-stop failure.
  // A confirmed "not_opportunity" reads as reached (teal); could_not_decide or
  // any other unrecognized outcome is flagged (dashed amber) rather than assumed negative.
  if (isOpportunityDetectedEvent(event)) {
    if (nodeId === "outOfScope" && event.meta?.outcome !== "not_opportunity") {
      return "flagged";
    }
    return "completed";
  }
  if (isHardFailureEvent(event)) {
    return "failed";
  }
  if (nodeId === "softStops" && isSoftStopEvent(event)) {
    return "completed";
  }
  return "completed";
}

function resolveFromTitleAndDetail(event: WorkflowEvent): FlowNodeId | null {
  const blob = `${event.title} ${event.detail}`.toLowerCase();

  if (blob.includes("hot lead")) return "hotLead";
  if (blob.includes("hard stop")) return "hardStops";
  if (blob.includes("soft stop")) return "softStops";
  // Opt-out / decline titles are handled path-aware in applyTerminalLeadOutcomes
  if (blob.includes("opted out") || blob.includes("opt-out")) return null;
  if (blob.includes("not interested") || blob.includes("declined")) return null;
  if (blob.includes("escalation") || blob.includes("needs review")) {
    return "escalation";
  }
  // Nurture is not a canvas terminal — only hot lead is shown as a lead outcome.
  if (blob.includes("nurture")) return "evaluation";
  if (blob.includes("follow-up") || blob.includes("follow up")) {
    return "evaluation";
  }
  if (blob.includes("first contact")) return "firstContact";
  if (blob.includes("valuation sms") || blob.includes("valuation text")) {
    return "valuation";
  }
  if (blob.includes("out of scope") || blob.includes("not an opportunity")) {
    return "outOfScope";
  }
  if (blob.includes("opportunity detection") || blob.includes("outreach opportunity")) {
    return "scope";
  }

  return null;
}

function resolveLeadOutcomeNode(event: WorkflowEvent): FlowNodeId | null {
  if (event.eventType !== "outreach.lead_created") return null;

  const outcome = event.meta?.outcome?.toLowerCase();
  if (outcome === "hot") return "hotLead";
  if (outcome === "nurture") return "evaluation";
  if (outcome === "not_interested") return null; // path-aware decline

  return resolveFromTitleAndDetail(event);
}

function resolveComplianceCheckNode(event: WorkflowEvent): FlowNodeId | null {
  if (event.eventType !== "compliance.evaluated") return null;

  if (event.meta?.kind === "hard") return "hardStops";
  if (event.meta?.kind === "soft") return "softStops";

  const code = event.meta?.code ?? "";
  if (code.startsWith("HS-")) return "hardStops";
  if (code.startsWith("SS-")) return "softStops";

  return null;
}

/** WF1 → firstContact, WF2 → valuation, WF3 Follow-up → evaluation (post-valuation). */
function resolveSmsOrWorkflowNode(event: WorkflowEvent): FlowNodeId | null {
  const label = event.meta?.workflowLabel?.toLowerCase() ?? "";
  const title = event.title.toLowerCase();

  if (
    event.eventType !== "sms.sent" &&
    event.eventType !== "workflow.invoked"
  ) {
    return null;
  }

  if (label.includes("follow-up") || title.includes("follow-up")) {
    return "evaluation";
  }
  if (label.includes("valuation") || title.includes("valuation sms")) {
    return "valuation";
  }
  if (label.includes("first contact") || title.includes("first contact")) {
    return "firstContact";
  }

  return null;
}

/**
 * State changes that imply a node — do NOT map bare `closed` → declined.
 */
function resolveStateChangeNode(event: WorkflowEvent): FlowNodeId | null {
  if (event.eventType !== "outreach.state_changed") return null;

  const to = event.meta?.toState;
  if (to === "converted") return "hotLead";
  if (to === "blocked") return "hardStops";
  if (to === "workflow2_routed") return "valuation";
  if (to === "workflow3_routed") return "evaluation";
  if (to === "contacted" || to === "awaiting_reply") return "firstContact";

  return null;
}

function resolveFromMetaCode(event: WorkflowEvent): FlowNodeId | null {
  const code = event.meta?.code;
  if (typeof code !== "string" || code.length === 0) return null;
  if (code.startsWith("HS-")) return "hardStops";
  if (code.startsWith("SS-")) return "softStops";
  return EVENT_CODE_TO_NODE[code] ?? null;
}

function resolveStopFromEventType(event: WorkflowEvent): FlowNodeId | null {
  if (
    event.eventType.startsWith("hard_stop") ||
    event.eventType.includes("hard_stop")
  ) {
    return "hardStops";
  }
  if (
    event.eventType.startsWith("soft_stop") ||
    event.eventType.includes("soft_stop")
  ) {
    return "softStops";
  }
  return null;
}

function resolveEventNodeId(event: WorkflowEvent): FlowNodeId | null {
  // Opt-out is handled in applyTerminalLeadOutcomes (path-aware firstNo / declined)
  if (event.eventType === "outreach.opt_out") return null;

  const fromOpportunity = resolveOpportunityDetectedNode(event);
  if (fromOpportunity !== null) return fromOpportunity;

  const fromLead = resolveLeadOutcomeNode(event);
  if (fromLead !== null) return fromLead;

  const fromCompliance = resolveComplianceCheckNode(event);
  if (fromCompliance !== null) return fromCompliance;

  const fromState = resolveStateChangeNode(event);
  if (fromState !== null) return fromState;

  const fromSms = resolveSmsOrWorkflowNode(event);
  if (fromSms !== null) return fromSms;

  const fromType = EVENT_CODE_TO_NODE[event.eventType];
  if (fromType !== undefined) return fromType;

  const fromMeta = resolveFromMetaCode(event);
  if (fromMeta !== null) return fromMeta;

  const fromStop = resolveStopFromEventType(event);
  if (fromStop !== null) return fromStop;

  return resolveFromTitleAndDetail(event);
}

function coalesceStatus(
  current: FlowNodeRunStatus | undefined,
  next: FlowNodeRunStatus,
): FlowNodeRunStatus {
  if (current === undefined) return next;
  return STATUS_RANK[next] >= STATUS_RANK[current] ? next : current;
}

function eventTargetsGate(
  event: WorkflowEvent,
  gate: "hardStops" | "softStops",
): boolean {
  return resolveEventNodeId(event) === gate;
}

/** True when the run got past first-contact outreach into valuation / follow-up. */
function hasProgressPastOutreach(
  events: WorkflowEvent[],
  run: Pick<WorkflowRun, "state">,
): boolean {
  if (
    run.state === "workflow2_routed" ||
    run.state === "workflow3_routed" ||
    run.state === "converted"
  ) {
    return true;
  }

  for (const event of events) {
    if (event.eventType === "outreach.window_opened") return true;

    const to = event.meta?.toState;
    if (to === "workflow2_routed" || to === "workflow3_routed") return true;

    const label = event.meta?.workflowLabel?.toLowerCase() ?? "";
    if (label.includes("valuation") || label.includes("follow-up")) return true;

    const title = event.title.toLowerCase();
    if (title.includes("valuation sms") || title.includes("follow-up")) {
      return true;
    }
  }

  return false;
}

/**
 * First-contact / valuation decline → firstNo; post-Yes1 follow-up decline → declined.
 */
function resolvePathAwareDeclineNode(
  events: WorkflowEvent[],
  run: Pick<WorkflowRun, "state">,
  leadDecidedBy?: string,
): DeclineNodeId {
  const decided = (leadDecidedBy ?? "").toUpperCase();
  // WF3 = Yes-2 follow-up reply → terminal declined
  if (decided.includes("WF3")) return "declined";
  // WF2 = first-reply classifier said no → first decline
  if (decided.includes("WF2")) return "firstNo";

  const fromIntent = resolveDeclineNodeFromExplicitNoIntent(events);
  if (fromIntent !== null) return fromIntent;

  if (hasProgressPastOutreach(events, run)) return "declined";
  return "firstNo";
}

/** Last `intent: "no"` workflow — Valuation/First contact → firstNo; Follow-up → declined. */
function resolveDeclineNodeFromExplicitNoIntent(
  events: WorkflowEvent[],
): DeclineNodeId | null {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (
      event.eventType !== "workflow.invoked" &&
      event.eventType !== "sms.sent"
    ) {
      continue;
    }
    if (event.meta?.intent?.toLowerCase() !== "no") continue;

    const label = event.meta?.workflowLabel?.toLowerCase() ?? "";
    const title = event.title.toLowerCase();
    if (label.includes("follow-up") || title.includes("follow-up")) {
      return "declined";
    }
    if (
      label.includes("valuation") ||
      title.includes("valuation") ||
      label.includes("first contact") ||
      title.includes("first contact")
    ) {
      return "firstNo";
    }
  }
  return null;
}

function parseLeadOutcome(value: string | undefined): LeadOutcome | null {
  const outcome = value?.toLowerCase();
  if (
    outcome === "hot" ||
    outcome === "nurture" ||
    outcome === "not_interested"
  ) {
    return outcome;
  }
  return null;
}

/** Prefer the latest explicit lead outcome on the timeline. */
function findLeadOutcome(events: WorkflowEvent[]): LeadOutcome | null {
  let found: LeadOutcome | null = null;
  for (const event of events) {
    if (event.eventType !== "outreach.lead_created") continue;
    const outcome = parseLeadOutcome(event.meta?.outcome);
    if (outcome !== null) {
      found = outcome;
    }
  }
  return found;
}

function findNotInterestedLeadDecidedBy(
  events: WorkflowEvent[],
): string | undefined {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event.eventType !== "outreach.lead_created") continue;
    if (event.meta?.outcome?.toLowerCase() !== "not_interested") continue;
    return event.meta?.decidedBy;
  }
  return undefined;
}

function hasOptOutSignal(events: WorkflowEvent[]): boolean {
  return events.some((event) => event.eventType === "outreach.opt_out");
}

function hasExplicitNoIntent(events: WorkflowEvent[]): boolean {
  return events.some(
    (event) =>
      (event.eventType === "workflow.invoked" ||
        event.eventType === "sms.sent") &&
      event.meta?.intent?.toLowerCase() === "no",
  );
}

/**
 * True when the run should light a decline end node (firstNo / declined),
 * not nurture or hot — those use `outreach.lead_created.outcome`.
 */
function hasDeclineOutcomeSignal(
  events: WorkflowEvent[],
  run: Pick<WorkflowRun, "status">,
): boolean {
  const leadOutcome = findLeadOutcome(events);
  if (leadOutcome === "nurture" || leadOutcome === "hot") {
    return false;
  }
  if (leadOutcome === "not_interested") return true;
  if (run.status.code === "opted_out" || hasOptOutSignal(events)) return true;
  if (run.status.code === "declined") return true;
  return hasExplicitNoIntent(events);
}

/**
 * Terminal classification: hot from lead_created, else path-aware decline.
 * `status.code === "declined"` is overloaded (covers nurture + explicit no) — lead
 * outcome and intent win when present. Nurture has no canvas node; mark evaluation only.
 */
function applyTerminalLeadOutcomes(
  events: WorkflowEvent[],
  run: Pick<WorkflowRun, "state" | "status">,
  statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): void {
  const leadOutcome = findLeadOutcome(events);

  if (leadOutcome === "nurture") {
    statuses.evaluation = coalesceStatus(statuses.evaluation, "completed");
    return;
  }

  if (leadOutcome === "hot") {
    statuses.hotLead = coalesceStatus(statuses.hotLead, "completed");
    statuses.evaluation = coalesceStatus(statuses.evaluation, "completed");
    return;
  }

  if (!hasDeclineOutcomeSignal(events, run)) return;

  const declineNode = resolvePathAwareDeclineNode(
    events,
    run,
    findNotInterestedLeadDecidedBy(events),
  );

  statuses[declineNode] = coalesceStatus(statuses[declineNode], "completed");
  if (declineNode === "declined") {
    statuses.evaluation = coalesceStatus(statuses.evaluation, "completed");
  }
}

/**
 * Split compliance into hardStops vs softStops.
 * Soft flags use `flagged` (not failed). Hard block dims soft stops.
 */
function resolveComplianceGateStatuses(
  phase: WorkflowPhase,
  run: Pick<WorkflowRun, "state" | "phases" | "status">,
): { hardStops: FlowNodeRunStatus; softStops: FlowNodeRunStatus } {
  const visual = getPhaseVisualStatus(phase, run);

  if (visual === "pending" || visual === "skipped") {
    return { hardStops: visual, softStops: visual };
  }

  const hardFailure = phase.events.some(
    (event) =>
      eventTargetsGate(event, "hardStops") && isHardFailureEvent(event),
  );
  const softFlagged = phase.events.some(
    (event) => eventTargetsGate(event, "softStops") && isSoftFlagEvent(event),
  );

  if (hardFailure) {
    return { hardStops: "failed", softStops: "skipped" };
  }

  if (softFlagged) {
    return { hardStops: "completed", softStops: "flagged" };
  }

  if (visual === "failed") {
    return { hardStops: "failed", softStops: "skipped" };
  }

  return { hardStops: "completed", softStops: "completed" };
}

/**
 * Classification drives evaluation (post–first-contact) pending/skipped only.
 * Completed/failed come from events and run-level outcomes — reaching the phase
 * for escalation alone must not paint evaluation teal.
 * Valuation sits earlier (hardStops → valuation → softStops) via topology.
 */
function resolveClassificationNodeStatuses(
  phase: WorkflowPhase,
  run: Pick<WorkflowRun, "state" | "phases" | "status">,
): Partial<Record<"evaluation", FlowNodeRunStatus>> {
  const visual = getPhaseVisualStatus(phase, run);

  if (visual === "pending") {
    return { evaluation: "pending" };
  }

  if (visual === "skipped") {
    return { evaluation: "skipped" };
  }

  return {};
}

/** Prefer explicit status codes over overloaded `closed` state. */
function applyRunLevelOutcomes(
  run: Pick<WorkflowRun, "state" | "status">,
  statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): void {
  const code = run.status.code;

  if (run.state === "converted" || code === "converted") {
    statuses.hotLead = coalesceStatus(statuses.hotLead, "completed");
  }

  if (code === "hard_stop_blocked") {
    statuses.hardStops = coalesceStatus(statuses.hardStops, "failed");
    statuses.valuation = "skipped";
    statuses.softStops = "skipped";
  }

  if (code === "needs_review") {
    statuses.escalation = coalesceStatus(statuses.escalation, "failed");
  }
}

/**
 * Align node colors with canvas order: hardStops → valuation → softStops
 * (escalation branches off valuation). Backend still records soft flags before
 * valuation compute; the diagram treats soft as the post-valuation main path.
 */
function applyCanvasTopologyStatuses(
  statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): void {
  if (statuses.hardStops === "failed") {
    statuses.valuation = "skipped";
    statuses.softStops = "skipped";
    if (statuses.escalation !== "failed") {
      statuses.escalation = "skipped";
    }
    return;
  }

  const softReached =
    statuses.softStops === "completed" || statuses.softStops === "flagged";
  const firstContactReached = isNodeReached(statuses.firstContact);
  const escalated = isNodeReached(statuses.escalation);

  // Soft / first contact imply valuation was traversed on the main path.
  if (softReached || firstContactReached) {
    statuses.valuation = coalesceStatus(statuses.valuation, "completed");
  }

  // Escalation exits at valuation — do not keep soft lit on the unused branch.
  if (escalated) {
    statuses.valuation = coalesceStatus(statuses.valuation, "completed");
    statuses.softStops = "skipped";
    return;
  }

  // First contact without soft events still means the soft gate was passed.
  if (firstContactReached && statuses.softStops === "skipped") {
    statuses.softStops = "completed";
  }

  // Hard cleared and soft already resolved → valuation is behind us on the canvas.
  if (
    statuses.hardStops === "completed" &&
    softReached &&
    (statuses.valuation === "skipped" || statuses.valuation === "pending")
  ) {
    statuses.valuation = "completed";
  }
}

function applyPhaseStatuses(
  run: Pick<WorkflowRun, "state" | "status" | "phases" | "events">,
  statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): void {
  for (const phase of run.phases) {
    if (phase.phase === "compliance") {
      const gates = resolveComplianceGateStatuses(phase, run);
      statuses.hardStops = coalesceStatus(statuses.hardStops, gates.hardStops);
      statuses.softStops = coalesceStatus(statuses.softStops, gates.softStops);
      continue;
    }

    if (phase.phase === "classification") {
      const nodes = resolveClassificationNodeStatuses(phase, run);
      if (nodes.evaluation !== undefined) {
        statuses.evaluation = coalesceStatus(
          statuses.evaluation,
          nodes.evaluation,
        );
      }
      continue;
    }

    const visual = getPhaseVisualStatus(phase, run);
    for (const nodeId of PHASE_TO_MAIN_NODES[phase.phase]) {
      statuses[nodeId] = coalesceStatus(statuses[nodeId], visual);
    }
  }
}

function applyEventStatuses(
  events: WorkflowEvent[],
  statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): void {
  const seenEventIds = new Set<string>();
  for (const event of events) {
    if (seenEventIds.has(event.id)) continue;
    seenEventIds.add(event.id);

    const nodeId = resolveEventNodeId(event);
    if (nodeId === null) continue;

    statuses[nodeId] = coalesceStatus(
      statuses[nodeId],
      resolveEventStatus(event, nodeId),
    );
  }
}

/**
 * Map a repair-order run's phases + events onto canvas node statuses.
 */
export function mapRunToFlowNodeStatuses(
  run: Pick<WorkflowRun, "state" | "status" | "phases" | "events">,
): Partial<Record<FlowNodeId, FlowNodeRunStatus>> {
  const statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>> = {};

  for (const nodeId of ALL_FLOW_NODE_IDS) {
    statuses[nodeId] = "skipped";
  }

  applyPhaseStatuses(run, statuses);

  const allEvents = [
    ...run.events,
    ...run.phases.flatMap((phase) => phase.events),
  ];

  applyEventStatuses(allEvents, statuses);
  applyRunLevelOutcomes(run, statuses);
  applyTerminalLeadOutcomes(allEvents, run, statuses);
  applyCanvasTopologyStatuses(statuses);
  applyStagedDataStatuses(allEvents, statuses);

  return statuses;
}

/** Demo staged-data nodes: preliminary estimate, qualified pull, title flag. */
function applyStagedDataStatuses(
  events: readonly WorkflowEvent[],
  statuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): void {
  const has = (t: string): boolean => events.some((e) => e.eventType === t);
  const flagged = events.some((e) => e.eventType === "data.experian" && e.state === "blocked");
  if (has("data.prelim_estimate") && statuses.hardStops !== "failed") statuses.valuation = "completed";
  if (has("data.qualified")) statuses.qualifiedPull = flagged ? "flagged" : "completed";
  if (flagged) {
    statuses.titleFlag = "flagged";
    statuses.evaluation = "skipped";
  }
}

function stagedNodeFor(event: WorkflowEvent): FlowNodeId | null {
  if (event.eventType === "data.prelim_estimate") return "valuation";
  if (event.eventType === "data.qualified" || event.eventType === "valuation.computed") return "qualifiedPull";
  if (event.eventType === "data.experian") return event.state === "blocked" ? "titleFlag" : "qualifiedPull";
  if (event.eventType === "data.payoff" || event.eventType === "data.equity") return "hotLead";
  return null;
}

function routeStagedDataEvents(
  map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>,
  events: readonly WorkflowEvent[],
): void {
  const staged = new Map<string, FlowNodeId>();
  for (const e of events) {
    const node = stagedNodeFor(e);
    if (node) staged.set(e.id, node);
  }
  for (const key of Object.keys(map) as FlowNodeId[]) {
    map[key] = (map[key] ?? []).filter((d) => !staged.has(d.id) && !d.id.startsWith("valuation-summary-"));
  }
  for (const e of events) {
    const node = staged.get(e.id);
    if (node) pushNodeEvent(map, node, e);
  }
}

/** Side-panel-style event line for a canvas node hover tooltip. */
export interface FlowNodeEventDetail {
  id: string;
  title: string;
  detail: string;
  occurredAt: string;
  actor: string;
  /** HS-* / SS-* code when present on the source timeline event. */
  code?: string;
  /** Compliance result; `false` means blocked (hard) or flagged (soft). */
  passed?: boolean;
}

export const FLOW_NODE_STATUS_LABEL: Record<FlowNodeRunStatus, string> = {
  completed: "Completed",
  failed: "Failed / blocked",
  flagged: "Flagged (soft stop)",
  pending: "Pending / next",
  skipped: "Not reached",
};

/** Edge path highlight for the audit-log workflow viewer. */
export type FlowEdgePathStatus = "active" | "pending" | "failed" | "idle";

function isNodeReached(status: FlowNodeRunStatus | undefined): boolean {
  return (
    status === "completed" || status === "failed" || status === "flagged"
  );
}

/**
 * Derive which edges lie on the executed path from node statuses.
 * Active: both ends reached. Pending: from reached → to pending. Failed: path
 * involves a failed node. Idle: unused branch (dimmed on the canvas).
 */
export function mapRunToFlowEdgeStatuses(
  nodeStatuses: Partial<Record<FlowNodeId, FlowNodeRunStatus>>,
): Record<string, FlowEdgePathStatus> {
  const edgeStatuses: Record<string, FlowEdgePathStatus> = {};

  for (const edge of FLOW_EDGES) {
    const fromStatus = nodeStatuses[edge.from];
    const toStatus = nodeStatuses[edge.to];

    if (isNodeReached(fromStatus) && isNodeReached(toStatus)) {
      edgeStatuses[edge.id] =
        fromStatus === "failed" || toStatus === "failed"
          ? "failed"
          : "active";
      continue;
    }

    if (isNodeReached(fromStatus) && toStatus === "pending") {
      edgeStatuses[edge.id] = "pending";
      continue;
    }

    edgeStatuses[edge.id] = "idle";
  }

  return edgeStatuses;
}

function toEventDetail(event: WorkflowEvent): FlowNodeEventDetail {
  const forcedFailure =
    event.eventType === "hard_stop.suppression" ||
    event.eventType === "soft_stop.flagged" ||
    event.eventType === "soft_stop.flag";

  return {
    id: event.id,
    title: event.title,
    detail: event.detail,
    occurredAt: event.occurredAt,
    actor: event.actor,
    code: event.meta?.code,
    passed: forcedFailure ? false : event.meta?.passed,
  };
}

function stopLabelForCode(
  code: string,
  options: readonly { id: string; label: string }[],
): string | null {
  const match = options.find((option) => option.id === code);
  return match?.label ?? null;
}

function extractStopCode(
  event: FlowNodeEventDetail,
  prefix: "HS-" | "SS-",
): string | null {
  if (event.code?.startsWith(prefix) === true) {
    return event.code;
  }
  const match = new RegExp(String.raw`\b(${prefix}\d+)\b`).exec(
    `${event.title} ${event.detail}`,
  );
  return match?.[1] ?? null;
}

function indexGatingEvents(
  events: readonly FlowNodeEventDetail[],
  prefix: "HS-" | "SS-",
): {
  byCode: Map<string, FlowNodeEventDetail>;
  unnamedFailed: FlowNodeEventDetail[];
} {
  const byCode = new Map<string, FlowNodeEventDetail>();
  const unnamedFailed: FlowNodeEventDetail[] = [];

  for (const event of events) {
    const code = extractStopCode(event, prefix);
    if (code === null) {
      if (event.passed === false) {
        unnamedFailed.push(event);
      }
      continue;
    }
    const existing = byCode.get(code);
    if (existing === undefined || event.passed === false) {
      byCode.set(code, event);
    }
  }

  return { byCode, unnamedFailed };
}

function formatFailedGatingLabels(
  byCode: Map<string, FlowNodeEventDetail>,
  unnamedFailed: readonly FlowNodeEventDetail[],
  options: readonly { id: string; label: string }[],
): string[] {
  const failedNamed = [...byCode.entries()]
    .filter(([, event]) => event.passed === false)
    .map(([code]) => {
      const label = stopLabelForCode(code, options);
      return label === null ? code : `${code} ${label}`;
    });

  const failedUnnamed = unnamedFailed.map((event) => event.title);
  return [...failedNamed, ...failedUnnamed];
}

/**
 * Glance line for hard / soft stop nodes:
 * - all checks passed → "All N passed"
 * - any blocked / flagged → name each ("HS-2 Non-clean title triggered")
 */
export function summarizeGatingHover(
  nodeId: FlowNodeId,
  events: readonly FlowNodeEventDetail[],
): string | null {
  if (nodeId !== "hardStops" && nodeId !== "softStops") {
    return null;
  }

  const isHard = nodeId === "hardStops";
  const prefix = isHard ? "HS-" : "SS-";
  const verb = isHard ? "triggered" : "flagged";
  const options = isHard ? HARD_STOP_OPTIONS : SOFT_STOP_OPTIONS;

  const { byCode, unnamedFailed } = indexGatingEvents(events, prefix);
  const failedLabels = formatFailedGatingLabels(byCode, unnamedFailed, options);

  if (failedLabels.length === 1) {
    return `${failedLabels[0]} ${verb}`;
  }
  if (failedLabels.length > 1) {
    return failedLabels.map((label) => `${label} ${verb}`).join("; ");
  }

  const passedCount = byCode.size > 0 ? byCode.size : events.length;
  if (passedCount === 0) {
    return null;
  }
  return `All ${passedCount} passed`;
}

function pushNodeEvent(
  map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>,
  nodeId: FlowNodeId,
  event: WorkflowEvent,
): void {
  const existing = map[nodeId] ?? [];
  if (existing.some((item) => item.id === event.id)) return;
  map[nodeId] = [...existing, toEventDetail(event)];
}

function collectRunEvents(
  run: Pick<WorkflowRun, "phases" | "events">,
): WorkflowEvent[] {
  const allEvents = [
    ...run.events,
    ...run.phases.flatMap((phase) => phase.events),
  ];
  const seen = new Set<string>();
  const unique: WorkflowEvent[] = [];
  for (const event of allEvents) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    unique.push(event);
  }
  return unique;
}

function isHardStopTooltipEvent(event: WorkflowEvent): boolean {
  if (event.eventType === "hard_stop.suppression") return true;
  if (event.eventType === "compliance.evaluated") {
    return (
      event.meta?.kind === "hard" ||
      (event.meta?.code?.startsWith("HS-") ?? false)
    );
  }
  return false;
}

function isSoftStopTooltipEvent(event: WorkflowEvent): boolean {
  if (
    event.eventType === "soft_stop.flagged" ||
    event.eventType === "soft_stop.flag"
  ) {
    return true;
  }
  if (event.eventType === "compliance.evaluated") {
    return (
      event.meta?.kind === "soft" ||
      (event.meta?.code?.startsWith("SS-") ?? false)
    );
  }
  return false;
}

/** Unlabeled sms.sent defaults to first contact only. */
function resolvesToFirstContactTooltip(
  label: string,
  title: string,
  eventType: string,
): boolean {
  if (label.includes("first contact") || title.includes("first contact")) {
    return true;
  }
  return (
    eventType === "sms.sent" &&
    label.length === 0 &&
    !title.includes("valuation") &&
    !title.includes("follow-up")
  );
}

/** SMS / workflow by label (strict). */
function routeSmsWorkflowTooltipNode(event: WorkflowEvent): FlowNodeId | null {
  if (
    event.eventType !== "sms.sent" &&
    event.eventType !== "workflow.invoked"
  ) {
    return null;
  }

  const label = event.meta?.workflowLabel?.toLowerCase() ?? "";
  const title = event.title.toLowerCase();

  if (label.includes("follow-up") || title.includes("follow-up")) {
    return "evaluation";
  }
  if (label.includes("valuation") || title.includes("valuation sms")) {
    return "valuation";
  }
  if (resolvesToFirstContactTooltip(label, title, event.eventType)) {
    return "firstContact";
  }
  return null;
}

function routeLeadCreatedTooltipNode(event: WorkflowEvent): FlowNodeId | null {
  if (event.eventType !== "outreach.lead_created") return null;
  const outcome = event.meta?.outcome?.toLowerCase();
  if (outcome === "hot") return "hotLead";
  if (outcome === "nurture") return "evaluation";
  return null;
}

/**
 * Strict tooltip routing — only intentional, node-specific details.
 * Hard stops: HS checks (passed or blocked) + hard_stop.suppression.
 * Soft stops: SS checks (passed or flagged) + soft_stop.flagged.
 * Other nodes: explicit event types only (no loose title heuristics).
 */
function routeTooltipNode(
  event: WorkflowEvent,
  pastOutreach: boolean,
): FlowNodeId | null {
  if (isHardStopTooltipEvent(event)) return "hardStops";
  if (isSoftStopTooltipEvent(event)) return "softStops";

  if (
    event.eventType === "repair_order.received" ||
    event.eventType === "repair_order.ingested"
  ) {
    return "trigger";
  }
  if (event.eventType === "opportunity.detected") {
    return resolveOpportunityDetectedNode(event);
  }
  if (event.eventType === "high_value.escalation") return "escalation";
  if (event.eventType === "outreach.window_opened") return "evaluation";

  if (
    event.eventType === "sms.sent" ||
    event.eventType === "workflow.invoked"
  ) {
    return routeSmsWorkflowTooltipNode(event);
  }

  if (event.eventType === "sms.received") {
    return pastOutreach ? "valuation" : "firstContact";
  }

  const fromLead = routeLeadCreatedTooltipNode(event);
  if (fromLead !== null) return fromLead;

  // State → hot lead only (never hardStops via blocked)
  if (
    event.eventType === "outreach.state_changed" &&
    event.meta?.toState === "converted"
  ) {
    return "hotLead";
  }

  return null;
}

function appendDeclineTooltipEvents(
  map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>,
  events: WorkflowEvent[],
  run: Pick<WorkflowRun, "state" | "status">,
): void {
  if (!hasDeclineOutcomeSignal(events, run)) return;

  const declineNode = resolvePathAwareDeclineNode(
    events,
    run,
    findNotInterestedLeadDecidedBy(events),
  );
  for (const event of events) {
    const isOptOut = event.eventType === "outreach.opt_out";
    const isNotInterested =
      event.eventType === "outreach.lead_created" &&
      event.meta?.outcome?.toLowerCase() === "not_interested";
    const isExplicitNo =
      (event.eventType === "workflow.invoked" ||
        event.eventType === "sms.sent") &&
      event.meta?.intent?.toLowerCase() === "no";
    if (isOptOut || isNotInterested || isExplicitNo) {
      pushNodeEvent(map, declineNode, event);
    }
  }
}

function buildValuationRecallSuffix(recallCount: number): string {
  if (recallCount <= 0) return "";
  const recallNoun = recallCount === 1 ? "recall" : "recalls";
  return `. ${recallCount} open safety ${recallNoun} on file (factored into this offer).`;
}

/** Valuation amount: only once the run has actually entered valuation. */
function prependValuationSummary(
  map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>,
  run: Pick<WorkflowRun, "valuation" | "lastUpdatedAt">,
  pastOutreach: boolean,
): void {
  const valuation = run.valuation;
  const hasValuationStepEvents = (map.valuation?.length ?? 0) > 0;
  if (
    valuation === null ||
    valuation === undefined ||
    (!pastOutreach && !hasValuationStepEvents)
  ) {
    return;
  }

  const range =
    valuation.rangeText.trim().length > 0
      ? valuation.rangeText
      : `$${valuation.low.toLocaleString()} – $${valuation.high.toLocaleString()}`;
  const recallSuffix = buildValuationRecallSuffix(valuation.recallCount);
  const summary: FlowNodeEventDetail = {
    id: `valuation-summary-${valuation.low}-${valuation.high}`,
    title: "Trade-in valuation",
    detail: `${range}${recallSuffix}`,
    occurredAt: run.lastUpdatedAt,
    actor: "system",
  };
  const existing = (map.valuation ?? []).filter(
    (item) => !item.id.startsWith("valuation-summary-"),
  );
  map.valuation = [summary, ...existing];
}

function enrichEscalationDetails(
  map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>,
  events: WorkflowEvent[],
): void {
  const escalationEvents = map.escalation;
  if (escalationEvents === undefined) return;

  map.escalation = escalationEvents.map((item) => {
    const source = events.find((e) => e.id === item.id);
    const rangeText = source?.meta?.rangeText;
    if (
      typeof rangeText === "string" &&
      rangeText.length > 0 &&
      !item.detail.includes(rangeText)
    ) {
      return {
        ...item,
        detail: `${item.detail} Valuation ${rangeText}.`,
      };
    }
    return item;
  });
}

function sortAndPruneNodeEvents(
  map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>,
): void {
  for (const nodeId of ALL_FLOW_NODE_IDS) {
    const list = map[nodeId];
    if (list === undefined || list.length === 0) {
      delete map[nodeId];
      continue;
    }
    map[nodeId] = [...list].sort(
      (a, b) =>
        new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime(),
    );
  }
}

/**
 * Strict tooltip routing — only intentional, node-specific details.
 * Hard stops: HS checks (passed or blocked) + hard_stop.suppression.
 * Soft stops: SS checks (passed or flagged) + soft_stop.flagged.
 * Other nodes: explicit event types only (no loose title heuristics).
 */
export function mapRunToFlowNodeEvents(
  run: Pick<
    WorkflowRun,
    "state" | "status" | "phases" | "events" | "valuation" | "lastUpdatedAt"
  >,
): Partial<Record<FlowNodeId, FlowNodeEventDetail[]>> {
  const events = collectRunEvents(run);
  const map: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>> = {};
  const pastOutreach = hasProgressPastOutreach(events, run);

  for (const event of events) {
    const nodeId = routeTooltipNode(event, pastOutreach);
    if (nodeId !== null) {
      pushNodeEvent(map, nodeId, event);
    }
  }

  appendDeclineTooltipEvents(map, events, run);
  prependValuationSummary(map, run, pastOutreach);
  enrichEscalationDetails(map, events);
  routeStagedDataEvents(map, events);
  sortAndPruneNodeEvents(map);

  return map;
}
