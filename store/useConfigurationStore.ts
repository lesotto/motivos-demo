"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

import { api } from "@/lib/api";
import type {
  BrandIdentityConfig,
  NotificationRoute,
  NotificationRoutingConfig,
  NotificationRoutingKey,
  WorkflowParamsConfig,
} from "@/lib/configuration-types";
import {
  handleApiError,
  handleApiSuccess,
  toError,
} from "@/lib/error-handler";
import {
  isAgentFlowScopeDirty,
  isNotificationsDirty,
  isSmsContentDirty,
  isWorkflowParamsDirty,
  workflowParamsSaveSlice,
  type AgentFlowDirtyScope,
  type ConfigurationSaveTarget,
} from "@/lib/configuration-dirty";
import { getHardStopsSaveError, EMPTY_HARD_STOPS, cloneHardStops } from "@/lib/hard-stops";
import {
  cloneNotificationRouting,
  EMPTY_NOTIFICATION_ROUTING,
} from "@/lib/notification-routing";
import {
  buildBrandIdentityPatch,
  buildEscalationPatch,
  buildHardStopsPatch,
  buildNotificationsPatch,
  buildSmsContentPatch,
  buildSoftStopsPatch,
  buildWorkflowParamsPatch,
  cloneSmsContent,
  cloneWorkflowParams,
  EMPTY_SMS_CONTENT,
  getAssistantNameSaveError,
  getBrandIdentitySaveError,
  isOutreachRooftopId,
  mapOutreachConfigFromApi,
  toOutreachRooftopSlug,
  type MappedOutreachConfig,
} from "@/lib/outreach-config";
import type { SmsContentConfig } from "@/lib/sms-content";
import { getSoftStopsSaveError, EMPTY_SOFT_STOPS, cloneSoftStops } from "@/lib/soft-stops";
import {
  getWorkflowParamsSaveError,
  validateEscalationCap,
} from "@/lib/workflow-params";
import type {
  OutreachConfigPatch,
  OutreachConfigResponse,
} from "@/types/outreach-config";

export type { BrandIdentityConfig, WorkflowParamsConfig } from "@/lib/configuration-types";

export type AgentFlowSaveScope = AgentFlowDirtyScope;

const EMPTY_WORKFLOW_PARAMS: WorkflowParamsConfig = {
  escalationCap: "",
  conversationTimeout: "",
  sendWindowStart: "",
  sendWindowEnd: "",
  safetyStopAlertRate: "",
  safetyStopAutoPauseRate: "",
  safetyStopWindowDays: "",
  softStops: EMPTY_SOFT_STOPS,
  hardStops: EMPTY_HARD_STOPS,
};

interface FetchOutreachConfigOptions {
  force?: boolean;
}

interface ConfigurationState {
  brandIdentityByRooftop: Record<string, BrandIdentityConfig>;
  selectedBrandIdentityRooftopId: string | null;
  workflowParamsByRooftop: Record<string, WorkflowParamsConfig>;
  selectedWorkflowParamsRooftopId: string | null;
  quietHoursTimeZoneByRooftop: Record<string, string>;
  smsFromByRooftop: Record<string, string>;
  notificationRoutingByRooftop: Record<string, NotificationRoutingConfig>;
  smsContentByRooftop: Record<string, SmsContentConfig>;
  /**
   * Last loaded/saved server snapshot per rooftop. Draft maps above may diverge
   * until Save; switching rooftops restores from here.
   */
  committedConfigByRooftop: Record<string, MappedOutreachConfig>;
  /** Rooftops that have successfully loaded from the API (not just empty drafts). */
  configLoadedByRooftop: Record<string, boolean>;
  isLoadingConfig: boolean;
  isSavingWorkflowParams: boolean;
  isSavingAgentFlow: boolean;
  isSavingNotifications: boolean;
  isSavingSmsContent: boolean;
  isSmsTemplatePreviewOpen: boolean;
}

interface ConfigurationActions {
  setSelectedBrandIdentityRooftopId: (rooftopId: string) => void;
  setBrandIdentity: (updates: Partial<BrandIdentityConfig>) => void;
  setSelectedWorkflowParamsRooftopId: (rooftopId: string | null) => void;
  setWorkflowParams: (updates: Partial<WorkflowParamsConfig>) => void;
  setNotificationRoute: (
    key: NotificationRoutingKey,
    updates: Partial<NotificationRoute>,
  ) => void;
  setSmsContent: (
    updater: (previous: SmsContentConfig) => SmsContentConfig,
  ) => void;
  setSmsTemplatePreviewOpen: (open: boolean) => void;
  fetchOutreachConfig: (
    rooftopId: string,
    options?: FetchOutreachConfigOptions,
  ) => Promise<void>;
  saveWorkflowParams: () => Promise<void>;
  saveAgentFlowConfig: (scope: AgentFlowSaveScope) => Promise<void>;
  saveNotifications: () => Promise<void>;
  saveSmsContent: () => Promise<void>;
}

