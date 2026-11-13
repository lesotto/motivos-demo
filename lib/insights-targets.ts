export interface InsightsKpiTarget {
  readonly operator: ">=" | "<";
  readonly value: number;
}

/** Static KPI targets — not from the API yet. */
export const INSIGHTS_KPI_TARGETS: Readonly<
  Record<string, InsightsKpiTarget>
> = {
  ro_conversion: { operator: ">=", value: 2.5 },
  opt_out_rate: { operator: "<", value: 1 },
  outreach_rate: { operator: ">=", value: 60 },
  response_rate: { operator: ">=", value: 40 },
  yes1_rate: { operator: ">=", value: 10 },
  yes2_rate: { operator: ">=", value: 7 },
  nurture_conv: { operator: ">=", value: 4.5 },
};

export function getInsightsKpiTarget(
  metricKey: string,
): InsightsKpiTarget | undefined {
  return INSIGHTS_KPI_TARGETS[metricKey];
}

export function formatInsightsKpiTarget(target: InsightsKpiTarget): string {
  const op = target.operator === ">=" ? "≥" : "<";
  return `${op}${target.value}% TGT`;
}

export function isInsightsKpiTargetMet(
  value: number | null,
  target: InsightsKpiTarget,
): boolean {
  if (value === null) {
    return false;
  }

  if (target.operator === ">=") {
    return value >= target.value;
  }

  return value < target.value;
}

/** Opt-out (and any `<` target) — a drop is an improvement. */
export function isInsightsKpiLowerBetter(metricKey: string): boolean {
  return getInsightsKpiTarget(metricKey)?.operator === "<";
}

export function isInsightsKpiDeltaFavorable(
  metricKey: string,
  delta: number | null,
): boolean {
  if (delta === null || delta === 0) {
    return true;
  }

  if (isInsightsKpiLowerBetter(metricKey)) {
    return delta < 0;
  }

  return delta > 0;
}
