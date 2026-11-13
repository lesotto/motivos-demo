"use client";

import { KpiThresholdCard } from "@/components/dashboard/kpi-threshold-card";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { isViewer } from "@/lib/users";

/** Send-window + threshold config — hidden for viewers. */
export function DashboardControlsSection(): React.JSX.Element | null {
  const { role, isRoleResolved } = useCurrentUserRole();

  if (!isRoleResolved || isViewer(role)) {
    return null;
  }

  return <KpiThresholdCard />;
}
