"use client";

import { Check } from "lucide-react";

import { InsightsSparkline } from "@/components/insights/insights-sparkline";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatInsightsKpiTarget,
  getInsightsKpiTarget,
  isInsightsKpiDeltaFavorable,
  isInsightsKpiTargetMet,
} from "@/lib/insights-targets";
import { cn } from "@/lib/utils";
import {
  useInsightsStore,
  type InsightsTimeRange,
} from "@/store/useInsightsStore";
import type { InsightsKpiMetric } from "@/types/insights";

const EMPTY_VALUE = "—";

function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return EMPTY_VALUE;
  }

  return `${value.toFixed(1)}%`;
}

function formatDelta(delta: number | null): string {
  if (delta === null || !Number.isFinite(delta)) {
    return EMPTY_VALUE;
  }

  return `${Math.abs(delta).toFixed(1)} PT`;
}

function seriesValues(metric: InsightsKpiMetric): number[] {
  return metric.series
    .map((point) => point.value)
    .filter((value): value is number => value !== null && Number.isFinite(value));
}

function timeRangeLabel(
  timeRange: InsightsTimeRange,
  dateFrom: string | null,
  dateTo: string | null,
): string {
  if (timeRange === "Custom") {
    if (dateFrom && dateTo) {
      const from = new Date(`${dateFrom}T00:00:00`);
      const to = new Date(`${dateTo}T00:00:00`);
      const fmt = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      });
      return `${fmt.format(from).toUpperCase()} – ${fmt.format(to).toUpperCase()}`;
    }

    return "CUSTOM RANGE";
  }

  return `LAST ${timeRange.slice(0, -1)} DAYS`;
}

function scopeLabel(rooftopId: string | null): string {
  if (rooftopId) {
    return `STORE · ${rooftopId.toUpperCase()}`;
  }

  return "AGGREGATE · ALL ROOFTOPS";
}

function KpiCard({
  metric,
  isSelected,
  onSelect,
}: {
  readonly metric: InsightsKpiMetric;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
}): React.JSX.Element {
  const isNegativeDelta = (metric.delta ?? 0) < 0;
  const isFavorableDelta = isInsightsKpiDeltaFavorable(
    metric.metric_key,
    metric.delta,
  );
  const accentClass = isFavorableDelta ? "text-fuze-teal" : "text-status-red";
  const sparkStroke = isFavorableDelta
    ? "stroke-fuze-teal"
    : "stroke-status-red";
  const target = getInsightsKpiTarget(metric.metric_key);
  const targetMet =
    target !== undefined && isInsightsKpiTargetMet(metric.value, target);

  let deltaLabel = formatDelta(metric.delta);
  if (metric.delta !== null && Number.isFinite(metric.delta)) {
    const arrow = isNegativeDelta ? "▼" : "▲";
    deltaLabel = `${arrow} ${formatDelta(metric.delta)}`;
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        "flex min-w-[7.5rem] flex-1 flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
        isSelected
          ? "border-fuze-teal bg-white/[0.04]"
          : "border-white/10 bg-transparent hover:border-white/20 hover:bg-white/[0.03]",
      )}
    >
      <p className="type-label truncate text-[9px] text-white/45">
        {metric.label}
      </p>
      <p
        className={cn(
          "text-xl font-semibold tracking-tight tabular-nums",
          isSelected ? "text-fuze-teal" : "text-white",
        )}
      >
        {formatPercent(metric.value)}
      </p>
      <div className="flex flex-col gap-0.5">
        <span
          className={cn(
            "font-mono text-[10px] font-semibold tracking-wide",
            accentClass,
          )}
        >
          {deltaLabel}
        </span>
        {target === undefined ? null : (
          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-medium text-fuze-teal">
            {targetMet ? (
              <Check className="size-3" strokeWidth={2.5} aria-hidden />
            ) : null}
            {formatInsightsKpiTarget(target)}
          </span>
        )}
      </div>
      <InsightsSparkline
        values={seriesValues(metric)}
        strokeClassName={sparkStroke}
        className="mt-1"
      />
    </button>
  );
}

function KpiClusterSkeleton(): React.JSX.Element {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {Array.from({ length: 7 }, (_, index) => (
        <div
          key={index}
          className="flex min-w-[7.5rem] flex-1 flex-col gap-2 rounded-xl border border-white/10 px-3 py-2.5"
        >
          <Skeleton className="h-2.5 w-16 bg-white/10" />
          <Skeleton className="h-6 w-12 bg-white/10" />
          <Skeleton className="h-2.5 w-14 bg-white/10" />
          <Skeleton className="mt-1 h-7 w-full bg-white/10" />
        </div>
      ))}
    </div>
  );
}

export function InsightsKpiCluster(): React.JSX.Element {
  const timeRange = useInsightsStore((state) => state.timeRange);
  const dateFrom = useInsightsStore((state) => state.dateFrom);
  const dateTo = useInsightsStore((state) => state.dateTo);
  const metrics = useInsightsStore((state) => state.metrics);
  const selectedMetricKey = useInsightsStore((state) => state.selectedMetricKey);
  const setSelectedMetricKey = useInsightsStore(
    (state) => state.setSelectedMetricKey,
  );
  const isLoading = useInsightsStore((state) => state.isLoading);
  const fetchError = useInsightsStore((state) => state.fetchError);
  const rooftopId = useInsightsStore((state) => state.rooftopId);

  return (
    <section
      className="rounded-2xl bg-nav-panel p-4 shadow-lg sm:p-5"
      aria-busy={isLoading}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="type-label text-[10px] text-white/40">
          KPI CLUSTER · {scopeLabel(rooftopId)}
        </p>
        <p className="type-label text-[10px] text-white/40">
          {timeRangeLabel(timeRange, dateFrom, dateTo)} · VS PRIOR PERIOD
        </p>
      </div>

      {fetchError ? (
        <p className="text-sm text-status-red">{fetchError}</p>
      ) : null}

      {isLoading && metrics.length === 0 ? (
        <KpiClusterSkeleton />
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {metrics.map((metric) => (
            <KpiCard
              key={metric.metric_key}
              metric={metric}
              isSelected={metric.metric_key === selectedMetricKey}
              onSelect={() => {
                setSelectedMetricKey(metric.metric_key);
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
