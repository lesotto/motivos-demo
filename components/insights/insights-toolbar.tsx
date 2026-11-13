"use client";

import { Download } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  INSIGHTS_TIME_RANGES,
  useInsightsStore,
  type InsightsTimeRange,
} from "@/store/useInsightsStore";

const PRESET_TIME_RANGES = INSIGHTS_TIME_RANGES.filter(
  (range): range is Exclude<InsightsTimeRange, "Custom"> =>
    range !== "Custom",
);

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function defaultCustomRange(): { dateFrom: string; dateTo: string } {
  const dateTo = new Date();
  const dateFrom = new Date(dateTo);
  dateFrom.setDate(dateTo.getDate() - 6);

  return {
    dateFrom: toLocalIsoDate(dateFrom),
    dateTo: toLocalIsoDate(dateTo),
  };
}

function formatCustomRangeLabel(dateFrom: string, dateTo: string): string {
  const from = new Date(`${dateFrom}T00:00:00`);
  const to = new Date(`${dateTo}T00:00:00`);

  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  return `${fmt.format(from)} – ${fmt.format(to)}`;
}

function rangeButtonClass(isActive: boolean): string {
  return cn(
    "rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors outline-none",
    isActive
      ? "bg-background text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground",
  );
}

function applyCustomRange(
  dateFrom: string,
  dateTo: string,
  setCustomDateRange: (dateFrom: string, dateTo: string) => void,
): void {
  if (dateFrom === "" || dateTo === "" || dateFrom > dateTo) {
    return;
  }

  setCustomDateRange(dateFrom, dateTo);
}

function CustomRangeButton(): React.JSX.Element {
  const timeRange = useInsightsStore((state) => state.timeRange);
  const dateFrom = useInsightsStore((state) => state.dateFrom);
  const dateTo = useInsightsStore((state) => state.dateTo);
  const setCustomDateRange = useInsightsStore(
    (state) => state.setCustomDateRange,
  );

  const isCustomActive = timeRange === "Custom";
  const customLabel =
    isCustomActive && dateFrom !== null && dateTo !== null
      ? formatCustomRangeLabel(dateFrom, dateTo)
      : "Custom";

  return (
    <button
      type="button"
      aria-pressed={isCustomActive}
      aria-label="Custom date range"
      onClick={() => {
        if (dateFrom !== null && dateTo !== null) {
          setCustomDateRange(dateFrom, dateTo);
          return;
        }

        const defaults = defaultCustomRange();
        setCustomDateRange(defaults.dateFrom, defaults.dateTo);
      }}
      className={rangeButtonClass(isCustomActive)}
    >
      {customLabel}
    </button>
  );
}

function CustomRangeFields(): React.JSX.Element | null {
  const timeRange = useInsightsStore((state) => state.timeRange);
  const dateFrom = useInsightsStore((state) => state.dateFrom);
  const dateTo = useInsightsStore((state) => state.dateTo);
  const setCustomDateRange = useInsightsStore(
    (state) => state.setCustomDateRange,
  );

  if (timeRange !== "Custom") {
    return null;
  }

  const from = dateFrom ?? "";
  const to = dateTo ?? "";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Label
        htmlFor="insights-date-from"
        className="text-xs text-muted-foreground"
      >
        From
      </Label>
      <Input
        id="insights-date-from"
        type="date"
        value={from}
        max={to || undefined}
        onChange={(event) => {
          applyCustomRange(event.target.value, to, setCustomDateRange);
        }}
        className="w-[9.75rem] bg-background"
      />
      <Label
        htmlFor="insights-date-to"
        className="text-xs text-muted-foreground"
      >
        To
      </Label>
      <Input
        id="insights-date-to"
        type="date"
        value={to}
        min={from || undefined}
        onChange={(event) => {
          applyCustomRange(from, event.target.value, setCustomDateRange);
        }}
        className="w-[9.75rem] bg-background"
      />
    </div>
  );
}

export function InsightsToolbar(): React.JSX.Element {
  const timeRange = useInsightsStore((state) => state.timeRange);
  const setTimeRange = useInsightsStore((state) => state.setTimeRange);
  const isLoading = useInsightsStore((state) => state.isLoading);
  const metrics = useInsightsStore((state) => state.metrics);
  const exportInsightsCsv = useInsightsStore(
    (state) => state.exportInsightsCsv,
  );
  const canExport = !isLoading && metrics.length > 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <fieldset className="m-0 flex flex-wrap items-center rounded-lg border-0 bg-muted p-1">
          <legend className="sr-only">Time range</legend>
          {PRESET_TIME_RANGES.map((option) => {
            const isActive = timeRange === option;

            return (
              <button
                key={option}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setTimeRange(option);
                }}
                className={rangeButtonClass(isActive)}
              >
                {option}
              </button>
            );
          })}
          <CustomRangeButton />
        </fieldset>
        <CustomRangeFields />
      </div>

      <button
        type="button"
        disabled={!canExport}
        onClick={() => {
          exportInsightsCsv();
        }}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
        aria-label="Export Insights CSV"
      >
        <Download className="h-3.5 w-3.5 text-muted-foreground" />
        Export CSV
      </button>
    </div>
  );
}
