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
import type { Rooftop } from "@/lib/rooftops";
import {
  buildCreateUserPayload,
  getDeleteUserEndpoint,
  getInviteEndpoint,
  getResendInvitationEndpoint,
  getUsersListEndpoint,
  isListableUser,
  isPendingInviteStatus,
  mapApiUserProfile,
  type ApiUserProfile,
  type UpdateUserMetadataPayload,
  type UpdateUserStatusPayload,
  type UserAccountStatus,
} from "@/lib/user-management";
import {
  getDefaultRooftopForRole,
  isAdmin,
  validateUserInviteDraft,
  type User,
  type UserRole,
} from "@/lib/users";

export interface UserInviteDraft {
  email: string;
  role: UserRole | null;
  rooftop: Rooftop | null;
}

interface GetAllUsersOptions {
  force?: boolean;
}

interface UserManagementState {
  users: User[];
  userInviteDraft: UserInviteDraft;
  isLoading: boolean;
  isInviting: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  isLifecycleUpdating: boolean;
  fetchError: string | null;
}

export interface UserMetadataEdit {
  userId: string;
  role: UserRole;
  rooftop: Rooftop | null;
}

interface UserManagementActions {
  getAllUsers: (
    callerRole: UserRole,
    options?: GetAllUsersOptions,
  ) => Promise<void>;
  inviteUser: (callerRole: UserRole) => Promise<string | null>;
  updateUserRole: (userId: string, role: UserRole) => Promise<void>;
  updateUserRooftop: (userId: string, rooftop: Rooftop) => Promise<void>;
  saveUserEdits: (edits: UserMetadataEdit[]) => Promise<void>;
  setUserStatus: (userId: string, status: UserAccountStatus) => Promise<void>;
  resendInvitation: (userId: string) => Promise<void>;
  deleteUser: (userId: string, userRole: UserRole) => Promise<void>;
  setUserInviteDraft: (updates: Partial<UserInviteDraft>) => void;
  clearUsers: () => void;
}

const DEFAULT_USER_INVITE_DRAFT: UserInviteDraft = {
  email: "",
  role: null,
  rooftop: null,
};

let usersFetchPromise: Promise<void> | null = null;
let lastFetchedCallerRole: UserRole | null = null;

export const useUserManagementStore = create<
  UserManagementState & UserManagementActions
