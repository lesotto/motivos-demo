/** Dedicated screen for Clerk-authenticated users blocked as inactive. */
export const ACCOUNT_DEACTIVATED_PATH = "/403";

/** Dedicated screen when AuthGuard rejects an expired invite temp password. */
export const ACCOUNT_INVITE_EXPIRED_PATH = "/invite-expired";

export const USER_INACTIVE_CODE = "USER_INACTIVE";

/** Fallback match when API exception filters strip `code` from the body. */
export const USER_INACTIVE_MESSAGE =
  "Account is deactivated. Contact your administrator.";

export const INVITE_EXPIRED_CODE = "INVITE_EXPIRED";

/** Fallback match when API exception filters strip `code` from the body. */
export const INVITE_EXPIRED_MESSAGE =
  "This invitation has expired. Ask your administrator to resend it.";

export class InactiveUserError extends Error {
  readonly code = USER_INACTIVE_CODE;

  constructor(message = USER_INACTIVE_MESSAGE) {
    super(message);
    this.name = "InactiveUserError";
  }
}

export class InviteExpiredError extends Error {
  readonly code = INVITE_EXPIRED_CODE;

  constructor(message = INVITE_EXPIRED_MESSAGE) {
    super(message);
    this.name = "InviteExpiredError";
  }
}

export function isUserInactiveApiError(
  status: number,
  body: { code?: string; message?: string },
): boolean {
  if (status !== 403) {
    return false;
  }

  if (body.code === USER_INACTIVE_CODE) {
    return true;
  }

  return body.message === USER_INACTIVE_MESSAGE;
}

export function isInviteExpiredApiError(
  status: number,
  body: { code?: string; message?: string },
): boolean {
  if (status !== 403) {
    return false;
  }

  if (body.code === INVITE_EXPIRED_CODE) {
    return true;
  }

  return body.message === INVITE_EXPIRED_MESSAGE;
}

export function isAccountStatusPath(pathname: string): boolean {
  return (
    pathname === ACCOUNT_DEACTIVATED_PATH ||
    pathname === ACCOUNT_INVITE_EXPIRED_PATH
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function readApiErrorBody(value: unknown): {
  code?: string;
  message?: string;
} {
  if (!isRecord(value)) {
    return {};
  }

  return {
    ...(typeof value.code === "string" ? { code: value.code } : {}),
    ...(typeof value.message === "string" ? { message: value.message } : {}),
  };
}

export function getAuthGuardRedirectPath(
  status: number,
  body: { code?: string; message?: string },
): string | null {
  if (isUserInactiveApiError(status, body)) {
    return ACCOUNT_DEACTIVATED_PATH;
  }

  if (isInviteExpiredApiError(status, body)) {
    return ACCOUNT_INVITE_EXPIRED_PATH;
  }

  return null;
}
