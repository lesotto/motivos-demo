"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SidebarStore {
  isExpanded: boolean;
  isMobileOpen: boolean;
  setIsExpanded: (expanded: boolean) => void;
  openMobile: () => void;
  closeMobile: () => void;
}

export const useSidebarStore = create<SidebarStore>()(
  persist(
    (set) => ({
      isExpanded: true,
      isMobileOpen: false,
      setIsExpanded: (expanded) => set({ isExpanded: expanded }),
      openMobile: () => set({ isMobileOpen: true }),
      closeMobile: () => set({ isMobileOpen: false }),
    }),
    {
      name: "motivos-sidebar",
      partialize: (state) => ({ isExpanded: state.isExpanded }),
      skipHydration: true,
    },
  ),
);
