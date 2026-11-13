"use client";

import { useEffect } from "react";

import { DashboardContentFrame } from "@/components/header/dashboard-content-frame";
import { WorkflowDetailsPanelSkeleton } from "@/components/workflow/audit-log-skeletons";
import { WorkflowDetailsPanel } from "@/components/workflow/workflow-details-panel";
import { WorkflowRunsTable } from "@/components/workflow/workflow-runs-table";
import { cn } from "@/lib/utils";
import { useOutreachStore, useSelectedRun } from "@/store/useAuditLogStore";

export default function AuditLogPage(): React.JSX.Element {
  const getAllRepairOrders = useOutreachStore((s) => s.getAllRepairOrders);
  const resetFilters = useOutreachStore((s) => s.resetFilters);
  const selectedRunId = useOutreachStore((s) => s.selectedRunId);
  const selectedWorkflowPopupRunId = useOutreachStore(
    (s) => s.selectedWorkflowPopupRunId,
  );
  const isLoading = useOutreachStore((s) => s.isLoading);
  const setSelectedRunId = useOutreachStore((s) => s.setSelectedRunId);
  const selectedRun = useSelectedRun();

  // Filters are server-side and live in a store shared with the lead queue, so start
  // from a clean slate rather than inheriting the other page's state.
  useEffect(() => {
    resetFilters();
    getAllRepairOrders().catch(() => {});
  }, [resetFilters, getAllRepairOrders]);

  return (
    <div className="relative h-full bg-background">
      <DashboardContentFrame
        className={cn(
          "h-full",
          selectedWorkflowPopupRunId ? "overflow-hidden" : "overflow-y-auto",
        )}
      >
        <WorkflowRunsTable />
      </DashboardContentFrame>
      {selectedRunId && (
        <div className="fixed inset-0 z-30">
          <button
            type="button"
            aria-label="Dismiss workflow details overlay"
            onClick={() => setSelectedRunId(null)}
            className="absolute inset-0 bg-black/20 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 right-0 flex h-full w-[420px] flex-col border-l border-border bg-card shadow-2xl">
            {isLoading && !selectedRun ? (
              <WorkflowDetailsPanelSkeleton />
            ) : (
              <WorkflowDetailsPanel />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
