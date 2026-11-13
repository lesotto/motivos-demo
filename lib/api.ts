import { HOST_API } from "@/config";
import {
  ACCOUNT_DEACTIVATED_PATH,
  ACCOUNT_INVITE_EXPIRED_PATH,
  InactiveUserError,
  InviteExpiredError,
  isInviteExpiredApiError,
  isUserInactiveApiError,
} from "@/lib/account-status";
import { logger } from "@/lib/logger";
import { mockFetch } from "@/demo/mock-api";

let externalTokenFetcher: (() => Promise<string | null>) | null = null;
let isRedirectingToDeactivated = false;
let isRedirectingToInviteExpired = false;

export function setTokenFetcher(
  fetcher: () => Promise<string | null>,
): void {
  externalTokenFetcher = fetcher;
}

function redirectOnce(path: string, alreadyRedirecting: boolean): boolean {
  if (globalThis.window === undefined) {
    return alreadyRedirecting;
  }

  if (globalThis.window.location.pathname === path || alreadyRedirecting) {
    return alreadyRedirecting;
  }

  globalThis.window.location.assign(path);
  return true;
}

function redirectToAccountDeactivated(): void {
  isRedirectingToDeactivated = redirectOnce(
    ACCOUNT_DEACTIVATED_PATH,
    isRedirectingToDeactivated,
  );
}

function redirectToInviteExpired(): void {
  isRedirectingToInviteExpired = redirectOnce(
    ACCOUNT_INVITE_EXPIRED_PATH,
    isRedirectingToInviteExpired,
  );
}

async function waitForClerk(maxWaitMs = 5000): Promise<void> {
  if (globalThis.window === undefined) {
    return;
  }

  if (globalThis.window.Clerk?.session) {
    return;
  }

  const startTime = Date.now();

  return new Promise((resolve) => {
    const check = (): void => {
      if (
        globalThis.window.Clerk?.session ||
        Date.now() - startTime >= maxWaitMs
      ) {
        resolve();
        return;
      }
      setTimeout(check, 100);
    };
    check();
  });
}

export async function getAuthToken(): Promise<string | null> {
  await waitForClerk(3000);

  if (externalTokenFetcher) {
    try {
      const token = await externalTokenFetcher();
      if (token) {
        return token;
      }
    } catch (error) {
      logger.error("Token fetcher failed", { error });
    }
  }

  const clerkSession = globalThis.window?.Clerk?.session;
  if (clerkSession) {
    try {
      const token = await clerkSession.getToken();
      if (token) {
        return token;
      }
    } catch (error) {
      logger.error("Clerk token fetch failed", { error });
    }
  }

  return null;
}

interface ApiErrorBody {
  message?: string;
  code?: string;
}

/** Bearer auth plus a JSON content-type, unless the caller set one or is sending a form. */
async function buildRequestHeaders(options: RequestInit): Promise<Headers> {
  const headers = new Headers(options.headers);
  const token = await getAuthToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    options.body &&
    !headers.has("Content-Type") &&
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  return headers;
}

function apiErrorMessage(error: ApiErrorBody, fallback: string): string {
  return typeof error.message === "string" && error.message.length > 0
    ? error.message
    : fallback;
}

/** Always throws — a non-OK response has no useful body for the caller. */
async function throwForErrorResponse(response: Response): Promise<never> {
  const error = (await response
    .json()
    .catch(() => ({ message: "API request failed" }))) as ApiErrorBody;

  // AuthGuard 403s: same pattern as deactivation — dedicated screen, not
  // sign-in, because Clerk still accepts the session.
  if (isUserInactiveApiError(response.status, error)) {
    redirectToAccountDeactivated();
    throw new InactiveUserError(
      apiErrorMessage(error, "Account is deactivated. Contact your administrator."),
    );
  }

  if (isInviteExpiredApiError(response.status, error)) {
    redirectToInviteExpired();
    throw new InviteExpiredError(
      apiErrorMessage(
        error,
        "This invitation has expired. Ask your administrator to resend it.",
      ),
    );
  }

  throw new Error(apiErrorMessage(error, "API request failed"));
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  // Demo build: every call is answered in the browser by the mock API.
  return mockFetch<T>(endpoint, options);
}

export async function liveApiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${HOST_API}${endpoint}`;
  const headers = await buildRequestHeaders(options);

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "network error";
    throw new Error(
      `Cannot reach API at ${url}. Is motivos-api running on ${HOST_API}? (${detail})`,
    );
  }

  if (!response.ok) {
    await throwForErrorResponse(response);
  }

  return response.json() as Promise<T>;
}

export const api = {
  get: <T = unknown>(endpoint: string, options?: RequestInit) =>
    apiFetch<T>(endpoint, { ...options, method: "GET" }),

  post: <T = unknown>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit,
  ) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "POST",
      body: data ? JSON.stringify(data) : undefined,
    }),

  put: <T = unknown>(endpoint: string, data?: unknown, options?: RequestInit) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "PUT",
      body: data ? JSON.stringify(data) : undefined,
    }),

  patch: <T = unknown>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit,
  ) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: data ? JSON.stringify(data) : undefined,
    }),

  delete: <T = unknown>(
    endpoint: string,
    data?: unknown,
    options?: RequestInit,
  ) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: "DELETE",
      body: data ? JSON.stringify(data) : undefined,
    }),
};

declare global {
  interface Window {
    Clerk?: {
      signOut: () => Promise<void>;
      session?: { getToken: () => Promise<string | null> };
      loaded?: boolean;
    };
  }
}
