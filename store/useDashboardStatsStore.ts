"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

import { api } from "@/lib/api";
import {
  getErrorMessage,
  handleApiError,
  toError,
} from "@/lib/error-handler";
import type { OutreachStatsResponse } from "@/types/outreach-stats";

interface DashboardStatsState {
  // Data
  stats: OutreachStatsResponse | null;
  /** Outreach slug, or `null` for admin all-stores. */
  rooftopId: string | null;
  fetchError: string | null;
  /** False until profile has applied a rooftop scope. */
  hasRooftopScope: boolean;

  // Loading states
  isLoading: boolean;
}

interface DashboardStatsActions {
  // Fetch
  getDashboardStats: () => Promise<void>;

  // Utilities
  setRooftopId: (rooftopId: string | null) => void;
  setStats: (stats: OutreachStatsResponse | null) => void;
  clearStats: () => void;
}

function buildStatsEndpoint(rooftopId: string | null): string {
  if (!rooftopId) {
    return "/outreach/stats";
  }

  return `/outreach/stats?${new URLSearchParams({ rooftopId }).toString()}`;
}

export const useDashboardStatsStore = create<
  DashboardStatsState & DashboardStatsActions
>()(
  immer((set, get) => ({
    stats: null,
    rooftopId: null,
    fetchError: null,
    hasRooftopScope: false,

    isLoading: false,

    getDashboardStats: async () => {
      if (!get().hasRooftopScope) {
        return;
      }

      const { rooftopId } = get();

      set({ isLoading: true, fetchError: null });

      try {
        const stats = await api.get<OutreachStatsResponse>(
          buildStatsEndpoint(rooftopId),
          { cache: "no-store" },
        );

        set({
          stats,
          isLoading: false,
          fetchError: null,
        });
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to load dashboard stats",
          "Failed to load dashboard stats",
        );
        const message = getErrorMessage(err, "Failed to load dashboard stats");
        set({ isLoading: false, fetchError: message });
        handleApiError(err, message);
        throw err;
      }
    },

    setRooftopId: (rooftopId) => {
      set({ rooftopId, hasRooftopScope: true });
      get().getDashboardStats().catch(() => {});
    },

    setStats: (stats) => set({ stats }),
    clearStats: () => set({ stats: null }),
  })),
);
