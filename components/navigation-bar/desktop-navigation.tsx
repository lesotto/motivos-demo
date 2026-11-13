"use client";

import { NavigationSidebar } from "@/components/navigation-bar/navigation-sidebar";
import { useSidebarStore } from "@/store/useSidebarStore";
import { cn } from "@/lib/utils";

export default function DesktopNavigation(): React.JSX.Element {
  const isExpanded = useSidebarStore((state) => state.isExpanded);
  const setIsExpanded = useSidebarStore((state) => state.setIsExpanded);
  const sidebarWidth = isExpanded ? "w-[240px]" : "w-16";

  const toggleSidebar = () => setIsExpanded(!isExpanded);

  return (
    <aside
      className={cn(
        "fixed top-0 left-0 z-30 hidden h-screen flex-col border-r border-white/10 bg-nav-panel transition-all duration-300 lg:flex",
        sidebarWidth,
      )}
    >
      <NavigationSidebar
        mode="desktop"
        isExpanded={isExpanded}
        onToggleExpanded={toggleSidebar}
      />
    </aside>
  );
}
