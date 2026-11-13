import { ROOFTOPS, type Rooftop } from "@/lib/rooftops";

export type UserRole =
  | "platform-admin"
  | "client-admin"
  | "operator"
  | "viewer";

export type UserLifecycleStatus =
  | "active"
  | "inactive"
  | "pending"
  | "incomplete"
  | "expired";

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  rooftop: Rooftop | null;
  status: UserLifecycleStatus;
  lastLoginAt: string | null;
}

export const USER_ROLES: UserRole[] = [
  "platform-admin",
  "client-admin",
  "operator",
  "viewer",
];

export const DEFAULT_USER_ROLE: UserRole = "operator";

export function isUserRole(role: string): role is UserRole {
  return (USER_ROLES as readonly string[]).includes(role);
}

export function isAdmin(role?: UserRole): boolean {
  return role === "client-admin" || role === "platform-admin";
}

export function isViewer(role?: UserRole): boolean {
  return role === "viewer";
}

export function isOperator(role?: UserRole): boolean {
  return role === "operator";
}

/** Insights page + nav — admins and operators; not viewers. */
export function canAccessInsights(role?: UserRole): boolean {
  return isAdmin(role) || isOperator(role);
}

export function getDefaultRooftopForRole(role: UserRole): Rooftop | null {
  if (isAdmin(role)) {
    return null;
  }

  return ROOFTOPS[0] ?? null;
}

export function formatRoleLabel(role: UserRole = DEFAULT_USER_ROLE): string {
  const labels: Record<UserRole, string> = {
    "platform-admin": "Platform Admin",
    "client-admin": "Client Admin",
    operator: "Operator",
    viewer: "Viewer",
  };

  return labels[role];
}

/** Full name when present; `null` when the user has no name yet. */
export function getUserFullName(user: User): string | null {
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  return fullName.length > 0 ? fullName : null;
}

/** Name when available, otherwise email — for aria-labels and short references. */
export function getUserDisplayName(user: User): string {
  return getUserFullName(user) ?? user.email;
}

export function formatUserLastLogin(lastLoginAt: string | null): string {
  if (lastLoginAt === null) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(lastLoginAt));
}

const MAX_EMAIL_LENGTH = 254;

function isValidEmailFormat(value: string): boolean {
  if (value.length > MAX_EMAIL_LENGTH) {
    return false;
  }

  const atIndex = value.indexOf("@");
  if (atIndex <= 0 || atIndex !== value.lastIndexOf("@")) {
    return false;
  }

  const localPart = value.slice(0, atIndex);
  const domainPart = value.slice(atIndex + 1);
  const dotIndex = domainPart.lastIndexOf(".");

  return (
    localPart.length > 0 &&
    domainPart.length > 0 &&
    dotIndex > 0 &&
    dotIndex < domainPart.length - 1 &&
    !localPart.includes(" ") &&
    !domainPart.includes(" ")
  );
}

export function validateInviteEmail(value: string): string | null {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return "Email address is required.";
  }

  if (!isValidEmailFormat(trimmed)) {
    return "Enter a valid email address.";
  }

  return null;
}

export function validateUserInviteDraft(draft: {
  email: string;
  role: UserRole | null;
  rooftop: Rooftop | null;
}): string | null {
  const emailError = validateInviteEmail(draft.email);

  if (emailError !== null) {
    return emailError;
  }

  if (draft.role === null) {
    return "Select a role.";
  }

  if (!isAdmin(draft.role) && draft.rooftop === null) {
    return "Select a rooftop for this role.";
  }

  return null;
}
