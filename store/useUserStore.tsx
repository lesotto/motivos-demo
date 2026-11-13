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
import type { UserProfile } from "@/lib/user-profile";
import { DEFAULT_USER_ROLE } from "@/lib/users";


interface UpdatePasswordPayload {
  id: string;
  newPassword: string;
}

interface UserStore {
  profile: UserProfile;
  isLoadingProfile: boolean;
  isUpdatingPassword: boolean;
  setProfile: (profile: UserProfile) => void;
  setIsLoadingProfile: (loading: boolean) => void;
  clearProfile: () => void;
  updatePassword: (payload: UpdatePasswordPayload) => Promise<void>;
}

const defaultProfile: UserProfile = {
  id: null,
  firstName: null,
  lastName: null,
  username: null,
  email: null,
  role: DEFAULT_USER_ROLE,
  rooftop: null,
};

export const useUserStore = create<UserStore>()(
  immer((set) => ({
    profile: defaultProfile,
    isLoadingProfile: true,
    isUpdatingPassword: false,

    setProfile: (profile) => {
      set({ profile, isLoadingProfile: false });
    },

    setIsLoadingProfile: (loading) => {
      set((state) => {
        state.isLoadingProfile = loading;
      });
    },

    clearProfile: () => {
      set({
        profile: defaultProfile,
        isLoadingProfile: false,
        isUpdatingPassword: false,
      });
    },

    updatePassword: async (payload) => {
      set((state) => {
        state.isUpdatingPassword = true;
      });

      try {
        await api.patch("/users/update-password", payload);
        set((state) => {
          state.isUpdatingPassword = false;
        });
        handleApiSuccess("Password updated");
      } catch (error) {
        const normalized = toError(error as Error, "Failed to update password");
        set((state) => {
          state.isUpdatingPassword = false;
        });
        handleApiError(
          normalized,
          getErrorMessage(normalized, "Failed to update password"),
        );
        throw normalized;
      }
    },
  })),
);
