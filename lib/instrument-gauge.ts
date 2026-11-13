/** Nest-style dial geometry + overview label formatters. */

export interface GaugePoint {
  readonly x: number;
  readonly y: number;
}

export interface GaugeTick {
  readonly a: GaugePoint;
  readonly b: GaugePoint;
  readonly major: boolean;
  readonly key: number;
  readonly ratio: number;
}

/** Wide bottom opening — thermostat / modern cluster arc. */
export const GAUGE_GAP_DEG = 96;
export const GAUGE_ARC_START_DEG = 90 + GAUGE_GAP_DEG / 2;
export const GAUGE_ARC_SWEEP_DEG = 360 - GAUGE_GAP_DEG;

export const CONVERSION_GAUGE_FULL_PERCENT = 100;
export const ESCALATION_GAUGE_FULL = 8;
export const ROS_GAUGE_FULL = 80;

const DEFAULT_TICK_COUNT = 52;
const MAJOR_EVERY = 4;
/** Keep SVG coords identical across Node SSR vs browser trig (hydration). */
const COORD_SCALE = 1_000;

function roundCoord(value: number): number {
  return Math.round(value * COORD_SCALE) / COORD_SCALE;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function toGaugeProgress(value: number, fullScale: number): number {
  if (fullScale <= 0) {
    return 0;
  }

  return clamp01(value / fullScale);
}

export function polar(
  center: number,
  radius: number,
  deg: number,
): GaugePoint {
  const rad = (deg * Math.PI) / 180;
  return {
    x: roundCoord(center + radius * Math.cos(rad)),
    y: roundCoord(center + radius * Math.sin(rad)),
  };
}

export function describeGaugeArc(center: number, radius: number): string {
  const start = polar(center, radius, GAUGE_ARC_START_DEG);
  const end = polar(center, radius, GAUGE_ARC_START_DEG + GAUGE_ARC_SWEEP_DEG);
  const largeArc = GAUGE_ARC_SWEEP_DEG > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

export function pointOnGaugeArc(
  center: number,
  radius: number,
  ratio: number,
): GaugePoint {
  return polar(
    center,
    radius,
    GAUGE_ARC_START_DEG + clamp01(ratio) * GAUGE_ARC_SWEEP_DEG,
  );
}

export function buildGaugeTicks(
  center: number,
  radius: number,
  tickLength: number,
  count: number = DEFAULT_TICK_COUNT,
): GaugeTick[] {
  return Array.from({ length: count }, (_, index) => {
    const ratio = index / (count - 1);
    const major = index % MAJOR_EVERY === 0;
    const length = major ? tickLength + 2.5 : tickLength;

    return {
      a: pointOnGaugeArc(center, radius, ratio),
      b: pointOnGaugeArc(center, radius + length, ratio),
      major,
      key: index,
      ratio: roundCoord(ratio),
    };
  });
}

export function formatUpdatedLabel(generatedAt: string): string {
  const elapsedMs = Date.now() - Date.parse(generatedAt);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return "just now";
  }

  const totalMinutes = Math.floor(elapsedMs / 60_000);
  if (totalMinutes < 1) {
    return "just now";
  }
  if (totalMinutes === 1) {
    return "1 min ago";
  }
  if (totalMinutes < 60) {
    return `${totalMinutes} min ago`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hourLabel = hours === 1 ? "1 hour" : `${hours} hours`;

  if (minutes === 0) {
    return `${hourLabel} ago`;
  }
  if (minutes === 1) {
    return `${hourLabel} and 1 min ago`;
  }

  return `${hourLabel} and ${minutes} min ago`;
}

export function formatRosDateLabel(generatedAt: string): string {
  const date = new Date(generatedAt);
  if (!Number.isFinite(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
