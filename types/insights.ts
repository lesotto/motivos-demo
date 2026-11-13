/** Response shape for `GET /api/outreach/insights`. */

export interface InsightsSeriesPoint {
  date: string;
  value: number | null;
}

export interface InsightsKpiMetric {
  metric_key: string;
  label: string;
  /** Null when the period has no computable rate. */
  value: number | null;
  /** Point change vs prior period; null when either period lacks data. */
  delta: number | null;
  /** Shared by sparkline + trend chart. */
  series: InsightsSeriesPoint[];
}

export interface InsightsStopRow {
  code: string;
  label: string;
  count: number;
}

export interface InsightsKpiMetricsResponse {
  metrics: InsightsKpiMetric[];
  hard: InsightsStopRow[];
  soft: InsightsStopRow[];
}
