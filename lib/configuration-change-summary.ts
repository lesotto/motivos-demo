import { type AgentFlowDirtyScope } from "@/lib/configuration-dirty";
import type {
  BrandIdentityConfig,
  HardStopsConfig,
  NotificationRoutingConfig,
  SoftStopsConfig,
  WorkflowParamsConfig,
} from "@/lib/configuration-types";
import { HARD_STOP_OPTIONS } from "@/lib/hard-stops";
import { NOTIFICATION_ROUTING_ITEMS } from "@/lib/notification-routing";
import type { MappedOutreachConfig } from "@/lib/outreach-config";
import { formatSendWindowTimeLabel } from "@/lib/outreach-window";
import {
  SMS_CONTENT_TEMPLATE_TABS,
  toSmsContentPatch,
  type SmsContentConfig,
} from "@/lib/sms-content";
import { SOFT_STOP_OPTIONS } from "@/lib/soft-stops";

export interface ConfigurationChangeRow {
  readonly label: string;
  readonly previous: string;
  readonly next: string;
}

function pushChange(
  rows: ConfigurationChangeRow[],
  label: string,
  previous: string,
  next: string,
): void {
  if (previous === next) {
    return;
  }

  rows.push({ label, previous, next });
}

// On/Off is decided at each call site rather than behind a boolean parameter, so the
// reader sees which state is being formatted without following the callee.
const ON_LABEL = "On";
const OFF_LABEL = "Off";

function formatPercent(value: string): string {
  const trimmed = value.trim();
  return trimmed.length === 0 ? "—" : `${trimmed}%`;
}

function formatHours(value: string): string {
  const trimmed = value.trim();
  return trimmed.length === 0 ? "—" : `${trimmed} hours`;
}

function formatDays(value: string): string {
  const trimmed = value.trim();
  return trimmed.length === 0 ? "—" : `${trimmed} days`;
}

function formatMonths(value: string): string {
  const trimmed = value.trim();
  return trimmed.length === 0 ? "—" : `${trimmed} months`;
}

function formatDollars(value: string): string {
  const trimmed = value.trim();
  return trimmed.length === 0 ? "—" : `$${trimmed}`;
}

function formatRecipientCount(ids: readonly string[]): string {
  if (ids.length === 0) {
    return "No recipients";
  }

  if (ids.length === 1) {
    return "1 recipient";
  }

  return `${String(ids.length)} recipients`;
}

function truncateBody(value: string): string {
  const trimmed = value.trim().replaceAll(/\s+/g, " ");
  if (trimmed.length === 0) {
    return "(empty)";
  }

  if (trimmed.length <= 72) {
    return trimmed;
  }

  return `${trimmed.slice(0, 69)}…`;
}

export function summarizeWorkflowParamsChanges(
  draft: WorkflowParamsConfig,
  committed: WorkflowParamsConfig,
): ConfigurationChangeRow[] {
  const rows: ConfigurationChangeRow[] = [];

  pushChange(
    rows,
    "Conversation timeout",
    formatHours(committed.conversationTimeout),
    formatHours(draft.conversationTimeout),
  );
  pushChange(
    rows,
    "Send window start",
    formatSendWindowTimeLabel(committed.sendWindowStart) || "—",
    formatSendWindowTimeLabel(draft.sendWindowStart) || "—",
  );
  pushChange(
    rows,
    "Send window end",
    formatSendWindowTimeLabel(committed.sendWindowEnd) || "—",
    formatSendWindowTimeLabel(draft.sendWindowEnd) || "—",
  );
  pushChange(
    rows,
    "Alert rate",
    formatPercent(committed.safetyStopAlertRate),
    formatPercent(draft.safetyStopAlertRate),
  );
  pushChange(
    rows,
    "Auto-pause rate",
    formatPercent(committed.safetyStopAutoPauseRate),
    formatPercent(draft.safetyStopAutoPauseRate),
  );
  pushChange(
    rows,
    "Safety-stop window",
    formatDays(committed.safetyStopWindowDays),
    formatDays(draft.safetyStopWindowDays),
  );

  return rows;
}

function summarizeHardStopsChanges(
  draft: HardStopsConfig,
  committed: HardStopsConfig,
): ConfigurationChangeRow[] {
  const rows: ConfigurationChangeRow[] = [];

  for (const option of HARD_STOP_OPTIONS) {
    // HS-3 model-year flag is server-owned on the wire (not in the save slice).
    if (option.id === "HS-3") {
      continue;
    }

    pushChange(
      rows,
      option.label,
      committed.enabled[option.id] ? ON_LABEL : OFF_LABEL,
      draft.enabled[option.id] ? ON_LABEL : OFF_LABEL,
    );
  }

  pushChange(
    rows,
    "Recent purchase window",
    formatMonths(committed.hs4.recentPurchaseMonths),
    formatMonths(draft.hs4.recentPurchaseMonths),
  );

  return rows;
}