/** In-flight GETs keyed by UI rooftop id — prevents duplicate throttle hits. */
const configFetchPromises = new Map<string, Promise<void>>();

function cloneMappedConfig(mapped: MappedOutreachConfig): MappedOutreachConfig {
  return {
    brandIdentity: { ...mapped.brandIdentity },
    workflowParams: cloneWorkflowParams(mapped.workflowParams),
    notifications: cloneNotificationRouting(mapped.notifications),
    smsContent: cloneSmsContent(mapped.smsContent),
    defaultSmsFrom: mapped.defaultSmsFrom,
    quietHoursTimeZone: mapped.quietHoursTimeZone,
  };
}

function ensureRooftopDraft(
  state: ConfigurationState,
  rooftopId: string,
): void {
  state.workflowParamsByRooftop[rooftopId] ??= cloneWorkflowParams(
    EMPTY_WORKFLOW_PARAMS,
  );

  state.brandIdentityByRooftop[rooftopId] ??= {
    displayName: "",
    messageSignature: "",
    storeAddress: "",
    primaryLanguage: "English",
    assistantName: "",
  };

  state.notificationRoutingByRooftop[rooftopId] ??= cloneNotificationRouting(
    EMPTY_NOTIFICATION_ROUTING,
  );

  state.smsContentByRooftop[rooftopId] ??= cloneSmsContent(EMPTY_SMS_CONTENT);
}

function applyDraftFromMapped(
  state: ConfigurationState,
  rooftopId: string,
  mapped: MappedOutreachConfig,
): void {
  state.workflowParamsByRooftop[rooftopId] = cloneWorkflowParams(
    mapped.workflowParams,
  );
  state.brandIdentityByRooftop[rooftopId] = {
    ...mapped.brandIdentity,
  };
  state.smsFromByRooftop[rooftopId] = mapped.defaultSmsFrom;
  state.quietHoursTimeZoneByRooftop[rooftopId] = mapped.quietHoursTimeZone;
  state.notificationRoutingByRooftop[rooftopId] = cloneNotificationRouting(
    mapped.notifications,
  );
  state.smsContentByRooftop[rooftopId] = cloneSmsContent(mapped.smsContent);
  state.configLoadedByRooftop[rooftopId] = true;
}

function applyMappedConfig(
  state: ConfigurationState,
  rooftopId: string,
  mapped: MappedOutreachConfig,
): void {
  const snapshot = cloneMappedConfig(mapped);
  applyDraftFromMapped(state, rooftopId, snapshot);
  state.committedConfigByRooftop[rooftopId] = cloneMappedConfig(snapshot);
}

const AGENT_FLOW_SCOPES: readonly AgentFlowDirtyScope[] = [
  "escalation",
  "hardStops",
  "softStops",
  "firstContact",
];

/**
 * After a section PATCH, apply the API snapshot as the new committed baseline,
 * but re-apply drafts for other dirty sections so they are not silently wiped.
 */
/** The unsaved edits held for a rooftop just before the API snapshot overwrites them. */
interface PendingDrafts {
  readonly params: WorkflowParamsConfig;
  readonly brand: BrandIdentityConfig | undefined;
  readonly notifications: NotificationRoutingConfig;
  readonly sms: SmsContentConfig;
  readonly committed: MappedOutreachConfig;
}

/** `null` when the rooftop was never loaded — there is then nothing to preserve. */
function capturePendingDrafts(
  state: ConfigurationState,
  rooftopId: string,
): PendingDrafts | null {
  const params = state.workflowParamsByRooftop[rooftopId];
  const notifications = state.notificationRoutingByRooftop[rooftopId];
  const sms = state.smsContentByRooftop[rooftopId];
  const committed = state.committedConfigByRooftop[rooftopId];

  if (
    params === undefined ||
    notifications === undefined ||
    sms === undefined ||
    committed === undefined
  ) {
    return null;
  }

  return {
    params,
    brand: state.brandIdentityByRooftop[rooftopId],
    notifications,
    sms,
    committed,
  };
}

