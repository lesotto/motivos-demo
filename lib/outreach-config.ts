import type {
  BrandIdentityConfig,
  HardStopsConfig,
  NotificationRoute,
  NotificationRoutingConfig,
  SoftStopsConfig,
  WorkflowParamsConfig,
} from "@/lib/configuration-types";
import {
  cloneHardStops,
  DEFAULT_HARD_STOPS,
  EMPTY_HARD_STOPS,
  getHardStopsSaveError,
} from "@/lib/hard-stops";
import {
  cloneNotificationRouting,
  EMPTY_NOTIFICATION_ROUTING,
} from "@/lib/notification-routing";
import {
  isPrimaryLanguage,
  type PrimaryLanguage,
} from "@/lib/primary-languages";
import { isRooftop, type Rooftop } from "@/lib/rooftops";
import {
  mapSmsContentFromApi,
  toSmsContentPatch,
  type SmsContentConfig,
} from "@/lib/sms-content";
import {
  cloneSoftStops,
  DEFAULT_SOFT_STOPS,
  EMPTY_SOFT_STOPS,
  getSoftStopsSaveError,
} from "@/lib/soft-stops";
import {
  getWorkflowParamsSaveError,
  parseEscalationCap,
  validateEscalationCap,
} from "@/lib/workflow-params";
import type { OutreachConfigPatch } from "@/types/outreach-config";

export interface MappedOutreachConfig {
  brandIdentity: BrandIdentityConfig;
  workflowParams: WorkflowParamsConfig;
  notifications: NotificationRoutingConfig;
  smsContent: SmsContentConfig;
  defaultSmsFrom: string;
  quietHoursTimeZone: string;
}

const DEFAULT_ESCALATION_THRESHOLD = 100_000;
const DEFAULT_QUALIFICATION_WINDOW_HOURS = 48;
const DEFAULT_QUIET_START_HOUR = 8;
const DEFAULT_QUIET_END_HOUR = 21;
export const DEFAULT_QUIET_TIME_ZONE = "America/Chicago";
const DEFAULT_SAFEGUARD_WINDOW_DAYS = 30;
const DEFAULT_SAFEGUARD_ALERT = 5;
const DEFAULT_SAFEGUARD_PAUSE = 10;
const DEFAULT_SMS_FROM = "+15550000000";

/**
 * Clerk / users enum (`SUMMIT_HONDA`) → outreach config slug (`summit-honda`).
 */
export function toOutreachRooftopSlug(rooftopId: string): string {
  return rooftopId.toLowerCase().replaceAll("_", "-");
}

/**
 * Formats an IANA time zone as a UTC offset label for display (e.g. `UTC-6`, `UTC+5:30`).
 * Uses the current offset (DST-aware). Invalid zones fall back to the raw IANA id.
 */
export function formatIanaTimeZoneAsUtcOffset(
  timeZone: string,
  at: Date = new Date(),
): string {
  const trimmed = timeZone.trim();
  if (trimmed.length === 0) {
    return "UTC+0";
  }

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: trimmed,
      timeZoneName: "longOffset",
    }).formatToParts(at);

    const offsetPart = parts.find((part) => part.type === "timeZoneName")?.value;
    if (offsetPart === undefined) {
      return trimmed;
    }

    // longOffset → "GMT", "GMT-6", "GMT-06:00", "GMT+5:30"
    if (offsetPart === "GMT" || offsetPart === "UTC") {
      return "UTC+0";
    }

    const match = /^(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?$/.exec(offsetPart);
    if (match === null) {
      return offsetPart.replace(/^GMT/, "UTC");
    }

    const sign = match[1];
    const hours = Number(match[2]);
    const minutes = match[3] === undefined ? 0 : Number(match[3]);

    if (minutes === 0) {
      return `UTC${sign}${hours}`;
    }

    return `UTC${sign}${hours}:${String(minutes).padStart(2, "0")}`;
  } catch {
    return trimmed;
  }
}

/**
 * Clock time in a dealership IANA zone with explicit offset, e.g. `10:42:07 AM UTC-5`.
 */
export function formatStoreLocalTime(occurredAt: string, timeZone: string): string {
  const at = new Date(occurredAt);
  const clock = at.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
  });
  const offset = formatIanaTimeZoneAsUtcOffset(timeZone, at);
  return `${clock} ${offset}`;
}

/**
 * Compact date + clock in a dealership IANA zone, e.g. `Jul 12, 9:30 AM`. Used for the
 * audit-log "Updated" column, where the RO's own `timeZone` — not the browser's — is
 * the zone the operator thinks in.
 *
 * An invalid zone would make `toLocaleString` throw, so fall back to the browser zone
 * rather than blanking the cell.
 */
