"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Eye, X } from "lucide-react";

import { ConfigurationSaveConfirmDialog } from "@/components/configuration/configuration-save-confirm-dialog";
import {
  SmsTemplateBodyEditor,
  type SmsTemplateBodyEditorHandle,
} from "@/components/configuration/sms-template-body-editor";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  summarizeSmsContentChanges,
  type ConfigurationChangeRow,
} from "@/lib/configuration-change-summary";
import { isSmsContentDirty } from "@/lib/configuration-dirty";
import { getAssistantNameSaveError } from "@/lib/outreach-config";
import {
  buildSmsTemplatePreviewValues,
  clampSmsVariantAPercent,
  DEFAULT_SMS_CONTENT_TEMPLATE_KEY,
  EMPTY_SMS_CONTENT,
  formatSmsAbStatCount,
  getSmsAbLeadingVariant,
  getSmsTemplateBody,
  resolveSmsTemplatePreview,
  setSmsRecallDisclosure,
  setSmsTemplateBody,
  setSmsVariantAPercent,
  SMS_CONTENT_TEMPLATE_TABS,
  type SmsContentAbVariant,
  type SmsContentConfig,
  type SmsContentTemplateKey,
  type SmsContentTemplateTab,
} from "@/lib/sms-content";
import { cn } from "@/lib/utils";
import { useConfigurationStore } from "@/store/useConfigurationStore";

type EditorTarget = "template" | "tcpa" | "recall";

type DisclosureTabId = "tcpa" | "recall";

const SMS_DISCLOSURE_TABS: readonly {
  id: DisclosureTabId;
  label: string;
}[] = [
  { id: "tcpa", label: "TCPA opt-out" },
  { id: "recall", label: "Recall disclosure" },
];

interface PreviewMessage {
  id: string;
  text: string;
  /** Tiny note inside the bubble (e.g. when/why a disclosure is appended). */
  note?: string;
}

function buildPreviewMessages(
  draftText: string,
  isFirstOutboundTemplate: boolean,
  standardOpening: SmsContentConfig["templates"]["standardOpening"],
  previewValues: Readonly<Record<string, string>>,
): PreviewMessage[] {
  const messages: PreviewMessage[] = [];

  if (draftText.trim().length > 0) {
    messages.push({
      id: "template",
      text: resolveSmsTemplatePreview(draftText, previewValues),
    });
  }

  if (isFirstOutboundTemplate) {
    const tcpaBody = standardOpening.tcpaDisclosure.body.trim();
    if (tcpaBody.length > 0) {
      messages.push({
        id: "tcpa",
        text: resolveSmsTemplatePreview(tcpaBody, previewValues),
      });
    }

    const recallBody = standardOpening.recallDisclosure.body.trim();
    if (standardOpening.recallDisclosure.enabled && recallBody.length > 0) {
      messages.push({
        id: "recall",
        text: resolveSmsTemplatePreview(recallBody, previewValues),
        note: "Appended if the vehicle has an active NHTSA recall.",
      });
    }
  }

  return messages;
}

