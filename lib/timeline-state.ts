/**
 * Single source of truth for how a timeline state LOOKS.
 *
 * motivos-api sends an explicit `state` on every phase and every event, plus a
 * `status` on the repair order. This module maps those values to a symbol, a short
 * label, and colour classes — nothing here derives state from event types, titles or
 * status strings. The backend is authoritative.
 *
 * Two rules the design encodes:
 *  - Never colour alone. Every state carries a SYMBOL and a LABEL too, so the system
 *    survives colour-blind users, CSV exports and print.
 *  - Only `failed` / `error` is red, and red means "act now". A hard stop is routine
 *    compliance, so it reads slate; a soft stop is advisory, so it reads amber.
 *
 * Colour tokens live in `app/globals.css` (`--color-state-*`).
 */

import {
  WORKFLOW_EVENT_STATES,
  WORKFLOW_PHASE_STATES,
  type WorkflowEventState,
  type WorkflowPhaseState,
} from "@/types/workflow";

/** Colour classes are split by surface: a chip, a stepper node, or a leading row icon. */
export interface StatePresentation {
  /** Decorative glyph — always paired with `label`, never the only signal. */
  symbol: string;
  label: string;
  /** Pill next to a phase heading, and the list Status badge. */
  chip: string;
  /** Stepper node — the drawer's timeline dot and the list's mini-stepper. */
  node: string;
  /** Leading icon on an event row. */
  icon: string;
}

/**
 * Unknown or future wire value. Neutral grey, no crash — the state is surfaced
 * verbatim as the label so an unsupported value is visible rather than silently
 * rendered as something it is not.
 */
const NEUTRAL: StatePresentation = {
  symbol: "•",
  label: "Unknown",
  chip: "border border-border bg-muted text-muted-foreground",
  node: "border-border bg-muted text-muted-foreground",
  icon: "border border-border bg-muted text-muted-foreground",
};

/**
 * Keyed by the union rather than `string`, so adding a state to `WORKFLOW_PHASE_STATES`
 * fails the build here instead of silently rendering as neutral grey.
 */
const PHASE_STATE_PRESENTATION: Record<WorkflowPhaseState, StatePresentation> = {
  completed: {
    symbol: "✓",
    label: "Done",
    chip: "border border-state-done-border bg-state-done-bg text-state-done",
    node: "border-state-done-border bg-state-done-bg text-state-done",
    icon: "border border-state-done-border bg-state-done-bg text-state-done",
  },
  in_progress: {
    symbol: "◐",
    label: "In progress",
    chip: "border border-state-progress-border bg-state-progress-bg text-state-progress",
    node: "border-state-progress-border bg-state-progress-bg text-state-progress",
    icon: "border border-state-progress-border bg-state-progress-bg text-state-progress",
  },
  // Hollow on purpose: nothing has happened here yet.
  pending: {
    symbol: "○",
    label: "Up next",
    chip: "border border-dashed border-state-upnext-border bg-transparent text-state-upnext",
    node: "border-dashed border-state-upnext-border bg-transparent text-state-upnext",
    icon: "border border-dashed border-state-upnext-border bg-transparent text-state-upnext",
  },
  // Routine compliance outcome — slate, NOT red. The gate fires all day.
  blocked: {
    symbol: "✕",
    label: "Hard stop",
    chip: "border border-state-stop-border bg-state-stop-bg text-state-stop",
    node: "border-state-stop-border bg-state-stop-bg text-state-stop",
    icon: "border border-state-stop-border bg-state-stop-bg text-state-stop",
  },
  opted_out: {
    symbol: "⊗",
    label: "Opted out",
    chip: "border border-state-optout-border bg-state-optout-bg text-state-optout",
    node: "border-state-optout-border bg-state-optout-bg text-state-optout",
    icon: "border border-state-optout-border bg-state-optout-bg text-state-optout",
  },
  needs_review: {
    symbol: "⏸",
    label: "Escalated",
    chip: "border border-state-escalated-border bg-state-escalated-bg text-state-escalated",
    node: "border-state-escalated-border bg-state-escalated-bg text-state-escalated",
    icon: "border border-state-escalated-border bg-state-escalated-bg text-state-escalated",
  },
  // The only red in the system. Solid fill so it wins any scan of the page.
  failed: {
    symbol: "⚠",
    label: "Error",
    chip: "border border-state-error bg-state-error text-state-error-fg",
    node: "border-state-error bg-state-error text-state-error-fg",
    icon: "border border-state-error bg-state-error text-state-error-fg",
  },
  // Dimmed so it stops reading like "Up next".
  skipped: {
    symbol: "⊘",
    label: "Skipped",
    chip: "border border-state-skipped-border bg-state-skipped-bg text-state-skipped opacity-55",
    node: "border-state-skipped-border bg-state-skipped-bg text-state-skipped opacity-55",
    icon: "border border-state-skipped-border bg-state-skipped-bg text-state-skipped opacity-55",
  },
  merged: {
    symbol: "⇄",
    label: "Merged",
    chip: "border border-state-merged-border bg-state-merged-bg text-state-merged",
    node: "border-state-merged-border bg-state-merged-bg text-state-merged",
    icon: "border border-state-merged-border bg-state-merged-bg text-state-merged",
  },
};