export function formatStoreLocalDateTime(
  occurredAt: string,
  timeZone: string,
): string {
  const at = new Date(occurredAt);
  const options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  };

  try {
    return at.toLocaleString(undefined, { ...options, timeZone });
  } catch {
    return at.toLocaleString(undefined, options);
  }
}

/** Same instant, spelled out with the zone offset — for a cell's `title` tooltip. */
export function formatStoreLocalDateTimeWithOffset(
  occurredAt: string,
  timeZone: string,
): string {
  const at = new Date(occurredAt);
  return `${formatStoreLocalDateTime(occurredAt, timeZone)} ${formatIanaTimeZoneAsUtcOffset(timeZone, at)}`;
}

export function isOutreachRooftopId(rooftopId: string): rooftopId is Rooftop {
  return isRooftop(rooftopId);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/**
 * Accept either the raw config object or a `{ data: config }` envelope.
 */
export function unwrapOutreachConfigPayload(
  payload: unknown,
): Record<string, unknown> {
  if (!isRecord(payload)) {
    throw new Error("Invalid outreach config response from API");
  }

  const nested = payload.data;
  if (
    isRecord(nested) &&
    (isRecord(nested.brandIdentity) ||
      isRecord(nested.safeguards) ||
      typeof nested.rooftopId === "string")
  ) {
    return nested;
  }

  return payload;
}

function padHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function parseHourFromTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (match === null) {
    return null;
  }

  const hours = Number(match[1]);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23) {
    return null;
  }

  return hours;
}

function formatEscalationCap(threshold: number): string {
  return threshold.toLocaleString("en-US");
}

function parseWholeNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || !/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function mapPrimaryLanguage(value: string): PrimaryLanguage {
  if (isPrimaryLanguage(value)) {
    return value;
  }

  return "English";
}

function mapHardStopsFromApi(raw: unknown): HardStopsConfig {
  const hardStops = isRecord(raw) ? raw : {};
  const enabled = isRecord(hardStops.enabled) ? hardStops.enabled : {};
  const hs4 = isRecord(hardStops.hs4) ? hardStops.hs4 : {};

  const mappedEnabled = { ...DEFAULT_HARD_STOPS.enabled };
  for (const key of Object.keys(EMPTY_HARD_STOPS.enabled)) {
    mappedEnabled[key as keyof typeof mappedEnabled] = asBoolean(
      enabled[key],
      DEFAULT_HARD_STOPS.enabled[key as keyof typeof DEFAULT_HARD_STOPS.enabled],
    );
  }

  // hs3.blockCurrentModelYear is server-owned — UI only toggles enabled["HS-3"].
  return {
    enabled: mappedEnabled,
    hs4: {
      recentPurchaseMonths: String(
        asNumber(
          hs4.recentPurchaseMonths,
          Number(DEFAULT_HARD_STOPS.hs4.recentPurchaseMonths),
        ),
      ),
    },
  };
}

function mapSoftStopsFromApi(raw: unknown): SoftStopsConfig {
  const softStops = isRecord(raw) ? raw : {};
  const enabled = isRecord(softStops.enabled) ? softStops.enabled : {};
  const ss1 = isRecord(softStops.ss1) ? softStops.ss1 : {};
  const ss2 = isRecord(softStops.ss2) ? softStops.ss2 : {};

  const mappedEnabled = { ...DEFAULT_SOFT_STOPS.enabled };
  for (const key of Object.keys(EMPTY_SOFT_STOPS.enabled)) {
    mappedEnabled[key as keyof typeof mappedEnabled] = asBoolean(
      enabled[key],
      DEFAULT_SOFT_STOPS.enabled[key as keyof typeof DEFAULT_SOFT_STOPS.enabled],
    );
  }

  return {
    enabled: mappedEnabled,
    ss1: {
      recentOfferDays: String(
        asNumber(
          ss1.recentOfferDays,
          Number(DEFAULT_SOFT_STOPS.ss1.recentOfferDays),
        ),
      ),
    },
    ss2: {
      maxValue: String(
        asNumber(ss2.maxValue, Number(DEFAULT_SOFT_STOPS.ss2.maxValue)),
      ),
    },
  };
}

