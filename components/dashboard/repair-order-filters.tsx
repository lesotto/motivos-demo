// components/dashboard/repair-order-filters.tsx
"use client";

import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useId, useState } from "react";

import {
  auditStatusLabel,
  AUDIT_MORE_STATUS_FILTER_OPTIONS,
  AUDIT_QUICK_STATUS_FILTERS,
} from "@/lib/repair-orders";
import { getOutcomeStatusPresentation } from "@/lib/timeline-state";
import { cn } from "@/lib/utils";
import { useOutreachStore } from "@/store/useAuditLogStore";

const CHIP_BASE =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-fuze-teal/40 focus-visible:outline-none";
const CHIP_IDLE =
  "border border-border bg-card text-foreground/75 hover:bg-muted hover:text-foreground";

/**
 * One status filter. Unselected it shows a colour swatch, so the status it targets is
 * recognisable at rest; selected it fills with that status's own badge colours, so the
 * active filter matches the badges in the rows it produced.
 *
 * Multi-select: chips are additive (OR). Click again to deselect.
 */
function StatusFilterChip({
  code,
  label,
  active,
  onToggle,
}: {
  readonly code: string;
  readonly label: string;
  readonly active: boolean;
  readonly onToggle: () => void;
}): React.JSX.Element {
  const { symbol, chip, dot } = getOutcomeStatusPresentation(code);
  const fullLabel = auditStatusLabel(code);

  return (
    <button
      type="button"
      aria-pressed={active}
      title={
        active
          ? `${fullLabel} — click to remove from filter`
          : `Add filter: ${fullLabel}`
      }
      onClick={onToggle}
      className={cn(CHIP_BASE, active ? cn(chip, "ring-2 ring-foreground/15") : CHIP_IDLE)}
    >
      {active ? (
        <span aria-hidden="true">{symbol}</span>
      ) : (
        <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", dot)} />
      )}
      {label}
    </button>
  );
}

function SearchBox(): React.JSX.Element {
  const search = useOutreachStore((s) => s.search);
  const setSearch = useOutreachStore((s) => s.setSearch);

  return (
    <div className="relative max-w-[380px] min-w-[220px] flex-1">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted-foreground">
        <Search className="h-4 w-4" />
      </div>
      <input
        type="text"
        placeholder="Search by customer name or ID..."
        aria-label="Search by customer name or ID"
        className="block w-full rounded-xl border border-border bg-background py-2.5 pr-10 pl-10 text-sm text-foreground shadow-sm transition-all duration-200 ease-out placeholder:text-muted-foreground focus:border-fuze-teal focus:ring-2 focus:ring-fuze-teal/15 focus:outline-none"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {search !== "" && (
        <button
          type="button"
          onClick={() => setSearch("")}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

/**
 * Date-range filters, revealed when the user opens the Advanced panel.
 *
 * A plain inline disclosure — inputs behave normally, nothing is portalled, and the
 * panel can stay open while the user adjusts filters and watches rows update.
 */
function AdvancedFilterPanel({
  panelId,
}: {
  readonly panelId: string;
}): React.JSX.Element {
  const dateFrom = useOutreachStore((s) => s.dateFrom);
  const dateTo = useOutreachStore((s) => s.dateTo);
  const setDateFrom = useOutreachStore((s) => s.setDateFrom);
  const setDateTo = useOutreachStore((s) => s.setDateTo);

  return (
    <div id={panelId} className="mt-1 max-w-md">
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-muted-foreground">
          Repair order created
        </legend>
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Created from"
            value={dateFrom ?? ""}
            max={dateTo ?? undefined}
            onChange={(event) => setDateFrom(event.target.value || null)}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:border-fuze-teal focus:outline-none"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <input
            type="date"
            aria-label="Created to"
            value={dateTo ?? ""}
            min={dateFrom ?? undefined}
            onChange={(event) => setDateTo(event.target.value || null)}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:border-fuze-teal focus:outline-none"
          />
        </div>
      </fieldset>
    </div>
  );
}

export function RepairOrderFilters({
  children,
}: {
  /** Trailing toolbar slot — the Export button, when the role allows it. */
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const statusFilter = useOutreachStore((s) => s.statusFilter);
  const dateFrom = useOutreachStore((s) => s.dateFrom);
  const dateTo = useOutreachStore((s) => s.dateTo);
  const setStatusFilter = useOutreachStore((s) => s.setStatusFilter);
  const toggleStatusFilter = useOutreachStore((s) => s.toggleStatusFilter);
  const resetFilters = useOutreachStore((s) => s.resetFilters);
  const getAllRepairOrders = useOutreachStore((s) => s.getAllRepairOrders);

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const panelId = useId();

  const advancedCount = [dateFrom, dateTo].filter((value) => value !== null).length;
  const hasAnyFilter = statusFilter.length > 0 || advancedCount > 0;

  const handleClearAll = (): void => {
    resetFilters();
    getAllRepairOrders().catch(() => {});
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox />

        <button
          type="button"
          aria-expanded={advancedOpen}
          aria-controls={panelId}
          onClick={() => setAdvancedOpen((open) => !open)}
          className={cn(
            "flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-sm transition-colors",
            advancedCount > 0
              ? "border-fuze-teal bg-teal-tint text-teal-deep"
              : "border-border bg-card text-foreground/80 hover:bg-muted",
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Advanced
          {advancedCount > 0 && (
            <span className="rounded-full bg-fuze-teal px-1.5 text-[10px] text-white tabular-nums">
              {advancedCount}
            </span>
          )}
          <ChevronDown
            className={cn("h-3.5 w-3.5 transition-transform", advancedOpen && "rotate-180")}
            aria-hidden="true"
          />
        </button>

        {children}
      </div>

      <div className="flex items-start gap-2">
        <span className="shrink-0 pt-[5px] text-xs font-semibold text-muted-foreground">
          Status
        </span>

        <button
          type="button"
          aria-pressed={statusFilter.length === 0}
          onClick={() => setStatusFilter([])}
          className={cn(
            "shrink-0",
            CHIP_BASE,
            statusFilter.length === 0
              ? "border border-fuze-teal bg-teal-tint text-teal-deep ring-2 ring-fuze-teal/20"
              : CHIP_IDLE,
          )}
        >
          All
        </button>

        <div className="flex flex-wrap gap-1.5">
          {AUDIT_QUICK_STATUS_FILTERS.map((option) => (
            <StatusFilterChip
              key={option.value}
              code={option.value}
              label={option.label}
              active={statusFilter.includes(option.value)}
              onToggle={() => toggleStatusFilter(option.value)}
            />
          ))}

          {AUDIT_MORE_STATUS_FILTER_OPTIONS.map((option) => (
            <StatusFilterChip
              key={option.value}
              code={option.value}
              label={option.label}
              active={statusFilter.includes(option.value)}
              onToggle={() => toggleStatusFilter(option.value)}
            />
          ))}

          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleClearAll}
              className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-3 w-3" />
              Clear all
            </button>
          )}
        </div>
      </div>

      {advancedOpen && <AdvancedFilterPanel panelId={panelId} />}
    </div>
  );
}
