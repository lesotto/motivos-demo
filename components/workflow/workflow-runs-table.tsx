// components/dashboard/workflow-runs-table.tsx
"use client";

import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConversationCell } from "@/components/dashboard/lead-queue-cells";
import { ConversationModal } from "@/components/dashboard/conversation-modal";
import { RepairOrderFilters } from "@/components/dashboard/repair-order-filters";
import { WorkflowTableStepper } from "@/components/workflow/workflow-pipeline";
import { WorkflowViewModal } from "@/components/workflow/workflow-view-modal";
import {
  WorkflowRunsTablePaginationSkeleton,
  WorkflowRunsTableRowsSkeleton,
} from "@/components/workflow/audit-log-skeletons";
import { type WorkflowRun } from "@/types/workflow";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import {
  DEFAULT_QUIET_TIME_ZONE,
  formatStoreLocalDateTime,
  formatStoreLocalDateTimeWithOffset,
} from "@/lib/outreach-config";
import { getOutcomeStatusPresentation } from "@/lib/timeline-state";
import { cn } from "@/lib/utils";
import { isViewer } from "@/lib/users";
import { TAB } from "@/lib/lead-queue-constants";
import { useOutreachStore } from "@/store/useAuditLogStore";

function AuditExportButton({
  isExporting,
  disabled,
  onExport,
}: {
  readonly isExporting: boolean;
  readonly disabled: boolean;
  readonly onExport: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onExport}
      disabled={disabled || isExporting}
      className="ml-auto flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
      aria-label="Export audit log CSV"
    >
      <Download className="h-3.5 w-3.5 text-gray-500" />
      {isExporting ? "Exporting…" : "Export"}
    </button>
  );
}

