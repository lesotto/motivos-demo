"use client";

import { useEffect, type ReactNode } from "react";

import DesktopNavigation from "@/components/navigation-bar/desktop-navigation";
import { MobileNavigation } from "@/components/navigation-bar/mobile-navigation";
import { DashboardPageShell } from "@/components/header/dashboard-page-shell";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/store/useSidebarStore";

interface DashboardShellProps {
  readonly children: ReactNode;
}

const SIDEBAR_STORAGE_KEY = "motivos-sidebar";

export function DashboardShell({ children }: DashboardShellProps) {
  const isExpanded = useSidebarStore((state) => state.isExpanded);

  useEffect(() => {
    Promise.resolve(useSidebarStore.persist.rehydrate()).catch((error: unknown) => {
      console.error("Failed to rehydrate sidebar state:", error);
    });

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SIDEBAR_STORAGE_KEY) {
        Promise.resolve(useSidebarStore.persist.rehydrate()).catch((error: unknown) => {
          console.error("Failed to rehydrate sidebar state:", error);
        });
      }
    };

    globalThis.addEventListener("storage", handleStorage);

    return () => {
      globalThis.removeEventListener("storage", handleStorage);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <DesktopNavigation />
      <MobileNavigation />
      <main
        className={cn(
          "min-h-screen transition-all duration-300",
          isExpanded ? "lg:pl-[240px]" : "lg:pl-16",
        )}
      >
        <DashboardPageShell>{children}</DashboardPageShell>
      </main>
    </div>
  );
}
