"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { DashboardContentFrame } from "@/components/header/dashboard-content-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { outreachSlugToRooftop } from "@/lib/rooftops";
import { isAdmin } from "@/lib/users";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";

interface ConfigurationAccessGuardProps {
  readonly children: React.ReactNode;
}

/**
 * Keep configuration drafts scoped to the header store switcher.
 * ProfileProvider restores the persisted slug into dashboard stats after Clerk
 * loads; this must re-run when that slug lands (not only when role resolves).
 */
function syncConfigurationRooftopFromHeader(slug: string | null): void {
  const { selectedWorkflowParamsRooftopId, setSelectedWorkflowParamsRooftopId } =
    useConfigurationStore.getState();

  if (slug === null) {
    if (selectedWorkflowParamsRooftopId !== null) {
      setSelectedWorkflowParamsRooftopId(null);
    }
    return;
  }

  const rooftop = outreachSlugToRooftop(slug);
  if (rooftop !== null && rooftop !== selectedWorkflowParamsRooftopId) {
    setSelectedWorkflowParamsRooftopId(rooftop);
  }
}

export function ConfigurationAccessGuard({
  children,
}: ConfigurationAccessGuardProps): React.JSX.Element | null {
  const router = useRouter();
  const { role, isRoleResolved } = useCurrentUserRole();
  const canAccessConfiguration = isAdmin(role);
  const headerRooftopSlug = useDashboardStatsStore((state) => state.rooftopId);
  const hasRooftopScope = useDashboardStatsStore(
    (state) => state.hasRooftopScope,
  );

  useEffect(() => {
    if (isRoleResolved && !canAccessConfiguration) {
      router.replace("/dashboard");
    }
  }, [canAccessConfiguration, isRoleResolved, router]);

  useEffect(() => {
    if (!isRoleResolved || !canAccessConfiguration || !hasRooftopScope) {
      return;
    }

    syncConfigurationRooftopFromHeader(headerRooftopSlug);
  }, [
    canAccessConfiguration,
    hasRooftopScope,
    headerRooftopSlug,
    isRoleResolved,
  ]);

  if (!isRoleResolved) {
    return (
      <DashboardContentFrame
        className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col"
        contentClassName="flex w-full flex-col gap-4"
      >
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </DashboardContentFrame>
    );
  }

  if (!canAccessConfiguration) {
    return null;
  }

  return <>{children}</>;
}
