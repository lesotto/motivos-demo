/**
 * Rooftops — matches motivos-api `Rooftop` enum.
 * Admins carry `rooftop: null`; operator/viewer carry one value from this set.
 */
export type Rooftop =
  | "SUMMIT_HONDA"
  | "SUMMIT_HYUNDAI"
  | "RED_ROCK_FORD"
  | "CANYON_SUBARU";

export const ROOFTOPS: Rooftop[] = [
  "SUMMIT_HONDA",
  "SUMMIT_HYUNDAI",
  "RED_ROCK_FORD",
  "CANYON_SUBARU",
];

export const ROOFTOP_LABELS: Record<Rooftop, string> = {
  SUMMIT_HONDA: "Summit Honda",
  SUMMIT_HYUNDAI: "Summit Hyundai",
  RED_ROCK_FORD: "Red Rock Ford",
  CANYON_SUBARU: "Canyon Subaru",
};

/** Dashboard filter sentinel — not a user rooftop assignment. */
export const ALL_ROOFTOPS_ID = "ALL";

export interface RooftopOption {
  id: Rooftop | typeof ALL_ROOFTOPS_ID;
  label: string;
}

/** Assignable rooftops for user scoping and configuration panels. */
export const ROOFTOP_OPTIONS: RooftopOption[] = ROOFTOPS.map((rooftop) => ({
  id: rooftop,
  label: ROOFTOP_LABELS[rooftop],
}));

/** Dashboard store switcher — includes the "All stores" filter sentinel. */
export const ROOFTOP_FILTER_OPTIONS: RooftopOption[] = [
  { id: ALL_ROOFTOPS_ID, label: "All stores" },
  ...ROOFTOP_OPTIONS,
];

export function isRooftop(value: string): value is Rooftop {
  return (ROOFTOPS as readonly string[]).includes(value);
}

export function getRooftopLabel(rooftop: Rooftop | null): string {
  if (rooftop === null) {
    return "All stores";
  }

  return ROOFTOP_LABELS[rooftop];
}

/** `RED_ROCK_FORD` → `red-rock-ford` for outreach API `rooftopId`. */
export function rooftopToOutreachSlug(rooftop: Rooftop): string {
  return rooftop.toLowerCase().replaceAll("_", "-");
}

/** `red-rock-ford` → `RED_ROCK_FORD` for UI / Clerk rooftop ids. */
export function outreachSlugToRooftop(slug: string): Rooftop | null {
  return ROOFTOPS.find((rooftop) => rooftopToOutreachSlug(rooftop) === slug) ?? null;
}

const OUTREACH_ROOFTOP_SLUGS = new Set(ROOFTOPS.map(rooftopToOutreachSlug));

export function isOutreachRooftopSlug(value: string): boolean {
  return OUTREACH_ROOFTOP_SLUGS.has(value);
}

export function getRooftopOptionLabel(
  id: string,
  options: readonly RooftopOption[],
): string {
  return options.find((option) => option.id === id)?.label ?? "All stores";
}
