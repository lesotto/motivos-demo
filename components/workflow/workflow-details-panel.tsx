// components/workflow/workflow-details-panel.tsx
"use client";

import { ChevronDown, ChevronUp, Download, X } from "lucide-react";
import { useState } from "react";
import { SmsMessageBubble } from "@/components/dashboard/sms-message-bubble";
import { OpportunityDetectedDetails } from "@/components/workflow/opportunity-detected-details";
import {
  EventStateIcon,
  PhaseStateChip,
  SoftStopFlagsRow,
} from "@/components/workflow/timeline-state";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { exportRepairOrderCsv } from "@/lib/audit-log-csv";
import { handleApiSuccess } from "@/lib/error-handler";
import {
  opportunityDetectedSubtitle,
  opportunityDetectedTitle,
  isOpportunityDetectedEvent,
} from "@/lib/opportunity-detected";
import {
  DEFAULT_QUIET_TIME_ZONE,
  formatStoreLocalTime,
} from "@/lib/outreach-config";
import { getPhaseStatePresentation } from "@/lib/timeline-state";
import { cn } from "@/lib/utils";
import { isViewer } from "@/lib/users";
import {
  WORKFLOW_PHASE_META,
  type WorkflowEvent,
  type WorkflowEventActor,
  type WorkflowPhase,
  type WorkflowPhaseType,
  type WorkflowRun,
} from "@/types/workflow";
import { useOutreachStore, useSelectedRun } from "@/store/useAuditLogStore";

function isSmsMessageEvent(
  event: WorkflowEvent,
): event is WorkflowEvent & { message: string } {
  return (
    (event.eventType === "sms.sent" || event.eventType === "sms.received") &&
    event.message !== null &&
    event.message.length > 0
  );
}

/** Narrowed type used only inside SMS groups — message is guaranteed non-null. */
type SmsMessageEvent = WorkflowEvent & { readonly message: string };

type TimelineItem =
  | { readonly kind: "single"; readonly event: WorkflowEvent }
  | { readonly kind: "sms-group"; readonly events: SmsMessageEvent[] };

/** Cardinal word prefix for the "N messages delivered" subtitle. */
function smsCountLabel(count: number): string {
  const WORDS: Readonly<Record<number, string>> = {
    2: "Two", 3: "Three", 4: "Four", 5: "Five",
    6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten",
  };
  return `${WORDS[count] ?? String(count)} messages`;
}

/**
 * Collapses adjacent SMS message events that share the same title and direction into
 * one group entry, keeping all other events as individual items. A group of one renders
 * identically to the current single-item path — no visual regression on sparse phases.
 */
function groupSmsEvents(events: readonly WorkflowEvent[]): TimelineItem[] {
  const result: TimelineItem[] = [];

  for (const event of events) {
    if (!isSmsMessageEvent(event)) {
      result.push({ kind: "single", event });
      continue;
    }

    const last = result.at(-1);
    if (
      last?.kind === "sms-group" &&
      last.events[0]?.title === event.title &&
      last.events[0].eventType === event.eventType
    ) {
      last.events.push(event);
    } else {
      result.push({ kind: "sms-group", events: [event] });
    }
  }

  return result;
}

/**
 * Compliance summary rows the drawer hides as duplicates:
 *  - `hard_stop.suppression` repeats the phase's own "Hard stop" chip, and the
 *    per-check `compliance.evaluated` row already names the code that blocked.
 *  - `soft_stop.flagged` repeats the amber "Soft stops flagged" card above the list.
 *
 * The events themselves are untouched in the API payload and still go to the CSV
 * export — this only trims what the timeline renders.
 */
const HIDDEN_COMPLIANCE_SUMMARY_EVENTS: ReadonlySet<string> = new Set([
  "hard_stop.suppression",
  "soft_stop.flagged",
]);

function visibleEvents(phase: WorkflowPhase): WorkflowEvent[] {
  if (phase.phase !== "compliance") {
    return phase.events;
  }

  return phase.events.filter(
    (event) => !HIDDEN_COMPLIANCE_SUMMARY_EVENTS.has(event.eventType),
  );
}

function phaseDescription(phaseType: WorkflowPhaseType): string {
  return WORKFLOW_PHASE_META.find((meta) => meta.phase === phaseType)?.description ?? "";
}

/**
 * Open the phase that needs attention: wherever the RO currently sits, else the last
 * phase that actually recorded something.
 */
