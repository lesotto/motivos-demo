"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export type EscalateDialogMode = "review" | "de-escalate";

interface EscalateReviewDialogProps {
  readonly open: boolean;
  readonly count: number;
  readonly mode: EscalateDialogMode;
  readonly confirmDisabled?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

function buildConfirmMessage(mode: EscalateDialogMode, count: number): string {
  if (mode === "de-escalate") {
    if (count <= 1) {
      return "You confirm that this customer needs human escalation?";
    }

    return "You confirm that these customers need human escalation?";
  }

  if (count <= 1) {
    return "You confirm that this customer was escalated?";
  }

  return "You confirm that these customers were escalated?";
}

function buildDialogTitle(mode: EscalateDialogMode): string {
  if (mode === "de-escalate") {
    return "Confirm de-escalation";
  }

  return "Confirm escalation review";
}

export function EscalateReviewDialog({
  open,
  count,
  mode,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: EscalateReviewDialogProps): React.JSX.Element | null {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && count > 0) {
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [open, count]);

  if (!open || count <= 0) return null;

  return (
    <dialog
      ref={dialogRef}
      onClose={onCancel}
      aria-labelledby="escalate-review-title"
      className={cn(
        "fixed inset-0 z-50 m-auto max-h-none w-[min(100%-2rem,28rem)] rounded-xl border border-border bg-card p-0 shadow-xl",
        "backdrop:bg-black/30 backdrop:backdrop-blur-[1px]",
      )}
    >
      <div className="px-6 py-5">
        <h2
          id="escalate-review-title"
          className="type-card-title tracking-tight text-foreground"
        >
          {buildDialogTitle(mode)}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {buildConfirmMessage(mode, count)}
        </p>
        {count > 1 && (
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            {count} customers selected
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={confirmDisabled}
          className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          No
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={confirmDisabled}
          className="rounded-lg bg-status-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
        >
          Yes
        </button>
      </div>
    </dialog>
  );
}