function WorkflowRunsTableBody({
  loading,
  rows,
  selectedRunId,
  setSelectedRunId,
  setSelectedConversationRunId,
  setSelectedWorkflowPopupRunId,
}: {
  readonly loading: boolean;
  readonly rows: WorkflowRun[];
  readonly selectedRunId: string | null;
  readonly setSelectedRunId: (id: string | null) => void;
  readonly setSelectedConversationRunId: (id: string | null) => void;
  readonly setSelectedWorkflowPopupRunId: (id: string | null) => void;
}): React.JSX.Element {
  if (loading) {
    return <WorkflowRunsTableRowsSkeleton />;
  }

  if (rows.length === 0) {
    return (
      <TableRow>
        <TableCell
          colSpan={6}
          className="px-4 py-8 text-center text-sm text-muted-foreground"
        >
          No repair orders match these filters.
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {rows.map((row) => {
        const isSelected = row.repairOrderId === selectedRunId;
        // The store's zone, not the browser's — that is the clock the operator works in.
        const timeZone = row.timeZone || DEFAULT_QUIET_TIME_ZONE;

        return (
          <TableRow
            key={row.repairOrderId}
            onClick={() => setSelectedRunId(row.repairOrderId)}
            className={cn(
              "group cursor-pointer border-border align-middle transition-colors",
              isSelected
                ? "bg-teal-tint hover:bg-teal-tint"
                : "hover:bg-muted/40",
            )}
          >
            <TableCell className="min-w-0 whitespace-normal px-2.5 py-2.5 text-left align-middle">
              <span
                className="type-body block leading-snug text-foreground"
                title={formatStoreLocalDateTimeWithOffset(row.lastUpdatedAt, timeZone)}
              >
                {formatStoreLocalDateTime(row.lastUpdatedAt, timeZone)}
              </span>
            </TableCell>

            <TableCell className="min-w-0 whitespace-normal px-2.5 py-2.5 text-left align-middle">
              <p
                className="type-body truncate font-semibold text-foreground"
                title={row.customerName}
              >
                {row.customerName}
              </p>
              <p
                className="mt-0.5 truncate text-xs text-muted-foreground"
                title={row.repairOrderId}
              >
                {row.repairOrderId}
              </p>
            </TableCell>

            <TableCell className="min-w-0 whitespace-normal px-2.5 py-2.5 text-left align-middle">
              <span
                className={cn(
                  "inline-flex max-w-full whitespace-normal rounded-full px-2.5 py-1 text-center text-[11px] leading-snug font-semibold",
                  getOutcomeStatusPresentation(row.status.code).chip,
                )}
                title={row.status.label}
              >
                {row.status.label}
              </span>
            </TableCell>

            <TableCell className="min-w-0 whitespace-normal px-2.5 py-2.5 text-left align-middle">
              <p
                className="type-body line-clamp-2 leading-snug text-muted-foreground"
                title={row.status.reason}
              >
                {row.status.reason}
              </p>
            </TableCell>

            <TableCell className="min-w-0 whitespace-normal px-1.5 py-2.5 text-left align-middle">
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  className="cursor-pointer rounded-full border border-border bg-muted/40 px-2.5 py-1.5 transition-colors hover:bg-muted"
                  aria-label="View workflow map"
                  title="View workflow map"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedWorkflowPopupRunId(row.repairOrderId);
                  }}
                >
                  <WorkflowTableStepper workflow={row} />
                </button>
              </div>
            </TableCell>

            <TableCell className="min-w-0 whitespace-normal px-2 py-2.5 align-middle">
              <div className="flex items-center gap-1">
                <ConversationCell
                  name={row.customerName}
                  onClick={() => setSelectedConversationRunId(row.repairOrderId)}
                />
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </div>
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}

function WorkflowRunsTablePagination({
  page,
  totalPages,
  rangeStart,
  rangeEnd,
  total,
  onPrev,
  onNext,
}: {
  readonly page: number;
  readonly totalPages: number;
  readonly rangeStart: number;
  readonly rangeEnd: number;
  readonly total: number;
  readonly onPrev: () => void;
  readonly onNext: () => void;
}): React.JSX.Element {
  return (
    <div className="mt-4 flex items-center justify-between px-2 text-sm text-muted-foreground">
      <div className="text-sm font-medium text-muted-foreground">
        Showing {rangeStart} to {rangeEnd} of {total} entries
        {totalPages > 1 && (
          <span className="ml-2 text-muted-foreground/80">
            · Page {page} of {totalPages}
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onPrev}
          disabled={page <= 1}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-muted disabled:opacity-50"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={page >= totalPages}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-muted disabled:opacity-50"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function WorkflowRunsTableFooter({
  loading,
  total,
  page,
  totalPages,
  rangeStart,
  rangeEnd,
  onPrev,
  onNext,
}: {
  readonly loading: boolean;
  readonly total: number;
  readonly page: number;
  readonly totalPages: number;
  readonly rangeStart: number;
  readonly rangeEnd: number;
  readonly onPrev: () => void;
  readonly onNext: () => void;
}): React.JSX.Element | null {
  if (loading) return <WorkflowRunsTablePaginationSkeleton />;
  if (total === 0) return null;

  return (
    <WorkflowRunsTablePagination
      page={page}
      totalPages={totalPages}
      rangeStart={rangeStart}
      rangeEnd={rangeEnd}
      total={total}
      onPrev={onPrev}
      onNext={onNext}
    />
  );
}

export function WorkflowRunsTable(): React.JSX.Element {
  // Straight from the API: filtering and counting both happen server-side, so there is
  // nothing left to narrow here.
  const rows = useOutreachStore((s) => s.rows);
  const page = useOutreachStore((s) => s.page);
  const limit = useOutreachStore((s) => s.limit);
  const total = useOutreachStore((s) => s.total);
  const totalPages = useOutreachStore((s) => s.totalPages);
  const selectedRunId = useOutreachStore((s) => s.selectedRunId);
  const isLoading = useOutreachStore((s) => s.isLoading);
  const isExporting = useOutreachStore((s) => s.isExporting);
  const fetchError = useOutreachStore((s) => s.fetchError);
  const setPage = useOutreachStore((s) => s.setPage);
  const exportRepairOrdersCsv = useOutreachStore((s) => s.exportRepairOrdersCsv);
  const setSelectedRunId = useOutreachStore((s) => s.setSelectedRunId);
  const setSelectedConversationRunId = useOutreachStore(
    (s) => s.setSelectedConversationRunId,
  );
  const setSelectedWorkflowPopupRunId = useOutreachStore(
    (s) => s.setSelectedWorkflowPopupRunId,
  );
  const { role, isRoleResolved } = useCurrentUserRole();
  const canExport = isRoleResolved && !isViewer(role);

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);

  const handleNext = (): void => {
    if (page < totalPages) setPage(page + 1);
  };
  const handlePrev = (): void => {
    if (page > 1) setPage(page - 1);
  };

  if (fetchError) {
    return (
      <div className="p-4 text-sm text-status-red-label">Erreur: {fetchError}</div>
    );
  }

  return (
    <>
      <ConversationModal />
      <WorkflowViewModal />

      <section className="w-full" aria-busy={isLoading}>
        <div className={cn("overflow-hidden", TAB.card)}>
          <Table className="w-full table-fixed">
            <colgroup>
              <col className="w-[11%]" />
              <col className="w-[16%]" />
              <col className="w-[16%]" />
              <col className="w-[35%]" />
              <col className="w-[15%]" />
              <col className="w-[7%]" />
            </colgroup>
            <TableHeader>
              <TableRow className="border-border bg-card hover:bg-card">
                {/* Rendered unconditionally: swapping the toolbar for a skeleton on every
                    fetch tore the search input out of the DOM mid-keystroke and dropped
                    focus, and made the filters vanish the moment you touched one. Only
                    the rows below get a loading state. */}
                <TableHead colSpan={6} className="px-3 py-3">
                  <RepairOrderFilters>
                    {canExport && (
                      <AuditExportButton
                        isExporting={isExporting}
                        disabled={isLoading || total === 0}
                        onExport={() => {
                          exportRepairOrdersCsv().catch(() => {});
                        }}
                      />
                    )}
                  </RepairOrderFilters>
                </TableHead>
              </TableRow>

              <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
                <TableHead
                  title="Last updated at"
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-left",
                    TAB.label,
                  )}
                >
                  Updated
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-left",
                    TAB.label,
                  )}
                >
                  Customer
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-left",
                    TAB.label,
                  )}
                >
                  Status
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-left",
                    TAB.label,
                  )}
                >
                  Detail
                </TableHead>
                <TableHead
                  title="Current state"
                  className={cn(
                    "h-auto whitespace-normal px-2 py-2.5 text-left",
                    TAB.label,
                  )}
                >
                  Workflow
                </TableHead>
                <TableHead
                  title="Conversation"
                  className={cn(
                    "h-auto whitespace-normal px-2 py-2.5 text-left",
                    TAB.label,
                  )}
                >
                  Chat
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              <WorkflowRunsTableBody
                loading={isLoading}
                rows={rows}
                selectedRunId={selectedRunId}
                setSelectedRunId={setSelectedRunId}
                setSelectedConversationRunId={setSelectedConversationRunId}
                setSelectedWorkflowPopupRunId={setSelectedWorkflowPopupRunId}
              />
            </TableBody>
          </Table>
        </div>

        <WorkflowRunsTableFooter
          loading={isLoading}
          total={total}
          page={page}
          totalPages={totalPages}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          onPrev={handlePrev}
          onNext={handleNext}
        />
      </section>
    </>
  );
}