function getDefaultOpenPhase(workflow: WorkflowRun): WorkflowPhaseType | null {
  const active = workflow.phases.find((phase) => phase.state === "in_progress");
  if (active) return active.phase;

  const lastReached = [...workflow.phases].reverse().find((phase) => phase.reached);
  return lastReached?.phase ?? null;
}

function formatActor(actor: WorkflowEventActor): string {
  if (actor === "system") return "System";
  if (actor === "customer") return "Customer";
  if (actor === "agent") return "Agent";
  return actor;
}

/**
 * Derives the sub-label shown above each bubble inside a multi-message group.
 *
 * Priority:
 *  1. `event.meta?.kind` — explicit API-provided descriptor, e.g. "outreach"
 *  2. `event.detail`     — human-readable field sometimes populated by the API
 *  3. Content patterns   — reliable keywords in the message body
 *  4. Positional         — "Outreach" for the first message, "Message N" otherwise
 */
function deriveSmsSubLabel(event: SmsMessageEvent, index: number): string {
  // API-provided kind takes absolute precedence if the server sends it.
  const kind = event.meta?.kind?.trim();
  if (kind) return kind;

  // event.detail is NOT used here — the API populates it with delivery-status
  // prose ("Delivered to the customer (status: sent).") rather than semantic
  // labels, so it would produce repetitive noise rather than useful context.

  const body = event.message.toLowerCase();
  if (body.includes("stop") || body.includes("opt out") || body.includes("opt-out")) {
    return "Opt-out notice";
  }
  if (body.includes("recall")) {
    return "Recall notice";
  }
  if (body.includes("service contract") || body.includes("warranty")) {
    return "Service notice";
  }

  return index === 0 ? "Outreach" : `Message ${index + 1}`;
}

/**
 * Renders a group of consecutive same-title SMS events as one timeline entry.
 *
 * Single-event groups are a degenerate case — no subtitle or sub-labels appear,
 * so it looks identical to a plain TimelineEventItem.
 * Multi-event groups show a "N messages in one touchpoint" subtitle and a
 * sub-label above each bubble derived from the message content.
 */
