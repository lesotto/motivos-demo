"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

export type UserManagementConfirmAction = "revoke" | "deactivate";

interface UserManagementConfirmDialogProps {
  readonly open: boolean;
  readonly action: UserManagementConfirmAction | null;
  readonly subjectLabel: string;
  readonly isPending: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

function getDialogCopy(
  action: UserManagementConfirmAction,
  subjectLabel: string,
): { title: string; description: string; confirmLabel: string } {
  if (action === "revoke") {
    return {
      title: "Revoke invite?",
      description: `This will cancel the invite for ${subjectLabel}. They will need a new invite to join.`,
      confirmLabel: "Revoke invite",
    };
  }

  return {
    title: "Deactivate user?",
    description: `This will deactivate ${subjectLabel}. They will no longer be able to sign in until reactivated.`,
    confirmLabel: "Deactivate",
  };
}

export function UserManagementConfirmDialog({
  open,
  action,
  subjectLabel,
  isPending,
  onConfirm,
  onCancel,
}: UserManagementConfirmDialogProps): React.JSX.Element | null {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    if (open && action !== null) {
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [open, action]);

  if (typeof document === "undefined") {
    return null;
  }

  const copy =
    action === null
      ? null
      : getDialogCopy(action, subjectLabel);

  return createPortal(
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        if (isPending) {
          event.preventDefault();
        }
      }}
      onClose={() => {
        if (!isPending) {
          onCancel();
        }
      }}
      aria-labelledby="user-management-confirm-title"
      className={cn(
        "fixed inset-0 z-50 m-auto max-h-none w-[min(100%-2rem,28rem)] rounded-xl border border-border bg-card p-0 shadow-xl",
        "backdrop:bg-black/30 backdrop:backdrop-blur-[1px]",
      )}
    >
      {copy === null ? null : (
        <>
          <div className="px-6 py-5">
            <h2
              id="user-management-confirm-title"
              className="type-card-title tracking-tight text-foreground"
            >
              {copy.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {copy.description}
            </p>
          </div>

          <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
            <button
              type="button"
              onClick={onCancel}
              disabled={isPending}
              className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isPending}
              className="rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Working…" : copy.confirmLabel}
            </button>
          </div>
        </>
      )}
    </dialog>,
    document.body,
  );
}