function mapBrandIdentityFromApi(raw: unknown): BrandIdentityConfig {
  const brandIdentity = isRecord(raw) ? raw : {};

  return {
    displayName: asString(brandIdentity.displayName, ""),
    messageSignature: asString(brandIdentity.messageSignature, ""),
    storeAddress: asString(brandIdentity.storeAddress, ""),
    primaryLanguage: mapPrimaryLanguage(
      asString(brandIdentity.primaryLanguage, "English"),
    ),
    assistantName: asString(brandIdentity.assistantName, ""),
  };
}

function mapNotificationRecipients(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter((entry): entry is string => typeof entry === "string");
}

function mapNotificationEventFromApi(
  raw: unknown,
  fallback: NotificationRoute,
): NotificationRoute {
  const event = isRecord(raw) ? raw : {};

  return {
    enabled: asBoolean(event.enabled, fallback.enabled),
    recipients: mapNotificationRecipients(event.recipients),
  };
}

function mapNotificationsFromApi(raw: unknown): NotificationRoutingConfig {
  const notifications = isRecord(raw) ? raw : {};

  return {
    optOutAlert: mapNotificationEventFromApi(
      notifications.optOutAlert,
      EMPTY_NOTIFICATION_ROUTING.optOutAlert,
    ),
    autoPause: mapNotificationEventFromApi(
      notifications.autoPause,
      EMPTY_NOTIFICATION_ROUTING.autoPause,
    ),
    highValueEscalation: mapNotificationEventFromApi(
      notifications.highValueEscalation,
      EMPTY_NOTIFICATION_ROUTING.highValueEscalation,
    ),
  };
}

/**
 * Maps an API GET/PATCH body into UI store shape.
 * Tolerates missing groups (partial Mongo docs / envelopes) with backend defaults.
 */
export function mapOutreachConfigFromApi(
  payload: unknown,
): MappedOutreachConfig {
  const config = unwrapOutreachConfigPayload(payload);

  const escalation = isRecord(config.escalation) ? config.escalation : {};
  const quietHours = isRecord(config.quietHours) ? config.quietHours : {};
  const safeguards = isRecord(config.safeguards) ? config.safeguards : {};
  const orchestration = isRecord(config.orchestration)
    ? config.orchestration
    : {};

  return {
    brandIdentity: mapBrandIdentityFromApi(config.brandIdentity),
    workflowParams: {
      escalationCap: formatEscalationCap(
        asNumber(escalation.threshold, DEFAULT_ESCALATION_THRESHOLD),
      ),
      conversationTimeout: String(
        asNumber(
          orchestration.qualificationWindowHours,
          DEFAULT_QUALIFICATION_WINDOW_HOURS,
        ),
      ),
      sendWindowStart: padHour(
        asNumber(quietHours.startHour, DEFAULT_QUIET_START_HOUR),
      ),
      sendWindowEnd: padHour(
        asNumber(quietHours.endHour, DEFAULT_QUIET_END_HOUR),
      ),
      safetyStopAlertRate: String(
        asNumber(safeguards.alertThreshold, DEFAULT_SAFEGUARD_ALERT),
      ),
      safetyStopAutoPauseRate: String(
        asNumber(safeguards.pauseThreshold, DEFAULT_SAFEGUARD_PAUSE),
      ),
      safetyStopWindowDays: String(
        asNumber(safeguards.windowDays, DEFAULT_SAFEGUARD_WINDOW_DAYS),
      ),
      softStops: mapSoftStopsFromApi(config.softStops),
      hardStops: mapHardStopsFromApi(config.hardStops),
    },
    notifications: mapNotificationsFromApi(config.notifications),
    smsContent: mapSmsContentFromApi(config.smsContent),
    defaultSmsFrom: asString(orchestration.defaultSmsFrom, DEFAULT_SMS_FROM),
    quietHoursTimeZone: asString(quietHours.timeZone, DEFAULT_QUIET_TIME_ZONE),
  };
}

export function buildWorkflowParamsPatch(
  params: WorkflowParamsConfig,
  quietHoursTimeZone: string,
): OutreachConfigPatch | null {
  if (getWorkflowParamsSaveError(params) !== null) {
    return null;
  }

  const qualificationWindowHours = parseWholeNumber(params.conversationTimeout);
  const startHour = parseHourFromTime(params.sendWindowStart);
  const endHour = parseHourFromTime(params.sendWindowEnd);
  const alertThreshold = parseWholeNumber(params.safetyStopAlertRate);
  const pauseThreshold = parseWholeNumber(params.safetyStopAutoPauseRate);
  const windowDays = parseWholeNumber(params.safetyStopWindowDays);

  // Validators already ran; parsers should succeed. Keep the null guard anyway.
  if (
    qualificationWindowHours === null ||
    startHour === null ||
    endHour === null ||
    alertThreshold === null ||
    pauseThreshold === null ||
    windowDays === null
  ) {
    return null;
  }

  return {
    orchestration: { qualificationWindowHours },
    quietHours: {
      startHour,
      endHour,
      timeZone: quietHoursTimeZone,
    },
    safeguards: {
      alertThreshold,
      pauseThreshold,
      windowDays,
    },
  };
}

