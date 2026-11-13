import { buildSparklinePoints } from "@/lib/insights-chart";
import { cn } from "@/lib/utils";

interface InsightsSparklineProps {
  readonly values: readonly number[];
  readonly className?: string;
  readonly strokeClassName?: string;
  readonly width?: number;
  readonly height?: number;
}

export function InsightsSparkline({
  values,
  className,
  strokeClassName = "stroke-fuze-teal",
  width = 96,
  height = 28,
}: InsightsSparklineProps): React.JSX.Element {
  const points = buildSparklinePoints(values, width, height);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-7 w-full", className)}
      aria-hidden
      preserveAspectRatio="none"
    >
      <polyline
        points={points}
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={strokeClassName}
      />
    </svg>
  );
}
