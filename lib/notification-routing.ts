import type {
  NotificationRoutingConfig,
  NotificationRoutingItem,
} from "@/lib/configuration-types";

export const EMPTY_NOTIFICATION_ROUTING: NotificationRoutingConfig = {
  optOutAlert: { enabled: true, recipients: [] },
  autoPause: { enabled: true, recipients: [] },
  highValueEscalation: { enabled: true, recipients: [] },
};

export const NOTIFICATION_ROUTING_ITEMS: NotificationRoutingItem[] = [
  {
    key: "optOutAlert",
    label: "Opt-out alert",
    description: "Opt-out rate crosses the configured alert threshold",
  },
  {
    key: "autoPause",
    label: "Auto-pause alert",
    description: "Outreach paused when opt-out rate crosses the auto-pause threshold",
  },
  {
    key: "highValueEscalation",
    label: "High-value escalation",
    description: "Valuation exceeds the escalation cap · operator must approve",
  },
];

export function cloneNotificationRouting(
  routing: NotificationRoutingConfig,
): NotificationRoutingConfig {
  return {
    optOutAlert: {
      enabled: routing.optOutAlert.enabled,
      recipients: [...routing.optOutAlert.recipients],
    },
    autoPause: {
      enabled: routing.autoPause.enabled,
      recipients: [...routing.autoPause.recipients],
    },
    highValueEscalation: {
      enabled: routing.highValueEscalation.enabled,
      recipients: [...routing.highValueEscalation.recipients],
    },
  };
}

export function formatNotificationRecipientsLabel(
  recipientIds: readonly string[],
): string {
  if (recipientIds.length === 0) {
    return "Select recipients";
  }

  if (recipientIds.length === 1) {
    return recipientIds[0];
  }

  return `${recipientIds[0]} (+${String(recipientIds.length - 1)})`;
}

export function toggleNotificationRecipient(
  selectedRecipientIds: readonly string[],
  recipientId: string,
): string[] {
  if (selectedRecipientIds.includes(recipientId)) {
    return selectedRecipientIds.filter((id) => id !== recipientId);
  }

  return [...selectedRecipientIds, recipientId];
}
