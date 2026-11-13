/**
 * Regression test for the opportunity-detection node routing allow-list.
 *
 * Deliberately dependency-free, matching lib/audit-log-csv.test.ts and
 * lib/instrument-gauge.test.ts: uses `node:assert` and runs with `bun run`.
 *
 * `resolveOpportunityDetectedNode` must only route to the "scope" (opportunity)
 * node for an explicit `outcome: "opportunity"`. Any other value — including
 * one this code doesn't recognize yet, like a future "skipped" outcome — must
 * branch to "outOfScope" so it never silently renders as a false-positive
 * opportunity on the workflow canvas.
 */
import assert from "node:assert/strict";

import { resolveOpportunityDetectedNode } from "@/lib/opportunity-detected";
import type { WorkflowEvent } from "@/types/workflow";

function opportunityEvent(outcome: string | undefined): WorkflowEvent {
  return {
    id: "evt-1",
    eventType: "opportunity.detected",
    phase: "classification",
    state: "completed",
    occurredAt: "2026-09-08T00:00:00.000Z",
    footprint: "system",
    actor: "system",
    viewed: true,
    title: "Opportunity detection",
    detail: "",
    message: null,
    meta: outcome === undefined ? null : { outcome },
  };
}

assert.equal(
  resolveOpportunityDetectedNode(opportunityEvent("opportunity")),
  "scope",
);
assert.equal(
  resolveOpportunityDetectedNode(opportunityEvent("not_opportunity")),
  "outOfScope",
);
assert.equal(
  resolveOpportunityDetectedNode(opportunityEvent("could_not_decide")),
  "outOfScope",
);
assert.equal(
  resolveOpportunityDetectedNode(opportunityEvent("skipped")),
  "outOfScope",
);
assert.equal(
  resolveOpportunityDetectedNode(opportunityEvent(undefined)),
  "outOfScope",
);

const nonOpportunityEvent: WorkflowEvent = {
  ...opportunityEvent("opportunity"),
  eventType: "sms.sent",
};
assert.equal(resolveOpportunityDetectedNode(nonOpportunityEvent), null);

console.log("opportunity-detected.test.ts passed");
