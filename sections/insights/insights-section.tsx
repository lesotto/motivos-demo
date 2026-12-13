"use client";

import { useEffect } from "react";

import { DashboardContentFrame } from "@/components/header/dashboard-content-frame";
import { InsightsDataSpendCard } from "@/components/insights/insights-data-spend-card";
import { InsightsKpiCluster } from "@/components/insights/insights-kpi-cluster";
import { InsightsKpiTrend } from "@/components/insights/insights-kpi-trend";
import { InsightsStopReportCard } from "@/components/insights/insights-stop-report-card";
import { InsightsToolbar } from "@/components/insights/insights-toolbar";
import { useInsightsStore } from "@/store/useInsightsStore";

export function InsightsSection(): React.JSX.Element {
  const getKpiMetrics = useInsightsStore((state) => state.getKpiMetrics);
  const hard = useInsightsStore((state) => state.hard);
  const soft = useInsightsStore((state) => state.soft);

  useEffect(() => {
    getKpiMetrics();
  }, [getKpiMetrics]);

  return (
    <DashboardContentFrame contentClassName="flex flex-col gap-4">
      <InsightsToolbar />
      <InsightsKpiCluster />
      <InsightsKpiTrend />
      <InsightsDataSpendCard />
      <div className="grid gap-4 lg:grid-cols-2">
        <InsightsStopReportCard tone="hard" rows={hard} />
        <InsightsStopReportCard tone="soft" rows={soft} />
      </div>
    </DashboardContentFrame>
  );
}