function summarizeSoftStopsChanges(
  draft: SoftStopsConfig,
  committed: SoftStopsConfig,
): ConfigurationChangeRow[] {
  const rows: ConfigurationChangeRow[] = [];

  for (const option of SOFT_STOP_OPTIONS) {
    // SS-3 classes are server-owned on the wire.
    if (option.id === "SS-3") {
      continue;
    }

    pushChange(
      rows,
      option.label,
      committed.enabled[option.id] ? ON_LABEL : OFF_LABEL,
      draft.enabled[option.id] ? ON_LABEL : OFF_LABEL,
    );
  }

  pushChange(
    rows,
    "Prior offer window",
    formatDays(committed.ss1.recentOfferDays),
    formatDays(draft.ss1.recentOfferDays),
  );
  pushChange(
    rows,
    "Low-value threshold",
    formatDollars(committed.ss2.maxValue),
    formatDollars(draft.ss2.maxValue),
  );

  return rows;
}

function summarizeBrandIdentityChanges(
  draft: BrandIdentityConfig,
  committed: BrandIdentityConfig,
): ConfigurationChangeRow[] {
  const rows: ConfigurationChangeRow[] = [];

  pushChange(rows, "Display name", committed.displayName || "—", draft.displayName || "—");
  pushChange(
    rows,
    "Message signature",
    committed.messageSignature || "—",
    draft.messageSignature || "—",
  );
  pushChange(
    rows,
    "Store address",
    committed.storeAddress || "—",
    draft.storeAddress || "—",
  );
  pushChange(
    rows,
    "Primary language",
    committed.primaryLanguage,
    draft.primaryLanguage,
  );

  return rows;
}

export function summarizeAgentFlowChanges(
  scope: AgentFlowDirtyScope,
  draftParams: WorkflowParamsConfig,
  draftBrandIdentity: BrandIdentityConfig | undefined,
  committed: MappedOutreachConfig,
): ConfigurationChangeRow[] {
  if (scope === "escalation") {
    const rows: ConfigurationChangeRow[] = [];
    pushChange(
      rows,
      "Escalation cap",
      formatDollars(committed.workflowParams.escalationCap),
      formatDollars(draftParams.escalationCap),
    );
    return rows;
  }

  if (scope === "hardStops") {
    return summarizeHardStopsChanges(
      draftParams.hardStops,
      committed.workflowParams.hardStops,
    );
  }

  if (scope === "softStops") {
    return summarizeSoftStopsChanges(
      draftParams.softStops,
      committed.workflowParams.softStops,
    );
  }

  if (draftBrandIdentity === undefined) {
    return [];
  }

  return summarizeBrandIdentityChanges(
    draftBrandIdentity,
    committed.brandIdentity,
  );
}

export function summarizeNotificationChanges(
  draft: NotificationRoutingConfig,
  committed: NotificationRoutingConfig,
): ConfigurationChangeRow[] {
  const rows: ConfigurationChangeRow[] = [];

  for (const item of NOTIFICATION_ROUTING_ITEMS) {
    const nextRoute = draft[item.key];
    const previousRoute = committed[item.key];

    pushChange(
      rows,
      `${item.label} · enabled`,
      previousRoute.enabled ? ON_LABEL : OFF_LABEL,
      nextRoute.enabled ? ON_LABEL : OFF_LABEL,
    );
    pushChange(
      rows,
      `${item.label} · recipients`,
      formatRecipientCount(previousRoute.recipients),
      formatRecipientCount(nextRoute.recipients),
    );
  }

  return rows;
}

export function summarizeSmsContentChanges(
  draftSms: SmsContentConfig,
  draftAssistantName: string,
  committedSms: SmsContentConfig,
  committedAssistantName: string,
): ConfigurationChangeRow[] {
  const rows: ConfigurationChangeRow[] = [];

  pushChange(
    rows,
    "Assistant name",
    committedAssistantName.trim() || "—",
    draftAssistantName.trim() || "—",
  );

  const draftPatch = toSmsContentPatch(draftSms);
  const committedPatch = toSmsContentPatch(committedSms);

  for (const tab of SMS_CONTENT_TEMPLATE_TABS) {
    const draftTemplate = draftPatch.templates?.[tab.id];
    const committedTemplate = committedPatch.templates?.[tab.id];
    if (draftTemplate === undefined || committedTemplate === undefined) {
      continue;
    }

    if (JSON.stringify(draftTemplate) === JSON.stringify(committedTemplate)) {
      continue;
    }

    if (tab.id === "standardOpening") {
      const draftVariants = draftSms.templates.standardOpening.abTest.variants;
      const committedVariants =
        committedSms.templates.standardOpening.abTest.variants;
      pushChange(
        rows,
        `${tab.label} · variant A`,
        truncateBody(committedVariants.A),
        truncateBody(draftVariants.A),
      );
      pushChange(
        rows,
        `${tab.label} · variant B`,
        truncateBody(committedVariants.B),
        truncateBody(draftVariants.B),
      );
      pushChange(
        rows,
        `${tab.label} · A/B split`,
        `${String(committedSms.templates.standardOpening.abTest.variantAPercent)}% A`,
        `${String(draftSms.templates.standardOpening.abTest.variantAPercent)}% A`,
      );
      continue;
    }

    const draftBody = draftSms.templates[tab.id].body;
    const committedBody = committedSms.templates[tab.id].body;
    pushChange(
      rows,
      tab.label,
      truncateBody(committedBody),
      truncateBody(draftBody),
    );
  }

  return rows;
}
