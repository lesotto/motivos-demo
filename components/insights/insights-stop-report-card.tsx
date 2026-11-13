import { cn } from "@/lib/utils";
import type { InsightsStopRow } from "@/types/insights";

const TONE_STYLES = {
  hard: {
    title: "Hard Stop Breakdown",
    card: "border-status-red/20 bg-status-red-bg/60",
    dot: "bg-status-red",
    code: "text-status-red-label",
    count: "text-status-red-label",
    track: "bg-status-red/15",
    fill: "bg-status-red",
  },
  soft: {
    title: "Soft Stop Report",
    card: "border-status-amber/25 bg-status-amber-bg/70",
    dot: "bg-status-amber",
    code: "text-status-amber",
    count: "text-status-amber",
    track: "bg-status-amber/20",
    fill: "bg-status-amber",
  },
} as const;

function maxCount(rows: readonly InsightsStopRow[]): number {
  return Math.max(...rows.map((row) => row.count), 1);
}

interface InsightsStopReportCardProps {
  readonly tone: "hard" | "soft";
  readonly rows: readonly InsightsStopRow[];
}

export function InsightsStopReportCard({
  tone,
  rows,
}: InsightsStopReportCardProps): React.JSX.Element {
  const styles = TONE_STYLES[tone];
  const peak = maxCount(rows);

  return (
    <section
      className={cn(
        "rounded-2xl border p-4 shadow-sm sm:p-5",
        styles.card,
      )}
    >
      <div className="mb-5">
        <p className="flex items-center gap-2 type-label text-[10px] text-foreground">
          <span
            aria-hidden
            className={cn("size-1.5 shrink-0 rounded-full", styles.dot)}
          />
          {styles.title}
        </p>
      </div>

      <ul className="flex flex-col gap-4">
        {rows.map((row) => {
          const widthPercent = Math.round((row.count / peak) * 100);

          return (
            <li key={row.code} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-sm text-foreground">
                  <span className={cn("font-semibold", styles.code)}>
                    {row.code}
                  </span>{" "}
                  <span className="text-foreground/75">{row.label}</span>
                </p>
                <span
                  className={cn(
                    "shrink-0 text-sm font-semibold tabular-nums",
                    styles.count,
                  )}
                >
                  {row.count}
                </span>
              </div>
              <div
                className={cn(
                  "h-2 overflow-hidden rounded-full",
                  styles.track,
                )}
              >
                <div
                  className={cn("h-full rounded-full", styles.fill)}
                  style={{ width: `${Math.max(widthPercent, row.count > 0 ? 4 : 0)}%` }}
                  aria-hidden
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
