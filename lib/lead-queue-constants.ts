import type { LeadActionVariant } from "@/lib/lead-queue-types";

export const TAB = {
  label: "text-sm font-medium text-muted-foreground",
  data: "type-body text-muted-foreground",
  card: "rounded-xl border border-border bg-card",
} as const;

// Status badge colours deliberately live in `lib/timeline-state.ts` — one palette for
// the Lead Queue, the audit log and the filter chips. The old per-variant map here was
// a second, diverging source of truth.

export const ACTION_STYLES: Record<LeadActionVariant, string> = {
  success: "lead-action-success",
  warn: "lead-action-warn",
  muted: "lead-action-muted",
  danger: "lead-action-danger",
};
