"use client";

import { useEffect, useRef } from "react";

import type { ConfigurationChangeRow } from "@/lib/configuration-change-summary";
import { cn } from "@/lib/utils";

interface ConfigurationSaveConfirmDialogProps {
  readonly open: boolean;
  readonly title?: string;
  readonly description?: string;
  readonly changes: readonly ConfigurationChangeRow[];
  readonly isSaving: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

function ChangeRows({
  changes,
}: Readonly<{
  changes: readonly ConfigurationChangeRow[];
}>): React.JSX.Element {
  return (
    <div className="rounded-lg bg-muted/50 p-3 text-sm text-foreground">
      {changes.map((change, index) => (
        <div
          key={`${change.label}-${change.previous}-${change.next}`}
          className={cn(index > 0 && "mt-3 border-t border-border/60 pt-3")}
        >
          <p className="font-medium text-foreground">{change.label}</p>
          <div className="mt-1 flex items-start justify-between gap-3">
            <span className="min-w-0 break-words text-muted-foreground line-through decoration-muted-foreground/50">
              {change.previous}
            </span>
            <span className="shrink-0 text-muted-foreground" aria-hidden="true">
              →
            </span>
            <span className="min-w-0 break-words text-right font-semibold">
              {change.next}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Native `<dialog>` confirm step before persisting configuration drafts —
 * mirrors the dashboard threshold card pattern.
 */
export function ConfigurationSaveConfirmDialog({
  open,
  title = "Confirm configuration change",
  description = "Review the updates below. Confirming will apply them for this store.",
  changes,
  isSaving,
  onConfirm,
  onCancel,
}: ConfigurationSaveConfirmDialogProps): React.JSX.Element | null {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onCancel}
      aria-labelledby="configuration-save-confirm-title"
      className={cn(
        "fixed inset-0 z-50 m-auto max-h-[min(100%-2rem,40rem)] w-[min(100%-2rem,28rem)] overflow-y-auto rounded-xl border border-border bg-card p-0 shadow-xl",
        "backdrop:bg-black/30 backdrop:backdrop-blur-[1px]",
      )}
    >
      <div className="px-6 py-5">
        <h2
          id="configuration-save-confirm-title"
          className="type-card-title tracking-tight text-foreground"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>

        {changes.length === 0 ? null : (
          <div className="mt-4">
            <ChangeRows changes={changes} />
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSaving || changes.length === 0}
          className="rounded-lg bg-fuze-teal px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving…" : "Confirm"}
        </button>
      </div>
    </dialog>
  );
}
