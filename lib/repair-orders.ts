import type { WorkflowRun } from "@/types/workflow";

/**
 * Options for the audit-log status filter, sent as repeated API `status` query params
 * (OR). Empty selection omits `status` entirely.
 *
 * Labels mirror the API's own `STATUS_LABEL` map, so the chips read the same as the
 * badge they filter on.
 *
 * `awaiting_reply` and `suspended` are intentionally absent: the API keeps them for
 * back-compat but never produces them, so offering them would only ever return zero.
 */
export const AUDIT_STATUS_FILTER_OPTIONS = [
  { value: "triggered", label: "Triggered" },
  { value: "queued", label: "Queued (quiet hours)" },
  { value: "queued_cooldown", label: "Queued (cooldown)" },
  { value: "first_sms_sent", label: "First SMS sent" },
  { value: "response_received", label: "Response received" },
  { value: "second_sms_sent", label: "Valuation SMS sent" },
  { value: "clarification_sent", label: "Clarification sent" },
  { value: "hard_stop_blocked", label: "Blocked (hard stop)" },
  { value: "needs_review", label: "Needs review" },
  { value: "reviewed", label: "Reviewed" },
  { value: "opted_out", label: "Opted out" },
  { value: "declined", label: "Declined" },
  { value: "nurture", label: "Nurture lead" },
  { value: "merged", label: "Merged" },
  { value: "converted", label: "Converted (lead)" },
  { value: "error", label: "Action needed" },
] as const;

/**
 * Statuses promoted to always-visible filter chips — the outcomes an operator triages
 * by, ordered most-urgent first. Everything else follows in the same chip row.
 *
 * Labels are deliberately shorter than the API's: a chip is a control, not a badge, and
 * the full `AUDIT_STATUS_FILTER_OPTIONS` label rides along as its tooltip.
 */
export const AUDIT_QUICK_STATUS_FILTERS = [
  { value: "error", label: "Action needed" },
  { value: "needs_review", label: "Needs review" },
  { value: "reviewed", label: "Reviewed" },
  { value: "hard_stop_blocked", label: "Hard stop" },
  { value: "opted_out", label: "Opted out" },
  { value: "converted", label: "Converted" },
  { value: "nurture", label: "Nurture" },
] as const;

const QUICK_STATUS_VALUES: ReadonlySet<string> = new Set(
  AUDIT_QUICK_STATUS_FILTERS.map((option) => option.value),
);

/** The statuses NOT already in the quick chip row — still shown as chips. */
export const AUDIT_MORE_STATUS_FILTER_OPTIONS = AUDIT_STATUS_FILTER_OPTIONS.filter(
  (option) => !QUICK_STATUS_VALUES.has(option.value),
);

/** Full API label for a status code, for tooltips. */
export function auditStatusLabel(code: string): string {
  return (
    AUDIT_STATUS_FILTER_OPTIONS.find((option) => option.value === code)?.label ?? code
  );
}

export function findRepairOrderById(
  rows: readonly WorkflowRun[],
  repairOrderId: string | null,
): WorkflowRun | null {
  if (!repairOrderId) {
    return null;
  }

  return rows.find((row) => row.repairOrderId === repairOrderId) ?? null;
}
