"use client";

import { Loader2 } from "lucide-react";

import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { isAdmin } from "@/lib/users";
import { cn } from "@/lib/utils";
import { useOutreachStore } from "@/store/useAuditLogStore";

/** Admin demo control — injects one repair order per ingest outcome for the selected store. */
export function DemoScenariosButton(): React.JSX.Element | null {
  const { role, isRoleResolved } = useCurrentUserRole();
  const rooftopId = useOutreachStore((state) => state.rooftopId);
  const isInjecting = useOutreachStore(
    (state) => state.isInjectingDemoScenarios,
  );
  const injectDemoScenarios = useOutreachStore(
    (state) => state.injectDemoScenarios,
  );

  if (!isRoleResolved || !isAdmin(role)) {
    return null;
  }

  const hasRooftop = rooftopId !== null;
  const isDisabled = !hasRooftop || isInjecting;

  return (
    <button
      type="button"
      onClick={() => {
        injectDemoScenarios().catch(() => {});
      }}
      disabled={isDisabled}
      className={cn(
        "type-nav flex items-center gap-1.5 rounded-lg border border-fuze-teal/25 bg-teal-tint/60 px-2.5 py-1.5 text-teal-deep shadow-none outline-none transition-colors hover:border-fuze-teal/40 hover:bg-teal-tint",
        isDisabled &&
          "cursor-not-allowed opacity-50 hover:border-fuze-teal/25 hover:bg-teal-tint/60",
      )}
      title={
        hasRooftop
          ? "Inject one repair order per demo outcome for this store"
          : "Select a store first"
      }
      aria-label={isInjecting ? "Generating repair orders" : "ROs generation"}
    >
      {isInjecting ? (
        <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
      ) : null}
      <span className="font-medium">
        {isInjecting ? "Generating…" : "ROs generation"}
      </span>
    </button>
  );
}