/** Put one agent-flow scope's draft back on top of the freshly applied snapshot. */
function restoreAgentFlowScope(
  scope: AgentFlowDirtyScope,
  drafts: PendingDrafts,
  nextParams: WorkflowParamsConfig,
  nextBrand: BrandIdentityConfig,
): void {
  if (scope === "escalation") {
    nextParams.escalationCap = drafts.params.escalationCap;
    return;
  }

  if (scope === "hardStops") {
    nextParams.hardStops = cloneHardStops(drafts.params.hardStops);
    return;
  }

  if (scope === "softStops") {
    nextParams.softStops = cloneSoftStops(drafts.params.softStops);
    return;
  }

  if (drafts.brand === undefined) {
    return;
  }

  nextBrand.displayName = drafts.brand.displayName;
  nextBrand.messageSignature = drafts.brand.messageSignature;
  nextBrand.storeAddress = drafts.brand.storeAddress;
  nextBrand.primaryLanguage = drafts.brand.primaryLanguage;
}

function restoreAgentFlowDrafts(
  drafts: PendingDrafts,
  saved: ConfigurationSaveTarget,
  nextParams: WorkflowParamsConfig,
  nextBrand: BrandIdentityConfig,
): void {
  for (const scope of AGENT_FLOW_SCOPES) {
    const wasJustSaved = saved.type === "agentFlow" && saved.scope === scope;
    const isDirty = isAgentFlowScopeDirty(
      scope,
      drafts.params,
      drafts.brand,
      drafts.committed,
    );

    if (!wasJustSaved && isDirty) {
      restoreAgentFlowScope(scope, drafts, nextParams, nextBrand);
    }
  }
}

function restoreSmsContentDraft(
  state: ConfigurationState,
  rooftopId: string,
  drafts: PendingDrafts,
  nextBrand: BrandIdentityConfig,
): void {
  const isDirty = isSmsContentDirty(
    drafts.sms,
    drafts.brand?.assistantName ?? "",
    drafts.committed.smsContent,
    drafts.committed.brandIdentity.assistantName,
  );

  if (!isDirty) {
    return;
  }

  state.smsContentByRooftop[rooftopId] = cloneSmsContent(drafts.sms);
  if (drafts.brand !== undefined) {
    nextBrand.assistantName = drafts.brand.assistantName;
  }
}

function applyMappedConfigAfterPartialSave(
  state: ConfigurationState,
  rooftopId: string,
  mapped: MappedOutreachConfig,
  saved: ConfigurationSaveTarget,
): void {
  const drafts = capturePendingDrafts(state, rooftopId);

  applyMappedConfig(state, rooftopId, mapped);

  if (drafts === null) {
    return;
  }

  const nextParams = state.workflowParamsByRooftop[rooftopId];
  const nextBrand = state.brandIdentityByRooftop[rooftopId];
  if (nextParams === undefined || nextBrand === undefined) {
    return;
  }

  if (
    saved.type !== "workflowParams" &&
    isWorkflowParamsDirty(drafts.params, drafts.committed.workflowParams)
  ) {
    Object.assign(nextParams, workflowParamsSaveSlice(drafts.params));
  }

  restoreAgentFlowDrafts(drafts, saved, nextParams, nextBrand);

  if (
    saved.type !== "notifications" &&
    isNotificationsDirty(drafts.notifications, drafts.committed.notifications)
  ) {
    state.notificationRoutingByRooftop[rooftopId] = cloneNotificationRouting(
      drafts.notifications,
    );
  }

  if (saved.type !== "smsContent") {
    restoreSmsContentDraft(state, rooftopId, drafts, nextBrand);
  }
}

/** Discard unsaved draft edits for a rooftop (restore last loaded/saved). */
function restoreCommittedConfig(
  state: ConfigurationState,
  rooftopId: string,
): void {
  const committed = state.committedConfigByRooftop[rooftopId];
  if (committed === undefined) {
    return;
  }

  applyDraftFromMapped(state, rooftopId, cloneMappedConfig(committed));
}

async function patchOutreachConfig(
  rooftopId: string,
  patch: OutreachConfigPatch,
): Promise<OutreachConfigResponse> {
  const slug = toOutreachRooftopSlug(rooftopId);
  return api.patch<OutreachConfigResponse>(
    `/outreach/config?rooftopId=${encodeURIComponent(slug)}`,
    patch,
  );
}

