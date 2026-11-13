import type { WorkflowParamsConfig } from "@/lib/configuration-types";
import {
  isSendWindowTimeWithinTcpaHours,
  SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE,
} from "@/lib/outreach-window";

export const WORKFLOW_PARAM_LIMITS = {
  conversationTimeoutHours: { min: 1, max: 168 },
  safetyStopRatePercent: { min: 1, max: 100 },
  safetyStopWindowDays: { min: 1, max: 90 },
} as const;

export function parseEscalationCap(value: string): number | null {
  const digits = value.replaceAll(",", "").trim();
  if (digits.length === 0) {
    return null;
  }

  if (!/^\d+$/.test(digits)) {
    return null;
  }

  const parsed = Number(digits);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateEscalationCap(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Escalation cap is required.";
  }

  if (parseEscalationCap(trimmed) === null) {
    return "Enter a whole-dollar amount.";
  }

  return null;
}

export function validateConversationTimeoutHours(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Conversation timeout is required.";
  }

  if (!/^\d+$/.test(trimmed)) {
    return "Enter a whole number of hours.";
  }

  const parsed = Number(trimmed);
  const { min, max } = WORKFLOW_PARAM_LIMITS.conversationTimeoutHours;
  if (parsed < min || parsed > max) {
    return `Enter between ${min} and ${max} hours.`;
  }

  return null;
}

function parseSendWindowTime(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || !/^\d{2}:\d{2}$/.test(trimmed)) {
    return null;
  }

  const [hours, minutes] = trimmed.split(":").map(Number);
  // API stores whole hours only (`quietHours.startHour` / `endHour`).
  if (hours > 23 || minutes !== 0) {
    return null;
  }

  return trimmed;
}

function parseComparableSendWindowTime(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d{2}:\d{2}$/.test(trimmed)) {
    return null;
  }

  return trimmed;
}

export function validateSendWindowTime(value: string): string | null {
  if (value.trim().length === 0) {
    return "Send window time is required.";
  }

  if (parseSendWindowTime(value) === null) {
    return "Choose a valid hour.";
  }

  if (!isSendWindowTimeWithinTcpaHours(value)) {
    return SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE;
  }

  return null;
}

export function validateSendWindowEnd(
  start: string,
  end: string,
): string | null {
  const endError = validateSendWindowTime(end);
  if (endError !== null) {
    return endError;
  }

  const comparableStart = parseComparableSendWindowTime(start);
  if (comparableStart !== null && end <= comparableStart) {
    return "End time must be after start time.";
  }

  return null;
}

function parseRatePercent(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || !/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateSafetyStopAlertRate(
  value: string,
  autoPauseRate: string,
): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Alert rate is required.";
  }

  const parsed = parseRatePercent(trimmed);
  if (parsed === null) {
    return "Enter a whole-number percentage.";
  }

  const { min, max } = WORKFLOW_PARAM_LIMITS.safetyStopRatePercent;
  if (parsed < min || parsed > max) {
    return `Enter between ${min}% and ${max}%.`;
  }

  const autoPause = parseRatePercent(autoPauseRate);
  if (autoPause !== null && parsed >= autoPause) {
    return "Alert rate must be lower than auto-pause rate.";
  }

  return null;
}

export function validateSafetyStopAutoPauseRate(
  value: string,
  alertRate: string,
): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Auto-pause rate is required.";
  }

  const parsed = parseRatePercent(trimmed);
  if (parsed === null) {
    return "Enter a whole-number percentage.";
  }

  const { min, max } = WORKFLOW_PARAM_LIMITS.safetyStopRatePercent;
  if (parsed < min || parsed > max) {
    return `Enter between ${min}% and ${max}%.`;
  }

  const alert = parseRatePercent(alertRate);
  if (alert !== null && parsed <= alert) {
    return "Auto-pause rate must be higher than alert rate.";
  }

  return null;
}

export function validateSafetyStopWindowDays(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return "Window days is required.";
  }

  if (!/^\d+$/.test(trimmed)) {
    return "Enter a whole number of days.";
  }

  const parsed = Number(trimmed);
  const { min, max } = WORKFLOW_PARAM_LIMITS.safetyStopWindowDays;
  if (parsed < min || parsed > max) {
    return `Enter between ${min} and ${max} days.`;
  }

  return null;
}

/** First blocking error for the Workflow parameters form, or null if saveable. */
export function getWorkflowParamsSaveError(
  params: WorkflowParamsConfig,
): string | null {
  return (
    validateConversationTimeoutHours(params.conversationTimeout) ??
    validateSendWindowTime(params.sendWindowStart) ??
    validateSendWindowEnd(params.sendWindowStart, params.sendWindowEnd) ??
    validateSafetyStopAlertRate(
      params.safetyStopAlertRate,
      params.safetyStopAutoPauseRate,
    ) ??
    validateSafetyStopAutoPauseRate(
      params.safetyStopAutoPauseRate,
      params.safetyStopAlertRate,
    ) ??
    validateSafetyStopWindowDays(params.safetyStopWindowDays)
  );
}
