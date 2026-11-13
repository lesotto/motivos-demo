"use client";

import { Skeleton } from "@/components/ui/skeleton";
import {
  buildGaugeTicks,
  describeGaugeArc,
  GAUGE_ARC_START_DEG,
  GAUGE_ARC_SWEEP_DEG,
  polar,
} from "@/lib/instrument-gauge";
import { cn } from "@/lib/utils";

export type GaugeAccent = "teal" | "red";

interface InstrumentGaugeProps {
  readonly size: number;
  readonly frameClassName: string;
  readonly progress: number;
  readonly accent: GaugeAccent;
  readonly label: string;
  readonly value: React.ReactNode;
  readonly detail: React.ReactNode;
  readonly minLabel: string;
  readonly maxLabel: string;
  readonly isLoading?: boolean;
  readonly valueClassName?: string;
}

const ACCENT = {
  teal: {
    stroke: "stroke-fuze-teal",
    glow: "cluster-glow-teal",
    solid: "#14b8a6",
  },
  red: {
    stroke: "stroke-status-red",
    glow: "cluster-glow-red",
    solid: "#c43228",
  },
} as const;

/**
 * Nest-style dial: dark circular face, dense tick ring, lit progress arc,
 * centered readout. No needle.
 */
export function InstrumentGauge({
  size,
  frameClassName,
  progress,
  accent,
  label,
  value,
  detail,
  minLabel,
  maxLabel,
  isLoading = false,
  valueClassName,
}: InstrumentGaugeProps): React.JSX.Element {
  const colors = ACCENT[accent];
  const center = size / 2;
  const tickRadius = size * 0.34;
  const arcRadius = tickRadius + 5;
  const tickLength = size * 0.035;
  const d = describeGaugeArc(center, arcRadius);
  const ticks = buildGaugeTicks(center, tickRadius, tickLength);
  const labelOffset = tickRadius + tickLength + 14;
  const minPos = polar(center, labelOffset, GAUGE_ARC_START_DEG);
  const maxPos = polar(
    center,
    labelOffset,
    GAUGE_ARC_START_DEG + GAUGE_ARC_SWEEP_DEG,
  );
  const labelSize = Math.round(size * 0.055);

  return (
    <div
      className={cn(
        "relative aspect-square w-full rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(12,18,32,0.96),rgba(0,0,0,0.78))] shadow-[inset_0_10px_22px_rgba(0,0,0,0.55),inset_0_0_0_1px_rgba(255,255,255,0.07),0_12px_28px_rgba(0,0,0,0.28)]",
        frameClassName,
      )}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-full w-full"
        aria-hidden
      >
        {ticks.map((tick) => {
          const lit = !isLoading && tick.ratio <= progress + 0.001;
          let tickClass = "stroke-white/10";
          if (lit) {
            tickClass = colors.stroke;
          } else if (tick.major) {
            tickClass = "stroke-white/18";
          }

          return (
            <line
              key={tick.key}
              x1={tick.a.x}
              y1={tick.a.y}
              x2={tick.b.x}
              y2={tick.b.y}
              className={tickClass}
              strokeWidth={tick.major ? 1.6 : 1.15}
              strokeLinecap="round"
            />
          );
        })}

        <path
          d={d}
          fill="none"
          strokeWidth={Math.max(3, size * 0.018)}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={`${isLoading ? 0 : progress} 1`}
          stroke={colors.solid}
          className={cn("cluster-gauge-motion", colors.glow)}
        />

        <text
          x={minPos.x}
          y={minPos.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="rgb(255 255 255 / 0.35)"
          fontSize={labelSize}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {minLabel}
        </text>
        <text
          x={maxPos.x}
          y={maxPos.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="rgb(255 255 255 / 0.35)"
          fontSize={labelSize}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {maxLabel}
        </text>
      </svg>

      <div className="absolute inset-[18%] flex flex-col items-center justify-center px-2 text-center">
        <p className="type-label text-white/45">{label}</p>
        {isLoading ? (
          <Skeleton className="mt-1 h-9 w-20 bg-white/10 sm:h-11 sm:w-28" />
        ) : (
          <div
            className={cn(
              "mt-1 font-mono text-3xl font-semibold tracking-tight text-white tabular-nums sm:text-4xl md:text-5xl 2xl:text-6xl",
              valueClassName,
            )}
          >
            {value}
          </div>
        )}
        {isLoading ? (
          <Skeleton className="mt-2 h-3 w-16 bg-white/10" />
        ) : (
          <p className="type-count mt-1.5 text-white/40">{detail}</p>
        )}
      </div>
    </div>
  );
}