function getAgentFlowValidationError(
  scope: AgentFlowSaveScope,
  params: WorkflowParamsConfig,
  brandIdentity: BrandIdentityConfig | undefined,
): string | null {
  if (scope === "escalation") {
    return validateEscalationCap(params.escalationCap);
  }

  if (scope === "hardStops") {
    return getHardStopsSaveError(params.hardStops);
  }

  if (scope === "softStops") {
    return getSoftStopsSaveError(params.softStops);
  }

  if (brandIdentity === undefined) {
    return null;
  }

  return getBrandIdentitySaveError(brandIdentity);
}

function buildAgentFlowPatch(
  scope: AgentFlowSaveScope,
  params: WorkflowParamsConfig,
  brandIdentity: BrandIdentityConfig | undefined,
): OutreachConfigPatch | null {
  if (scope === "escalation") {
    return buildEscalationPatch(params);
  }

  if (scope === "hardStops") {
    return buildHardStopsPatch(params.hardStops);
  }

  if (scope === "softStops") {
    return buildSoftStopsPatch(params.softStops);
  }

  if (brandIdentity === undefined) {
    return null;
  }

  return buildBrandIdentityPatch(brandIdentity);
}

export const useConfigurationStore = create<
  ConfigurationState & ConfigurationActions
>()(
  immer((set, get) => ({
    brandIdentityByRooftop: {},
    selectedBrandIdentityRooftopId: null,
    workflowParamsByRooftop: {},
    selectedWorkflowParamsRooftopId: null,
    quietHoursTimeZoneByRooftop: {},
    smsFromByRooftop: {},
    notificationRoutingByRooftop: {},
    smsContentByRooftop: {},
    committedConfigByRooftop: {},
    configLoadedByRooftop: {},

    isLoadingConfig: false,
    isSavingWorkflowParams: false,
    isSavingAgentFlow: false,
    isSavingNotifications: false,
    isSavingSmsContent: false,
    isSmsTemplatePreviewOpen: false,

    setSelectedBrandIdentityRooftopId: (rooftopId) => {
      set((state) => {
        state.selectedBrandIdentityRooftopId = rooftopId;
      });
    },

    setSmsTemplatePreviewOpen: (open) => {
      set((state) => {
        state.isSmsTemplatePreviewOpen = open;
      });
    },

    setBrandIdentity: (updates) => {
      set((state) => {
        const rooftopId = state.selectedBrandIdentityRooftopId;

        if (rooftopId === null) {
          return;
        }

        ensureRooftopDraft(state, rooftopId);
        Object.assign(state.brandIdentityByRooftop[rooftopId], updates);
      });
    },

    setSelectedWorkflowParamsRooftopId: (rooftopId) => {
      const previousRooftopId = get().selectedWorkflowParamsRooftopId;

      if (rooftopId === null) {
        if (previousRooftopId === null) {
          return;
        }

        set((state) => {
          restoreCommittedConfig(state, previousRooftopId);
          state.selectedWorkflowParamsRooftopId = null;
        });
        return;
      }

      const isRooftopChange =
        previousRooftopId !== null && previousRooftopId !== rooftopId;

      set((state) => {
        if (isRooftopChange && previousRooftopId !== null) {
          restoreCommittedConfig(state, previousRooftopId);
        }

        state.selectedWorkflowParamsRooftopId = rooftopId;
        ensureRooftopDraft(state, rooftopId);
        restoreCommittedConfig(state, rooftopId);
      });

      // Always re-fetch on rooftop change so drafts can't stick over server values.
      get()
        .fetchOutreachConfig(rooftopId, {
          force: isRooftopChange || previousRooftopId === null,
        })
        .catch(() => undefined);
    },

    setWorkflowParams: (updates) => {
      set((state) => {
        const rooftopId = state.selectedWorkflowParamsRooftopId;

        if (rooftopId === null) {
          return;
        }

        ensureRooftopDraft(state, rooftopId);
        const workflowParams = state.workflowParamsByRooftop[rooftopId];
        Object.assign(workflowParams, updates);
      });
    },

    setNotificationRoute: (key, updates) => {
      set((state) => {
        const rooftopId = state.selectedWorkflowParamsRooftopId;

        if (rooftopId === null) {
          return;
        }

        ensureRooftopDraft(state, rooftopId);
        Object.assign(state.notificationRoutingByRooftop[rooftopId][key], updates);
      });
    },

    setSmsContent: (updater) => {
      set((state) => {
        const rooftopId = state.selectedWorkflowParamsRooftopId;

        if (rooftopId === null) {
          return;
        }

        ensureRooftopDraft(state, rooftopId);
        state.smsContentByRooftop[rooftopId] = updater(
          state.smsContentByRooftop[rooftopId],
        );
      });
    },

    fetchOutreachConfig: async (rooftopId, options = {}) => {
      const { force = false } = options;

      if (!isOutreachRooftopId(rooftopId)) {
        return;
      }

      if (!force && get().configLoadedByRooftop[rooftopId] === true) {
        return;
      }

      const inFlight = configFetchPromises.get(rooftopId);
      if (inFlight !== undefined) {
        await inFlight;
        return;
      }

      set({ isLoadingConfig: true });

      const request = (async () => {
        try {
          const slug = toOutreachRooftopSlug(rooftopId);
          const response = await api.get<OutreachConfigResponse>(
            `/outreach/config?rooftopId=${encodeURIComponent(slug)}`,
          );
          const mapped = mapOutreachConfigFromApi(response);

          set((state) => {
            applyMappedConfig(state, rooftopId, mapped);
            state.isLoadingConfig = false;
          });
        } catch (error) {
          const err = toError(
            error instanceof Error
              ? error
              : "Failed to load outreach configuration",
            "Failed to load outreach configuration",
          );
          set({ isLoadingConfig: false });
          handleApiError(err, "Failed to load outreach configuration");
          throw err;
        } finally {
          configFetchPromises.delete(rooftopId);
        }
      })();

      configFetchPromises.set(rooftopId, request);
      await request;
    },

    saveWorkflowParams: async () => {
      const {
        selectedWorkflowParamsRooftopId,
        workflowParamsByRooftop,
        quietHoursTimeZoneByRooftop,
        committedConfigByRooftop,
      } = get();

      if (selectedWorkflowParamsRooftopId === null) {
        return;
      }

      const params = workflowParamsByRooftop[selectedWorkflowParamsRooftopId];
      if (params === undefined) {
        return;
      }

      const committed =
        committedConfigByRooftop[selectedWorkflowParamsRooftopId];
      if (
        committed === undefined ||
        !isWorkflowParamsDirty(params, committed.workflowParams)
      ) {
        return;
      }

      const validationError = getWorkflowParamsSaveError(params);
      if (validationError !== null) {
        handleApiError(new Error(validationError), validationError);
        return;
      }

      const timeZone =
        quietHoursTimeZoneByRooftop[selectedWorkflowParamsRooftopId] ??
        "America/Chicago";
      const patch = buildWorkflowParamsPatch(params, timeZone);
      if (patch === null) {
        handleApiError(
          new Error(
            "Fix validation errors before saving workflow parameters.",
          ),
          "Fix validation errors before saving workflow parameters.",
        );
        return;
      }

      set({ isSavingWorkflowParams: true });

      try {
        const response = await patchOutreachConfig(
          selectedWorkflowParamsRooftopId,
          patch,
        );
        const mapped = mapOutreachConfigFromApi(response);

        set((state) => {
          applyMappedConfigAfterPartialSave(
            state,
            selectedWorkflowParamsRooftopId,
            mapped,
            { type: "workflowParams" },
          );
          state.isSavingWorkflowParams = false;
        });
        handleApiSuccess("Workflow parameters saved");
      } catch (error) {
        const err = toError(
          error instanceof Error
            ? error
            : "Failed to save workflow parameters",
          "Failed to save workflow parameters",
        );
        set({ isSavingWorkflowParams: false });
        handleApiError(err, "Failed to save workflow parameters");
        throw err;
      }
    },

    saveAgentFlowConfig: async (scope) => {
      const {
        selectedWorkflowParamsRooftopId,
        workflowParamsByRooftop,
        brandIdentityByRooftop,
        committedConfigByRooftop,
      } = get();

      if (selectedWorkflowParamsRooftopId === null) {
        return;
      }

      const params = workflowParamsByRooftop[selectedWorkflowParamsRooftopId];
      if (params === undefined) {
        return;
      }

      const brandIdentity =
        brandIdentityByRooftop[selectedWorkflowParamsRooftopId];

      if (scope === "firstContact" && brandIdentity === undefined) {
        return;
      }

      const committed =
        committedConfigByRooftop[selectedWorkflowParamsRooftopId];
      if (
        committed === undefined ||
        !isAgentFlowScopeDirty(scope, params, brandIdentity, committed)
      ) {
        return;
      }

      const validationError = getAgentFlowValidationError(
        scope,
        params,
        brandIdentity,
      );
      if (validationError !== null) {
        handleApiError(new Error(validationError), validationError);
        return;
      }

      const patch = buildAgentFlowPatch(scope, params, brandIdentity);
      if (patch === null) {
        handleApiError(
          new Error("Fix validation errors before saving configuration."),
          "Fix validation errors before saving configuration.",
        );
        return;
      }

      set({ isSavingAgentFlow: true });

      try {
        const response = await patchOutreachConfig(
          selectedWorkflowParamsRooftopId,
          patch,
        );
        const mapped = mapOutreachConfigFromApi(response);

        set((state) => {
          applyMappedConfigAfterPartialSave(
            state,
            selectedWorkflowParamsRooftopId,
            mapped,
            { type: "agentFlow", scope },
          );
          state.isSavingAgentFlow = false;
        });
        handleApiSuccess("Configuration saved");
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to save configuration",
          "Failed to save configuration",
        );
        set({ isSavingAgentFlow: false });
        handleApiError(err, "Failed to save configuration");
        throw err;
      }
    },

    saveNotifications: async () => {
      const {
        selectedWorkflowParamsRooftopId,
        notificationRoutingByRooftop,
        committedConfigByRooftop,
      } = get();

      if (selectedWorkflowParamsRooftopId === null) {
        return;
      }

      const notifications =
        notificationRoutingByRooftop[selectedWorkflowParamsRooftopId];
      if (notifications === undefined) {
        return;
      }

      const committed =
        committedConfigByRooftop[selectedWorkflowParamsRooftopId];
      if (
        committed === undefined ||
        !isNotificationsDirty(notifications, committed.notifications)
      ) {
        return;
      }

      const patch = buildNotificationsPatch(notifications);
      set({ isSavingNotifications: true });

      try {
        const response = await patchOutreachConfig(
          selectedWorkflowParamsRooftopId,
          patch,
        );
        const mapped = mapOutreachConfigFromApi(response);

        set((state) => {
          applyMappedConfigAfterPartialSave(
            state,
            selectedWorkflowParamsRooftopId,
            mapped,
            { type: "notifications" },
          );
          state.isSavingNotifications = false;
        });
        handleApiSuccess("Notification routing saved");
      } catch (error) {
        const err = toError(
          error instanceof Error
            ? error
            : "Failed to save notification routing",
          "Failed to save notification routing",
        );
        set({ isSavingNotifications: false });
        handleApiError(err, "Failed to save notification routing");
        throw err;
      }
    },

    saveSmsContent: async () => {
      const {
        selectedWorkflowParamsRooftopId,
        smsContentByRooftop,
        brandIdentityByRooftop,
        committedConfigByRooftop,
      } = get();

      if (selectedWorkflowParamsRooftopId === null) {
        return;
      }

      const smsContent = smsContentByRooftop[selectedWorkflowParamsRooftopId];
      if (smsContent === undefined) {
        return;
      }

      const brandIdentity =
        brandIdentityByRooftop[selectedWorkflowParamsRooftopId];
      const assistantName = brandIdentity?.assistantName ?? "";

      const committed =
        committedConfigByRooftop[selectedWorkflowParamsRooftopId];
      if (
        committed === undefined ||
        !isSmsContentDirty(
          smsContent,
          assistantName,
          committed.smsContent,
          committed.brandIdentity.assistantName,
        )
      ) {
        return;
      }

      const assistantNameError = getAssistantNameSaveError(assistantName);
      if (assistantNameError !== null) {
        handleApiError(new Error(assistantNameError), assistantNameError);
        return;
      }

      const patch = buildSmsContentPatch(smsContent, assistantName);
      if (patch === null) {
        handleApiError(
          new Error("Fix validation errors before saving SMS content."),
          "Fix validation errors before saving SMS content.",
        );
        return;
      }

      set({ isSavingSmsContent: true });

      try {
        const response = await patchOutreachConfig(
          selectedWorkflowParamsRooftopId,
          patch,
        );
        const mapped = mapOutreachConfigFromApi(response);

        set((state) => {
          applyMappedConfigAfterPartialSave(
            state,
            selectedWorkflowParamsRooftopId,
            mapped,
            { type: "smsContent" },
          );
          state.isSavingSmsContent = false;
        });
        handleApiSuccess("SMS content saved");
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to save SMS content",
          "Failed to save SMS content",
        );
        set({ isSavingSmsContent: false });
        handleApiError(err, "Failed to save SMS content");
        throw err;
      }
    },
  })),
);
