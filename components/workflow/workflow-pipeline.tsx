"use client";

import { getPhaseStatePresentation } from "@/lib/timeline-state";
import { cn } from "@/lib/utils";
import { type WorkflowRun } from "@/types/workflow";

/**
 * Read-only 4-node stepper for the audit-log table's Workflow column.
 *
 * Nodes are coloured from `phase.state` using the same presentation map as the detail
 * drawer, so a row and its drawer can never disagree. Replaces the old generic
 * dot/check/red-X/clock set, which derived state locally and painted routine hard stops
 * the same red as real errors.
 *
 * The column shows no text, so each node carries a tooltip and screen-reader label —
 * colour is never the only signal.
 */
export function WorkflowTableStepper({
  workflow,
}: {
  readonly workflow: WorkflowRun;
}): React.JSX.Element {
  return (
    <div className="flex flex-nowrap items-center justify-center gap-0">
      {workflow.phases.map((phase, index) => {
        const { symbol, label, node } = getPhaseStatePresentation(phase.state);
        const events = `${phase.eventCount} ${phase.eventCount === 1 ? "event" : "events"}`;
        const description = `${phase.label}: ${label} · ${events}`;

        return (
          <div key={phase.phase} className="flex items-center">
            <span
              className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 text-[8px] leading-none font-bold",
                node,
              )}
              title={description}
            >
              <span aria-hidden="true">{symbol}</span>
              <span className="sr-only">{description}</span>
            </span>
            {index < workflow.phases.length - 1 && (
              <div className="mx-px h-0.5 w-2.5 shrink-0 bg-border" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}