export function SmsContentHeaderTrailing({
  isOpen,
}: Readonly<{
  isOpen: boolean;
}>): React.JSX.Element | null {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmChanges, setConfirmChanges] = useState<
    ConfigurationChangeRow[]
  >([]);
  const isSavingSmsContent = useConfigurationStore(
    (state) => state.isSavingSmsContent,
  );
  const isSmsTemplatePreviewOpen = useConfigurationStore(
    (state) => state.isSmsTemplatePreviewOpen,
  );
  const setSmsTemplatePreviewOpen = useConfigurationStore(
    (state) => state.setSmsTemplatePreviewOpen,
  );
  const canSave = useConfigurationStore((state) => {
    const rooftopId = state.selectedWorkflowParamsRooftopId;
    if (
      rooftopId === null ||
      state.isLoadingConfig ||
      state.isSavingSmsContent
    ) {
      return false;
    }

    const smsContent = state.smsContentByRooftop[rooftopId];
    const committed = state.committedConfigByRooftop[rooftopId];
    if (smsContent === undefined || committed === undefined) {
      return false;
    }

    const assistantName =
      state.brandIdentityByRooftop[rooftopId]?.assistantName ?? "";

    if (
      !isSmsContentDirty(
        smsContent,
        assistantName,
        committed.smsContent,
        committed.brandIdentity.assistantName,
      )
    ) {
      return false;
    }

    return getAssistantNameSaveError(assistantName) === null;
  });

  const handleTogglePreview = (): void => {
    setSmsTemplatePreviewOpen(!isSmsTemplatePreviewOpen);
  };

  const handleOpenConfirm = (): void => {
    const {
      selectedWorkflowParamsRooftopId,
      brandIdentityByRooftop,
      smsContentByRooftop,
      committedConfigByRooftop,
    } = useConfigurationStore.getState();
    if (selectedWorkflowParamsRooftopId === null) {
      return;
    }

    const smsContent = smsContentByRooftop[selectedWorkflowParamsRooftopId];
    const committed =
      committedConfigByRooftop[selectedWorkflowParamsRooftopId];
    if (smsContent === undefined || committed === undefined) {
      return;
    }

    const assistantName =
      brandIdentityByRooftop[selectedWorkflowParamsRooftopId]?.assistantName ??
      "";

    setConfirmChanges(
      summarizeSmsContentChanges(
        smsContent,
        assistantName,
        committed.smsContent,
        committed.brandIdentity.assistantName,
      ),
    );
    setIsConfirmOpen(true);
  };

  const handleCancelConfirm = (): void => {
    setIsConfirmOpen(false);
  };

  const handleConfirmSave = (): void => {
    const { saveSmsContent } = useConfigurationStore.getState();
    saveSmsContent()
      .catch(() => undefined)
      .finally(() => {
        setIsConfirmOpen(false);
      });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        aria-expanded={isSmsTemplatePreviewOpen}
        aria-controls="sms-template-preview-dialog"
        onClick={handleTogglePreview}
        className={cn(
          "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border bg-background px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          isSmsTemplatePreviewOpen
            ? "border-fuze-teal text-foreground"
            : "border-border text-foreground",
        )}
      >
        <Eye className="size-4" aria-hidden="true" />
        Preview
      </button>
      <button
        type="button"
        disabled={!canSave}
        onClick={handleOpenConfirm}
        className="h-9 shrink-0 cursor-pointer rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter] hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm disabled:hover:brightness-100"
      >
        {isSavingSmsContent ? "Saving…" : "Save changes"}
      </button>
      <ConfigurationSaveConfirmDialog
        open={isConfirmOpen}
        title="Confirm SMS content changes"
        description="These updates will change the outbound message templates for this store."
        changes={confirmChanges}
        isSaving={isSavingSmsContent}
        onCancel={handleCancelConfirm}
        onConfirm={handleConfirmSave}
      />
    </div>
  );
}

