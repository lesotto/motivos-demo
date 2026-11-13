"use client";

import { useId, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { buildAreaPath } from "@/lib/insights-chart";
import {
  formatInsightsKpiTarget,
  getInsightsKpiTarget,
  isInsightsKpiDeltaFavorable,
} from "@/lib/insights-targets";
import { cn } from "@/lib/utils";
import {
  useInsightsStore,
  useSelectedInsightsMetric,
} from "@/store/useInsightsStore";
import type { InsightsKpiMetric, InsightsSeriesPoint } from "@/types/insights";

const CHART_WIDTH = 960;
const CHART_HEIGHT = 280;
const GRID_LINES = 5;

function formatSeriesDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) {
    return isoDate;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
    .format(date)
    .toUpperCase();
}

function formatSeriesValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }

  return `${value.toFixed(1)}%`;
}

function InsightsTrendTooltip({
  seriesPoint,
  leftPercent,
  topPercent,
}: {
  readonly seriesPoint: InsightsSeriesPoint;
  readonly leftPercent: number;
  readonly topPercent: number;
}): React.JSX.Element {
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-xl bg-nav-panel px-3 py-2 shadow-lg"
      style={{
        left: `${leftPercent}%`,
        top: `${topPercent}%`,
      }}
      role="tooltip"
    >
      <p className="type-label text-[9px] text-white/45">
        {formatSeriesDate(seriesPoint.date)}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-white">
        {formatSeriesValue(seriesPoint.value)}
      </p>
    </div>
  );
}

function InsightsTrendChart({
  metric,
}: {
  readonly metric: InsightsKpiMetric;
}): React.JSX.Element {
  const reactId = useId().replaceAll(":", "");
  const gradientId = `insights-trend-fill-${reactId}`;
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const isFavorableDelta = isInsightsKpiDeltaFavorable(
    metric.metric_key,
    metric.delta,
  );
  const strokeColor = isFavorableDelta
    ? "var(--color-fuze-teal)"
    : "var(--color-status-red)";
  const target = getInsightsKpiTarget(metric.metric_key);
  const chartSeries = metric.series.filter(
    (point): point is InsightsSeriesPoint & { value: number } =>
      point.value !== null && Number.isFinite(point.value),
  );
  const values = chartSeries.map((point) => point.value);
  const { linePath, areaPath, points, targetY } = buildAreaPath(
    values,
    CHART_WIDTH,
    CHART_HEIGHT,
    8,
    16,
    target?.value,
  );

  const hoveredPoint =
    hoveredIndex === null ? undefined : points[hoveredIndex];
  const hoveredSeriesPoint =
    hoveredIndex === null ? undefined : chartSeries[hoveredIndex];

  return (
    <div className="relative w-full">
      {hoveredPoint && hoveredSeriesPoint ? (
        <InsightsTrendTooltip
          seriesPoint={hoveredSeriesPoint}
          leftPercent={(hoveredPoint.x / CHART_WIDTH) * 100}
          topPercent={(hoveredPoint.y / CHART_HEIGHT) * 100}
        />
      ) : null}

      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="aspect-[960/280] h-auto w-full"
        aria-label={`${metric.label} trend chart`}
        preserveAspectRatio="xMidYMid meet"
        onMouseLeave={() => {
          setHoveredIndex(null);
        }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
            <stop offset="100%" stopColor={strokeColor} stopOpacity={0.02} />
          </linearGradient>
        </defs>

        {Array.from({ length: GRID_LINES }, (_, index) => {
          const y = 16 + ((CHART_HEIGHT - 32) / (GRID_LINES - 1)) * index;
          return (
            <line
              key={index}
              x1={0}
              y1={y}
              x2={CHART_WIDTH}
              y2={y}
              className="stroke-border"
              strokeWidth={1}
            />
          );
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {targetY === null || target === undefined ? null : (
          <>
            <line
              x1={8}
              y1={targetY}
              x2={CHART_WIDTH - 8}
              y2={targetY}
              stroke="var(--color-status-amber)"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={CHART_WIDTH - 12}
              y={targetY - 8}
              textAnchor="end"
              fill="var(--color-status-amber)"
              fontSize="10"
              fontFamily="var(--font-mono)"
              fontWeight="600"
            >
              {`TARGET ${formatInsightsKpiTarget(target).replace(" TGT", "")}`}
            </text>
          </>
        )}

        {points.map((point, index) => {
          const isActive = hoveredIndex === index;

          return (
            <g key={`${metric.metric_key}-${index}`}>
              <circle
                cx={point.x}
                cy={point.y}
                r={18}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => {
                  setHoveredIndex(index);
                }}
              />
              <circle
                cx={point.x}
                cy={point.y}
                r={isActive ? 6 : 4}
                fill={strokeColor}
                stroke={isActive ? "#ffffff" : "var(--color-card)"}
                strokeWidth={isActive ? 2.5 : 1.5}
                className="pointer-events-none"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function InsightsKpiTrend(): React.JSX.Element {
  const metric = useSelectedInsightsMetric();
  const isLoading = useInsightsStore((state) => state.isLoading);

  if (isLoading && !metric) {
    return (
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <Skeleton className="mb-4 h-3 w-48" />
        <Skeleton className="h-56 w-full sm:h-64 md:h-72" />
      </section>
    );
  }

  if (!metric) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <p className="type-label text-muted-foreground">No KPI selected</p>
      </section>
    );
  }

  const isFavorableDelta = isInsightsKpiDeltaFavorable(
    metric.metric_key,
    metric.delta,
  );

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 type-label text-[10px] text-foreground">
          <span
            aria-hidden
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              isFavorableDelta ? "bg-fuze-teal" : "bg-status-red",
            )}
          />
          KPI TREND · {metric.label.toUpperCase()}
        </p>
        <p className="type-label text-[10px] text-muted-foreground">
          SELECT A CARD ABOVE TO SWITCH METRIC
        </p>
      </div>

      <InsightsTrendChart key={metric.metric_key} metric={metric} />
    </section>
  );
}
