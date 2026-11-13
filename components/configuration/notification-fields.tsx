"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDownIcon } from "lucide-react";

import { ConfigurationSaveConfirmDialog } from "@/components/configuration/configuration-save-confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import {
  summarizeNotificationChanges,
  type ConfigurationChangeRow,
} from "@/lib/configuration-change-summary";
import { isNotificationsDirty } from "@/lib/configuration-dirty";
import type { NotificationRecipientOption } from "@/lib/configuration-types";
import {
  EMPTY_NOTIFICATION_ROUTING,
  formatNotificationRecipientsLabel,
  NOTIFICATION_ROUTING_ITEMS,
  toggleNotificationRecipient,
} from "@/lib/notification-routing";
import { toNotificationRecipientOptions } from "@/lib/user-management";
import { cn } from "@/lib/utils";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import { useUserManagementStore } from "@/store/useUserManagementStore";
import { useUserStore } from "@/store/useUserStore";

const selectTriggerClassName =
  "flex h-8 shrink-0 items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

function mergeRecipientOptions(
  userOptions: NotificationRecipientOption[],
  selectedEmails: readonly string[],
): NotificationRecipientOption[] {
  const byId = new Map(userOptions.map((option) => [option.id, option]));

  for (const email of selectedEmails) {
    if (!byId.has(email)) {
      byId.set(email, { id: email, label: email });
    }
  }

  return [...byId.values()];
}

export function NotificationsHeaderTrailing({
  isOpen,
}: Readonly<{
  isOpen: boolean;
}>): React.JSX.Element | null {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmChanges, setConfirmChanges] = useState<
    ConfigurationChangeRow[]
  >([]);
  const isSavingNotifications = useConfigurationStore(
    (state) => state.isSavingNotifications,
  );
  const canSave = useConfigurationStore((state) => {
    const rooftopId = state.selectedWorkflowParamsRooftopId;
    if (
      rooftopId === null ||
      state.isSavingNotifications ||
      state.isLoadingConfig
    ) {
      return false;
    }

    const notifications = state.notificationRoutingByRooftop[rooftopId];
    const committed = state.committedConfigByRooftop[rooftopId];
    if (notifications === undefined || committed === undefined) {
      return false;
    }

    return isNotificationsDirty(notifications, committed.notifications);
  });

  const handleOpenConfirm = (): void => {
    const {
      selectedWorkflowParamsRooftopId,
      notificationRoutingByRooftop,
      committedConfigByRooftop,
    } = useConfigurationStore.getState();
    if (selectedWorkflowParamsRooftopId === null) {
      return;
    }

    const notifications =
      notificationRoutingByRooftop[selectedWorkflowParamsRooftopId];
    const committed =
      committedConfigByRooftop[selectedWorkflowParamsRooftopId];
    if (notifications === undefined || committed === undefined) {
      return;
    }

    setConfirmChanges(
      summarizeNotificationChanges(notifications, committed.notifications),
    );
    setIsConfirmOpen(true);
  };

  const handleCancelConfirm = (): void => {
    setIsConfirmOpen(false);
  };

  const handleConfirmSave = (): void => {
    const { saveNotifications } = useConfigurationStore.getState();
    saveNotifications()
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
        {isSavingNotifications ? "Saving…" : "Save changes"}
      </button>
      <ConfigurationSaveConfirmDialog
        open={isConfirmOpen}
        title="Confirm notification changes"
        description="These updates will change who gets alerted for this store."
        changes={confirmChanges}
        isSaving={isSavingNotifications}
        onCancel={handleCancelConfirm}
        onConfirm={handleConfirmSave}
      />
    </>
  );
}

export function NotificationFields(): React.JSX.Element {
  const { profile } = useUserStore();
  const users = useUserManagementStore((state) => state.users);
  const getAllUsers = useUserManagementStore((state) => state.getAllUsers);
  const selectedRooftopId = useConfigurationStore(
    (state) => state.selectedWorkflowParamsRooftopId,
  );
  const notificationRoutingByRooftop = useConfigurationStore(
    (state) => state.notificationRoutingByRooftop,
  );
  const setNotificationRoute = useConfigurationStore(
    (state) => state.setNotificationRoute,
  );
  const isLoadingConfig = useConfigurationStore(
    (state) => state.isLoadingConfig,
  );

  useEffect(() => {
    if (profile.id === null) {
      return;
    }

    getAllUsers(profile.role).catch(() => undefined);
  }, [getAllUsers, profile.id, profile.role]);

  const hasSelectedRooftop = selectedRooftopId !== null;
  const notificationRouting = hasSelectedRooftop
    ? (notificationRoutingByRooftop[selectedRooftopId] ??
      EMPTY_NOTIFICATION_ROUTING)
    : EMPTY_NOTIFICATION_ROUTING;

  const userOptions = useMemo(
    () => toNotificationRecipientOptions(users),
    [users],
  );

  const locked = !hasSelectedRooftop || isLoadingConfig;

  return (
    <div className="flex flex-col gap-4">
      {hasSelectedRooftop ? null : (
        <p className="text-sm text-muted-foreground">
          Select a rooftop from the page header to configure notification
          routing.
        </p>
      )}

      <div
        className={cn("divide-y divide-border", locked && "opacity-60")}
        aria-disabled={locked}
      >
        {NOTIFICATION_ROUTING_ITEMS.map((item) => {
          const route = notificationRouting[item.key];
          const recipientOptions = mergeRecipientOptions(
            userOptions,
            route.recipients,
          );

          return (
            <div
              key={item.key}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <div className="min-w-0 flex-1">
                <p className="type-nav text-foreground">{item.label}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {item.description}
                </p>
              </div>

              <div className="flex shrink-0 flex-row items-center gap-3">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={`${item.label} recipients`}
                    disabled={locked || !route.enabled}
                    className={cn(
                      selectTriggerClassName,
                      "w-56 font-mono text-xs",
                      route.recipients.length === 0 && "text-muted-foreground",
                      (locked || !route.enabled) &&
                        "pointer-events-none opacity-50",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate text-left">
                      {formatNotificationRecipientsLabel(route.recipients)}
                    </span>
                    <ChevronDownIcon className="text-muted-foreground" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    {recipientOptions.length === 0 ? (
                      <p className="px-2 py-1.5 text-sm text-muted-foreground">
                        No users with email available
                      </p>
                    ) : (
                      recipientOptions.map((option) => (
                        <DropdownMenuCheckboxItem
                          key={option.id}
                          checked={route.recipients.includes(option.id)}
                          onCheckedChange={() => {
                            setNotificationRoute(item.key, {
                              recipients: toggleNotificationRecipient(
                                route.recipients,
                                option.id,
                              ),
                            });
                          }}
                          className="font-mono text-xs"
                        >
                          {option.label}
                        </DropdownMenuCheckboxItem>
                      ))
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <Switch
                  checked={route.enabled}
                  disabled={locked}
                  onCheckedChange={(checked) => {
                    setNotificationRoute(item.key, { enabled: checked });
                  }}
                  aria-label={`Enable ${item.label}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
