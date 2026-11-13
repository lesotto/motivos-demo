"use client";

import { Loader2 } from "lucide-react";
import { useEffect } from "react";

import { OutreachStopButton } from "@/components/dashboard/outreach-stop-button";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { isAdmin, isViewer } from "@/lib/users";
import { cn } from "@/lib/utils";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";
import { useOperatorConfigStore } from "@/store/useOperatorConfigStore";
import { useSafetyStopStore } from "@/store/useSafetyStopStore";
import {
  getSafetyStopStatus,
  MANUAL_STOP_MIN_OPT_OUT_RATE,
  SAFETY_STOP_STATUS_STYLES,
  toThresholdPercent,
  type SafetyStopStatus,
} from "@/utils/safety-stop-utils";

const DEFAULT_ALERT_THRESHOLD = 5;
const DEFAULT_PAUSE_THRESHOLD = 10;

type SafetyStopStatusStyle =
  (typeof SAFETY_STOP_STATUS_STYLES)[SafetyStopStatus];

function getResumeDisabledReason(
  isAdminUser: boolean,
  hasRooftop: boolean,
  isPaused: boolean,
): string | null {
  if (!isAdminUser) {
    return "Only admins can resume outreach";
  }
  if (!hasRooftop) {
    return "Select a store to resume outreach";
  }
  if (!isPaused) {
    return "Outreach is not paused";
  }
  return null;
}

const STATUS_BADGE: Record<
  SafetyStopStatus,
  { readonly wrap: string; readonly dot: string }
> = {
  healthy: {
    wrap: "bg-teal-tint text-teal-deep",
    dot: "bg-fuze-teal",
  },
  warn: {
    wrap: "bg-status-amber-bg text-status-amber",
    dot: "bg-status-amber",
  },
  tripped: {
    wrap: "bg-status-red-bg text-status-red-label",
    dot: "bg-status-red",
  },
};

function StatusPill({
  status,
  statusStyle,
}: {
  readonly status: SafetyStopStatus;
  readonly statusStyle: SafetyStopStatusStyle;
}): React.JSX.Element {
  const badge = STATUS_BADGE[status];
  const isLive = status === "healthy";

  return (
    <div
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold",
        badge.wrap,
      )}
    >
      <span className="relative flex size-2.5 shrink-0" aria-hidden>
        {isLive ? (
          <span
            className={cn(
              "absolute inline-flex size-full rounded-full opacity-40 motion-safe:animate-ping",
              badge.dot,
            )}
          />
        ) : null}
        <span
          className={cn("relative inline-flex size-2.5 rounded-full", badge.dot)}
        />
      </span>
      {statusStyle.label}
    </div>
  );
}

function ResumeButton({
  isPending,
  canClickResume,
  disabledReason,
  onRestart,
}: {
  readonly isPending: boolean;
  readonly canClickResume: boolean;
  readonly disabledReason: string | null;
  readonly onRestart: () => void;
}): React.JSX.Element {
  const isDisabled = isPending || !canClickResume;
  const ariaLabel = canClickResume
    ? "Resume outreach"
    : (disabledReason ?? "Outreach running");

  return (
    <button
      type="button"
      onClick={onRestart}
      disabled={isDisabled}
      aria-label={ariaLabel}
      aria-disabled={isDisabled}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-[filter,opacity]",
        isDisabled
          ? "cursor-not-allowed bg-muted text-muted-foreground"
          : "bg-fuze-teal text-white hover:brightness-105",
      )}
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : null}
      {isPending ? "Resuming…" : "Resume"}
    </button>
  );
}

function OptOutMeter({
  pipPercent,
  alertPercent,
  warningThreshold,
  stopThreshold,
  pipClassName,
  optOutRate,
}: {
  readonly pipPercent: number;
  readonly alertPercent: number;
  readonly warningThreshold: number;
  readonly stopThreshold: number;
  readonly pipClassName: string;
  readonly optOutRate: number;
}): React.JSX.Element {
  const warnWidth = Math.max(0, 100 - alertPercent);
  const stopGatePercent = toThresholdPercent(
    MANUAL_STOP_MIN_OPT_OUT_RATE,
    stopThreshold,
  );
  const showStopGate =
    MANUAL_STOP_MIN_OPT_OUT_RATE > 0 &&
    MANUAL_STOP_MIN_OPT_OUT_RATE < stopThreshold;

  const meterLabel = `Opt-out rate ${optOutRate.toFixed(1)} percent. Manual stop at ${MANUAL_STOP_MIN_OPT_OUT_RATE} percent. Alert at ${warningThreshold} percent. Pause at ${stopThreshold} percent.`;

  return (
    <div className="mt-4">
      <meter
        className="sr-only"
        min={0}
        max={stopThreshold}
        value={optOutRate}
        aria-label={meterLabel}
      >
        {optOutRate.toFixed(1)}%
      </meter>
      <div className="relative px-1.5" aria-hidden>
        <div className="relative h-4">
          <div className="absolute inset-x-0 top-1/2 flex h-2 -translate-y-1/2 overflow-hidden rounded-full">
            <div
              className="h-full bg-fuze-teal/25"
              style={{ width: `${alertPercent}%` }}
            />
            <div
              className="h-full bg-status-amber/35"
              style={{ width: `${warnWidth}%` }}
            />
          </div>
          {showStopGate ? (
            <div
              className="absolute top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-teal-deep"
              style={{ left: `${stopGatePercent}%` }}
              aria-hidden
            />
          ) : null}
          <div
            className="absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-status-amber"
            style={{ left: `${alertPercent}%` }}
            aria-hidden
          />
          <div
            className="absolute top-1/2 right-0 h-3 w-1 -translate-y-1/2 rounded-full bg-status-red"
            aria-hidden
          />
          <div
            className={cn(
              "absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-sm transition-[left] duration-300",
              pipClassName,
            )}
            style={{ left: `${pipPercent}%` }}
            aria-hidden
          />
        </div>

        <div className="relative mt-2.5 h-4">
          <span className="type-count absolute left-0 text-muted-foreground">
            0%
          </span>
          {showStopGate ? (
            <span
              className="type-count absolute -translate-x-1/2 text-teal-deep"
              style={{ left: `${stopGatePercent}%` }}
            >
              Stop {MANUAL_STOP_MIN_OPT_OUT_RATE}%
            </span>
          ) : null}
          <span
            className="type-count absolute -translate-x-1/2 text-status-amber"
            style={{ left: `${alertPercent}%` }}
          >
            Alert {warningThreshold}%
          </span>
          <span className="type-count absolute right-0 text-status-red-label">
            Pause {stopThreshold}%
          </span>
        </div>
      </div>
    </div>
  );
}

