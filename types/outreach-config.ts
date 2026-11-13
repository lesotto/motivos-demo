/**
 * API DTOs for `GET` / `PATCH /outreach/config?rooftopId=…`
 * Mirrors motivos-api `OutreachConfigData` (frontend-editable groups only).
 */

export interface OutreachBrandIdentity {
  displayName: string;
  messageSignature: string;
  storeAddress: string;
  primaryLanguage: string;
  assistantName: string;
}

export type OutreachHardStopCode = "HS-1" | "HS-2" | "HS-3" | "HS-4" | "HS-5";

export interface OutreachHardStops {
  enabled: Record<OutreachHardStopCode, boolean>;
  /**
   * Server-owned when present; UI toggles enabled["HS-3"] only — omit from PATCH.
   */
  hs3?: { blockCurrentModelYear: boolean };
  hs4: { recentPurchaseMonths: number };
}

export type OutreachSoftStopCode = "SS-1" | "SS-2" | "SS-3" | "SS-4";

export interface OutreachSoftStops {
  enabled: Record<OutreachSoftStopCode, boolean>;
  ss1: { recentOfferDays: number };
  ss2: { maxValue: number };
}

export interface OutreachQuietHours {
  startHour: number;
  endHour: number;
  timeZone: string;
}

export interface OutreachSafeguards {
  windowDays: number;
  alertThreshold: number;
  pauseThreshold: number;
}

export interface OutreachOrchestration {
  defaultSmsFrom: string;
  qualificationWindowHours: number;
}

export interface OutreachNotificationEvent {
  enabled: boolean;
  recipients: string[];
}

export interface OutreachNotifications {
  optOutAlert: OutreachNotificationEvent;
  autoPause: OutreachNotificationEvent;
  highValueEscalation: OutreachNotificationEvent;
}

/** A/B traffic stats — GET only; omit from PATCH. */
export interface OutreachSmsAbVariantStats {
  sends: number;
  yes1: number;
  yes2: number;
  optout: number;
}

export type OutreachSmsAbVariantKey = "A" | "B";

export interface OutreachSmsAbTest {
  variantAPercent: number;
  variants: Record<OutreachSmsAbVariantKey, string>;
  stats: Record<OutreachSmsAbVariantKey, OutreachSmsAbVariantStats>;
}

export interface OutreachSmsRecallDisclosure {
  enabled: boolean;
  body: string;
}

export interface OutreachSmsStandardOpeningTemplate {
  abTest: OutreachSmsAbTest;
  recallDisclosure: OutreachSmsRecallDisclosure;
}

export interface OutreachSmsBodyTemplate {
  body: string;
}

export interface OutreachSmsContentTemplates {
  standardOpening: OutreachSmsStandardOpeningTemplate;
  loyalCustomer: OutreachSmsBodyTemplate;
  highDemand: OutreachSmsBodyTemplate;
  gracefulClose: OutreachSmsBodyTemplate;
  stopConfirmation: OutreachSmsBodyTemplate;
  outOfScope: OutreachSmsBodyTemplate;
}

/**
 * GET `smsContent` shape. Omit from PATCH:
 * - `insertVariables` (server catalog)
 * - `abTest.stats` (rolling counters)
 * - `tcpaOptOutLine` (legally-vetted; code + legal review to change)
 */
export interface OutreachSmsContent {
  tcpaOptOutLine: string;
  templates: OutreachSmsContentTemplates;
  insertVariables: string[];
}

/** PATCH `abTest` — excludes `stats`. */
export interface OutreachSmsAbTestPatch {
  variantAPercent: number;
  variants: Record<OutreachSmsAbVariantKey, string>;
}

/** PATCH `smsContent` — excludes GET-only `tcpaOptOutLine`, `insertVariables`, `stats`. */
export interface OutreachSmsContentPatch {
  templates: {
    standardOpening: {
      abTest: OutreachSmsAbTestPatch;
      recallDisclosure: OutreachSmsRecallDisclosure;
    };
    loyalCustomer: OutreachSmsBodyTemplate;
    highDemand: OutreachSmsBodyTemplate;
    gracefulClose: OutreachSmsBodyTemplate;
    stopConfirmation: OutreachSmsBodyTemplate;
    outOfScope: OutreachSmsBodyTemplate;
  };
}

export interface OutreachConfigResponse {
  rooftopId: string;
  brandIdentity: OutreachBrandIdentity;
  hardStops: OutreachHardStops;
  softStops: OutreachSoftStops;
  escalation: { threshold: number };
  quietHours: OutreachQuietHours;
  safeguards: OutreachSafeguards;
  orchestration: OutreachOrchestration;
  notifications: OutreachNotifications;
  smsContent?: OutreachSmsContent;
}

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

/** Partial nested PATCH body accepted by the backend. */
export type OutreachConfigPatch = DeepPartial<
  Omit<OutreachConfigResponse, "rooftopId" | "smsContent">
> & {
  smsContent?: OutreachSmsContentPatch;
};
