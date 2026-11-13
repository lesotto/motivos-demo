"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

import { WorkflowFlowCanvas } from "@/components/configuration/workflow-flow-canvas";
import {
  mapRunToFlowNodeEvents,
  mapRunToFlowNodeStatuses,
} from "@/lib/map-run-to-flow-status";
import { cn } from "@/lib/utils";
import { useOutreachStore, useWorkflowPopupRun } from "@/store/useAuditLogStore";

export function WorkflowViewModal(): React.JSX.Element | null {
  const run = useWorkflowPopupRun();
  const setSelectedWorkflowPopupRunId = useOutreachStore(
    (s) => s.setSelectedWorkflowPopupRunId,
  );
  const onClose = (): void => setSelectedWorkflowPopupRunId(null);

  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;

    if (run !== null) {
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [run]);

  useEffect(() => {
    if (run === null) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [run]);

  if (run === null) return null;

  const nodeStatuses = mapRunToFlowNodeStatuses(run);
  const nodeEvents = mapRunToFlowNodeEvents(run);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={titleId}
      className={cn(
        "fixed inset-0 z-50 m-auto flex h-[min(75vh,640px)] w-full max-w-[min(100%-2rem,1100px)] flex-col overflow-hidden rounded-xl border border-border bg-card p-0 shadow-2xl",
        "backdrop:bg-black/20 backdrop:backdrop-blur-[2px]",
      )}
    >
      <div className="flex shrink-0 items-start justify-between border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="type-card-title truncate tracking-tight text-foreground"
          >
            {run.customerName}
          </h2>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {run.repairOrderId}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            dialogRef.current?.close();
          }}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Close workflow view"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1">
        <WorkflowFlowCanvas
          requireClickToActivate={false}
          fillContainer
          nodeStatuses={nodeStatuses}
          nodeEvents={nodeEvents}
        />
      </div>
    </dialog>
  );
}
