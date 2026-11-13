"use client";

import { useState } from "react";

import { ConfigurationSaveConfirmDialog } from "@/components/configuration/configuration-save-confirm-dialog";
import {
  WORKFLOW_PARAM_LIMITS,
  getWorkflowParamsSaveError,
  validateConversationTimeoutHours,
  validateSafetyStopAlertRate,
  validateSafetyStopAutoPauseRate,
  validateSafetyStopWindowDays,
  validateSendWindowEnd,
  validateSendWindowTime,
} from "@/lib/workflow-params";
import type { WorkflowParamsConfig } from "@/lib/configuration-types";
import { SendWindowHourPicker } from "@/components/dashboard/send-window-hour-picker";
import {
  getDisabledSendWindowEndHourValues,
  getDisabledSendWindowStartHourValues,
  isSendWindowTimeWithinTcpaHours,
  SEND_WINDOW_TCPA_HELPER_TEXT,
} from "@/lib/outreach-window";
import { EMPTY_SOFT_STOPS } from "@/lib/soft-stops";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  summarizeWorkflowParamsChanges,
  type ConfigurationChangeRow,
} from "@/lib/configuration-change-summary";
import { isWorkflowParamsDirty } from "@/lib/configuration-dirty";
import { EMPTY_HARD_STOPS } from "@/lib/hard-stops";
import { formatIanaTimeZoneAsUtcOffset } from "@/lib/outreach-config";
import { getRooftopOptionLabel, ROOFTOP_OPTIONS } from "@/lib/rooftops";

const WORKFLOW_PARAMS_ROOFTOP_OPTIONS = ROOFTOP_OPTIONS;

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

type WorkflowInputKey =
  | "conversationTimeout"
  | "sendWindowStart"
  | "sendWindowEnd"
  | "safetyStopAlertRate"
  | "safetyStopAutoPauseRate"
  | "safetyStopWindowDays";

export function SelectedRooftopPill(): React.JSX.Element {
  const selectedRooftopId = useConfigurationStore(
    (state) => state.selectedWorkflowParamsRooftopId,
  );

  const hasRooftop = selectedRooftopId !== null;
  const rooftopLabel = hasRooftop
    ? getRooftopOptionLabel(selectedRooftopId, WORKFLOW_PARAMS_ROOFTOP_OPTIONS)
    : "No rooftop selected";

  return (
    <span
      className={
        hasRooftop
          ? "max-w-48 truncate rounded-full bg-teal-tint px-3 py-1 text-xs font-medium text-teal-deep"
          : "max-w-48 truncate rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
      }
    >
      {rooftopLabel}
    </span>
  );
}

export function WorkflowParamsHeaderTrailing({
  isOpen,
}: Readonly<{
  isOpen: boolean;
}>): React.JSX.Element | null {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmChanges, setConfirmChanges] = useState<
    ConfigurationChangeRow[]
  >([]);

  // Derive a boolean in the selector so validity/dirty flips always re-render Save.
  const canSave = useConfigurationStore((state) => {
    const rooftopId = state.selectedWorkflowParamsRooftopId;
    if (
      rooftopId === null ||
      state.isSavingWorkflowParams ||
      state.isLoadingConfig
    ) {
      return false;
    }

    const params = state.workflowParamsByRooftop[rooftopId];
    const committed = state.committedConfigByRooftop[rooftopId];
    if (params === undefined || committed === undefined) {
      return false;
    }

    if (!isWorkflowParamsDirty(params, committed.workflowParams)) {
      return false;
    }

    return getWorkflowParamsSaveError(params) === null;
  });
  const isSavingWorkflowParams = useConfigurationStore(
    (state) => state.isSavingWorkflowParams,
  );

  const handleOpenConfirm = (): void => {
    const {
      selectedWorkflowParamsRooftopId,
      workflowParamsByRooftop,
      committedConfigByRooftop,
    } = useConfigurationStore.getState();
    if (selectedWorkflowParamsRooftopId === null) {
      return;
    }

    const params = workflowParamsByRooftop[selectedWorkflowParamsRooftopId];
    const committed =
      committedConfigByRooftop[selectedWorkflowParamsRooftopId];
    if (params === undefined || committed === undefined) {
      return;
    }

    setConfirmChanges(
      summarizeWorkflowParamsChanges(params, committed.workflowParams),
    );
    setIsConfirmOpen(true);
  };

  const handleCancelConfirm = (): void => {
    setIsConfirmOpen(false);
  };

  const handleConfirmSave = (): void => {
    const { saveWorkflowParams } = useConfigurationStore.getState();
    saveWorkflowParams()
      .catch(() => undefined)
      .finally(() => {
        setIsConfirmOpen(false);
      });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        disabled={!canSave}
        onClick={handleOpenConfirm}
        className="h-9 shrink-0 cursor-pointer rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter] hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm disabled:hover:brightness-100"
      >
        {isSavingWorkflowParams ? "Saving…" : "Save changes"}
      </button>
      <ConfigurationSaveConfirmDialog
        open={isConfirmOpen}
        title="Confirm workflow parameter changes"
        description="These updates will apply to this store's outreach timing and safety-stop settings."
        changes={confirmChanges}
        isSaving={isSavingWorkflowParams}
        onCancel={handleCancelConfirm}
        onConfirm={handleConfirmSave}
      />
    </>
  );
}

