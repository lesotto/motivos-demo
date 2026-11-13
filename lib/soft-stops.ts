import type { SoftStopId, SoftStopsConfig } from "@/lib/configuration-types";

export const SOFT_STOP_IDS = [
  "SS-1",
  "SS-2",
  "SS-3",
  "SS-4",
] as const satisfies readonly SoftStopId[];

export interface SoftStopOption {
  id: SoftStopId;
  label: string;
  description: string;
}

export const SOFT_STOP_OPTIONS: SoftStopOption[] = [
  {
    id: "SS-1",
    label: "Prior offer",
    description: "Flag when a prior offer was sent within the configured days",
  },
  {
    id: "SS-2",
    label: "Low vehicle value",
    description: "Flag when estimated vehicle value is under the max amount",
  },
  {
    id: "SS-3",
    label: "Commercial / fleet",
    description: "Flag commercial or fleet vehicles",
  },
  {
    id: "SS-4",
    label: "Active service contract",
    description: "Flag vehicles with an active service contract",
  },
];

export const EMPTY_SOFT_STOPS: SoftStopsConfig = {
  enabled: {
    "SS-1": false,
    "SS-2": false,
    "SS-3": false,
    "SS-4": false,
  },
  ss1: {
    recentOfferDays: "",
  },
  ss2: {
    maxValue: "",
  },
};

export const DEFAULT_SOFT_STOPS: SoftStopsConfig = {
  enabled: {
    "SS-1": true,
    "SS-2": true,
    "SS-3": true,
    "SS-4": true,
  },
  ss1: {
    recentOfferDays: "90",
  },
  ss2: {
    maxValue: "1000",
  },
};

export function cloneSoftStops(config: SoftStopsConfig): SoftStopsConfig {
  return {
    enabled: { ...config.enabled },
    ss1: { ...config.ss1 },
    ss2: { ...config.ss2 },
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

export function validateRecentOfferDays(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Recent offer window is required.";
  }

  if (parseWholeNumber(trimmed) === null) {
    return "Enter a whole number of days.";
  }

  return null;
}

export function validateLowVehicleValue(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Max vehicle value is required.";
  }

  if (parseWholeNumber(trimmed) === null) {
    return "Enter a whole-dollar amount.";
  }

  return null;
}

/** First blocking error for the Soft stops form, or null if saveable. */
export function getSoftStopsSaveError(
  softStops: SoftStopsConfig,
): string | null {
  return (
    validateRecentOfferDays(softStops.ss1.recentOfferDays) ??
    validateLowVehicleValue(softStops.ss2.maxValue)
  );
}
