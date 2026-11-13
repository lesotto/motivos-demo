import type { PrimaryLanguage } from "@/lib/primary-languages";

export interface BrandIdentityConfig {
  displayName: string;
  messageSignature: string;
  storeAddress: string;
  primaryLanguage: PrimaryLanguage;
  assistantName: string;
}

export type SoftStopId = "SS-1" | "SS-2" | "SS-3" | "SS-4";

export interface SoftStopsConfig {
  enabled: Record<SoftStopId, boolean>;
  ss1: {
    recentOfferDays: string;
  };
  ss2: {
    maxValue: string;
  };
}

export type HardStopId = "HS-1" | "HS-2" | "HS-3" | "HS-4" | "HS-5";

export interface HardStopsConfig {
  enabled: Record<HardStopId, boolean>;
  hs4: {
    recentPurchaseMonths: string;
  };
}

export interface WorkflowParamsConfig {
  escalationCap: string;
  conversationTimeout: string;
  sendWindowStart: string;
  sendWindowEnd: string;
  safetyStopAlertRate: string;
  safetyStopAutoPauseRate: string;
  safetyStopWindowDays: string;
  softStops: SoftStopsConfig;
  hardStops: HardStopsConfig;
}

/** Mirrors motivos-api `NotificationSettings` action keys. */
export type NotificationRoutingKey =
  | "optOutAlert"
  | "autoPause"
  | "highValueEscalation";

export interface NotificationRoute {
  enabled: boolean;
  recipients: string[];
}

export interface NotificationRecipientOption {
  id: string;
  label: string;
}

export interface NotificationRoutingItem {
  key: NotificationRoutingKey;
  label: string;
  description: string;
}

export type NotificationRoutingConfig = Record<
  NotificationRoutingKey,
  NotificationRoute
>;