export function WorkflowParamsFields(): React.JSX.Element {
  const selectedRooftopId = useConfigurationStore(
    (state) => state.selectedWorkflowParamsRooftopId,
  );
  const workflowParamsByRooftop = useConfigurationStore(
    (state) => state.workflowParamsByRooftop,
  );
  const setWorkflowParams = useConfigurationStore(
    (state) => state.setWorkflowParams,
  );
  const isLoadingConfig = useConfigurationStore(
    (state) => state.isLoadingConfig,
  );
  const quietHoursTimeZoneByRooftop = useConfigurationStore(
    (state) => state.quietHoursTimeZoneByRooftop,
  );
  const [touchedFields, setTouchedFields] = useState<
    Partial<Record<WorkflowInputKey, boolean>>
  >({});
  const [touchedFieldsRooftopId, setTouchedFieldsRooftopId] = useState(
    selectedRooftopId,
  );

  // Reset touched state when the selected rooftop changes (adjust during render —
  // avoid setState-in-effect cascading renders).
  if (selectedRooftopId !== touchedFieldsRooftopId) {
    setTouchedFieldsRooftopId(selectedRooftopId);
    setTouchedFields({});
  }

  const hasSelectedRooftop = selectedRooftopId !== null;
  const workflowParams = hasSelectedRooftop
    ? (workflowParamsByRooftop[selectedRooftopId] ?? EMPTY_WORKFLOW_PARAMS)
    : EMPTY_WORKFLOW_PARAMS;
  const fieldsDisabled = !hasSelectedRooftop || isLoadingConfig;
  const sendWindowTimeZoneLabel = hasSelectedRooftop
    ? formatIanaTimeZoneAsUtcOffset(
        quietHoursTimeZoneByRooftop[selectedRooftopId] ?? "America/Chicago",
      )
    : null;
  const sendWindowDescription =
    sendWindowTimeZoneLabel === null
      ? "Local dealership timezone"
      : `Local dealership timezone: ${sendWindowTimeZoneLabel}`;
  const sendWindowStartDisabledValues = getDisabledSendWindowStartHourValues(
    workflowParams.sendWindowEnd,
  );
  const sendWindowEndDisabledValues = getDisabledSendWindowEndHourValues(
    workflowParams.sendWindowStart,
  );
  const markTouched = (key: WorkflowInputKey): void => {
    setTouchedFields((previous) =>
      previous[key] ? previous : { ...previous, [key]: true },
    );
  };

  const conversationTimeoutError = validateConversationTimeoutHours(
    workflowParams.conversationTimeout,
  );
  const sendWindowStartError = validateSendWindowTime(
    workflowParams.sendWindowStart,
  );
  const sendWindowEndError = validateSendWindowEnd(
    workflowParams.sendWindowStart,
    workflowParams.sendWindowEnd,
  );
  const safetyStopAlertRateError = validateSafetyStopAlertRate(
    workflowParams.safetyStopAlertRate,
    workflowParams.safetyStopAutoPauseRate,
  );
  const safetyStopAutoPauseRateError = validateSafetyStopAutoPauseRate(
    workflowParams.safetyStopAutoPauseRate,
    workflowParams.safetyStopAlertRate,
  );
  const safetyStopWindowDaysError = validateSafetyStopWindowDays(
    workflowParams.safetyStopWindowDays,
  );

  const showError = (
    key: WorkflowInputKey,
    error: string | null,
  ): string | null => {
    if (error === null || !hasSelectedRooftop || !touchedFields[key]) {
      return null;
    }

    return error;
  };

  /** TCPA out-of-range (incl. legacy saved windows) always surfaces; other errors stay touch-gated. */
  const showSendWindowError = (
    key: "sendWindowStart" | "sendWindowEnd",
    error: string | null,
    value: string,
  ): string | null => {
    if (error === null || !hasSelectedRooftop) {
      return null;
    }

    if (value.trim().length > 0 && !isSendWindowTimeWithinTcpaHours(value)) {
      return error;
    }

    return showError(key, error);
  };

  return (
    <div className="flex flex-col gap-4">
      {hasSelectedRooftop ? null : (
        <FieldDescription className="text-xs">
          Select a rooftop from the page header to view and edit its workflow
          parameters.
        </FieldDescription>
      )}

      <div className="flex flex-col gap-10">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            data-invalid={
              showError("conversationTimeout", conversationTimeoutError) !==
              null
            }
          >
            <FieldLabel htmlFor="workflow-conversation-timeout">
              Conversation timeout (hours)
            </FieldLabel>
            <Input
              id="workflow-conversation-timeout"
              disabled={fieldsDisabled}
              type="number"
              className="tabular-nums"
              min={WORKFLOW_PARAM_LIMITS.conversationTimeoutHours.min}
              max={WORKFLOW_PARAM_LIMITS.conversationTimeoutHours.max}
              step={1}
              aria-invalid={
                showError(
                  "conversationTimeout",
                  conversationTimeoutError,
                ) !== null
              }
              value={workflowParams.conversationTimeout}
              onChange={(event) => {
                markTouched("conversationTimeout");
                setWorkflowParams({
                  conversationTimeout: event.target.value,
                });
              }}
            />
            <FieldDescription className="text-xs">
              Hours of inactivity before a conversation times out.
            </FieldDescription>
            <FieldError>
              {showError("conversationTimeout", conversationTimeoutError)}
            </FieldError>
          </Field>

          <Field
            data-invalid={
              showSendWindowError(
                "sendWindowStart",
                sendWindowStartError,
                workflowParams.sendWindowStart,
              ) !== null
            }
          >
            <FieldLabel htmlFor="workflow-send-window-start">
              Send window start
            </FieldLabel>
            <SendWindowHourPicker
              id="workflow-send-window-start"
              value={workflowParams.sendWindowStart}
              disabled={fieldsDisabled}
              disabledValues={sendWindowStartDisabledValues}
              onChange={(value) => {
                setWorkflowParams({ sendWindowStart: value });
                markTouched("sendWindowStart");
                markTouched("sendWindowEnd");
              }}
            />
            <FieldDescription className="text-xs">
              {SEND_WINDOW_TCPA_HELPER_TEXT} {sendWindowDescription}
            </FieldDescription>
            <FieldError>
              {showSendWindowError(
                "sendWindowStart",
                sendWindowStartError,
                workflowParams.sendWindowStart,
              )}
            </FieldError>
          </Field>

          <Field
            data-invalid={
              showSendWindowError(
                "sendWindowEnd",
                sendWindowEndError,
                workflowParams.sendWindowEnd,
              ) !== null
            }
          >
            <FieldLabel htmlFor="workflow-send-window-end">
              Send window end
            </FieldLabel>
            <SendWindowHourPicker
              id="workflow-send-window-end"
              value={workflowParams.sendWindowEnd}
              disabled={fieldsDisabled}
              disabledValues={sendWindowEndDisabledValues}
              onChange={(value) => {
                setWorkflowParams({ sendWindowEnd: value });
                markTouched("sendWindowEnd");
              }}
            />
            <FieldDescription className="text-xs">
              {SEND_WINDOW_TCPA_HELPER_TEXT} {sendWindowDescription}
            </FieldDescription>
            <FieldError>
              {showSendWindowError(
                "sendWindowEnd",
                sendWindowEndError,
                workflowParams.sendWindowEnd,
              )}
            </FieldError>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            data-invalid={
              showError("safetyStopAlertRate", safetyStopAlertRateError) !==
              null
            }
          >
            <FieldLabel htmlFor="workflow-safety-stop-alert-rate">
              Alert rate (%)
            </FieldLabel>
            <Input
              id="workflow-safety-stop-alert-rate"
              disabled={!hasSelectedRooftop}
              type="number"
              className="tabular-nums"
              min={WORKFLOW_PARAM_LIMITS.safetyStopRatePercent.min}
              max={WORKFLOW_PARAM_LIMITS.safetyStopRatePercent.max}
              step={1}
              aria-invalid={
                showError(
                  "safetyStopAlertRate",
                  safetyStopAlertRateError,
                ) !== null
              }
              value={workflowParams.safetyStopAlertRate}
              onChange={(event) => {
                markTouched("safetyStopAlertRate");
                markTouched("safetyStopAutoPauseRate");
                setWorkflowParams({
                  safetyStopAlertRate: event.target.value,
                });
              }}
            />
            <FieldDescription className="text-xs">
              Opt-out % that triggers a safety stop alert.
            </FieldDescription>
            <FieldError>
              {showError("safetyStopAlertRate", safetyStopAlertRateError)}
            </FieldError>
          </Field>

          <Field
            data-invalid={
              showError(
                "safetyStopAutoPauseRate",
                safetyStopAutoPauseRateError,
              ) !== null
            }
          >
            <FieldLabel htmlFor="workflow-safety-stop-auto-pause-rate">
              Auto-pause rate (%)
            </FieldLabel>
            <Input
              id="workflow-safety-stop-auto-pause-rate"
              disabled={!hasSelectedRooftop}
              type="number"
              className="tabular-nums"
              min={WORKFLOW_PARAM_LIMITS.safetyStopRatePercent.min}
              max={WORKFLOW_PARAM_LIMITS.safetyStopRatePercent.max}
              step={1}
              aria-invalid={
                showError(
                  "safetyStopAutoPauseRate",
                  safetyStopAutoPauseRateError,
                ) !== null
              }
              value={workflowParams.safetyStopAutoPauseRate}
              onChange={(event) => {
                markTouched("safetyStopAutoPauseRate");
                markTouched("safetyStopAlertRate");
                setWorkflowParams({
                  safetyStopAutoPauseRate: event.target.value,
                });
              }}
            />
            <FieldDescription className="text-xs">
              Opt-out % that auto-pauses outreach.
            </FieldDescription>
            <FieldError>
              {showError(
                "safetyStopAutoPauseRate",
                safetyStopAutoPauseRateError,
              )}
            </FieldError>
          </Field>

          <Field
            data-invalid={
              showError(
                "safetyStopWindowDays",
                safetyStopWindowDaysError,
              ) !== null
            }
          >
            <FieldLabel htmlFor="workflow-safety-stop-window-days">
              Window (days)
            </FieldLabel>
            <Input
              id="workflow-safety-stop-window-days"
              disabled={!hasSelectedRooftop}
              type="number"
              className="tabular-nums"
              min={WORKFLOW_PARAM_LIMITS.safetyStopWindowDays.min}
              max={WORKFLOW_PARAM_LIMITS.safetyStopWindowDays.max}
              step={1}
              aria-invalid={
                showError(
                  "safetyStopWindowDays",
                  safetyStopWindowDaysError,
                ) !== null
              }
              value={workflowParams.safetyStopWindowDays}
              onChange={(event) => {
                markTouched("safetyStopWindowDays");
                setWorkflowParams({
                  safetyStopWindowDays: event.target.value,
                });
              }}
            />
            <FieldDescription className="text-xs">
              Days over which opt-out rates are accumulated and calculated.
            </FieldDescription>
            <FieldError>
              {showError("safetyStopWindowDays", safetyStopWindowDaysError)}
            </FieldError>
          </Field>
        </div>
      </div>
    </div>
  );
}