function TimelineSmsGroupItem({
  events,
  timeZone,
}: {
  readonly events: SmsMessageEvent[];
  readonly timeZone: string;
}): React.JSX.Element {
  const first = events[0];
  const direction = first.eventType === "sms.sent" ? "outbound" : "inbound";
  const count = events.length;
  const grouped = count > 1;

  return (
    <div className="flex gap-2.5 border-b border-border py-4 last:border-0">
      <EventStateIcon state={first.state} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="type-nav text-foreground">{first.title}</p>
        {grouped && (
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
            {smsCountLabel(count)} delivered in one touchpoint.
          </p>
        )}
        <div className="mt-3 flex flex-col gap-3">
          {events.map((event, index) => {
            const subLabel = grouped ? deriveSmsSubLabel(event, index) : null;
            return (
              <div key={event.id}>
                {subLabel !== null && (
                  <p className="mb-1.5 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">
                    {subLabel}
                  </p>
                )}
                <SmsMessageBubble
                  direction={direction}
                  body={event.message}
                  occurredAt={event.occurredAt}
                  timeZone={timeZone}
                  metaLabel={
                    direction === "outbound" ? formatActor(event.actor) : undefined
                  }
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * One event row. The leading icon comes straight from `event.state`, so a passed
 * compliance check reads green, a hard stop slate, a soft flag amber and an internal
 * failure red — instead of every row looking identical.
 */
function TimelineEventItem({
  event,
  timeZone,
}: {
  readonly event: WorkflowEvent;
  readonly timeZone: string;
}): React.JSX.Element {
  const showBubble = isSmsMessageEvent(event);
  const isOpportunity = isOpportunityDetectedEvent(event);
  const title = isOpportunity ? opportunityDetectedTitle(event) : event.title;
  const detail = isOpportunity
    ? opportunityDetectedSubtitle(event)
    : event.detail;

  return (
    <div className="flex gap-2.5 border-b border-border py-4 last:border-0">
      <EventStateIcon state={event.state} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="type-nav text-foreground">{title}</p>
        {showBubble ? (
          <div className="mt-3">
            <SmsMessageBubble
              direction={event.eventType === "sms.sent" ? "outbound" : "inbound"}
              body={event.message}
              occurredAt={event.occurredAt}
              timeZone={timeZone}
              metaLabel={
                event.eventType === "sms.sent"
                  ? formatActor(event.actor)
                  : undefined
              }
            />
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm leading-snug text-muted-foreground">
              {detail}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>{formatActor(event.actor)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatStoreLocalTime(event.occurredAt, timeZone)}</span>
            </div>
            {isOpportunity ? <OpportunityDetectedDetails event={event} /> : null}
          </>
        )}
      </div>
    </div>
  );
}

function PhaseTimelineItem({
  phase,
  isOpen,
  isLast,
  onToggle,
  timeZone,
}: {
  readonly phase: WorkflowPhase;
  readonly isOpen: boolean;
  readonly isLast: boolean;
  readonly onToggle: () => void;
  readonly timeZone: string;
}): React.JSX.Element {
  const { symbol, node } = getPhaseStatePresentation(phase.state);
  const events = visibleEvents(phase);
  const panelId = `phase-panel-${phase.phase}`;
  const triggerId = `phase-trigger-${phase.phase}`;

  return (
    <li className="relative pl-8">
      {!isLast && (
        <span
          className="absolute top-6 bottom-0 left-[10px] w-px bg-border"
          aria-hidden="true"
        />
      )}
      <span
        className={cn(
          "absolute top-1 left-0 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] leading-none font-bold",
          node,
        )}
        aria-hidden="true"
      >
        {symbol}
      </span>
      <div className="pb-8">
        <button
          type="button"
          id={triggerId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="w-full text-left"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="type-card-title text-foreground">{phase.label}</h3>
                <PhaseStateChip state={phase.state} />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {phaseDescription(phase.phase)}
              </p>
            </div>
            {isOpen ? (
              <ChevronUp
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </div>
        </button>

        {/* Compliance-only, and absent unless something tripped. */}
        {phase.softStopFlags !== undefined && (
          <SoftStopFlagsRow flags={phase.softStopFlags} />
        )}

        {isOpen && (
          <section id={panelId} aria-labelledby={triggerId} className="mt-4 pl-1">
            {events.length > 0 ? (
              groupSmsEvents(events).map((item) =>
                item.kind === "sms-group" ? (
                  <TimelineSmsGroupItem
                    key={item.events[0].id}
                    events={item.events}
                    timeZone={timeZone}
                  />
                ) : (
                  <TimelineEventItem
                    key={item.event.id}
                    event={item.event}
                    timeZone={timeZone}
                  />
                ),
              )
            ) : (
              <p className="py-4 text-sm text-muted-foreground">
                No events for this step
              </p>
            )}
          </section>
        )}
      </div>
    </li>
  );
}

export function WorkflowDetailsPanel(): React.JSX.Element | null {
  const workflow = useSelectedRun();
  const setSelectedRunId = useOutreachStore((s) => s.setSelectedRunId);
  const { role, isRoleResolved } = useCurrentUserRole();
  const canExport = isRoleResolved && !isViewer(role);
  // The RO carries its own store zone now — no rooftop lookup, and it is correct even
  // for the ROs the API returns without a `rooftopId`.
  const timeZone = workflow?.timeZone ?? DEFAULT_QUIET_TIME_ZONE;
  const onClose = (): void => setSelectedRunId(null);

  const [openPhase, setOpenPhase] = useState<WorkflowPhaseType | null>(null);

  if (!workflow) return null;

  const effectiveOpenPhase = openPhase ?? getDefaultOpenPhase(workflow);

  const handleToggle = (phaseType: WorkflowPhaseType): void => {
    setOpenPhase((current) => {
      const base = current ?? getDefaultOpenPhase(workflow);
      return base === phaseType ? null : phaseType;
    });
  };

  return (
    <div className="flex h-full flex-col border-l border-gray-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-4">
        <h2 className="min-w-0 truncate text-lg font-bold text-gray-900">{workflow.customerName}</h2>
        <div className="flex shrink-0 items-center gap-1">
          {canExport && (
            <button
              type="button"
              onClick={() => {
                exportRepairOrderCsv(workflow);
                handleApiSuccess("Exported repair order");
              }}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
              aria-label="Export this repair order as CSV"
            >
              <Download className="h-3.5 w-3.5 text-gray-500" />
              Export
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close details panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5">
        <ol className="relative m-0 list-none p-0">
          {workflow.phases.map((phase, index) => (
            <PhaseTimelineItem
              key={phase.phase}
              phase={phase}
              isOpen={effectiveOpenPhase === phase.phase}
              isLast={index === workflow.phases.length - 1}
              onToggle={() => handleToggle(phase.phase)}
              timeZone={timeZone}
            />
          ))}
        </ol>
      </div>
    </div>
  );
}
