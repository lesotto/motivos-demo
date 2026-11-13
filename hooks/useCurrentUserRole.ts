"use client";

import { useUser } from "@/demo/clerk";

import {
  DEFAULT_USER_ROLE,
  isUserRole,
  type UserRole,
} from "@/lib/users";
import { useInitialRole } from "@/providers/InitialRoleProvider";

interface CurrentUserRoleState {
  role: UserRole;
  isRoleResolved: boolean;
}

/** Role from Clerk `publicMetadata.role`, seeded by the server before Clerk loads. */
export function useCurrentUserRole(): CurrentUserRoleState {
  const { user, isLoaded } = useUser();
  const initialRole = useInitialRole();

  if (!isLoaded) {
    return {
      role: initialRole ?? DEFAULT_USER_ROLE,
      isRoleResolved: initialRole !== null,
    };
  }

  const clerkRole = user?.publicMetadata?.role;

  if (typeof clerkRole === "string" && isUserRole(clerkRole)) {
    return { role: clerkRole, isRoleResolved: true };
  }

  return {
    role: DEFAULT_USER_ROLE,
    isRoleResolved: true,
  };
}