function SmsTemplateTabs({
  activeTemplateKey,
  onSelect,
}: Readonly<{
  activeTemplateKey: SmsContentTemplateKey;
  onSelect: (tabId: SmsContentTemplateKey) => void;
}>): React.JSX.Element {
  return (
    <div
      role="tablist"
      aria-label="SMS templates"
      className="flex flex-wrap gap-2"
    >
      {SMS_CONTENT_TEMPLATE_TABS.map((tab, index) => {
        const isSelected = tab.id === activeTemplateKey;
        const tabNumber = String(index + 1);

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`sms-template-tab-${tab.id}`}
            aria-selected={isSelected}
            aria-controls={`sms-template-panel-${tab.id}`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => {
              onSelect(tab.id);
            }}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              isSelected ? "border-fuze-teal" : "border-border",
            )}
          >
            <span
              className="font-mono text-sm tabular-nums text-muted-foreground"
              aria-hidden="true"
            >
              {tabNumber}
            </span>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SmsAbVariantToggle({
  abVariant,
  onVariantChange,
}: Readonly<{
  abVariant: SmsContentAbVariant;
  onVariantChange: (variant: SmsContentAbVariant) => void;
}>): React.JSX.Element {
  return (
    <fieldset className="m-0 inline-flex h-9 min-w-0 items-stretch rounded-lg border-0 bg-muted-foreground/15 p-1">
      <legend className="sr-only">A/B variant</legend>
      <button
        type="button"
        aria-pressed={abVariant === "A"}
        onClick={() => {
          onVariantChange("A");
        }}
        className={cn(
          "cursor-pointer rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          abVariant === "A"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        Variant A - Controller
      </button>
      <button
        type="button"
        aria-pressed={abVariant === "B"}
        onClick={() => {
          onVariantChange("B");
        }}
        className={cn(
          "cursor-pointer rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          abVariant === "B"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        Variant B - Challenger
      </button>
    </fieldset>
  );
}

function SmsInsertVariablesRow({
  variables,
  onInsert,
}: Readonly<{
  variables: readonly string[];
  onInsert: (variable: string) => void;
}>): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-2 border-b border-border pb-5 pt-1">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <p className="text-sm font-medium text-foreground">Insert variables</p>
        <p className="text-xs text-muted-foreground">
          Click to add variables where you&apos;re typing.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {variables.map((variable) => (
          <button
            key={variable}
            type="button"
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={() => {
              onInsert(variable);
            }}
            className="inline-flex h-7 cursor-pointer items-center rounded-md border border-border bg-background px-2.5 font-mono text-xs text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {variable}
          </button>
        ))}
      </div>
    </div>
  );
}

function SmsTemplatePreviewPanel({
  messages,
}: Readonly<{
  messages: readonly PreviewMessage[];
}>): React.JSX.Element {
  return (
    <div className="w-full bg-muted px-4 py-4">
      <div className="flex justify-center">
        <div className="flex w-[min(100%,20rem)] flex-col gap-2">
          {messages.length > 0 ? (
            messages.map((message) => (
              <div
                key={message.id}
                className="rounded-2xl rounded-tl-sm bg-background px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground shadow-sm"
              >
                {message.text}
                {message.note === undefined ? null : (
                  <p className="mt-1.5 text-[10px] leading-snug text-muted-foreground">
                    {message.note}
                  </p>
                )}
              </div>
            ))
          ) : (
            <div className="rounded-2xl rounded-tl-sm bg-background px-4 py-2.5 text-sm leading-relaxed text-muted-foreground shadow-sm">
              Your template preview will appear here.
            </div>
          )}
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span>Outbound preview</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SmsTemplatePreviewDialog({
  open,
  messages,
  onClose,
}: Readonly<{
  open: boolean;
  messages: readonly PreviewMessage[];
  onClose: () => void;
}>): React.JSX.Element | null {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      id="sms-template-preview-dialog"
      onClose={onClose}
      aria-labelledby={titleId}
      className={cn(
        "fixed inset-0 z-50 m-auto max-h-[min(80vh,36rem)] w-[min(100%-2rem,24rem)] overflow-hidden rounded-xl border border-border bg-card p-0 shadow-xl",
        "backdrop:bg-black/30 backdrop:backdrop-blur-[1px]",
      )}
    >
      <div className="flex shrink-0 items-start justify-between border-b border-border px-5 py-4">
        <h2
          id={titleId}
          className="type-card-title tracking-tight text-foreground"
        >
          Template preview
        </h2>
        <button
          type="button"
          onClick={() => {
            dialogRef.current?.close();
          }}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Close template preview"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[min(calc(80vh-4.5rem),32rem)] overflow-y-auto">
        <SmsTemplatePreviewPanel messages={messages} />
      </div>
    </dialog>
  );
}

function SmsDisclosureTabs({
  activeTab,
  onSelect,
}: Readonly<{
  activeTab: DisclosureTabId;
  onSelect: (tabId: DisclosureTabId) => void;
}>): React.JSX.Element {
  return (
    <div
      role="tablist"
      aria-label="SMS disclosures"
      className="flex flex-wrap gap-2"
    >
      {SMS_DISCLOSURE_TABS.map((tab, index) => {
        const isSelected = tab.id === activeTab;
        const tabNumber = String(index + 1);

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`sms-disclosure-tab-${tab.id}`}
            aria-selected={isSelected}
            aria-controls={`sms-disclosure-panel-${tab.id}`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => {
              onSelect(tab.id);
            }}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              isSelected ? "border-fuze-teal" : "border-border",
            )}
          >
            <span
              className="font-mono text-sm tabular-nums text-muted-foreground"
              aria-hidden="true"
            >
              {tabNumber}
            </span>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SmsFirstOutboundDisclosures({
  activeDisclosureTab,
  standardOpening,
  variables,
  locked,
  tcpaEditorRef,
  recallEditorRef,
  onSelectDisclosureTab,
  onFocusTarget,
  onCommit,
}: Readonly<{
  activeDisclosureTab: DisclosureTabId;
  standardOpening: SmsContentConfig["templates"]["standardOpening"];
  variables: readonly string[];
  locked: boolean;
  tcpaEditorRef: React.RefObject<SmsTemplateBodyEditorHandle | null>;
  recallEditorRef: React.RefObject<SmsTemplateBodyEditorHandle | null>;
  onSelectDisclosureTab: (tabId: DisclosureTabId) => void;
  onFocusTarget: (target: EditorTarget) => void;
  onCommit: (
    updater: (content: SmsContentConfig) => SmsContentConfig,
  ) => void;
}>): React.JSX.Element {
  return (
    <div className="mt-2 flex min-w-0 flex-col gap-4">
      <SmsDisclosureTabs
        activeTab={activeDisclosureTab}
        onSelect={onSelectDisclosureTab}
      />

      <div className="grid min-w-0">
        <div
          role="tabpanel"
          id="sms-disclosure-panel-tcpa"
          aria-labelledby="sms-disclosure-tab-tcpa"
          aria-hidden={activeDisclosureTab !== "tcpa"}
          className={cn(
            "col-start-1 row-start-1 flex h-full flex-col rounded-xl border border-dashed border-border bg-background px-4 py-3",
            activeDisclosureTab === "tcpa"
              ? "z-10"
              : "z-0 opacity-0 pointer-events-none",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                TCPA opt-out line
              </p>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                System
              </span>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              Own line
            </span>
          </div>
          <div className="mt-3">
            <SmsTemplateBodyEditor
              key="sms-tcpa-disclosure-body"
              ref={tcpaEditorRef}
              id="sms-tcpa-disclosure-body"
              value={standardOpening.tcpaDisclosure.body}
              variables={variables}
              aria-label="TCPA opt-out line"
              placeholder="TCPA opt-out copy…"
              disabled
              className="min-h-0 rounded-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
              onFocus={() => {
                onFocusTarget("tcpa");
              }}
              onChange={() => {
                /* Server-owned — PATCH rejects tcpaOptOutLine. */
              }}
            />
          </div>
          <p className="mt-auto pt-2 text-xs text-muted-foreground">
            Required by TCPA — appended automatically on its own line on every
            first outbound. Wording is system-managed and cannot be edited here.
          </p>
        </div>

        <div
          role="tabpanel"
          id="sms-disclosure-panel-recall"
          aria-labelledby="sms-disclosure-tab-recall"
          aria-hidden={activeDisclosureTab !== "recall"}
          className={cn(
            "col-start-1 row-start-1 flex h-full flex-col rounded-xl border border-dashed border-border bg-background px-4 py-3",
            activeDisclosureTab === "recall"
              ? "z-10"
              : "z-0 opacity-0 pointer-events-none",
            activeDisclosureTab === "recall" &&
              !standardOpening.recallDisclosure.enabled &&
              "opacity-60",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                Recall disclosure · Optional
              </p>
              <span className="rounded-full bg-teal-tint px-2.5 py-0.5 text-xs font-medium text-teal-deep">
                Editable
              </span>
            </div>
            <Switch
              checked={standardOpening.recallDisclosure.enabled}
              disabled={locked}
              onCheckedChange={(checked) => {
                onCommit((previous) =>
                  setSmsRecallDisclosure(previous, { enabled: checked }),
                );
              }}
              aria-label="Enable recall disclosure"
            />
          </div>
          <div className="mt-3">
            <SmsTemplateBodyEditor
              key="sms-recall-disclosure-body"
              ref={recallEditorRef}
              id="sms-recall-disclosure-body"
              value={standardOpening.recallDisclosure.body}
              variables={variables}
              aria-label="Recall disclosure body"
              placeholder="Recall disclosure copy…"
              disabled={locked}
              className="min-h-0"
              onFocus={() => {
                onFocusTarget("recall");
              }}
              onChange={(nextValue) => {
                onCommit((previous) =>
                  setSmsRecallDisclosure(previous, { body: nextValue }),
                );
              }}
            />
          </div>
          <p className="mt-auto pt-2 text-xs text-muted-foreground">
            Appended automatically when the vehicle has an active NHTSA recall.
          </p>
        </div>
      </div>
    </div>
  );
}

function SmsAbTrafficSplitSection({
  variantAPercent,
  variantBPercent,
  abStats,
  leadingVariant,
  locked,
  onVariantAPercentChange,
}: Readonly<{
  variantAPercent: number;
  variantBPercent: number;
  abStats: SmsContentConfig["templates"]["standardOpening"]["abTest"]["stats"];
  leadingVariant: SmsContentAbVariant | null;
  locked: boolean;
  onVariantAPercentChange: (nextPercent: number) => void;
}>): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-4 border-t border-border pt-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <p className="shrink-0 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          A/B traffic split
        </p>

        <div className="relative flex h-5 min-w-0 flex-1 items-center">
          <div className="absolute inset-x-0 top-1/2 flex h-2 -translate-y-1/2 overflow-hidden rounded-full">
            <div
              className="h-full bg-status-dark"
              style={{ width: `${variantAPercent}%` }}
            />
            <div className="h-full flex-1 bg-fuze-teal" />
          </div>
          <div
            className="pointer-events-none absolute top-1/2 z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-white shadow"
            style={{ left: `${variantAPercent}%` }}
            aria-hidden="true"
          />
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={variantAPercent}
            disabled={locked}
            aria-label="Variant A traffic percent"
            onChange={(event) => {
              onVariantAPercentChange(Number(event.target.value));
            }}
            className="relative z-20 h-5 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent [&::-moz-range-track]:h-2 [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-transparent"
          />
        </div>

        <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
          A {variantAPercent}% · B {variantBPercent}%
        </p>
      </div>

      <div className="w-full overflow-x-auto rounded-lg border border-border/60 bg-muted/40">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-border/60">
              {(
                ["Variant", "Sends", "Yes 1", "Yes 2", "Opt-out"] as const
              ).map((heading) => (
                <th
                  key={heading}
                  className="px-3 py-1.5 text-center text-[10px] font-medium tracking-[0.06em] text-muted-foreground uppercase"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                { key: "A", label: "A Control", stats: abStats.A },
                {
                  key: "B",
                  label: "B Challenger",
                  stats: abStats.B,
                },
              ] as const
            ).map((row) => (
              <tr
                key={row.key}
                className="border-b border-border/60 last:border-b-0"
              >
                <td className="px-3 py-1.5 text-center">
                  <div className="inline-flex flex-nowrap items-center justify-center gap-1.5">
                    <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                      {row.label}
                    </span>
                    {leadingVariant === row.key ? (
                      <span className="rounded-full bg-teal-tint/70 px-1.5 py-px text-[9px] font-semibold tracking-wide text-teal-deep uppercase">
                        Leading
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-3 py-1.5 text-center tabular-nums text-muted-foreground">
                  {formatSmsAbStatCount(row.stats.sends)}
                </td>
                <td className="px-3 py-1.5 text-center tabular-nums text-muted-foreground">
                  {formatSmsAbStatCount(row.stats.yes1)}%
                </td>
                <td className="px-3 py-1.5 text-center tabular-nums text-muted-foreground">
                  {formatSmsAbStatCount(row.stats.yes2)}%
                </td>
                <td className="px-3 py-1.5 text-center tabular-nums text-muted-foreground">
                  {formatSmsAbStatCount(row.stats.optout)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SmsContentFields(): React.JSX.Element {
  const selectedRooftopId = useConfigurationStore(
    (state) => state.selectedWorkflowParamsRooftopId,
  );
  const smsContentByRooftop = useConfigurationStore(
    (state) => state.smsContentByRooftop,
  );
  const brandIdentityByRooftop = useConfigurationStore(
    (state) => state.brandIdentityByRooftop,
  );
  const setSmsContent = useConfigurationStore((state) => state.setSmsContent);
  const setSelectedBrandIdentityRooftopId = useConfigurationStore(
    (state) => state.setSelectedBrandIdentityRooftopId,
  );
  const setBrandIdentity = useConfigurationStore(
    (state) => state.setBrandIdentity,
  );
  const isLoadingConfig = useConfigurationStore(
    (state) => state.isLoadingConfig,
  );
  const isSmsTemplatePreviewOpen = useConfigurationStore(
    (state) => state.isSmsTemplatePreviewOpen,
  );
  const setSmsTemplatePreviewOpen = useConfigurationStore(
    (state) => state.setSmsTemplatePreviewOpen,
  );
  const hasSelectedRooftop = selectedRooftopId !== null;
  const locked = !hasSelectedRooftop || isLoadingConfig;

  const templateEditorRef = useRef<SmsTemplateBodyEditorHandle>(null);
  const tcpaEditorRef = useRef<SmsTemplateBodyEditorHandle>(null);
  const recallEditorRef = useRef<SmsTemplateBodyEditorHandle>(null);
  const activeEditorTargetRef = useRef<EditorTarget>("template");
  const [activeTemplateKey, setActiveTemplateKey] =
    useState<SmsContentTemplateKey>(DEFAULT_SMS_CONTENT_TEMPLATE_KEY);
  const [abVariant, setAbVariant] = useState<SmsContentAbVariant>("A");
  const [activeDisclosureTab, setActiveDisclosureTab] =
    useState<DisclosureTabId>("tcpa");
  const [assistantNameTouched, setAssistantNameTouched] = useState(false);

  const smsContent =
    selectedRooftopId === null
      ? EMPTY_SMS_CONTENT
      : (smsContentByRooftop[selectedRooftopId] ?? EMPTY_SMS_CONTENT);
  const brandIdentity =
    selectedRooftopId === null
      ? null
      : (brandIdentityByRooftop[selectedRooftopId] ?? null);
  const assistantName = brandIdentity?.assistantName ?? "";
  const assistantNameError =
    assistantNameTouched && hasSelectedRooftop
      ? getAssistantNameSaveError(assistantName)
      : null;

  const activeTab: SmsContentTemplateTab =
    SMS_CONTENT_TEMPLATE_TABS.find((tab) => tab.id === activeTemplateKey) ??
    SMS_CONTENT_TEMPLATE_TABS[0];
  const isStandardOpening = activeTemplateKey === "standardOpening";
  const standardOpening = smsContent.templates.standardOpening;
  const variantAPercent = standardOpening.abTest.variantAPercent;
  const variantBPercent = 100 - variantAPercent;
  const abStats = standardOpening.abTest.stats;
  const leadingVariant = getSmsAbLeadingVariant(smsContent);

  const draftText = getSmsTemplateBody(
    smsContent,
    activeTemplateKey,
    abVariant,
  );
  const characterCount = draftText.length;
  const templateFieldId = activeTab.hasAbVariants
    ? `sms-template-body-${activeTemplateKey}-${abVariant}`
    : `sms-template-body-${activeTemplateKey}`;
  const isFirstOutboundTemplate =
    activeTemplateKey === "standardOpening" ||
    activeTemplateKey === "loyalCustomer" ||
    activeTemplateKey === "highDemand";
  const previewValues = buildSmsTemplatePreviewValues({
    assistantName,
    storeName: brandIdentity?.displayName,
  });
  const previewMessages = buildPreviewMessages(
    draftText,
    isFirstOutboundTemplate,
    standardOpening,
    previewValues,
  );

  function updateAssistantName(nextValue: string): void {
    if (selectedRooftopId === null || locked) {
      return;
    }

    setSelectedBrandIdentityRooftopId(selectedRooftopId);
    setBrandIdentity({ assistantName: nextValue });
  }

  function updateVariantAPercent(nextPercent: number): void {
    if (locked) {
      return;
    }

    setSmsContent((previous) =>
      setSmsVariantAPercent(previous, clampSmsVariantAPercent(nextPercent)),
    );
  }

  function insertVariableIntoActiveEditor(variable: string): void {
    if (locked) {
      return;
    }

    const target = activeEditorTargetRef.current;

    if (target === "tcpa") {
      tcpaEditorRef.current?.insertVariable(variable);
      return;
    }

    if (target === "recall") {
      recallEditorRef.current?.insertVariable(variable);
      return;
    }

    templateEditorRef.current?.insertVariable(variable);
  }

  function commitSmsContentUpdate(
    updater: (content: SmsContentConfig) => SmsContentConfig,
  ): void {
    if (locked) {
      return;
    }

    setSmsContent(updater);
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {hasSelectedRooftop ? null : (
        <p className="text-sm text-muted-foreground">
          Select a rooftop from the page header to edit SMS content.
        </p>
      )}

      <div
        className={cn(
          "flex min-w-0 flex-col gap-5",
          locked && "pointer-events-none opacity-60",
        )}
        aria-disabled={locked}
      >
        <Field
          className="max-w-sm"
          data-invalid={assistantNameError !== null}
        >
          <FieldLabel htmlFor="sms-content-assistant-name">
            Assistant name
          </FieldLabel>
          <Input
            id="sms-content-assistant-name"
            disabled={locked}
            aria-invalid={assistantNameError !== null}
            value={assistantName}
            onChange={(event) => {
              setAssistantNameTouched(true);
              updateAssistantName(event.target.value);
            }}
            placeholder="Virtual assistant display name"
          />
          <FieldError>{assistantNameError}</FieldError>
        </Field>

        <SmsTemplateTabs
          activeTemplateKey={activeTemplateKey}
          onSelect={(tabId) => {
            setActiveTemplateKey(tabId);
            activeEditorTargetRef.current = "template";
          }}
        />

        <div
          role="tabpanel"
          id={`sms-template-panel-${activeTemplateKey}`}
          aria-labelledby={`sms-template-tab-${activeTemplateKey}`}
          className="flex min-w-0 flex-col gap-5"
        >
          <p className="text-sm text-muted-foreground">{activeTab.description}</p>

          <div className="flex min-w-0 items-center gap-3">
            {activeTab.hasAbVariants ? (
              <SmsAbVariantToggle
                abVariant={abVariant}
                onVariantChange={setAbVariant}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Single variant</p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor={templateFieldId}
                className="text-sm font-medium text-foreground"
              >
                Template
              </label>
              <span className="rounded-full bg-teal-tint px-2.5 py-0.5 text-xs font-medium text-teal-deep">
                Editable
              </span>
            </div>

            <SmsTemplateBodyEditor
              key={templateFieldId}
              ref={templateEditorRef}
              id={templateFieldId}
              value={draftText}
              variables={smsContent.insertVariables}
              aria-label="SMS template body"
              disabled={locked}
              onFocus={() => {
                activeEditorTargetRef.current = "template";
              }}
              onChange={(nextValue) => {
                commitSmsContentUpdate((previous) =>
                  setSmsTemplateBody(
                    previous,
                    activeTemplateKey,
                    nextValue,
                    abVariant,
                  ),
                );
              }}
            />

            <p className="text-right text-xs tabular-nums text-muted-foreground">
              {characterCount}{" "}
              {characterCount === 1 ? "character" : "characters"}
            </p>
          </div>

          {hasSelectedRooftop ? (
            <SmsInsertVariablesRow
              variables={smsContent.insertVariables}
              onInsert={insertVariableIntoActiveEditor}
            />
          ) : null}

          <SmsFirstOutboundDisclosures
            activeDisclosureTab={activeDisclosureTab}
            standardOpening={standardOpening}
            variables={smsContent.insertVariables}
            locked={locked}
            tcpaEditorRef={tcpaEditorRef}
            recallEditorRef={recallEditorRef}
            onSelectDisclosureTab={(tabId) => {
              setActiveDisclosureTab(tabId);
              activeEditorTargetRef.current = tabId;
            }}
            onFocusTarget={(target) => {
              activeEditorTargetRef.current = target;
            }}
            onCommit={commitSmsContentUpdate}
          />

          {isStandardOpening ? (
            <SmsAbTrafficSplitSection
              variantAPercent={variantAPercent}
              variantBPercent={variantBPercent}
              abStats={abStats}
              leadingVariant={leadingVariant}
              locked={locked}
              onVariantAPercentChange={updateVariantAPercent}
            />
          ) : null}
        </div>
      </div>

      <SmsTemplatePreviewDialog
        open={isSmsTemplatePreviewOpen}
        messages={previewMessages}
        onClose={() => {
          setSmsTemplatePreviewOpen(false);
        }}
      />
    </div>
  );
}
