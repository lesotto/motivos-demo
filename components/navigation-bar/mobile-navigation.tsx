"use client";

import { NavigationSidebar } from "@/components/navigation-bar/navigation-sidebar";
import { useSidebarStore } from "@/store/useSidebarStore";
import { cn } from "@/lib/utils";

export function MobileNavigation(): React.JSX.Element | null {
  const isMobileOpen = useSidebarStore((state) => state.isMobileOpen);
  const closeMobile = useSidebarStore((state) => state.closeMobile);

  if (!isMobileOpen) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        aria-label="Close navigation menu"
        className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        onClick={closeMobile}
      />

      <aside
        className={cn(
          "fixed top-0 left-0 z-50 flex h-screen w-[240px] flex-col border-r border-white/10 bg-nav-panel lg:hidden",
        )}
      >
        <NavigationSidebar
          mode="mobile"
          isExpanded
          onToggleExpanded={closeMobile}
          onClose={closeMobile}
        />
      </aside>
    </>
  );
}
