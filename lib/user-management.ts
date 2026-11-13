import type { NotificationRecipientOption } from "@/lib/configuration-types";
import type { Rooftop } from "@/lib/rooftops";
import {
  DEFAULT_USER_ROLE,
  isAdmin,
  isUserRole,
  USER_ROLES,
  type User,
  type UserLifecycleStatus,
  type UserRole,
} from "@/lib/users";

export interface ApiUserProfile {
  id: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  email: string | null;
  role: string;
  rooftop: Rooftop | null;
  lastLoginAt: string | null;
  status: string;
}

export interface CreateUserPayload {
  email: string;
  role?: UserRole;
  rooftop?: Rooftop;
  firstName?: string;
  lastName?: string;
}

export interface UpdateUserMetadataPayload {
  userId: string;
  role?: UserRole;
  rooftop?: Rooftop | null;
}

export type UserAccountStatus = "active" | "inactive";

export interface UpdateUserStatusPayload {
  userId: string;
  status: UserAccountStatus;
}

const USER_LIFECYCLE_STATUSES: UserLifecycleStatus[] = [
  "active",
  "inactive",
  "pending",
  "incomplete",
  "expired",
];

function isUserLifecycleStatus(value: string): value is UserLifecycleStatus {
  return (USER_LIFECYCLE_STATUSES as readonly string[]).includes(value);
}

export function mapApiUserProfile(apiProfile: ApiUserProfile): User {
  return {
    id: apiProfile.id ?? "",
    firstName: apiProfile.firstName ?? "",
    lastName: apiProfile.lastName ?? "",
    email: apiProfile.email ?? "",
    role: isUserRole(apiProfile.role) ? apiProfile.role : DEFAULT_USER_ROLE,
    rooftop: apiProfile.rooftop,
    status: isUserLifecycleStatus(apiProfile.status)
      ? apiProfile.status
      : "pending",
    lastLoginAt: apiProfile.lastLoginAt,
  };
}

export function getUsersListEndpoint(callerRole: UserRole): string {
  // platform-admin → full list (includes client-admins).
  // client-admin → operators + viewers only (API contract; unchanged).
  return callerRole === "platform-admin" ? "/users/all-users" : "/users";
}

/** Platform-admin accounts are never shown in user-management UI. */
export function isListableUser(user: Pick<User, "role">): boolean {
  return user.role !== "platform-admin";
}

/** Whether the caller may mutate the target user via the actions menu. */
export function canManageUser(
  callerRole: UserRole,
  targetRole: UserRole,
): boolean {
  if (targetRole === "platform-admin") {
    return false;
  }

  if (callerRole === "platform-admin") {
    return true;
  }

  if (callerRole === "client-admin") {
    return targetRole === "operator" || targetRole === "viewer";
  }

  return false;
}

export function canAssignRole(
  callerRole: UserRole,
  targetRole: UserRole,
): boolean {
  return canInviteRole(callerRole, targetRole);
}

export function getAssignableRoles(callerRole: UserRole): UserRole[] {
  return USER_ROLES.filter((role) => canAssignRole(callerRole, role));
}

export function canInviteRole(
  callerRole: UserRole,
  inviteRole: UserRole,
): boolean {
  if (inviteRole === "platform-admin") {
    return false;
  }

  if (inviteRole === "client-admin") {
    return callerRole === "platform-admin";
  }

  return inviteRole === "operator" || inviteRole === "viewer";
}

export function getInvitableRoles(callerRole: UserRole): UserRole[] {
  return USER_ROLES.filter((role) => canInviteRole(callerRole, role));
}

export function getInviteEndpoint(
  callerRole: UserRole,
  inviteRole: UserRole,
): "/users/create-admin" | "/users/create-user" | null {
  if (!canInviteRole(callerRole, inviteRole)) {
    return null;
  }

  return inviteRole === "client-admin"
    ? "/users/create-admin"
    : "/users/create-user";
}

export function buildCreateUserPayload(
  email: string,
  role: UserRole,
  rooftop: Rooftop | null,
): CreateUserPayload {
  const normalizedEmail = email.trim().toLowerCase();

  if (isAdmin(role)) {
    return { email: normalizedEmail };
  }

  return {
    email: normalizedEmail,
    role,
    ...(rooftop === null ? {} : { rooftop }),
  };
}

export function getDeleteUserEndpoint(
  userRole: UserRole,
): "/users/delete-admin" | "/users/delete-user" {
  return userRole === "client-admin"
    ? "/users/delete-admin"
    : "/users/delete-user";
}

export function getResendInvitationEndpoint(
  userId: string,
): `/users/resend-invitation/${string}` {
  return `/users/resend-invitation/${userId}`;
}

/** Pending or expired invite rows: Revoke + Resend (resend opens a new window). */
export function isPendingInviteStatus(
  status: UserLifecycleStatus,
): boolean {
  return status === "pending" || status === "expired";
}

/** Soft-deactivate targets (keep row; PATCH /users/status). */
export function canDeactivateUserStatus(
  status: UserLifecycleStatus,
): boolean {
  return status === "active" || status === "incomplete";
}

/** Inactive rows: Reactivate via PATCH /users/status. */
export function canReactivateUserStatus(
  status: UserLifecycleStatus,
): boolean {
  return status === "inactive";
}

export function toNotificationRecipientOptions(
  users: User[],
): NotificationRecipientOption[] {
  return users
    .filter((user) => user.email.length > 0)
    .map((user) => ({
      id: user.email,
      label: user.email,
    }));
}
