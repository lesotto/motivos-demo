// components/workflow/timeline-state.tsx
"use client";

import {
  getEventStatePresentation,
  getPhaseStatePresentation,
} from "@/lib/timeline-state";
import { cn } from "@/lib/utils";

/**
 * Phase chip: symbol + label + colour. Used on drawer phase headings.
 * The glyph is decorative — the label carries the meaning, so the state is still
 * legible without colour or glyph support.
 */
export function PhaseStateChip({
  state,
  className,
}: {
  readonly state: string;
  readonly className?: string;
}): React.JSX.Element {
  const { symbol, label, chip } = getPhaseStatePresentation(state);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        chip,
        className,
      )}
    >
      <span aria-hidden="true">{symbol}</span>
      {label}
    </span>
  );
}

/**
 * Leading icon on an event row. There is no visible text beside it, so the label ships
 * as screen-reader text and a native tooltip rather than relying on colour alone.
 */
export function EventStateIcon({
  state,
  className,
}: {
  readonly state: string;
  readonly className?: string;
}): React.JSX.Element {
  const { symbol, label, icon } = getEventStatePresentation(state);

  return (
    <span
      className={cn(
        "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] leading-none font-bold",
        icon,
        className,
      )}
      title={label}
    >
      <span aria-hidden="true">{symbol}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * Advisory row for compliance soft stops. These never block outreach and never change
 * the phase state, so they read amber and sit apart from the phase chip.
 */
export function SoftStopFlagsRow({
  flags,
}: {
  readonly flags: readonly string[];
}): React.JSX.Element | null {
  if (flags.length === 0) return null;

  return (
    <div className="mt-2 inline-flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-md border border-state-flagged-border bg-state-flagged-bg px-2 py-1">
      <span aria-hidden="true" className="text-[11px] font-bold text-state-flagged">
        ⚠
      </span>
      <span className="text-[11px] font-semibold text-state-flagged">
        Soft stops flagged:
      </span>
      <span className="text-[11px] text-state-flagged">{flags.join(", ")}</span>
      <span className="text-[11px] text-state-flagged/80">— tracked, not enforced</span>
    </div>
  );
}