export function SafetyStopPanel(): React.JSX.Element | null {
  const { role, isRoleResolved } = useCurrentUserRole();
  const isAdminUser = isAdmin(role);

  const rooftopId = useDashboardStatsStore((state) => state.rooftopId);
  const currentValue = useDashboardStatsStore(
    (state) => state.stats?.optOut.rate ?? 0,
  );

  const operatorConfig = useOperatorConfigStore((state) => state.config);
  const setOperatorRooftopId = useOperatorConfigStore(
    (state) => state.setRooftopId,
  );

  const safeguard = useSafetyStopStore((state) => state.safeguard);
  const isPending = useSafetyStopStore((state) => state.isPending);
  const getSafeguards = useSafetyStopStore((state) => state.getSafeguards);
  const resumeOutreach = useSafetyStopStore((state) => state.resumeOutreach);
  const clearSafeguards = useSafetyStopStore((state) => state.clearSafeguards);

  useEffect(() => {
    if (!rooftopId) {
      return;
    }

    setOperatorRooftopId(rooftopId);
  }, [rooftopId, setOperatorRooftopId]);

  // Panel is visible to operators; GET /outreach/safeguards is admin-only.
  const canViewPanel = isRoleResolved && !isViewer(role);
  const canFetchSafeguards = isRoleResolved && isAdminUser;

  useEffect(() => {
    if (!canFetchSafeguards || !rooftopId) {
      clearSafeguards();
      return;
    }

    getSafeguards(rooftopId).catch(() => undefined);
  }, [canFetchSafeguards, rooftopId, getSafeguards, clearSafeguards]);

  const warningThreshold =
    operatorConfig?.alertThreshold ?? DEFAULT_ALERT_THRESHOLD;
  const stopThreshold =
    operatorConfig?.pauseThreshold ?? DEFAULT_PAUSE_THRESHOLD;
  const optOutRate = currentValue;
  const hasRooftop = rooftopId !== null;
  const hasSafeguard = safeguard !== null;
  const isPaused = safeguard?.state === "paused";

  const outreachStatus: SafetyStopStatus = isPaused ? "tripped" : "healthy";
  const meterStatus: SafetyStopStatus = isPaused
    ? "tripped"
    : getSafetyStopStatus(optOutRate, warningThreshold, stopThreshold);

  const outreachStatusStyle = SAFETY_STOP_STATUS_STYLES[outreachStatus];
  const meterStatusStyle = SAFETY_STOP_STATUS_STYLES[meterStatus];
  const pipPercent = toThresholdPercent(
    Math.min(optOutRate, stopThreshold),
    stopThreshold,
  );
  const alertPercent = toThresholdPercent(warningThreshold, stopThreshold);
  const canClickResume = isAdminUser && hasRooftop && hasSafeguard && isPaused;
  const showResumeButton = isAdminUser && hasSafeguard && isPaused;
  const disabledReason = getResumeDisabledReason(
    isAdminUser,
    hasRooftop,
    isPaused,
  );

  const handleRestart = (): void => {
    if (!canClickResume) {
      return;
    }

    resumeOutreach().catch(() => undefined);
  };

  if (!canViewPanel) {
    return null;
  }

  const optOutDisplay = Number.isInteger(optOutRate)
    ? `${optOutRate}`
    : optOutRate.toFixed(1);

  return (
    <section
      className="rounded-xl border border-border bg-card p-5"
      aria-label="Safety stop"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-card-title tracking-tight text-foreground">
          Safety stop
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={outreachStatus} statusStyle={outreachStatusStyle} />
          <OutreachStopButton />
          {showResumeButton ? (
            <ResumeButton
              isPending={isPending}
              canClickResume={canClickResume}
              disabledReason={disabledReason}
              onRestart={handleRestart}
            />
          ) : null}
        </div>
      </div>

      <p className="mt-4 flex items-baseline gap-2">
        <span className={cn("type-metric tabular-nums", meterStatusStyle.text)}>
          {optOutDisplay}%
        </span>
        <span className="type-body text-muted-foreground">opt-out rate</span>
      </p>

      <OptOutMeter
        pipPercent={pipPercent}
        alertPercent={alertPercent}
        warningThreshold={warningThreshold}
        stopThreshold={stopThreshold}
        pipClassName={meterStatusStyle.fill}
        optOutRate={optOutRate}
      />

      {isAdminUser &&
      safeguard?.resumedByEmail !== undefined &&
      safeguard.resumedAt !== undefined ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Last resumed by {safeguard.resumedByEmail}
        </p>
      ) : null}
    </section>
  );
}
