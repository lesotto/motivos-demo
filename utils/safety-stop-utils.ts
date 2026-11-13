export type SafetyStopStatus = "healthy" | "warn" | "tripped";

/** Front-only gate: enable manual Stop once live opt-out rate reaches this %. */
export const MANUAL_STOP_MIN_OPT_OUT_RATE = 1;

export function getSafetyStopStatus(
  currentValue: number,
  warningThreshold: number,
  stopThreshold: number,
): SafetyStopStatus {
  if (currentValue >= stopThreshold) {
    return "tripped";
  }

  if (currentValue >= warningThreshold) {
    return "warn";
  }

  return "healthy";
}

export function toThresholdPercent(
  value: number,
  stopThreshold: number,
): number {
  if (stopThreshold <= 0) {
    return 0;
  }

  return Math.min(Math.max((value / stopThreshold) * 100, 0), 100);
}

export const SAFETY_STOP_STATUS_STYLES: Record<
  SafetyStopStatus,
  { dot: string; text: string; fill: string; label: string }
> = {
  healthy: {
    dot: "bg-fuze-teal",
    text: "text-teal-deep",
    fill: "bg-fuze-teal",
    label: "Running",
  },
  warn: {
    dot: "bg-status-amber",
    text: "text-status-amber",
    fill: "bg-status-amber",
    label: "Alert",
  },
  tripped: {
    dot: "bg-status-red",
    text: "text-status-red-label",
    fill: "bg-status-red",
    label: "Paused",
  },
};
