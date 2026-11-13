import type { WorkflowEvent } from "@/types/workflow";

/** Outcomes written by motivos-api for `opportunity.detected`. */
export const OPPORTUNITY_DETECTION_OUTCOMES = [
  "opportunity",
  "not_opportunity",
  "could_not_decide",
] as const;

export type OpportunityDetectionOutcome =
  (typeof OPPORTUNITY_DETECTION_OUTCOMES)[number];

const OPPORTUNITY_EVENT_TYPE = "opportunity.detected";

const OPPORTUNITY_TITLES: Record<OpportunityDetectionOutcome, string> = {
  opportunity: "Service visit is an outreach opportunity",
  not_opportunity: "Service visit is not an outreach opportunity",
  could_not_decide:
    "Could not decide whether this is an outreach opportunity",
};

export type OpportunityFlowNodeId = "scope" | "outOfScope";

export function isOpportunityDetectedEvent(event: WorkflowEvent): boolean {
  return event.eventType === OPPORTUNITY_EVENT_TYPE;
}

export function isOpportunityDetectionOutcome(
  value: string | undefined,
): value is OpportunityDetectionOutcome {
  return (
    value === "opportunity" ||
    value === "not_opportunity" ||
    value === "could_not_decide"
  );
}

/** Prefer the mapped outcome title; fall back to the API summary/`title`. */
export function opportunityDetectedTitle(event: WorkflowEvent): string {
  const outcome = event.meta?.outcome;
  if (isOpportunityDetectionOutcome(outcome)) {
    return OPPORTUNITY_TITLES[outcome];
  }
  return event.title;
}

/** Subtitle is the decision reason when present. */
export function opportunityDetectedSubtitle(event: WorkflowEvent): string {
  const reason = event.meta?.reason?.trim();
  if (reason !== undefined && reason.length > 0) {
    return reason;
  }
  return event.detail;
}

/**
 * Allow-list, not a deny-list: only an explicit `"opportunity"` outcome takes
 * the main path (`scope`). Everything else — `not_opportunity`,
 * `could_not_decide`, or any outcome the API adds later that this code
 * doesn't recognize — branches off (`outOfScope`), so an unrecognized value
 * never silently renders as a false-positive opportunity.
 */
export function resolveOpportunityDetectedNode(
  event: WorkflowEvent,
): OpportunityFlowNodeId | null {
  if (!isOpportunityDetectedEvent(event)) {
    return null;
  }

  return event.meta?.outcome === "opportunity" ? "scope" : "outOfScope";
}
