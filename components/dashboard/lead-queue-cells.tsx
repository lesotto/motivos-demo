"use client";

import { MessageSquareText, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

import type { LeadQueueRow } from "@/lib/lead-queue-types";
import {
  getOutcomeStatusPresentation,
} from "@/lib/timeline-state";
import { cn } from "@/lib/utils";
import { ACTION_STYLES, TAB } from "@/lib/lead-queue-constants";

function escalateRailTone(isReviewed: boolean, isSelected: boolean): string {
  if (isReviewed) {
    return "bg-status-green";
  }

  if (isSelected) {
    return "bg-status-blue";
  }

  return "bg-status-red";
}

export function EscalateRail({
  isReviewed,
  isSelected,
}: {
  readonly isReviewed: boolean;
  readonly isSelected: boolean;
}): React.JSX.Element {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute inset-y-0 left-0 w-0.5",
        escalateRailTone(isReviewed, isSelected),
      )}
    />
  );
}

export function RangeCell({ range }: { readonly range?: string }): React.JSX.Element {
  if (range) {
    return (
      <span className={cn("whitespace-nowrap", TAB.data)}>
        {range}
      </span>
    );
  }

  return <span className="text-muted-foreground/40">—</span>;
}

const BADGE_BASE =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";

/**
 * Same words and same palette as the audit log's Status column: text is the API's
 * `status.label` verbatim, colour comes from `code` via `lib/timeline-state.ts`.
 */
export function StatusBadge({
  code,
  label,
}: Readonly<LeadQueueRow["status"]>): React.JSX.Element {
  const chip = getOutcomeStatusPresentation(code).chip;

  return (
    <span className={cn(BADGE_BASE, chip)} title={label}>
      {label}
    </span>
  );
}

export function ActionCell({
  action,
}: {
  readonly action: LeadQueueRow["action"];
}): React.JSX.Element {
  return <span className={ACTION_STYLES[action.variant]}>{action.label}</span>;
}

export function EscalateSelectCheckbox({
  checked,
  onChange,
  label,
  mode = "review",
}: {
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly label: string;
  readonly mode?: "review" | "de-escalate";
}): React.JSX.Element {
  const actionLabel = mode === "de-escalate" ? "de-escalation" : "review";

  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => {
        event.stopPropagation();
        onChange(event.target.checked);
      }}
      onClick={(event) => event.stopPropagation()}
      aria-label={`Select ${label} for ${actionLabel}`}
      className="size-4 cursor-pointer rounded border-border text-status-blue focus:ring-status-blue"
    />
  );
}

export function ConversationCell({
  name,
  onClick,
}: {
  readonly name: string;
  readonly onClick: () => void;
}): React.JSX.Element {
  return (
    <div className="flex w-full justify-center">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
        aria-label={`Open conversation with ${name}`}
        title="Open conversation"
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-full",
          "text-muted-foreground transition-colors",
          "hover:bg-muted hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        )}
      >
        <MessageSquareText className="size-4" strokeWidth={2} />
      </button>
    </div>
  );
}

export function MobileLeadCard({
  row,
  isReviewed = false,
  isSelected = false,
  showEscalateCheckbox = false,
  checkboxMode = "review",
  onToggleSelect,
}: {
  readonly row: LeadQueueRow;
  readonly isReviewed?: boolean;
  readonly isSelected?: boolean;
  readonly showEscalateCheckbox?: boolean;
  readonly checkboxMode?: "review" | "de-escalate";
  readonly onToggleSelect?: (checked: boolean) => void;
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const showEscalateRail =
    row.highlighted === true || row.status.code === "reviewed";

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-card px-4 py-3">
      {showEscalateRail ? (
        <EscalateRail isReviewed={isReviewed} isSelected={isSelected} />
      ) : null}
      <div className="flex w-full items-center gap-3">
        {showEscalateCheckbox && (
          <EscalateSelectCheckbox
            checked={isSelected}
            onChange={(checked) => onToggleSelect?.(checked)}
            label={row.client.name}
            mode={checkboxMode}
          />
        )}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex flex-1 items-center gap-4 text-left focus:outline-none"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-status-dark text-white">
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
          <div className="flex flex-1 items-center gap-4 text-sm">
            <span className="w-28 shrink-0 text-sm font-medium text-muted-foreground">
              Customer Name
            </span>
            <span className="font-semibold text-foreground">
              {row.client.name}
            </span>
          </div>
        </button>
      </div>

      {isOpen && (
        <div className="mt-4 mb-1 ml-11 flex flex-col gap-3 text-sm">
          <div className="flex items-center gap-4">
            <span className="w-28 shrink-0 text-sm font-medium text-muted-foreground">
              Vehicle
            </span>
            <span className={TAB.data}>{row.client.vehicle || "—"}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="w-28 shrink-0 text-sm font-medium text-muted-foreground">
              Valuation
            </span>
            <RangeCell range={row.range} />
          </div>
          <div className="flex items-center gap-4">
            <span className="w-28 shrink-0 text-sm font-medium text-muted-foreground">
              Status
            </span>
            <div>
              <StatusBadge {...row.status} />
            </div>
          </div>
          <div className="flex items-center gap-4 pt-1">
            <span className="w-28 shrink-0 text-sm font-medium text-muted-foreground">
              Action
            </span>
            <ActionCell action={row.action} />
          </div>
        </div>
      )}
    </div>
  );
}
