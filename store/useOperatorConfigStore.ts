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
  OutreachOperatorConfig,
  OutreachOperatorConfigPatch,
} from "@/types/outreach-operator-config";

function buildOperatorConfigEndpoint(rooftopId: string): string {
  return `/outreach/config/operator?${new URLSearchParams({ rooftopId }).toString()}`;
}

interface OperatorConfigState {
  // Data
  config: OutreachOperatorConfig | null;
  /** Outreach API slug — set from profile / store switcher. */
  rooftopId: string | null;
  fetchError: string | null;

  // Loading states
  isLoading: boolean;
  isSaving: boolean;
}

interface OperatorConfigActions {
  // Fetch / update
  getOperatorConfig: () => Promise<void>;
  updateOperatorConfig: (patch: OutreachOperatorConfigPatch) => Promise<void>;

  // Utilities
  setRooftopId: (rooftopId: string | null) => void;
  setConfig: (config: OutreachOperatorConfig | null) => void;
  clearConfig: () => void;
}

export const useOperatorConfigStore = create<
  OperatorConfigState & OperatorConfigActions
>()(
  immer((set, get) => ({
    config: null,
    rooftopId: null,
    fetchError: null,

    isLoading: false,
    isSaving: false,

    getOperatorConfig: async () => {
      const { rooftopId } = get();

      if (!rooftopId) {
        set({
          config: null,
          isLoading: false,
          fetchError: null,
        });
        return;
      }

      set({ isLoading: true, fetchError: null });

      try {
        const config = await api.get<OutreachOperatorConfig>(
          buildOperatorConfigEndpoint(rooftopId),
          { cache: "no-store" },
        );

        set({
          config,
          isLoading: false,
          fetchError: null,
        });
      } catch (error) {
        const err = toError(
          error instanceof Error
            ? error
            : "Failed to load operator configuration",
          "Failed to load operator configuration",
        );
        const message = getErrorMessage(
          err,
          "Failed to load operator configuration",
        );
        set({ isLoading: false, fetchError: message });
        handleApiError(err, message);
        throw err;
      }
    },

    updateOperatorConfig: async (patch) => {
      const { rooftopId } = get();

      if (!rooftopId) {
        return;
      }

      set({ isSaving: true, fetchError: null });

      try {
        const config = await api.patch<OutreachOperatorConfig>(
          buildOperatorConfigEndpoint(rooftopId),
          patch,
        );

        set({
          config,
          isSaving: false,
          fetchError: null,
        });
        handleApiSuccess("Configuration saved");
      } catch (error) {
        const err = toError(
          error instanceof Error
            ? error
            : "Failed to save operator configuration",
          "Failed to save operator configuration",
        );
        const message = getErrorMessage(
          err,
          "Failed to save operator configuration",
        );
        set({ isSaving: false, fetchError: message });
        handleApiError(err, message);
        throw err;
      }
    },

    setRooftopId: (rooftopId) => {
      set({ rooftopId });
      get().getOperatorConfig().catch(() => {});
    },

    setConfig: (config) => set({ config }),
    clearConfig: () => set({ config: null }),
  })),
);
