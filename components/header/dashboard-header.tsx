"use client";

import { DemoScenariosButton } from "@/components/dashboard/demo-scenarios-button";
import { StoreSwitcher } from "@/components/header/store-switcher";
import { MobileMenuButton } from "@/components/navigation-bar/mobile-menu-button";

interface DashboardHeaderProps {
  readonly title: string;
  readonly showStoreSwitcher?: boolean;
}

export function DashboardHeader({
  title,
  showStoreSwitcher = true,
}: DashboardHeaderProps): React.JSX.Element {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 lg:px-space-6 xl:px-12 2xl:px-16">
      <div className="flex min-w-0 items-center gap-3">
        <MobileMenuButton />
        <h1 className="type-page-title truncate text-foreground">{title}</h1>
      </div>
      {showStoreSwitcher ? (
        <div className="flex shrink-0 items-center gap-2">
          <DemoScenariosButton />
          <StoreSwitcher />
        </div>
      ) : null}
    </header>
  );
}