const EVENT_STATE_PRESENTATION: Record<WorkflowEventState, StatePresentation> = {
  // e.g. "HS-1 opt-out — passed": a check that passed reads green, not plain text.
  completed: PHASE_STATE_PRESENTATION.completed,
  // A hard-stop check that did not pass. Routine, so slate.
  blocked: {
    ...PHASE_STATE_PRESENTATION.blocked,
    label: "Hard stop",
  },
  // Soft-stop advisory (SS-x). Amber — distinct from both pass and failure, because it
  // blocks nothing.
  flagged: {
    symbol: "⚠",
    label: "Flagged",
    chip: "border border-state-flagged-border bg-state-flagged-bg text-state-flagged",
    node: "border-state-flagged-border bg-state-flagged-bg text-state-flagged",
    icon: "border border-state-flagged-border bg-state-flagged-bg text-state-flagged",
  },
  needs_review: {
    ...PHASE_STATE_PRESENTATION.needs_review,
    label: "Escalated",
  },
  opted_out: {
    ...PHASE_STATE_PRESENTATION.opted_out,
    label: "Opted out",
  },
  // Internal generation / send failure. Red, act now.
  failed: {
    ...PHASE_STATE_PRESENTATION.failed,
    label: "Error",
  },
};

export interface OutcomePresentation {
  /** Decorative glyph, matching the phase/event vocabulary. */
  symbol: string;
  chip: string;
  /**
   * Small colour swatch. Lets a filter control show which status it targets while
   * unselected, without filling the whole chip.
   */
  dot: string;
}

const NEUTRAL_OUTCOME: OutcomePresentation = {
  symbol: "○",
  chip: NEUTRAL.chip,
  dot: "bg-muted-foreground",
};

/**
 * Outcome presentation for a repair order, keyed by `status.code`.
 *
 * Label text is NOT here — it always comes from the API's `status.label`, so a badge
 * cannot drift from what the backend calls the outcome.
 *
 * Three corrections over the old tone helper: `merged` is its own outcome and must
 * never read as "Declined"; `nurture` is a real, positive lead rather than a decline;
 * and `error` is the only red.
 */
const OUTCOME: Record<string, OutcomePresentation> = {
  converted: {
    symbol: "✓",
    chip: PHASE_STATE_PRESENTATION.completed.chip,
    dot: "bg-state-done-border",
  },
  nurture: {
    symbol: "◐",
    chip: PHASE_STATE_PRESENTATION.in_progress.chip,
    dot: "bg-state-progress-border",
  },
  merged: {
    symbol: "⇄",
    chip: PHASE_STATE_PRESENTATION.merged.chip,
    dot: "bg-state-merged",
  },
  hard_stop_blocked: {
    symbol: "✕",
    chip: PHASE_STATE_PRESENTATION.blocked.chip,
    dot: "bg-state-stop-border",
  },
  opted_out: {
    symbol: "⊗",
    chip: PHASE_STATE_PRESENTATION.opted_out.chip,
    dot: "bg-state-optout-border",
  },
  needs_review: {
    symbol: "⏸",
    chip: PHASE_STATE_PRESENTATION.needs_review.chip,
    dot: "bg-state-escalated-border",
  },
  reviewed: {
    symbol: "✓",
    chip: PHASE_STATE_PRESENTATION.completed.chip,
    dot: "bg-state-done-border",
  },
  error: {
    symbol: "⚠",
    chip: PHASE_STATE_PRESENTATION.failed.chip,
    dot: "bg-state-error",
  },
  // Neutral, not a failure: the customer simply said no.
  declined: NEUTRAL_OUTCOME,
  // Informational — the RO is mid-flight.
  response_received: {
    symbol: "◐",
    chip: PHASE_STATE_PRESENTATION.in_progress.chip,
    dot: "bg-state-progress-border",
  },
  second_sms_sent: {
    symbol: "◐",
    chip: PHASE_STATE_PRESENTATION.in_progress.chip,
    dot: "bg-state-progress-border",
  },
  clarification_sent: {
    symbol: "◐",
    chip: PHASE_STATE_PRESENTATION.in_progress.chip,
    dot: "bg-state-progress-border",
  },
  first_sms_sent: {
    symbol: "◐",
    chip: PHASE_STATE_PRESENTATION.in_progress.chip,
    dot: "bg-state-progress-border",
  },
  // Waiting to happen.
  queued: NEUTRAL_OUTCOME,
  queued_cooldown: NEUTRAL_OUTCOME,
  triggered: NEUTRAL_OUTCOME,
};

// `includes` on a readonly tuple is typed against the literal union, so widen to
// string[] to test an arbitrary wire value without asserting it is already valid.
const PHASE_STATE_VALUES: readonly string[] = WORKFLOW_PHASE_STATES;
const EVENT_STATE_VALUES: readonly string[] = WORKFLOW_EVENT_STATES;

function isPhaseState(value: string): value is WorkflowPhaseState {
  return PHASE_STATE_VALUES.includes(value);
}

function isEventState(value: string): value is WorkflowEventState {
  return EVENT_STATE_VALUES.includes(value);
}

/** Surfaces an unrecognised value verbatim instead of dressing it as a known state. */
function unknownState(state: string): StatePresentation {
  return { ...NEUTRAL, label: state.length > 0 ? state : NEUTRAL.label };
}

/**
 * Takes `string` rather than the union so an unexpected wire value needs no cast and
 * cannot crash the page — see NEUTRAL.
 */
export function getPhaseStatePresentation(state: string): StatePresentation {
  return isPhaseState(state) ? PHASE_STATE_PRESENTATION[state] : unknownState(state);
}

export function getEventStatePresentation(state: string): StatePresentation {
  return isEventState(state) ? EVENT_STATE_PRESENTATION[state] : unknownState(state);
}

/** Symbol + colours for an outcome. Pair with the API's `status.label` for text. */
export function getOutcomeStatusPresentation(code: string): OutcomePresentation {
  return OUTCOME[code] ?? NEUTRAL_OUTCOME;
}
