"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { UserRole } from "@/lib/users";

/**
 * Role read on the server. Clerk's client session reports no role on the first
 * render after a reload, which would hide role-gated UI for a frame; this seeds
 * the value so `useCurrentUserRole` can answer immediately.
 */
const InitialRoleContext = createContext<UserRole | null>(null);

interface InitialRoleProviderProps {
  readonly role: UserRole | null;
  readonly children: ReactNode;
}

export function InitialRoleProvider({
  role,
  children,
}: InitialRoleProviderProps): React.JSX.Element {
  return (
    <InitialRoleContext value={role}>{children}</InitialRoleContext>
  );
}

export function useInitialRole(): UserRole | null {
  return useContext(InitialRoleContext);
}
