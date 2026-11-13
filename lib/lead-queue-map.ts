import type { LeadActionVariant, LeadQueueRow } from "@/lib/lead-queue-types";
import type { WorkflowRun } from "@/types/workflow";

/**
 * Every API `status.code`, matching motivos-api's `TIMELINE_STATUS_CODES`.
 *
 * Must stay exhaustive: an unlisted code falls through `mapLeadStatus` to a "—" ACTION.
 * `error`, `nurture`, `merged` and `queued_cooldown` were all missing here, which used to
 * blank out the badge too — including the `error` rows that most need acting on. The badge
 * is now safe either way (it reads the API's own label), but the action guidance still
 * depends on this list.
 */
export type LeadStatusCode =
  | "triggered"
  | "first_sms_sent"
  | "awaiting_reply"
  | "queued"
  | "queued_cooldown"
  | "response_received"
  | "second_sms_sent"
  | "clarification_sent"
  | "hard_stop_blocked"
  | "needs_review"
  | "reviewed"
  | "opted_out"
  | "declined"
  | "nurture"
  | "merged"
  | "converted"
  | "error"
  | "suspended";

/**
 * Per-status extras the queue needs ON TOP of the API's own label/colour.
 *
 * Deliberately no `label` or colour here: the badge shows `status.label` verbatim and is
 * coloured via `lib/timeline-state.ts`, so this page and the audit log cannot drift into
 * two vocabularies for the same outcome. Only the next-action guidance and row emphasis
 * are queue-specific.
 */
interface LeadStatusMapping {
  /** Rows that demand attention get table emphasis: escalations and hard errors. */
  highlighted: boolean;
  action: { label: string; variant: LeadActionVariant };
}

/** Exact API `status.code` → next-action guidance + row emphasis. No other codes. */
const STATUS_CODE_MAP: Record<LeadStatusCode, LeadStatusMapping> = {
  triggered: {
    highlighted: false,
    action: { label: "Awaiting outreach", variant: "muted" },
  },
  first_sms_sent: {
    highlighted: false,
    action: { label: "Awaiting reply", variant: "muted" },
  },
  awaiting_reply: {
    highlighted: false,
    action: { label: "Awaiting reply", variant: "muted" },
  },
  queued: {
    highlighted: false,
    action: { label: "Waiting to send", variant: "muted" },
  },
  queued_cooldown: {
    highlighted: false,
    action: { label: "In cooldown", variant: "muted" },
  },
  response_received: {
    highlighted: false,
    action: { label: "Processing reply", variant: "muted" },
  },
  second_sms_sent: {
    highlighted: false,
    action: { label: "Nurture follow-up", variant: "warn" },
  },
  clarification_sent: {
    highlighted: false,
    action: { label: "Awaiting clarification", variant: "warn" },
  },
  hard_stop_blocked: {
    highlighted: false,
    action: { label: "Compliance hold", variant: "muted" },
  },
  needs_review: {
    highlighted: true,
    action: { label: "Needs human review", variant: "danger" },
  },
  // High-value escalation marked reviewed by an operator (PATCH /outreach/reviews/reviewed).
  reviewed: {
    highlighted: false,
    action: { label: "Reviewed", variant: "success" },
  },
  opted_out: {
    highlighted: false,
    action: { label: "Customer opted out", variant: "muted" },
  },
  declined: {
    highlighted: false,
    action: { label: "Customer declined", variant: "muted" },
  },
  // A real, positive outcome — the confirmation window lapsed, not a decline.
  nurture: {
    highlighted: false,
    action: { label: "Nurture follow-up", variant: "warn" },
  },
  // Its own outcome: a newer RO for the same vehicle folded this one in.
  merged: {
    highlighted: false,
    action: { label: "Merged into existing", variant: "muted" },
  },
  converted: {
    highlighted: false,
    action: { label: "Hot lead ready", variant: "success" },
  },
  // An internal generation/send failure — the one status that means "act now".
  error: {
    highlighted: true,
    action: { label: "Send failed — retry", variant: "danger" },
  },
  suspended: {
    highlighted: false,
    action: { label: "Outreach paused", variant: "muted" },
  },
};

function isLeadStatusCode(code: string): code is LeadStatusCode {
  return Object.hasOwn(STATUS_CODE_MAP, code);
}

export function mapLeadStatus(run: Pick<WorkflowRun, "status">): LeadStatusMapping {
  const code = run.status.code.toLowerCase();

  if (isLeadStatusCode(code)) {
    return STATUS_CODE_MAP[code];
  }

  return {
    highlighted: false,
    action: { label: "—", variant: "muted" },
  };
}

export function formatVehicleLabel(
  run: Pick<WorkflowRun, "year" | "make" | "model">,
): string {
  return [run.year, run.make, run.model]
    .filter((part): part is string => typeof part === "string" && part.trim() !== "")
    .join(" ");
}

export function toLeadQueueRow(run: WorkflowRun): LeadQueueRow {
  const mapped = mapLeadStatus(run);
  const code = run.status.code.toLowerCase();

  return {
    id: run.repairOrderId,
    rooftopId: run.rooftopId,
    firstArrivalAt: run.lastUpdatedAt,
    // The API's own words, verbatim — identical to the audit log's Status column.
    status: {
      code,
      label: run.status.label,
    },
    client: {
      name: run.customerName,
      vehicle: formatVehicleLabel(run),
    },
    range: run.valuation?.rangeText,
    action: mapped.action,
    conversationHref: "#",
    highlighted: mapped.highlighted,
  };
}
