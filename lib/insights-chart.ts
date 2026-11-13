/** Build an SVG polyline / area path from a numeric series. */
export function buildSparklinePoints(
  values: readonly number[],
  width: number,
  height: number,
  padding = 2,
): string {
  if (values.length === 0) {
    return "";
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;

  return values
    .map((value, index) => {
      const x =
        padding +
        (values.length === 1
          ? innerW / 2
          : (index / (values.length - 1)) * innerW);
      const y = padding + innerH - ((value - min) / range) * innerH;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

export interface InsightsChartPoint {
  x: number;
  y: number;
}

export interface InsightsAreaChartGeometry {
  linePath: string;
  areaPath: string;
  points: InsightsChartPoint[];
  endPoint: InsightsChartPoint | null;
  /** Y position for an optional target line, or null when none. */
  targetY: number | null;
}

export function buildAreaPath(
  values: readonly number[],
  width: number,
  height: number,
  paddingX = 8,
  paddingY = 16,
  targetValue?: number,
): InsightsAreaChartGeometry {
  if (values.length === 0) {
    return {
      linePath: "",
      areaPath: "",
      points: [],
      endPoint: null,
      targetY: null,
    };
  }

  const seriesMin = Math.min(...values);
  const seriesMax = Math.max(...values);
  const min =
    targetValue === undefined ? seriesMin : Math.min(seriesMin, targetValue);
  const max =
    targetValue === undefined ? seriesMax : Math.max(seriesMax, targetValue);
  const range = max - min || 1;
  const innerW = width - paddingX * 2;
  const innerH = height - paddingY * 2;

  const valueToY = (value: number): number =>
    paddingY + innerH - ((value - min) / range) * innerH;

  const points = values.map((value, index) => {
    const x =
      paddingX +
      (values.length === 1
        ? innerW / 2
        : (index / (values.length - 1)) * innerW);
    return { x, y: valueToY(value) };
  });

  const linePath = points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
    )
    .join(" ");

  const first = points.at(0);
  const last = points.at(-1);
  if (!first || !last) {
    return {
      linePath: "",
      areaPath: "",
      points: [],
      endPoint: null,
      targetY: null,
    };
  }

  const baseline = height - paddingY;
  const areaPath = `${linePath} L ${last.x.toFixed(2)} ${baseline.toFixed(2)} L ${first.x.toFixed(2)} ${baseline.toFixed(2)} Z`;

  return {
    linePath,
    areaPath,
    points,
    endPoint: last,
    targetY: targetValue === undefined ? null : valueToY(targetValue),
  };
}