>()(
  immer((set, get) => ({
    users: [],
    userInviteDraft: DEFAULT_USER_INVITE_DRAFT,
    isLoading: false,
    isInviting: false,
    isUpdating: false,
    isDeleting: false,
    isLifecycleUpdating: false,
    fetchError: null,

    getAllUsers: async (callerRole, options = {}) => {
      const { force = false } = options;
      const roleChanged = lastFetchedCallerRole !== callerRole;

      if (!force && !roleChanged && get().users.length > 0) {
        return;
      }

      if (usersFetchPromise !== null) {
        if (!force && !roleChanged) {
          await usersFetchPromise;
          return;
        }

        await usersFetchPromise;
      }

      set({ isLoading: true, fetchError: null });

      usersFetchPromise = (async () => {
        try {
          const endpoint = getUsersListEndpoint(callerRole);
          const apiUsers = await api.get<ApiUserProfile[]>(endpoint);
          lastFetchedCallerRole = callerRole;
          set({
            users: apiUsers.map(mapApiUserProfile).filter(isListableUser),
            isLoading: false,
            fetchError: null,
          });
        } catch (error) {
          const err = toError(
            error instanceof Error ? error : "Failed to fetch users",
            "Failed to fetch users",
          );
          const message = getErrorMessage(err, "Failed to fetch users");
          set({
            isLoading: false,
            fetchError: message,
          });
          handleApiError(err, message);
          throw err;
        } finally {
          usersFetchPromise = null;
        }
      })();

      await usersFetchPromise;
    },

    inviteUser: async (callerRole) => {
      const { userInviteDraft } = get();
      const validationError = validateUserInviteDraft(userInviteDraft);

      if (validationError !== null) {
        return validationError;
      }

      const { role, rooftop } = userInviteDraft;

      if (role === null) {
        return "Complete all invite fields.";
      }

      const endpoint = getInviteEndpoint(callerRole, role);

      if (endpoint === null) {
        return "You are not authorized to invite users with this role.";
      }

      set({ isInviting: true });

      try {
        const payload = buildCreateUserPayload(
          userInviteDraft.email,
          role,
          rooftop,
        );
        await api.post<ApiUserProfile>(endpoint, payload);

        set((state) => {
          state.userInviteDraft = DEFAULT_USER_INVITE_DRAFT;
          state.isInviting = false;
        });

        await get().getAllUsers(callerRole, { force: true });
        handleApiSuccess("Invite sent successfully");
        return null;
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to send invite",
          "Failed to send invite",
        );
        set({ isInviting: false });
        handleApiError(err, "Failed to send invite");
        throw err;
      }
    },

    updateUserRole: async (userId, role) => {
      await get().saveUserEdits([
        {
          userId,
          role,
          rooftop: getDefaultRooftopForRole(role),
        },
      ]);
    },

    updateUserRooftop: async (userId, rooftop) => {
      const existing = get().users.find((user) => user.id === userId);

      if (existing === undefined) {
        throw new Error("User not found");
      }

      await get().saveUserEdits([
        {
          userId,
          role: existing.role,
          rooftop,
        },
      ]);
    },

    saveUserEdits: async (edits) => {
      if (edits.length === 0) {
        return;
      }

      set({ isUpdating: true });

      try {
        let resentCount = 0;

        for (const edit of edits) {
          const existing = get().users.find((user) => user.id === edit.userId);
          const shouldResend =
            existing !== undefined && isPendingInviteStatus(existing.status);

          const payload: UpdateUserMetadataPayload = {
            userId: edit.userId,
            role: edit.role,
            rooftop: isAdmin(edit.role) ? null : edit.rooftop,
          };
          const updated = await api.put<ApiUserProfile>(
            "/users/update-metadata",
            payload,
          );
          const mappedUser = mapApiUserProfile(updated);

          if (shouldResend) {
            await api.post<{ message: string }>(
              getResendInvitationEndpoint(edit.userId),
            );
            mappedUser.status = "pending";
            resentCount += 1;
          }

          set((state) => {
            const index = state.users.findIndex(
              (user) => user.id === edit.userId,
            );
            if (index !== -1) {
              state.users[index] = mappedUser;
            }
          });
        }

        set({ isUpdating: false });

        let saveMessage = "Changes saved";
        if (resentCount === 1) {
          saveMessage = "Changes saved and invite resent";
        } else if (resentCount > 1) {
          saveMessage = "Changes saved and invites resent";
        }

        handleApiSuccess(saveMessage);
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to save changes",
          "Failed to save changes",
        );
        set({ isUpdating: false });
        handleApiError(err, "Failed to save changes");
        throw err;
      }
    },

    setUserStatus: async (userId, status) => {
      set({ isLifecycleUpdating: true });

      try {
        const payload: UpdateUserStatusPayload = { userId, status };
        const updated = await api.patch<ApiUserProfile>(
          "/users/status",
          payload,
        );
        const mappedUser = mapApiUserProfile(updated);

        set((state) => {
          const index = state.users.findIndex((user) => user.id === userId);
          if (index !== -1) {
            state.users[index] = mappedUser;
          }
          state.isLifecycleUpdating = false;
        });

        handleApiSuccess(
          status === "inactive"
            ? "User deactivated successfully"
            : "User reactivated successfully",
        );
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to update user status",
          "Failed to update user status",
        );
        set({ isLifecycleUpdating: false });
        handleApiError(err, "Failed to update user status");
        throw err;
      }
    },

    resendInvitation: async (userId) => {
      set({ isLifecycleUpdating: true });

      try {
        await api.post<{ message: string }>(
          getResendInvitationEndpoint(userId),
        );

        if (lastFetchedCallerRole !== null) {
          await get().getAllUsers(lastFetchedCallerRole, { force: true });
        }

        set({ isLifecycleUpdating: false });
        handleApiSuccess("Invite resent successfully");
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to resend invite",
          "Failed to resend invite",
        );
        set({ isLifecycleUpdating: false });
        handleApiError(err, "Failed to resend invite");
        throw err;
      }
    },

    deleteUser: async (userId, userRole) => {
      if (userRole === "platform-admin") {
        throw new Error(
          "Platform admin accounts cannot be deleted from here.",
        );
      }

      const targetUser = get().users.find((user) => user.id === userId);

      set({ isDeleting: true });

      try {
        const endpoint = `${getDeleteUserEndpoint(userRole)}/${userId}`;
        await api.delete(endpoint);

        set((state) => {
          state.users = state.users.filter((user) => user.id !== userId);
          state.isDeleting = false;
        });

        handleApiSuccess(
          targetUser !== undefined && isPendingInviteStatus(targetUser.status)
            ? "Invite revoked successfully"
            : "User deleted successfully",
        );
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to delete user",
          "Failed to delete user",
        );
        set({ isDeleting: false });
        handleApiError(err, "Failed to delete user");
        throw err;
      }
    },

    setUserInviteDraft: (updates) => {
      set((state) => {
        if (updates.email !== undefined) {
          state.userInviteDraft.email = updates.email;
        }

        if (updates.role !== undefined) {
          const previousRole = state.userInviteDraft.role;
          state.userInviteDraft.role = updates.role;

          // Invite never auto-picks a rooftop. Admin → all rooftops (null).
          // Operator/viewer → stay empty until the user picks one, unless they
          // already chose a rooftop and are only swapping between those roles.
          if (
            updates.role === null ||
            isAdmin(updates.role) ||
            previousRole === null ||
            isAdmin(previousRole)
          ) {
            state.userInviteDraft.rooftop = null;
          }
        }

        if (updates.rooftop !== undefined) {
          const { role } = state.userInviteDraft;

          if (role !== null && !isAdmin(role)) {
            state.userInviteDraft.rooftop = updates.rooftop;
          }
        }
      });
    },

    clearUsers: () => {
      lastFetchedCallerRole = null;
      set({ users: [], fetchError: null });
    },
  })),
);
