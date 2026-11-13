"use client";

import { Menu } from "lucide-react";

import { useSidebarStore } from "@/store/useSidebarStore";

export function MobileMenuButton(): React.JSX.Element {
  const openMobile = useSidebarStore((state) => state.openMobile);

  return (
    <button
      type="button"
      onClick={openMobile}
      aria-label="Open navigation menu"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-foreground hover:bg-muted lg:hidden"
    >
      <Menu className="size-5" strokeWidth={1.9} />
    </button>
  );
}
