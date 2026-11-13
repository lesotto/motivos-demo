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
import { ROOFTOPS, rooftopToOutreachSlug } from "@/lib/rooftops";

interface HighValueReviewRecord {
  readonly rooftopId: string;
  readonly repairOrderId: string;
  readonly reviewed: boolean;
  readonly reviewedBy?: string;
}

export interface HighValueReviewTarget {
  readonly rooftopId: string;
  readonly repairOrderId: string;
}

interface HighValueReviewsState {
  /**
   * Keys `${rooftopId}|${repairOrderId}` for reviews with `reviewed: true`.
   * Plain record (not `Set`) so Immer works without `enableMapSet()`.
   */
  reviewedKeys: Record<string, true>;
  isLoading: boolean;
  isPersisting: boolean;
}

interface HighValueReviewsActions {
  /** Load reviewed escalations for one store, or all stores when `rooftopId` is null. */
  loadReviewedKeys: (rooftopId: string | null) => Promise<void>;
  /** Persist review / de-escalate via PATCH `/outreach/reviews/reviewed`. */
  setReviewed: (
    targets: readonly HighValueReviewTarget[],
    reviewed: boolean,
    reviewedBy: string,
  ) => Promise<void>;
  isReviewed: (rooftopId: string, repairOrderId: string) => boolean;
  clearReviewedKeys: () => void;
}

function buildReviewSuccessMessage(reviewed: boolean, count: number): string {
  if (reviewed) {
    return count === 1
      ? "Escalation marked as reviewed"
      : `${count} escalations marked as reviewed`;
  }

  return count === 1
    ? "Escalation marked as needs review"
    : `${count} escalations marked as needs review`;
}

function reviewKey(rooftopId: string, repairOrderId: string): string {
  return `${rooftopId}|${repairOrderId}`;
}

function outreachRooftopSlugs(): readonly string[] {
  return ROOFTOPS.map(rooftopToOutreachSlug);
}

function buildReviewsEndpoint(rooftopId: string, reviewed: boolean): string {
  return `/outreach/reviews?${new URLSearchParams({
    rooftopId,
    reviewed: String(reviewed),
  }).toString()}`;
}

export const useHighValueReviewsStore = create<
  HighValueReviewsState & HighValueReviewsActions
>()(
  immer((set, get) => ({
    reviewedKeys: {},
    isLoading: false,
    isPersisting: false,

    isReviewed: (rooftopId, repairOrderId) =>
      get().reviewedKeys[reviewKey(rooftopId, repairOrderId)] === true,

    clearReviewedKeys: () => {
      set({ reviewedKeys: {} });
    },

    loadReviewedKeys: async (rooftopId) => {
      const rooftopIds =
        rooftopId === null ? outreachRooftopSlugs() : [rooftopId];

      set({ isLoading: true });

      try {
        const keys: Record<string, true> = {};

        await Promise.all(
          rooftopIds.map(async (id) => {
            const reviews = await api.get<HighValueReviewRecord[]>(
              buildReviewsEndpoint(id, true),
              { cache: "no-store" },
            );

            for (const review of reviews) {
              keys[reviewKey(review.rooftopId, review.repairOrderId)] = true;
            }
          }),
        );

        set({ reviewedKeys: keys, isLoading: false });
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to load escalation reviews",
          "Failed to load escalation reviews",
        );
        const message = getErrorMessage(err, "Failed to load escalation reviews");
        set({ isLoading: false });
        handleApiError(err, message);
        throw err;
      }
    },

    setReviewed: async (targets, reviewed, reviewedBy) => {
      if (targets.length === 0) {
        return;
      }

      set({ isPersisting: true });

      try {
        await Promise.all(
          targets.map((target) =>
            api.patch<HighValueReviewRecord>("/outreach/reviews/reviewed", {
              rooftopId: target.rooftopId,
              repairOrderId: target.repairOrderId,
              reviewed,
              reviewedBy,
            }),
          ),
        );

        set((state) => {
          for (const target of targets) {
            const key = reviewKey(target.rooftopId, target.repairOrderId);
            if (reviewed) {
              state.reviewedKeys[key] = true;
            } else {
              delete state.reviewedKeys[key];
            }
          }
          state.isPersisting = false;
        });

        handleApiSuccess(buildReviewSuccessMessage(reviewed, targets.length));
      } catch (error) {
        const err = toError(
          error instanceof Error
            ? error
            : "Failed to update escalation review",
          "Failed to update escalation review",
        );
        const message = getErrorMessage(
          err,
          "Failed to update escalation review",
        );
        set({ isPersisting: false });
        handleApiError(err, message);
        throw err;
      }
    },
  })),
);
