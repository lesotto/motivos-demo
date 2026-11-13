"use client";

import { useUser } from "@/demo/clerk";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import {
  ACCOUNT_DEACTIVATED_PATH,
  isAccountStatusPath,
} from "@/lib/account-status";
import { api } from "@/lib/api";
import { readAdminRooftopPreference } from "@/lib/admin-rooftop-preference";
import {
  isOutreachRooftopSlug,
  isRooftop,
  rooftopToOutreachSlug,
} from "@/lib/rooftops";
import type { UserProfile } from "@/lib/user-profile";
import {
  DEFAULT_USER_ROLE,
  isAdmin,
  isUserRole,
  type UserRole,
} from "@/lib/users";
import { useOutreachStore } from "@/store/useAuditLogStore";
import { useDashboardStatsStore } from "@/store/useDashboardStatsStore";
import { useInsightsStore } from "@/store/useInsightsStore";
import { useOperatorConfigStore } from "@/store/useOperatorConfigStore";
import { useUserStore } from "@/store/useUserStore";

function clerkRole(user: {
  publicMetadata?: Record<string, unknown>;
}): UserRole {
  const value = user.publicMetadata?.role;
  return typeof value === "string" && isUserRole(value)
    ? value
    : DEFAULT_USER_ROLE;
}

function clerkRooftop(user: {
  publicMetadata?: Record<string, unknown>;
}): UserProfile["rooftop"] {
  const value = user.publicMetadata?.rooftop;
  return typeof value === "string" && isRooftop(value) ? value : null;
}

function isClerkAccountInactive(user: {
  publicMetadata?: Record<string, unknown>;
}): boolean {
  return user.publicMetadata?.status === "inactive";
}

function applyRooftopScope(profile: UserProfile): void {
  if (isAdmin(profile.role)) {
    const preferred =
      profile.id === null
        ? null
        : readAdminRooftopPreference(profile.id, isOutreachRooftopSlug);

    useDashboardStatsStore.getState().setRooftopId(preferred);
    useOperatorConfigStore.getState().setRooftopId(preferred);
    useOutreachStore.getState().setRooftopId(preferred);
    useInsightsStore.getState().setRooftopId(preferred);
    return;
  }

  if (profile.rooftop === null) {
    return;
  }

  const slug = rooftopToOutreachSlug(profile.rooftop);
  useDashboardStatsStore.getState().setRooftopId(slug);
  useOperatorConfigStore.getState().setRooftopId(slug);
  useOutreachStore.getState().setRooftopId(slug);
  useInsightsStore.getState().setRooftopId(slug);
}

export function ProfileProvider(): null {
  const { user, isLoaded } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const userId = user?.id ?? null;
  const firstName = user?.firstName ?? null;
  const lastName = user?.lastName ?? null;
  const username = user?.username ?? null;
  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const role = user ? clerkRole(user) : DEFAULT_USER_ROLE;
  const rooftop = user ? clerkRooftop(user) : null;
  const isInactive = user ? isClerkAccountInactive(user) : false;
  const mustUpdatePassword =
    user?.publicMetadata?.mustUpdatePassword === true;
  const { setProfile, clearProfile } = useUserStore();

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (userId === null) {
      clearProfile();
      return;
    }

    if (isInactive && pathname !== ACCOUNT_DEACTIVATED_PATH) {
      router.replace(ACCOUNT_DEACTIVATED_PATH);
      return;
    }

    // AuthGuard is the lockout source of truth. Clerk still accepts the
    // temp password after day 7, so we probe an existing user endpoint
    // instead of comparing `tempPasswordExpiresAt` on the client.
    if (
      mustUpdatePassword &&
      !isAccountStatusPath(pathname) &&
      userId !== null
    ) {
      api.get(`/users/${userId}`).catch(() => undefined);
    }

    const profile: UserProfile = {
      id: userId,
      firstName,
      lastName,
      username,
      email,
      role,
      rooftop,
    };

    setProfile(profile);
    applyRooftopScope(profile);
  }, [
    userId,
    isLoaded,
    firstName,
    lastName,
    username,
    email,
    role,
    rooftop,
    isInactive,
    mustUpdatePassword,
    pathname,
    router,
    setProfile,
    clearProfile,
  ]);

  return null;
}
