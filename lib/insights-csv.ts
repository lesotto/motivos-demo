import { downloadCsv } from "@/lib/audit-log-csv";
import type { InsightsKpiMetric, InsightsStopRow } from "@/types/insights";

type CsvValue = string | number | null;

export interface InsightsCsvSnapshot {
  readonly rooftopId: string | null;
  readonly timeRange: string;
  readonly dateFrom: string | null;
  readonly dateTo: string | null;
  readonly metrics: readonly InsightsKpiMetric[];
  readonly hard: readonly InsightsStopRow[];
  readonly soft: readonly InsightsStopRow[];
}

const EMPTY_CELL = "—";

const HEADERS = [
  "rooftop",
  "time_range",
  "date_from",
  "date_to",
  "section",
  "key",
  "label",
  "date",
  "value",
  "delta",
] as const;

function escapeCsvCell(value: string): string {
  if (
    value.includes('"') ||
    value.includes(",") ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replaceAll('"', '""')}"`;
  }

  return value;
}

function cell(value: CsvValue): string {
  if (value === null || value === "") {
    return EMPTY_CELL;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : EMPTY_CELL;
  }

  return escapeCsvCell(value);
}

function rooftopScope(rooftopId: string | null): string {
  return rooftopId ?? "all-stores";
}

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Inclusive local window for a preset like `90D` (today minus N-1 days → today). */
function presetDateWindow(timeRange: string): {
  dateFrom: string;
  dateTo: string;
} | null {
  const days = Number.parseInt(timeRange, 10);
  if (!Number.isFinite(days) || days <= 0) {
    return null;
  }

  const dateTo = new Date();
  const dateFrom = new Date(dateTo);
  dateFrom.setDate(dateTo.getDate() - (days - 1));

  return {
    dateFrom: toLocalIsoDate(dateFrom),
    dateTo: toLocalIsoDate(dateTo),
  };
}

function resolveSnapshot(snapshot: InsightsCsvSnapshot): InsightsCsvSnapshot {
  if (snapshot.dateFrom !== null && snapshot.dateTo !== null) {
    return snapshot;
  }

  const window = presetDateWindow(snapshot.timeRange);
  if (window === null) {
    return snapshot;
  }

  return {
    ...snapshot,
    dateFrom: window.dateFrom,
    dateTo: window.dateTo,
  };
}

function rangeSegment(snapshot: InsightsCsvSnapshot): string {
  if (
    snapshot.timeRange === "Custom" &&
    snapshot.dateFrom !== null &&
    snapshot.dateTo !== null
  ) {
    return `${snapshot.dateFrom}-to-${snapshot.dateTo}`;
  }

  return snapshot.timeRange.toLowerCase();
}

function row(
  snapshot: InsightsCsvSnapshot,
  section: string,
  key: string,
  label: string,
  date: string | null,
  value: number | null,
  delta: number | null,
): string {
  return [
    cell(rooftopScope(snapshot.rooftopId)),
    cell(snapshot.timeRange),
    cell(snapshot.dateFrom),
    cell(snapshot.dateTo),
    cell(section),
    cell(key),
    cell(label),
    cell(date),
    cell(value),
    cell(delta),
  ].join(",");
}

export function insightsExportFilename(
  snapshot: InsightsCsvSnapshot,
  date = new Date(),
): string {
  const resolved = resolveSnapshot(snapshot);
  const stamp = date.toISOString().slice(0, 10);
  return `motiv-os-insights-${rooftopScope(resolved.rooftopId)}-${rangeSegment(resolved)}-${stamp}.csv`;
}

export function buildInsightsCsv(snapshot: InsightsCsvSnapshot): string {
  const resolved = resolveSnapshot(snapshot);
  const lines: string[] = [HEADERS.join(",")];

  for (const metric of resolved.metrics) {
    lines.push(
      row(
        resolved,
        "kpi",
        metric.metric_key,
        metric.label,
        null,
        metric.value,
        metric.delta,
      ),
    );

    for (const point of metric.series) {
      lines.push(
        row(
          resolved,
          "series",
          metric.metric_key,
          metric.label,
          point.date,
          point.value,
          null,
        ),
      );
    }
  }

  for (const stop of resolved.hard) {
    lines.push(
      row(resolved, "hard", stop.code, stop.label, null, stop.count, null),
    );
  }

  for (const stop of resolved.soft) {
    lines.push(
      row(resolved, "soft", stop.code, stop.label, null, stop.count, null),
    );
  }

  return `${lines.join("\n")}\n`;
}

export function downloadInsightsCsv(snapshot: InsightsCsvSnapshot): void {
  downloadCsv(insightsExportFilename(snapshot), buildInsightsCsv(snapshot));
}