export function buildEscalationPatch(
  params: WorkflowParamsConfig,
): OutreachConfigPatch | null {
  if (validateEscalationCap(params.escalationCap) !== null) {
    return null;
  }

  const threshold = parseEscalationCap(params.escalationCap);
  if (threshold === null) {
    return null;
  }

  return { escalation: { threshold } };
}

export function buildHardStopsPatch(
  hardStops: HardStopsConfig,
): OutreachConfigPatch | null {
  if (getHardStopsSaveError(hardStops) !== null) {
    return null;
  }

  const recentPurchaseMonths = parseWholeNumber(
    hardStops.hs4.recentPurchaseMonths,
  );
  if (recentPurchaseMonths === null) {
    return null;
  }

  // Omit hs3 — blockCurrentModelYear is server-owned; don't wipe it on PATCH.
  return {
    hardStops: {
      enabled: { ...hardStops.enabled },
      hs4: { recentPurchaseMonths },
    },
  };
}

export function buildSoftStopsPatch(
  softStops: SoftStopsConfig,
): OutreachConfigPatch | null {
  if (getSoftStopsSaveError(softStops) !== null) {
    return null;
  }

  const recentOfferDays = parseWholeNumber(softStops.ss1.recentOfferDays);
  const maxValue = parseWholeNumber(softStops.ss2.maxValue);
  if (recentOfferDays === null || maxValue === null) {
    return null;
  }

  // Backend soft stops are track-only. ss3.commercialMarketClasses is
  // server-owned — omit from PATCH so we don't wipe it.
  return {
    softStops: {
      enabled: { ...softStops.enabled },
      ss1: { recentOfferDays },
      ss2: { maxValue },
    },
  };
}

export function validateRequiredBrandField(
  value: string,
  fieldLabel: string,
): string | null {
  if (value.trim().length === 0) {
    return `${fieldLabel} is required.`;
  }

  return null;
}

/** First blocking error for brand identity, or null if saveable. */
export function getBrandIdentitySaveError(
  brandIdentity: BrandIdentityConfig,
): string | null {
  return (
    validateRequiredBrandField(brandIdentity.displayName, "Display name") ??
    validateRequiredBrandField(
      brandIdentity.messageSignature,
      "Message signature",
    ) ??
    validateRequiredBrandField(brandIdentity.storeAddress, "Store address")
  );
}

/** Assistant name lives under brandIdentity on the wire but is edited in SMS content. */
export function getAssistantNameSaveError(assistantName: string): string | null {
  return validateRequiredBrandField(assistantName, "Assistant name");
}

export function buildBrandIdentityPatch(
  brandIdentity: BrandIdentityConfig,
): OutreachConfigPatch | null {
  if (getBrandIdentitySaveError(brandIdentity) !== null) {
    return null;
  }

  // Omit assistantName — owned by the SMS content save path.
  return {
    brandIdentity: {
      displayName: brandIdentity.displayName.trim(),
      messageSignature: brandIdentity.messageSignature.trim(),
      storeAddress: brandIdentity.storeAddress.trim(),
      primaryLanguage: brandIdentity.primaryLanguage,
    },
  };
}

export function buildNotificationsPatch(
  notifications: NotificationRoutingConfig,
): OutreachConfigPatch {
  return {
    notifications: cloneNotificationRouting(notifications),
  };
}

export function buildSmsContentPatch(
  smsContent: SmsContentConfig,
  assistantName: string,
): OutreachConfigPatch | null {
  if (getAssistantNameSaveError(assistantName) !== null) {
    return null;
  }

  return {
    brandIdentity: { assistantName: assistantName.trim() },
    smsContent: toSmsContentPatch(smsContent),
  };
}

export function cloneWorkflowParams(
  params: WorkflowParamsConfig,
): WorkflowParamsConfig {
  return {
    ...params,
    softStops: cloneSoftStops(params.softStops),
    hardStops: cloneHardStops(params.hardStops),
  };
}

export { cloneSmsContent, EMPTY_SMS_CONTENT } from "@/lib/sms-content";
