"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

import { api } from "@/lib/api";
import {
  getErrorMessage,
  handleApiError,
  handleApiSuccess,
  toError,
} from "@/lib/error-handler";
import type {
  OutreachSafeguard,
  OutreachSafeguardPauseResult,
  OutreachSafeguardResumeResult,
} from "@/types/outreach-safeguards";

function buildSafeguardsEndpoint(rooftopId: string): string {
  return `/outreach/safeguards?${new URLSearchParams({ rooftopId }).toString()}`;
}

interface SafetyStopState {
  // Data
  safeguard: OutreachSafeguard | null;
  rooftopId: string | null;
  fetchError: string | null;

  // Loading states
  isLoading: boolean;
  isPending: boolean;
}

interface SafetyStopActions {
  // Fetch / resume / pause
  getSafeguards: (rooftopId: string) => Promise<void>;
  resumeOutreach: () => Promise<void>;
  pauseOutreach: () => Promise<void>;

  // Utilities
  clearSafeguards: () => void;
}

export const useSafetyStopStore = create<
  SafetyStopState & SafetyStopActions
>()(
  immer((set, get) => ({
    safeguard: null,
    rooftopId: null,
    fetchError: null,

    isLoading: false,
    isPending: false,

    getSafeguards: async (rooftopId) => {
      if (!rooftopId) {
        set({
          rooftopId: null,
          safeguard: null,
          isLoading: false,
          fetchError: null,
        });
        return;
      }

      const isRooftopChange = get().rooftopId !== rooftopId;

      set({
        rooftopId,
        isLoading: true,
        fetchError: null,
        // Drop prior store's state so Stop/Resume don't flash the wrong control.
        ...(isRooftopChange ? { safeguard: null } : {}),
      });

      try {
        const safeguard = await api.get<OutreachSafeguard>(
          buildSafeguardsEndpoint(rooftopId),
          { cache: "no-store" },
        );

        set({
          safeguard,
          isLoading: false,
          fetchError: null,
        });
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to load auto-pause state",
          "Failed to load auto-pause state",
        );
        const message = getErrorMessage(err, "Failed to load auto-pause state");
        set({ isLoading: false, fetchError: message, safeguard: null });
        handleApiError(err, message);
        throw err;
      }
    },

    resumeOutreach: async () => {
      const { rooftopId } = get();

      if (!rooftopId) {
        const err = toError(
          "Select a store before resuming outreach",
          "Select a store before resuming outreach",
        );
        handleApiError(err, err.message);
        throw err;
      }

      set({ isPending: true });

      try {
        const result = await api.patch<OutreachSafeguardResumeResult>(
          buildSafeguardsEndpoint(rooftopId),
          { state: "active" },
        );

        set((state) => {
          state.isPending = false;
          if (state.safeguard) {
            state.safeguard.state = result.state;
            state.safeguard.optOutRate = result.optOutRate;
            state.safeguard.optOutCount = result.optOutCount;
            state.safeguard.processedCount = result.processedCount;
            state.safeguard.resumedAt = result.resumedAt;
            state.safeguard.resumedBy = result.resumedBy;
            state.safeguard.resumedByEmail = result.resumedByEmail;
          }
        });

        if (result.alreadyResumed) {
          handleApiSuccess("Outreach was already active");
        } else {
          handleApiSuccess("Outreach resumed");
        }

        await get().getSafeguards(rooftopId);
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to resume outreach",
          "Failed to resume outreach",
        );
        const message = getErrorMessage(err, "Failed to resume outreach");
        set({ isPending: false });
        handleApiError(err, message);
        throw err;
      }
    },

    pauseOutreach: async () => {
      const { rooftopId } = get();

      if (!rooftopId) {
        const err = toError(
          "Select a store before stopping outreach",
          "Select a store before stopping outreach",
        );
        handleApiError(err, err.message);
        throw err;
      }

      set({ isPending: true });

      try {
        const result = await api.patch<OutreachSafeguardPauseResult>(
          buildSafeguardsEndpoint(rooftopId),
          { state: "paused" },
        );

        set((state) => {
          state.isPending = false;
          if (state.safeguard) {
            state.safeguard.state = result.state;
            state.safeguard.optOutRate = result.optOutRate;
            state.safeguard.optOutCount = result.optOutCount;
            state.safeguard.processedCount = result.processedCount;
            state.safeguard.pausedAt = result.pausedAt;
          }
        });

        if (result.alreadyPaused) {
          handleApiSuccess("Outreach was already paused");
        } else {
          handleApiSuccess("Outreach stopped");
        }

        await get().getSafeguards(rooftopId);
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to stop outreach",
          "Failed to stop outreach",
        );
        const message = getErrorMessage(err, "Failed to stop outreach");
        set({ isPending: false });
        handleApiError(err, message);
        throw err;
      }
    },

    clearSafeguards: () => {
      set({
        safeguard: null,
        rooftopId: null,
        fetchError: null,
        isLoading: false,
        isPending: false,
      });
    },
  })),
);
