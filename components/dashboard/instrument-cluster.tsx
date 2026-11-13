"use client";

import { useEffect } from "react";

import { InstrumentClusterShell } from "@/components/dashboard/instrument-cluster-shell";
import { InstrumentGauge } from "@/components/dashboard/instrument-gauge";
import { InstrumentTelltales } from "@/components/dashboard/instrument-telltales";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CONVERSION_GAUGE_FULL_PERCENT,
  ESCALATION_GAUGE_FULL,
  formatRosDateLabel,
  formatUpdatedLabel,
  ROS_GAUGE_FULL,
  toGaugeProgress,
} from "@/lib/instrument-gauge";
import { isOutreachSendWindowOpen } from "@/lib/outreach-window";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";
import { useOperatorConfigStore } from "@/store/useOperatorConfigStore";
import { useSafetyStopStore } from "@/store/useSafetyStopStore";

interface InstrumentClusterMetrics {
  readonly escalations: number;
  readonly conversionRate: number;
  readonly windowDays: number;
  readonly rosToday: number;
  readonly rosDateLabel?: string;
  readonly updatedLabel?: string;
  readonly sendWindowOpen?: boolean;
  readonly sendWindowPending?: boolean;
}

interface InstrumentClusterViewProps {
  readonly metrics: InstrumentClusterMetrics;
  readonly isLoading: boolean;
}

function Loadable({
  isLoading,
  skeleton,
  children,
}: {
  readonly isLoading: boolean;
  readonly skeleton: React.ReactNode;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return <>{isLoading ? skeleton : children}</>;
}

function buildClusterSummary(metrics: InstrumentClusterMetrics): string {
  const conversion = metrics.conversionRate.toFixed(1);
  const window =
    metrics.windowDays > 0 ? ` over the last ${metrics.windowDays} days` : "";

  return `${metrics.escalations} escalations pending. Conversion rate ${conversion} percent${window}. ${metrics.rosToday} repair orders today.`;
}

function InstrumentClusterView({
  metrics,
  isLoading,
}: InstrumentClusterViewProps): React.JSX.Element {
  const isPaused = useSafetyStopStore(
    (state) => state.safeguard?.state === "paused",
  );

  const conversionProgress = toGaugeProgress(
    metrics.conversionRate,
    CONVERSION_GAUGE_FULL_PERCENT,
  );
  const escalationProgress = toGaugeProgress(
    metrics.escalations,
    ESCALATION_GAUGE_FULL,
  );
  const rosProgress = toGaugeProgress(metrics.rosToday, ROS_GAUGE_FULL);

  const conversionDetail =
    metrics.windowDays > 0
      ? `Last ${metrics.windowDays} days`
      : "Conversion window";

  const rosDetail = metrics.rosDateLabel ?? "Today";

  const escalationDetail =
    metrics.escalations > 0
      ? `${metrics.escalations} pending`
      : "All clear";

  return (
    <InstrumentClusterShell
      isBusy={isLoading}
      visor={
        <header className="flex min-h-8 flex-col items-center gap-1">
          <p className="type-label text-fuze-teal">
            Motiv.OS · Store overview
          </p>
          <Loadable
            isLoading={isLoading}
            skeleton={<Skeleton className="h-3 w-28 bg-white/10 sm:w-36" />}
          >
            {metrics.updatedLabel ? (
              <p className="type-label text-white/40">
                Updated {metrics.updatedLabel}
              </p>
            ) : null}
          </Loadable>
        </header>
      }
    >
      <p className="sr-only">{buildClusterSummary(metrics)}</p>

      <div className="flex items-end justify-center gap-3 sm:gap-5 md:gap-7 lg:gap-10 xl:gap-14 2xl:gap-16">
        <InstrumentGauge
          size={200}
          frameClassName="max-w-[132px] sm:max-w-[160px] md:max-w-[188px] xl:max-w-[220px] 2xl:max-w-[252px]"
          progress={isLoading ? 0 : escalationProgress}
          accent="red"
          label="Escalations"
          minLabel="0"
          maxLabel={`${ESCALATION_GAUGE_FULL}`}
          detail={escalationDetail}
          isLoading={isLoading}
          valueClassName="text-status-red"
          value={metrics.escalations}
        />

        <InstrumentGauge
          size={240}
          frameClassName="max-w-[156px] sm:max-w-[196px] md:max-w-[228px] xl:max-w-[272px] 2xl:max-w-[312px]"
          progress={isLoading ? 0 : conversionProgress}
          accent="teal"
          label="Conversion rate"
          minLabel="0%"
          maxLabel="100%"
          detail={conversionDetail}
          isLoading={isLoading}
          value={
            <>
              {metrics.conversionRate.toFixed(1)}
              <span className="text-[0.55em] font-medium text-white/50">%</span>
            </>
          }
        />

        <InstrumentGauge
          size={200}
          frameClassName="max-w-[132px] sm:max-w-[160px] md:max-w-[188px] xl:max-w-[220px] 2xl:max-w-[252px]"
          progress={isLoading ? 0 : rosProgress}
          accent="teal"
          label="ROs today"
          minLabel="0"
          maxLabel={`${ROS_GAUGE_FULL}`}
          detail={rosDetail}
          isLoading={isLoading}
          value={metrics.rosToday}
        />
      </div>

      <InstrumentTelltales
        isLoading={isLoading}
        isPaused={isPaused}
        sendWindowOpen={metrics.sendWindowOpen}
        sendWindowPending={metrics.sendWindowPending}
        escalations={metrics.escalations}
      />
    </InstrumentClusterShell>
  );
}

export function InstrumentCluster(): React.JSX.Element {
  const stats = useDashboardStatsStore((s) => s.stats);
  const statsFetchError = useDashboardStatsStore((s) => s.fetchError);
  const getDashboardStats = useDashboardStatsStore((s) => s.getDashboardStats);
  const operatorConfig = useOperatorConfigStore((s) => s.config);
  const operatorConfigFetchError = useOperatorConfigStore((s) => s.fetchError);
  const getOperatorConfig = useOperatorConfigStore((s) => s.getOperatorConfig);

  useEffect(() => {
    getDashboardStats().catch(() => {});
  }, [getDashboardStats]);

  useEffect(() => {
    if (!operatorConfig) {
      getOperatorConfig().catch(() => {});
    }
  }, [getOperatorConfig, operatorConfig]);

  const isStatsPending = stats === null && statsFetchError === null;
  const isSendWindowPending =
    operatorConfig === null && operatorConfigFetchError === null;

  let updatedLabel: string | undefined;
  let rosDateLabel: string | undefined;
  if (stats) {
    updatedLabel = formatUpdatedLabel(stats.generatedAt);
    rosDateLabel = formatRosDateLabel(stats.generatedAt);
  }

  let sendWindowOpen: boolean | undefined;
  if (operatorConfig) {
    sendWindowOpen = isOutreachSendWindowOpen(
      operatorConfig.windowStart,
      operatorConfig.windowEnd,
    );
  }

  const metrics: InstrumentClusterMetrics = {
    escalations: stats?.escalations.pending ?? 0,
    conversionRate: stats?.conversion.rate ?? 0,
    windowDays: stats?.windowDays ?? 0,
    rosToday: stats?.repairOrdersToday ?? 0,
    rosDateLabel,
    updatedLabel,
    sendWindowOpen,
    sendWindowPending: isSendWindowPending,
  };

  return <InstrumentClusterView metrics={metrics} isLoading={isStatsPending} />;
}
