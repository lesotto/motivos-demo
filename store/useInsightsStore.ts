"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

import { api } from "@/lib/api";
import {
  getErrorMessage,
  handleApiError,
  handleApiSuccess,
  toError,
} from "@/lib/error-handler";
import { downloadInsightsCsv } from "@/lib/insights-csv";
import type {
  InsightsKpiMetric,
  InsightsKpiMetricsResponse,
  InsightsStopRow,
} from "@/types/insights";

export const INSIGHTS_TIME_RANGES = [
  "7D",
  "30D",
  "60D",
  "90D",
  "120D",
  "Custom",
] as const;

export type InsightsTimeRange = (typeof INSIGHTS_TIME_RANGES)[number];

const DEFAULT_SELECTED_METRIC_KEY = "outreach_rate";

interface InsightsState {
  timeRange: InsightsTimeRange;
  /** Set with Custom range; ignored for preset day windows. */
  dateFrom: string | null;
  dateTo: string | null;
  selectedMetricKey: string;
  metrics: InsightsKpiMetric[];
  hard: InsightsStopRow[];
  soft: InsightsStopRow[];
  /** Outreach slug, or `null` for admin all-stores. */
  rooftopId: string | null;
  /** False until profile / store switcher has applied a rooftop scope. */
  hasRooftopScope: boolean;
  isLoading: boolean;
  fetchError: string | null;
  /** Monotonic id so slower KPI responses cannot overwrite newer filters. */
  kpiRequestId: number;
}

interface InsightsActions {
  setTimeRange: (timeRange: InsightsTimeRange) => void;
  setCustomDateRange: (dateFrom: string, dateTo: string) => void;
  setSelectedMetricKey: (metricKey: string) => void;
  setRooftopId: (rooftopId: string | null) => void;
  getKpiMetrics: () => Promise<void>;
  exportInsightsCsv: () => void;
}

function daysFromTimeRange(timeRange: InsightsTimeRange): number | null {
  if (timeRange === "Custom") {
    return null;
  }

  const parsed = Number.parseInt(timeRange, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * `GET /outreach/insights`
 * - `days` for preset windows (7 / 30 / …)
 * - `dateFrom` + `dateTo` as `YYYY-MM-DD` for Custom (overrides days;
 *   API treats `dateTo` as that whole UTC day)
 * - `rooftopId` when a store is selected in the header; omit for all-stores
 */
function buildOutreachInsightsEndpoint(options: {
  readonly timeRange: InsightsTimeRange;
  readonly dateFrom: string | null;
  readonly dateTo: string | null;
  readonly rooftopId: string | null;
}): string | null {
  const params = new URLSearchParams();

  if (
    options.timeRange === "Custom" &&
    options.dateFrom !== null &&
    options.dateTo !== null
  ) {
    params.set("dateFrom", options.dateFrom);
    params.set("dateTo", options.dateTo);
  } else {
    const days = daysFromTimeRange(options.timeRange);
    if (days === null) {
      // Custom selected but dates not set yet — skip the request.
      return null;
    }
    params.set("days", String(days));
  }

  if (options.rooftopId) {
    params.set("rooftopId", options.rooftopId);
  }

  return `/outreach/insights?${params.toString()}`;
}

export const useInsightsStore = create<InsightsState & InsightsActions>()(
  immer((set, get) => ({
    timeRange: "7D",
    dateFrom: null,
    dateTo: null,
    selectedMetricKey: DEFAULT_SELECTED_METRIC_KEY,
    metrics: [],
    hard: [],
    soft: [],
    rooftopId: null,
    hasRooftopScope: false,
    isLoading: false,
    fetchError: null,
    kpiRequestId: 0,

    setTimeRange: (timeRange) => {
      set((state) => {
        state.timeRange = timeRange;
        if (timeRange !== "Custom") {
          state.dateFrom = null;
          state.dateTo = null;
        }
      });
      get().getKpiMetrics().catch(() => {});
    },

    setCustomDateRange: (dateFrom, dateTo) => {
      set((state) => {
        state.timeRange = "Custom";
        state.dateFrom = dateFrom;
        state.dateTo = dateTo;
      });
      get().getKpiMetrics().catch(() => {});
    },

    setSelectedMetricKey: (metricKey) => {
      set((state) => {
        state.selectedMetricKey = metricKey;
      });
    },

    setRooftopId: (rooftopId) => {
      set((state) => {
        state.rooftopId = rooftopId;
        state.hasRooftopScope = true;
      });
      get().getKpiMetrics().catch(() => {});
    },

    getKpiMetrics: async () => {
      const { timeRange, dateFrom, dateTo, selectedMetricKey, rooftopId, hasRooftopScope } =
        get();

      if (!hasRooftopScope) {
        return;
      }

      const endpoint = buildOutreachInsightsEndpoint({
        timeRange,
        dateFrom,
        dateTo,
        rooftopId,
      });

      if (endpoint === null) {
        return;
      }

      const requestId = get().kpiRequestId + 1;
      set((state) => {
        state.kpiRequestId = requestId;
        state.isLoading = true;
        state.fetchError = null;
      });

      try {
        const data = await api.get<InsightsKpiMetricsResponse>(endpoint, {
          cache: "no-store",
        });

        if (get().kpiRequestId !== requestId) {
          return;
        }

        const selectedStillPresent = data.metrics.some(
          (metric) => metric.metric_key === selectedMetricKey,
        );

        set((state) => {
          state.metrics = [...data.metrics];
          state.hard = [...data.hard];
          state.soft = [...data.soft];
          state.selectedMetricKey = selectedStillPresent
            ? selectedMetricKey
            : (data.metrics[0]?.metric_key ?? DEFAULT_SELECTED_METRIC_KEY);
          state.isLoading = false;
          state.fetchError = null;
        });
      } catch (error) {
        if (get().kpiRequestId !== requestId) {
          return;
        }

        const err = toError(
          error instanceof Error ? error : "Failed to load insights metrics",
          "Failed to load insights metrics",
        );
        const message = getErrorMessage(
          err,
          "Failed to load insights metrics",
        );
        set((state) => {
          state.isLoading = false;
          state.fetchError = message;
        });
        handleApiError(err, message);
      }
    },

    exportInsightsCsv: () => {
      const { metrics, hard, soft, rooftopId, timeRange, dateFrom, dateTo, isLoading } =
        get();

      if (isLoading || metrics.length === 0) {
        const err = toError(
          "No insights data to export",
          "No insights data to export",
        );
        handleApiError(err, err.message);
        return;
      }

      downloadInsightsCsv({
        rooftopId,
        timeRange,
        dateFrom,
        dateTo,
        metrics,
        hard,
        soft,
      });
      handleApiSuccess("Insights CSV exported");
    },
  })),
);

export function useSelectedInsightsMetric(): InsightsKpiMetric | undefined {
  return useInsightsStore((state) =>
    state.metrics.find(
      (metric) => metric.metric_key === state.selectedMetricKey,
    ),
  );
}
