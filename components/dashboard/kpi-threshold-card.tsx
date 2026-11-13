"use client";

import { Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SendWindowHourPicker } from "@/components/dashboard/send-window-hour-picker";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import {
  formatSendWindowTimeLabel,
  getDisabledSendWindowEndHourValues,
  getDisabledSendWindowStartHourValues,
  isSendWindowTimeWithinTcpaHours,
  outreachHourToTime,
  outreachTimeToHour,
  SEND_WINDOW_TCPA_HELPER_TEXT,
  SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE,
} from "@/lib/outreach-window";
import { isOperator } from "@/lib/users";
import { useOperatorConfigStore } from "@/store/useOperatorConfigStore";
import { toast } from "sonner";

function parseTimeValue(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function isSendWindowValid(start: string, end: string): boolean {
  if (start === "" || end === "") {
    return false;
  }

  if (
    !isSendWindowTimeWithinTcpaHours(start) ||
    !isSendWindowTimeWithinTcpaHours(end)
  ) {
    return false;
  }

  return parseTimeValue(start) < parseTimeValue(end);
}

function getSaveDisabledMessage({
  fieldsReady,
  isStartWithinTcpa,
  isEndWithinTcpa,
  isTimeWindowValid,
}: {
  fieldsReady: boolean;
  isStartWithinTcpa: boolean;
  isEndWithinTcpa: boolean;
  isTimeWindowValid: boolean;
}): string {
  if (!fieldsReady) {
    return "";
  }

  if (!isStartWithinTcpa || !isEndWithinTcpa) {
    return SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE;
  }

  if (!isTimeWindowValid) {
    return "Use a start time earlier than the end time.";
  }

  return "";
}

function syncConfirmDialog(
  dialog: HTMLDialogElement | null,
  isConfirmOpen: boolean,
): void {
  if (!dialog) {
    return;
  }

  if (isConfirmOpen) {
    dialog.showModal();
    return;
  }

  if (dialog.open) {
    dialog.close();
  }
}

export function KpiThresholdCard(): React.JSX.Element | null {
  const { role, isRoleResolved } = useCurrentUserRole();
  // Operator-only (admins use Configuration; viewers are read-only).
  const hideThresholdCard = !isRoleResolved || !isOperator(role);

  const config = useOperatorConfigStore((state) => state.config);
  const configLoading = useOperatorConfigStore((state) => state.isLoading);
  const configSaving = useOperatorConfigStore((state) => state.isSaving);
  const getOperatorConfig = useOperatorConfigStore((state) => state.getOperatorConfig);
  const updateOperatorConfig = useOperatorConfigStore((state) => state.updateOperatorConfig);

  const [sendWindowStart, setSendWindowStart] = useState("");
  const [sendWindowEnd, setSendWindowEnd] = useState("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const didHydrateFromConfig = useRef(false);

  useEffect(() => {
    if (hideThresholdCard) {
      return;
    }

    getOperatorConfig().catch(() => {});
  }, [getOperatorConfig, hideThresholdCard]);

  useEffect(() => {
    if (hideThresholdCard || !config || didHydrateFromConfig.current) {
      return;
    }

    didHydrateFromConfig.current = true;
    setSendWindowStart(outreachHourToTime(config.windowStart));
    setSendWindowEnd(outreachHourToTime(config.windowEnd));
  }, [config, hideThresholdCard]);

  useEffect(() => {
    syncConfirmDialog(dialogRef.current, isConfirmOpen);
  }, [isConfirmOpen]);

  if (hideThresholdCard) {
    return null;
  }

  const isLoading = configLoading && !config;
  const fieldsReady = Boolean(config);
  const alertRatePercent = config?.alertThreshold;
  const autoPauseRatePercent = config?.pauseThreshold;
  const startDisabledValues = getDisabledSendWindowStartHourValues(sendWindowEnd);
  const endDisabledValues = getDisabledSendWindowEndHourValues(sendWindowStart);
  const isStartWithinTcpa =
    sendWindowStart === "" || isSendWindowTimeWithinTcpaHours(sendWindowStart);
  const isEndWithinTcpa =
    sendWindowEnd === "" || isSendWindowTimeWithinTcpaHours(sendWindowEnd);
  const timeWindowValid = isSendWindowValid(sendWindowStart, sendWindowEnd);
  // Operators may only change the send window; thresholds are admin-managed.
  const isFormValid = fieldsReady && timeWindowValid;
  const disabledMessage = getSaveDisabledMessage({
    fieldsReady,
    isStartWithinTcpa,
    isEndWithinTcpa,
    isTimeWindowValid: timeWindowValid,
  });

  const handleConfirmSave = (): void => {
    if (!config) {
      toast.error("Configuration is not loaded yet");
      return;
    }

    updateOperatorConfig({
      windowStart: outreachTimeToHour(sendWindowStart),
      windowEnd: outreachTimeToHour(sendWindowEnd),
    })
      .then(() => {
        setIsConfirmOpen(false);
      })
      .catch(() => {});
  };

  return (
    <section
      className="rounded-xl border border-border bg-card p-5"
      aria-busy={isLoading}
    >
      <div>
        <h2 className="type-card-title tracking-tight text-foreground">
          Configuration
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Update the send window for your store. Safety-stop thresholds are set
          by an admin and shown here for reference.
        </p>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-foreground">
          <span className="mb-2 block font-medium text-foreground">
            Send window start
          </span>
          <SendWindowHourPicker
            value={sendWindowStart}
            disabled={!fieldsReady || configSaving}
            disabledValues={startDisabledValues}
            onChange={setSendWindowStart}
          />
          <span className="mt-2 block text-xs text-muted-foreground">
            {SEND_WINDOW_TCPA_HELPER_TEXT}
          </span>
          {isStartWithinTcpa ? null : (
            <span className="mt-1 block text-xs text-status-red-label">
              {SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE}
            </span>
          )}
        </label>

        <label className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-foreground">
          <span className="mb-2 block font-medium text-foreground">
            Send window end
          </span>
          <SendWindowHourPicker
            value={sendWindowEnd}
            disabled={!fieldsReady || configSaving}
            disabledValues={endDisabledValues}
            onChange={setSendWindowEnd}
          />
          <span className="mt-2 block text-xs text-muted-foreground">
            {SEND_WINDOW_TCPA_HELPER_TEXT}
          </span>
          {isEndWithinTcpa ? null : (
            <span className="mt-1 block text-xs text-status-red-label">
              {SEND_WINDOW_TCPA_OUT_OF_RANGE_MESSAGE}
            </span>
          )}
        </label>

        <div className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-foreground">
          <p className="mb-2 font-medium text-foreground">
            Alert rate percentage
          </p>
          <p
            className="w-full rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
            aria-readonly="true"
          >
            {alertRatePercent === undefined ? "—" : `${alertRatePercent}%`}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Read only - Set by an admin.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-foreground">
          <p className="mb-2 font-medium text-foreground">
            Auto pause rate percentage
          </p>
          <p
            className="w-full rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
            aria-readonly="true"
          >
            {autoPauseRatePercent === undefined
              ? "—"
              : `${autoPauseRatePercent}%`}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Read only - Set by an admin.
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div className="flex-1">
          {fieldsReady && !isFormValid ? (
            <div className="rounded-md border border-status-red/25 bg-status-red-bg px-3 py-2 text-sm text-status-red-label">
              <p className="font-medium">Save is disabled</p>
              <p className="mt-1">{disabledMessage}</p>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isFormValid) setIsConfirmOpen(true);
          }}
          disabled={!isFormValid || configSaving}
          className="inline-flex items-center gap-2 rounded-lg bg-status-green px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          Save
        </button>
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setIsConfirmOpen(false)}
        className="fixed inset-0 m-auto h-fit w-[min(100%-2rem,28rem)] rounded-xl border border-border bg-card p-0 shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-[1px]"
      >
        <div className="px-6 py-5">
          <h3 className="type-card-title tracking-tight text-foreground">
            Confirm send window change
          </h3>
          <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm text-foreground">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Send window start</span>
              <span className="font-semibold">
                {formatSendWindowTimeLabel(sendWindowStart)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-muted-foreground">Send window end</span>
              <span className="font-semibold">
                {formatSendWindowTimeLabel(sendWindowEnd)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <button
            type="button"
            onClick={() => setIsConfirmOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmSave}
            disabled={configSaving || !config}
            className="rounded-lg bg-status-green px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {configSaving ? "Saving..." : "Confirm"}
          </button>
        </div>
      </dialog>
    </section>
  );
}
