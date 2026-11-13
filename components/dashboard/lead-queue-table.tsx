"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RepairOrderFilters } from "@/components/dashboard/repair-order-filters";
import {
  handleApiError,
} from "@/lib/error-handler";
import { cn } from "@/lib/utils";
import { TAB } from "@/lib/lead-queue-constants";
import { toLeadQueueRow } from "@/lib/lead-queue-map";
import { useOutreachStore } from "@/store/useAuditLogStore";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";
import { useHighValueReviewsStore } from "@/store/useHighValueReviewsStore";
import { useUserStore } from "@/store/useUserStore";
import {
  ActionCell,
  EscalateRail,
  EscalateSelectCheckbox,
  MobileLeadCard,
  RangeCell,
  StatusBadge,
} from "./lead-queue-cells";
import { EscalateReviewDialog } from "./escalate-review-dialog";

function buildSelectionActionLabel(count: number): string {
  return `Review selected (${count})`;
}

function resolveRowRooftopId(
  rowRooftopId: string | undefined,
  storeRooftopId: string | null,
): string | null {
  if (typeof rowRooftopId === "string" && rowRooftopId.length > 0) {
    return rowRooftopId;
  }
  return storeRooftopId;
}

export function LeadQueueTable(): React.JSX.Element {
  const apiRows = useOutreachStore((s) => s.rows);
  const page = useOutreachStore((s) => s.page);
  const total = useOutreachStore((s) => s.total);
  const totalPages = useOutreachStore((s) => s.totalPages);
  const isLoading = useOutreachStore((s) => s.isLoading);
  const setPage = useOutreachStore((s) => s.setPage);
  const resetFilters = useOutreachStore((s) => s.resetFilters);
  const getAllRepairOrders = useOutreachStore((s) => s.getAllRepairOrders);
  const storeRooftopId = useOutreachStore((s) => s.rooftopId);
  // Server-side, shared with the audit log — the API narrows the page AND `total`.
  const statusFilter = useOutreachStore((s) => s.statusFilter);
  const getDashboardStats = useDashboardStatsStore((s) => s.getDashboardStats);
  const setReviewed = useHighValueReviewsStore((s) => s.setReviewed);
  const isReviewPersisting = useHighValueReviewsStore((s) => s.isPersisting);
  const reviewerEmail = useUserStore((s) => s.profile.email);
  const reviewerUsername = useUserStore((s) => s.profile.username);
  const reviewerId = useUserStore((s) => s.profile.id);

  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  // Show triage checkboxes whenever Needs review is in the status filter
  // (including Needs review + Reviewed). Reviewed-only stays read-only.
  const isEscalateFilter = statusFilter.includes("needs_review");

  // Filters live in the shared outreach store, so clear whatever the audit log left
  // behind before fetching — otherwise this page would silently inherit them.
  useEffect(() => {
    resetFilters();
    getAllRepairOrders().catch(() => {});
  }, [resetFilters, getAllRepairOrders]);

  const rows = useMemo(() => {
    const mapped = apiRows.map(toLeadQueueRow);

    // No client-side filtering: the API already returned exactly the matching page.
    // Escalation triage is worked oldest-first, so only the ordering is local.
    if (isEscalateFilter) {
      return [...mapped].sort((a, b) => {
        const aTime = a.firstArrivalAt
          ? Date.parse(a.firstArrivalAt)
          : Number.POSITIVE_INFINITY;
        const bTime = b.firstArrivalAt
          ? Date.parse(b.firstArrivalAt)
          : Number.POSITIVE_INFINITY;
        return aTime - bTime;
      });
    }

    return mapped;
  }, [apiRows, isEscalateFilter]);

  const rowsById = useMemo(() => {
    return new Map(rows.map((row) => [row.id, row]));
  }, [rows]);

  const handleToggleSelect = useCallback((rowId: string, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => (prev.includes(rowId) ? prev : [...prev, rowId]));
      return;
    }

    setSelectedIds((prev) => prev.filter((id) => id !== rowId));
  }, []);

  const handleOpenReviewDialog = useCallback(() => {
    if (selectedIds.length > 0) {
      setReviewDialogOpen(true);
    }
  }, [selectedIds.length]);

  const handleDialogConfirm = useCallback(async () => {
    const reviewedBy =
      reviewerEmail ?? reviewerUsername ?? reviewerId ?? "operator";

    const targets = selectedIds.flatMap((repairOrderId) => {
      const row = rowsById.get(repairOrderId);
      if (row === undefined) {
        return [];
      }
      const rooftopId = resolveRowRooftopId(row.rooftopId, storeRooftopId);
      if (rooftopId === null) {
        return [];
      }
      return [{ rooftopId, repairOrderId }];
    });

    if (targets.length === 0) {
      handleApiError(
        new Error("Missing store for selected escalation"),
        "Cannot update escalation review without a store",
      );
      return;
    }

    try {
      await setReviewed(targets, true, reviewedBy);
      await Promise.all([
        getAllRepairOrders().catch(() => {}),
        getDashboardStats().catch(() => {}),
      ]);
      setSelectedIds([]);
      setReviewDialogOpen(false);
    } catch {
      // Errors are toasted inside the store.
    }
  }, [
    getAllRepairOrders,
    getDashboardStats,
    reviewerEmail,
    reviewerId,
    reviewerUsername,
    rowsById,
    selectedIds,
    setReviewed,
    storeRooftopId,
  ]);

  const handleReviewCancel = useCallback(() => {
    if (isReviewPersisting) {
      return;
    }
    setReviewDialogOpen(false);
  }, [isReviewPersisting]);

  // Checkboxes only while the Needs-review filter is active.
  const dialogCount = isEscalateFilter ? selectedIds.length : 0;
  const safeTotalPages = Math.max(1, totalPages);

  const handlePrev = () => {
    if (page > 1) setPage(page - 1);
  };
  const handleNext = () => {
    if (page < safeTotalPages) setPage(page + 1);
  };

  return (
    <>
      <EscalateReviewDialog
        open={reviewDialogOpen && dialogCount > 0}
        count={dialogCount}
        mode="review"
        confirmDisabled={isReviewPersisting}
        onConfirm={() => {
          handleDialogConfirm().catch(() => {});
        }}
        onCancel={handleReviewCancel}
      />

      <section className="w-full" aria-busy={isLoading || isReviewPersisting}>
        <div className={cn("overflow-hidden", TAB.card)}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-2.5">
            <h2 className="type-card-title tracking-tight text-foreground">
              Lead queue
            </h2>
            {isEscalateFilter && selectedIds.length > 0 ? (
              <button
                type="button"
                onClick={handleOpenReviewDialog}
                disabled={isReviewPersisting}
                className="rounded-lg bg-status-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
              >
                {buildSelectionActionLabel(selectedIds.length)}
              </button>
            ) : null}
          </div>

          <div className="border-b border-border px-5 py-2.5">
            <RepairOrderFilters />
          </div>

          <div className="flex flex-col gap-3 p-3 md:hidden">
            {rows.map((row) => {
              const isEscalate = row.highlighted === true;
              const isReviewed = row.status.code === "reviewed";
              const isSelected = selectedIds.includes(row.id);

              return (
                <MobileLeadCard
                  key={row.id}
                  row={row}
                  isReviewed={isReviewed}
                  isSelected={isSelected}
                  showEscalateCheckbox={isEscalateFilter && isEscalate}
                  checkboxMode="review"
                  onToggleSelect={(checked) =>
                    handleToggleSelect(row.id, checked)
                  }
                />
              );
            })}
            {!isLoading && rows.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No leads match your filters.
              </p>
            )}
          </div>

          <div className="hidden md:block">
            <Table className="w-full table-fixed">
              <colgroup>
                {isEscalateFilter && <col className="w-[4%]" />}
                <col className={isEscalateFilter ? "w-[16%]" : "w-[18%]"} />
                <col className={isEscalateFilter ? "w-[30%]" : "w-[32%]"} />
                <col className="w-[16%]" />
                <col className="w-[16%]" />
                <col className="w-[18%]" />
              </colgroup>
              <TableHeader>
                <TableRow className="border-border bg-card hover:bg-card">
                  {isEscalateFilter && (
                    <TableHead className="h-auto px-2 py-2.5 text-center">
                      <span className="sr-only">Select</span>
                    </TableHead>
                  )}
                  <TableHead
                    className={cn("h-auto px-4 py-2.5 text-left", TAB.label)}
                  >
                    Customer Name
                  </TableHead>
                  <TableHead
                    className={cn("h-auto px-4 py-2.5 text-left", TAB.label)}
                  >
                    Vehicle
                  </TableHead>
                  <TableHead
                    className={cn("h-auto px-4 py-2.5 text-left", TAB.label)}
                  >
                    Valuation
                  </TableHead>
                  <TableHead
                    className={cn("h-auto px-4 py-2.5 text-left", TAB.label)}
                  >
                    Status
                  </TableHead>
                  <TableHead
                    className={cn("h-auto px-4 py-2.5 text-left", TAB.label)}
                  >
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {rows.map((row) => {
                  const isEscalate = row.highlighted === true;
                  const isReviewed = row.status.code === "reviewed";
                  const isSelected = selectedIds.includes(row.id);

                  return (
                    <TableRow
                      key={row.id}
                      className="border-border hover:bg-muted/40"
                    >
                      {isEscalateFilter && (
                        <TableCell className="relative px-2 py-2.5 text-center">
                          {isEscalate ? (
                            <EscalateRail
                              isReviewed={false}
                              isSelected={isSelected}
                            />
                          ) : null}
                          {isEscalate && (
                            <EscalateSelectCheckbox
                              checked={isSelected}
                              onChange={(checked) =>
                                handleToggleSelect(row.id, checked)
                              }
                              label={row.client.name}
                              mode="review"
                            />
                          )}
                        </TableCell>
                      )}
                      <TableCell className="relative whitespace-normal px-4 py-2.5 text-left">
                        {isEscalate && !isEscalateFilter ? (
                          <EscalateRail
                            isReviewed={false}
                            isSelected={isSelected}
                          />
                        ) : null}
                        {isReviewed && !isEscalateFilter ? (
                          <EscalateRail isReviewed isSelected={false} />
                        ) : null}
                        <span className="type-body font-semibold text-foreground">
                          {row.client.name}
                        </span>
                      </TableCell>

                      <TableCell className="whitespace-normal px-4 py-2.5 text-left">
                        <span className={TAB.data}>
                          {row.client.vehicle || "—"}
                        </span>
                      </TableCell>

                      <TableCell className="whitespace-nowrap px-4 py-2.5 text-left">
                        <RangeCell range={row.range} />
                      </TableCell>

                      <TableCell className="px-4 py-2.5 text-left">
                        <StatusBadge {...row.status} />
                      </TableCell>

                      <TableCell className="whitespace-normal px-4 py-2.5 text-left">
                        <ActionCell action={row.action} />
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!isLoading && rows.length === 0 && (
                  <TableRow className="hover:bg-card">
                    <TableCell
                      colSpan={isEscalateFilter ? 6 : 5}
                      className="px-4 py-8 text-center text-sm text-muted-foreground"
                    >
                      No leads match your filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {safeTotalPages > 1 && (
          <div className="mt-4 flex items-center justify-between px-2 text-sm text-muted-foreground">
            <div className="text-sm font-medium text-muted-foreground">
              Page {page} of {safeTotalPages}
              {total > 0 ? ` · ${total} total` : ""}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={page === 1 || isLoading}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-muted disabled:opacity-50"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={page >= safeTotalPages || isLoading}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card transition-colors hover:bg-muted disabled:opacity-50"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
