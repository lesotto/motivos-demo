import type { HardStopId, HardStopsConfig } from "@/lib/configuration-types";

export const HARD_STOP_IDS = [
  "HS-1",
  "HS-2",
  "HS-3",
  "HS-4",
  "HS-5",
] as const satisfies readonly HardStopId[];

export interface HardStopOption {
  id: HardStopId;
  label: string;
  description: string;
}

export const HARD_STOP_OPTIONS: HardStopOption[] = [
  {
    id: "HS-1",
    label: "Opt-out",
    description: "Block outreach when the customer has opted out",
  },
  {
    id: "HS-2",
    label: "Non-clean title",
    description:
      "Block vehicles with salvage, flood, fire, or accident history",
  },
  {
    id: "HS-3",
    label: "Current model year",
    description: "Block vehicles from the current model year",
  },
  {
    id: "HS-4",
    label: "Recent purchase",
    description:
      "Block when the customer purchased from the dealer within the window",
  },
  {
    id: "HS-5",
    label: "Do-not-contact list",
    description: "Block outreach for customers on an active DNC list",
  },
];

export const EMPTY_HARD_STOPS: HardStopsConfig = {
  enabled: {
    "HS-1": false,
    "HS-2": false,
    "HS-3": false,
    "HS-4": false,
    "HS-5": false,
  },
  hs4: {
    recentPurchaseMonths: "",
  },
};

export const DEFAULT_HARD_STOPS: HardStopsConfig = {
  enabled: {
    "HS-1": true,
    "HS-2": true,
    "HS-3": true,
    "HS-4": true,
    "HS-5": true,
  },
  hs4: {
    recentPurchaseMonths: "12",
  },
};

export function cloneHardStops(config: HardStopsConfig): HardStopsConfig {
  return {
    enabled: { ...config.enabled },
    hs4: { ...config.hs4 },
  };
}

function parseWholeNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || !/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateRecentPurchaseMonths(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Recent purchase window is required.";
  }

  if (parseWholeNumber(trimmed) === null) {
    return "Enter a whole number of months.";
  }

  return null;
}

/** First blocking error for the Hard stops form, or null if saveable. */
export function getHardStopsSaveError(
  hardStops: HardStopsConfig,
): string | null {
  return validateRecentPurchaseMonths(hardStops.hs4.recentPurchaseMonths);
}
