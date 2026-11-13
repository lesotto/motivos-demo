"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { DashboardHeader } from "@/components/header/dashboard-header";
import { getPageTitle } from "@/components/navigation-bar/naveitem";
import { useSidebarStore } from "@/store/useSidebarStore";

interface DashboardPageShellProps {
  readonly children: ReactNode;
}

export function DashboardPageShell({
  children,
}: DashboardPageShellProps): React.JSX.Element {
  const pathname = usePathname();
  const title = getPageTitle(pathname);
  const closeMobile = useSidebarStore((state) => state.closeMobile);

  useEffect(() => {
    closeMobile();
  }, [pathname, closeMobile]);

  // Configuration scopes drafts to the header store; user-management is global.
  const showStoreSwitcher = !pathname.startsWith(
    "/dashboard/user-management",
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <DashboardHeader title={title} showStoreSwitcher={showStoreSwitcher} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
