"use client";

import { Loader2, Square } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { isAdmin } from "@/lib/users";
import { cn } from "@/lib/utils";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";
import { useSafetyStopStore } from "@/store/useSafetyStopStore";
import { MANUAL_STOP_MIN_OPT_OUT_RATE } from "@/utils/safety-stop-utils";

const STOP_TOOLTIP =
  `Stop becomes available when the opt-out rate reaches ${MANUAL_STOP_MIN_OPT_OUT_RATE}%.`;

/**
 * Manual Stop — PATCH safeguards `{ state: "paused" }`.
 * Visible whenever the store is not paused (admin + store selected);
 * enabled only when stats.optOut.rate >= MANUAL_STOP_MIN_OPT_OUT_RATE.
 */
export function OutreachStopButton(): React.JSX.Element | null {
  const { role, isRoleResolved } = useCurrentUserRole();
  const rooftopId = useDashboardStatsStore((state) => state.rooftopId);
  const optOutRate = useDashboardStatsStore(
    (state) => state.stats?.optOut.rate ?? 0,
  );
  const safeguard = useSafetyStopStore((state) => state.safeguard);
  const isPending = useSafetyStopStore((state) => state.isPending);
  const pauseOutreach = useSafetyStopStore((state) => state.pauseOutreach);

  const isPaused = safeguard?.state === "paused";
  // Wait for safeguards before rendering — otherwise null state looks like
  // "not paused" and Stop flashes until the GET returns.
  const canShowStop =
    isRoleResolved &&
    isAdmin(role) &&
    rooftopId !== null &&
    safeguard !== null &&
    !isPaused;

  if (!canShowStop) {
    return null;
  }

  const stopEnabled = optOutRate >= MANUAL_STOP_MIN_OPT_OUT_RATE;
  const isDisabled = isPending || !stopEnabled;

  let stopLabel = "Stop";
  if (isPending) {
    stopLabel = "Stopping…";
  } else if (!stopEnabled) {
    stopLabel = `Stop at ${MANUAL_STOP_MIN_OPT_OUT_RATE}%`;
  }

  return (
    <TooltipProvider delay={200}>
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex">
              <button
                type="button"
                onClick={() => {
                  if (!stopEnabled) {
                    return;
                  }
                  pauseOutreach().catch(() => undefined);
                }}
                disabled={isDisabled}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-[filter,opacity]",
                  isDisabled
                    ? "cursor-not-allowed bg-muted text-muted-foreground"
                    : "bg-status-red text-white hover:brightness-105",
                )}
                aria-label="Stop outreach"
              >
                {isPending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <Square className="size-3 fill-current" aria-hidden />
                )}
                {stopLabel}
              </button>
            </span>
          }
        />
        <TooltipContent side="top">{STOP_TOOLTIP}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
