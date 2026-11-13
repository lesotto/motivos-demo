/** API hour (0–23) → `HH:00` store / select value. */
export function outreachHourToTime(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

/** `HH:MM` from store / select → API hour (0–23). */
export function outreachTimeToHour(time: string): number {
  const [hours] = time.split(":").map(Number);
  return hours;
}

/**
 * Inclusive TCPA / PRD SE-03 legal send-window bounds (local time).
 * No outbound SMS before 8:00 AM or after 9:00 PM.
 */
export const SEND_WINDOW_TCPA_START_HOUR = 8;
export const SEND_WINDOW_TCPA_END_HOUR = 21;

export const SEND_WINDOW_TCPA_HELPER_TEXT = "TCPA compliant hours.";

export const SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE =
  "Outside TCPA compliant hours (8:00 AM–9:00 PM). Choose a compliant time.";

/** 12-hour label for a 0–23 hour (e.g. `8:00 AM`). */
export function formatSendWindowHourLabel(hour: number): string {
  const period = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:00 ${period}`;
}

/** 12-hour label for a stored `HH:00` value. */
export function formatSendWindowTimeLabel(time: string): string {
  const trimmed = time.trim();
  if (trimmed.length === 0) {
    return trimmed;
  }

  return formatSendWindowHourLabel(outreachTimeToHour(trimmed));
}

export interface SendWindowHourOption {
  value: string;
  label: string;
}

/** Hour options for send-window selects — TCPA window only (API stores whole hours). */
export const SEND_WINDOW_HOUR_OPTIONS: readonly SendWindowHourOption[] =
  Array.from(
    {
      length: SEND_WINDOW_TCPA_END_HOUR - SEND_WINDOW_TCPA_START_HOUR + 1,
    },
    (_, index) => {
      const hour = SEND_WINDOW_TCPA_START_HOUR + index;
      return {
        value: outreachHourToTime(hour),
        label: formatSendWindowHourLabel(hour),
      };
    },
  );

/** True when `HH:00` falls in the inclusive TCPA send window (8:00 AM–9:00 PM). */
export function isSendWindowTimeWithinTcpaHours(time: string): boolean {
  const trimmed = time.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) {
    return false;
  }

  const [hours, minutes] = trimmed.split(":").map(Number);
  if (minutes !== 0 || hours > 23) {
    return false;
  }

  return (
    hours >= SEND_WINDOW_TCPA_START_HOUR && hours <= SEND_WINDOW_TCPA_END_HOUR
  );
}

/** Hour values (`HH:00`) that cannot be selected as send-window start. */
export function getDisabledSendWindowStartHourValues(
  sendWindowEnd: string,
): string[] {
  if (sendWindowEnd === "") {
    return [];
  }

  return SEND_WINDOW_HOUR_OPTIONS.filter(
    (option) =>
      outreachTimeToHour(option.value) >= outreachTimeToHour(sendWindowEnd),
  ).map((option) => option.value);
}

/** Hour values (`HH:00`) that cannot be selected as send-window end. */
export function getDisabledSendWindowEndHourValues(
  sendWindowStart: string,
): string[] {
  if (sendWindowStart === "") {
    return [];
  }

  return SEND_WINDOW_HOUR_OPTIONS.filter(
    (option) =>
      outreachTimeToHour(option.value) <= outreachTimeToHour(sendWindowStart),
  ).map((option) => option.value);
}

/** True when local hour is in `[windowStart, windowEnd)`. */
export function isOutreachSendWindowOpen(
  windowStart: number,
  windowEnd: number,
  now: Date = new Date(),
): boolean {
  const hour = now.getHours();
  return hour >= windowStart && hour < windowEnd;
}
