import type {
  BrandIdentityConfig,
  HardStopsConfig,
  NotificationRoutingConfig,
  SoftStopsConfig,
  WorkflowParamsConfig,
} from "@/lib/configuration-types";
import type { MappedOutreachConfig } from "@/lib/outreach-config";
import { toSmsContentPatch, type SmsContentConfig } from "@/lib/sms-content";

export type AgentFlowDirtyScope =
  | "escalation"
  | "softStops"
  | "hardStops"
  | "firstContact";

/** Which section Save the user is confirming / persisting. */
export type ConfigurationSaveTarget =
  | { readonly type: "workflowParams" }
  | { readonly type: "agentFlow"; readonly scope: AgentFlowDirtyScope }
  | { readonly type: "notifications" }
  | { readonly type: "smsContent" };

function stableEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Fields owned by the workflow-params Save (not agent-flow scopes). */
export function workflowParamsSaveSlice(params: WorkflowParamsConfig): {
  conversationTimeout: string;
  sendWindowStart: string;
  sendWindowEnd: string;
  safetyStopAlertRate: string;
  safetyStopAutoPauseRate: string;
  safetyStopWindowDays: string;
} {
  return {
    conversationTimeout: params.conversationTimeout,
    sendWindowStart: params.sendWindowStart,
    sendWindowEnd: params.sendWindowEnd,
    safetyStopAlertRate: params.safetyStopAlertRate,
    safetyStopAutoPauseRate: params.safetyStopAutoPauseRate,
    safetyStopWindowDays: params.safetyStopWindowDays,
  };
}

/** Patchable hard-stop fields (HS-3 model-year flag is server-owned on wire). */
function hardStopsSaveSlice(hardStops: HardStopsConfig): {
  enabled: HardStopsConfig["enabled"];
  recentPurchaseMonths: string;
} {
  return {
    enabled: hardStops.enabled,
    recentPurchaseMonths: hardStops.hs4.recentPurchaseMonths,
  };
}

/** Patchable soft-stop fields (SS-3 classes are server-owned on wire). */
function softStopsSaveSlice(softStops: SoftStopsConfig): {
  enabled: SoftStopsConfig["enabled"];
  recentOfferDays: string;
  maxValue: string;
} {
  return {
    enabled: softStops.enabled,
    recentOfferDays: softStops.ss1.recentOfferDays,
    maxValue: softStops.ss2.maxValue,
  };
}

/** First-contact brand fields (assistantName is owned by SMS Save). */
function brandIdentitySaveSlice(brandIdentity: BrandIdentityConfig): {
  displayName: string;
  messageSignature: string;
  storeAddress: string;
  primaryLanguage: BrandIdentityConfig["primaryLanguage"];
} {
  return {
    displayName: brandIdentity.displayName,
    messageSignature: brandIdentity.messageSignature,
    storeAddress: brandIdentity.storeAddress,
    primaryLanguage: brandIdentity.primaryLanguage,
  };
}

export function isWorkflowParamsDirty(
  draft: WorkflowParamsConfig,
  committed: WorkflowParamsConfig,
): boolean {
  return !stableEqual(
    workflowParamsSaveSlice(draft),
    workflowParamsSaveSlice(committed),
  );
}

export function isAgentFlowScopeDirty(
  scope: AgentFlowDirtyScope,
  draftParams: WorkflowParamsConfig,
  draftBrandIdentity: BrandIdentityConfig | undefined,
  committed: MappedOutreachConfig,
): boolean {
  if (scope === "escalation") {
    return draftParams.escalationCap !== committed.workflowParams.escalationCap;
  }

  if (scope === "hardStops") {
    return !stableEqual(
      hardStopsSaveSlice(draftParams.hardStops),
      hardStopsSaveSlice(committed.workflowParams.hardStops),
    );
  }

  if (scope === "softStops") {
    return !stableEqual(
      softStopsSaveSlice(draftParams.softStops),
      softStopsSaveSlice(committed.workflowParams.softStops),
    );
  }

  if (draftBrandIdentity === undefined) {
    return false;
  }

  return !stableEqual(
    brandIdentitySaveSlice(draftBrandIdentity),
    brandIdentitySaveSlice(committed.brandIdentity),
  );
}

export function isNotificationsDirty(
  draft: NotificationRoutingConfig,
  committed: NotificationRoutingConfig,
): boolean {
  return !stableEqual(draft, committed);
}

export function isSmsContentDirty(
  draftSms: SmsContentConfig,
  draftAssistantName: string,
  committedSms: SmsContentConfig,
  committedAssistantName: string,
): boolean {
  if (draftAssistantName !== committedAssistantName) {
    return true;
  }

  // Compare the PATCH-shaped slice so GET-only fields (stats, insertVariables,
  // TCPA opt-out line) never mark the section dirty.
  return !stableEqual(
    toSmsContentPatch(draftSms),
    toSmsContentPatch(committedSms),
  );
}
