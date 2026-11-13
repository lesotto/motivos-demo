"use client";

import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/useToastStore";

export function ToastProvider(): React.JSX.Element {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) {
    return <div aria-live="polite" className="sr-only" />;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => (
        <output
          key={item.id}
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg",
            item.variant === "success"
              ? "border-green-200 bg-green-50 text-green-900 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-100"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100",
          )}
        >
          <p className="min-w-0 flex-1">{item.message}</p>
          <button
            type="button"
            onClick={() => {
              dismiss(item.id);
            }}
            className="shrink-0 rounded-md opacity-70 outline-none transition-opacity hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="size-4" />
          </button>
        </output>
      ))}
    </div>
  );
}
