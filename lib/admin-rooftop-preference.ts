const STORAGE_KEY_PREFIX = "motivos:admin-rooftop:";

/** Sentinel written when admin selects "All stores". */
const ALL_STORES_VALUE = "ALL";

function storageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

/**
 * Persist admin store filter across refresh.
 * `null` = All stores; otherwise an outreach slug (e.g. `summit-honda`).
 */
export function readAdminRooftopPreference(
  userId: string,
  isValidSlug: (slug: string) => boolean,
): string | null {
  if (globalThis.window === undefined) {
    return null;
  }

  try {
    const raw = globalThis.window.localStorage.getItem(storageKey(userId));

    if (raw === null || raw === ALL_STORES_VALUE) {
      return null;
    }

    if (!isValidSlug(raw)) {
      return null;
    }

    return raw;
  } catch {
    return null;
  }
}

export function writeAdminRooftopPreference(
  userId: string,
  rooftopId: string | null,
): void {
  if (globalThis.window === undefined) {
    return;
  }

  try {
    globalThis.window.localStorage.setItem(
      storageKey(userId),
      rooftopId ?? ALL_STORES_VALUE,
    );
  } catch {
    // ignore quota / private mode
  }
}
