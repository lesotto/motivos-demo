"use client";

import { usePathname } from "next/navigation";

import {
  ALL_ROOFTOPS_ID,
  getRooftopLabel,
  getRooftopOptionLabel,
  isRooftop,
  outreachSlugToRooftop,
  ROOFTOP_FILTER_OPTIONS,
  rooftopToOutreachSlug,
  type RooftopOption,
} from "@/lib/rooftops";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { writeAdminRooftopPreference } from "@/lib/admin-rooftop-preference";
import { isAdmin } from "@/lib/users";
import { cn } from "@/lib/utils";
import { useOutreachStore } from "@/store/useAuditLogStore";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";
import { useInsightsStore } from "@/store/useInsightsStore";
import { useOperatorConfigStore } from "@/store/useOperatorConfigStore";
import { useUserStore } from "@/store/useUserStore";

function applyAdminRooftopScope(slug: string | null): void {
  useDashboardStatsStore.getState().setRooftopId(slug);
  useOperatorConfigStore.getState().setRooftopId(slug);
  useOutreachStore.getState().setRooftopId(slug);
  useInsightsStore.getState().setRooftopId(slug);
}

function syncConfigurationRooftop(slug: string | null): void {
  if (slug === null) {
    useConfigurationStore.getState().setSelectedWorkflowParamsRooftopId(null);
    return;
  }

  const rooftop = outreachSlugToRooftop(slug);
  if (rooftop !== null) {
    useConfigurationStore.getState().setSelectedWorkflowParamsRooftopId(rooftop);
  }
}

export function StoreSwitcher(): React.JSX.Element {
  const pathname = usePathname();
  const { role } = useCurrentUserRole();
  const userId = useUserStore((state) => state.profile.id);
  const profileRooftop = useUserStore((state) => state.profile.rooftop);
  const statsRooftopId = useDashboardStatsStore((state) => state.rooftopId);
  const syncsConfiguration = pathname.startsWith("/dashboard/configuration");

  if (!isAdmin(role)) {
    const label =
      profileRooftop === null ? "Your store" : getRooftopLabel(profileRooftop);

    return (
      <div
        className="type-nav flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground shadow-sm"
        aria-label={`Store: ${label}`}
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-fuze-teal" />
        {label}
      </div>
    );
  }

  const selectedId =
    statsRooftopId === null
      ? ALL_ROOFTOPS_ID
      : (ROOFTOP_FILTER_OPTIONS.find(
          (option) =>
            option.id !== ALL_ROOFTOPS_ID &&
            rooftopToOutreachSlug(option.id) === statsRooftopId,
        )?.id ?? ALL_ROOFTOPS_ID);

  const handleSelect = (option: RooftopOption): void => {
    if (option.id === ALL_ROOFTOPS_ID) {
      applyAdminRooftopScope(null);
      if (syncsConfiguration) {
        syncConfigurationRooftop(null);
      }
      if (userId !== null) {
        writeAdminRooftopPreference(userId, null);
      }
      return;
    }

    if (!isRooftop(option.id)) {
      return;
    }

    const slug = rooftopToOutreachSlug(option.id);
    applyAdminRooftopScope(slug);
    if (syncsConfiguration) {
      syncConfigurationRooftop(slug);
    }
    if (userId !== null) {
      writeAdminRooftopPreference(userId, slug);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="type-nav flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground shadow-sm outline-none hover:bg-muted data-popup-open:bg-muted">
        <span className="h-2 w-2 shrink-0 rounded-full bg-fuze-teal" />
        {getRooftopOptionLabel(selectedId, ROOFTOP_FILTER_OPTIONS)}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="min-w-[220px] rounded-xl border border-border bg-card p-2 shadow-lg"
      >
        {ROOFTOP_FILTER_OPTIONS.map((rooftop) => (
          <DropdownMenuItem
            key={rooftop.id}
            onClick={() => {
              handleSelect(rooftop);
            }}
            className={cn(
              "type-nav cursor-pointer rounded-lg px-3 py-2.5 text-foreground focus:bg-teal-tint focus:text-teal-deep",
              selectedId === rooftop.id &&
                "bg-teal-tint font-semibold text-teal-deep",
            )}
          >
            {rooftop.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
