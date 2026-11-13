"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EllipsisVertical } from "lucide-react";

import { getErrorMessage, toError } from "@/lib/error-handler";
import {
  formatUserLastLogin,
  getUserDisplayName,
  getUserFullName,
  formatRoleLabel,
  isAdmin,
  isUserRole,
  validateInviteEmail,
  validateUserInviteDraft,
  type User,
  type UserLifecycleStatus,
  type UserRole,
} from "@/lib/users";
import {
  getRooftopLabel,
  isRooftop,
  ROOFTOP_OPTIONS,
  type Rooftop,
} from "@/lib/rooftops";
import {
  canDeactivateUserStatus,
  canManageUser,
  canReactivateUserStatus,
  getAssignableRoles,
  getInvitableRoles,
  isPendingInviteStatus,
  type UserAccountStatus,
} from "@/lib/user-management";
import { useUserManagementStore } from "@/store/useUserManagementStore";
import { useUserStore } from "@/store/useUserStore";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  UserManagementConfirmDialog,
  type UserManagementConfirmAction,
} from "@/components/user-management/user-management-confirm-dialog";
import { TAB } from "@/lib/lead-queue-constants";
import {
  getEventStatePresentation,
  getOutcomeStatusPresentation,
  getPhaseStatePresentation,
} from "@/lib/timeline-state";
import { cn } from "@/lib/utils";

/** Same chip shape as the Lead Queue / audit log StatusBadge. */
const BADGE_BASE =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";

/**
 * User lifecycle labels stay local; colours reuse the shared timeline palette so
 * these pills match the dashboard and audit log.
 */
const USER_STATUS = {
  active: {
    label: "Active",
    className: getPhaseStatePresentation("completed").chip,
  },
  inactive: {
    label: "Inactive",
    className: getOutcomeStatusPresentation("queued").chip,
  },
  pending: {
    label: "Invite pending",
    className: getEventStatePresentation("flagged").chip,
  },
  incomplete: {
    label: "Password not reset",
    className: getPhaseStatePresentation("in_progress").chip,
  },
  expired: {
    label: "Invite expired",
    className:
      "border border-status-red/30 bg-status-red-bg text-status-red-label",
  },
} as const satisfies Record<
  UserLifecycleStatus,
  { label: string; className: string }
>;

type UserEditDraft = {
  role: UserRole;
  rooftop: Rooftop | null;
};

function createUserEditDraft(user: User): UserEditDraft {
  return {
    role: user.role,
    rooftop: user.rooftop,
  };
}

function normalizeDraftRooftop(
  role: UserRole,
  rooftop: Rooftop | null,
): Rooftop | null {
  return isAdmin(role) ? null : rooftop;
}

function isUserEditDraftDirty(user: User, draft: UserEditDraft): boolean {
  if (draft.role !== user.role) {
    return true;
  }

  return (
    normalizeDraftRooftop(draft.role, draft.rooftop) !==
    normalizeDraftRooftop(user.role, user.rooftop)
  );
}

function isUserEditDraftComplete(draft: UserEditDraft): boolean {
  return isAdmin(draft.role) || draft.rooftop !== null;
}

function UserRoleValue({
  role,
}: Readonly<{
  role: UserRole;
}>): React.JSX.Element {
  return (
    <span className="block truncate text-xs text-foreground">
      {formatRoleLabel(role)}
    </span>
  );
}

function UserStatusBadge({
  user,
}: Readonly<{
  user: User;
}>): React.JSX.Element {
  const { label, className } = USER_STATUS[user.status];

  return (
    <span className={cn(BADGE_BASE, className)} title={label}>
      {label}
    </span>
  );
}

/** Name (primary) when present; email always in secondary format. */
function UserIdentity({
  user,
  align = "left",
}: Readonly<{
  user: User;
  align?: "left" | "center";
}>): React.JSX.Element {
  const fullName = getUserFullName(user);

  return (
    <div className={cn("min-w-0", align === "center" && "text-center")}>
      {fullName === null ? null : (
        <p className="truncate text-xs text-foreground">{fullName}</p>
      )}
      <p
        className={cn(
          "truncate text-xs",
          fullName === null
            ? "text-foreground"
            : "mt-0.5 text-muted-foreground",
        )}
      >
        {user.email}
      </p>
    </div>
  );
}

const USER_TABLE_SKELETON_KEYS = [
  "user-skeleton-name",
  "user-skeleton-login",
  "user-skeleton-role",
  "user-skeleton-rooftop",
] as const;

function UserTableSkeleton(): React.JSX.Element {
  return (
    <>
      {USER_TABLE_SKELETON_KEYS.map((skeletonKey) => (
        <TableRow
          key={skeletonKey}
          className="border-border hover:bg-transparent"
        >
          <TableCell className="px-2.5 py-2.5 text-center align-middle">
            <Skeleton className="mx-auto h-3 w-20" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-center align-middle">
            <Skeleton className="mx-auto h-4 w-32" />
            <Skeleton className="mx-auto mt-1.5 h-3 w-44" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-center align-middle">
            <Skeleton className="mx-auto h-3 w-20" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-center align-middle">
            <Skeleton className="mx-auto h-3 w-28" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-center align-middle">
            <Skeleton className="mx-auto h-6 w-28" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-center align-middle">
            <Skeleton className="mx-auto h-7 w-8" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

function UserTableEmptyState(): React.JSX.Element {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={6}
        className="px-4 py-8 text-center text-sm text-muted-foreground"
      >
        <p className="type-nav text-foreground">No users yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Send an invite above to add someone to your team.
        </p>
      </TableCell>
    </TableRow>
  );
}

function UserTableErrorState({
  message,
  onRetry,
  isRetrying,
}: Readonly<{
  message: string;
  onRetry: () => void;
  isRetrying: boolean;
}>): React.JSX.Element {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell
        colSpan={6}
        className="px-4 py-8 text-center text-sm text-muted-foreground"
      >
        <p className="type-nav text-foreground">Could not load users</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        <button
          type="button"
          disabled={isRetrying}
          onClick={onRetry}
          className="mt-4 h-8 cursor-pointer rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isRetrying ? "Retrying…" : "Retry"}
        </button>
      </TableCell>
    </TableRow>
  );
}

function MobileListEmptyState(): React.JSX.Element {
  return (
    <div className="px-4 py-8 text-center text-sm text-muted-foreground">
      <p className="type-nav text-foreground">No users yet</p>
      <p className="mt-1">Send an invite above to add someone to your team.</p>
    </div>
  );
}

function MobileListErrorState({
  message,
  onRetry,
  isRetrying,
}: Readonly<{
  message: string;
  onRetry: () => void;
  isRetrying: boolean;
}>): React.JSX.Element {
  return (
    <div className="px-4 py-8 text-center text-sm text-muted-foreground">
      <p className="type-nav text-foreground">Could not load users</p>
      <p className="mt-1">{message}</p>
      <button
        type="button"
        disabled={isRetrying}
        onClick={onRetry}
        className="mt-4 h-8 cursor-pointer rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isRetrying ? "Retrying…" : "Retry"}
      </button>
    </div>
  );
}

function MobileListSkeleton(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 p-3">
      {USER_TABLE_SKELETON_KEYS.map((skeletonKey) => (
        <div
          key={skeletonKey}
          className="rounded-xl border border-border bg-card px-4 py-3"
        >
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-1.5 h-3 w-48" />
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function UserManagementFields(): React.JSX.Element {
  const { profile } = useUserStore();
  const users = useUserManagementStore((state) => state.users);
  const inviteDraft = useUserManagementStore((state) => state.userInviteDraft);
  const isLoading = useUserManagementStore((state) => state.isLoading);
  const isInviting = useUserManagementStore((state) => state.isInviting);
  const isUpdating = useUserManagementStore((state) => state.isUpdating);
  const isDeleting = useUserManagementStore((state) => state.isDeleting);
  const isLifecycleUpdating = useUserManagementStore(
    (state) => state.isLifecycleUpdating,
  );
  const fetchError = useUserManagementStore((state) => state.fetchError);
  const getAllUsers = useUserManagementStore((state) => state.getAllUsers);
  const setUserInviteDraft = useUserManagementStore(
    (state) => state.setUserInviteDraft,
  );
  const inviteUser = useUserManagementStore((state) => state.inviteUser);
  const saveUserEdits = useUserManagementStore((state) => state.saveUserEdits);
  const setUserStatus = useUserManagementStore((state) => state.setUserStatus);
  const resendInvitation = useUserManagementStore(
    (state) => state.resendInvitation,
  );
  const deleteUser = useUserManagementStore((state) => state.deleteUser);
  const [showInviteError, setShowInviteError] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [editDrafts, setEditDrafts] = useState<
    Record<string, UserEditDraft>
  >({});
  const [highlightedUserId, setHighlightedUserId] = useState<string | null>(
    null,
  );
  const inviteSendButtonRef = useRef<HTMLButtonElement>(null);

  const invitableRoles = useMemo(
    () => getInvitableRoles(profile.role),
    [profile.role],
  );
  const assignableRoles = useMemo(
    () => getAssignableRoles(profile.role),
    [profile.role],
  );
  const inviteValidationError = validateUserInviteDraft(inviteDraft);
  const displayedInviteError = showInviteError
    ? (inviteError ?? inviteValidationError)
    : null;
  const isInviteEmailInvalid =
    showInviteError && validateInviteEmail(inviteDraft.email) !== null;
  const isInviteRoleInvalid = showInviteError && inviteDraft.role === null;
  const isInviteRooftopInvalid =
    showInviteError &&
    inviteDraft.role !== null &&
    !isAdmin(inviteDraft.role) &&
    inviteDraft.rooftop === null;

  const clearInviteError = (): void => {
    setInviteError(null);
    setShowInviteError(false);
  };

  const loadUsers = (force = false): void => {
    if (profile.id === null) {
      return;
    }

    getAllUsers(profile.role, { force }).catch(() => undefined);
  };

  useEffect(() => {
    if (profile.id === null) {
      return;
    }

    getAllUsers(profile.role).catch(() => undefined);
  }, [getAllUsers, profile.id, profile.role]);

  useEffect(() => {
    if (!showInviteError) {
      return;
    }

    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      if (inviteSendButtonRef.current?.contains(target)) {
        return;
      }

      clearInviteError();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [showInviteError]);

  // Ignore drafts for users that left the list (e.g. revoked invite) so the
  // Discard/Save bar does not stick with an orphan key and disabled Save.
  const activeEditDrafts = useMemo(() => {
    const draftEntries = Object.entries(editDrafts);
    if (draftEntries.length === 0) {
      return editDrafts;
    }

    const userIds = new Set(users.map((user) => user.id));
    const activeEntries = draftEntries.filter(([id]) => userIds.has(id));
    if (activeEntries.length === draftEntries.length) {
      return editDrafts;
    }

    return Object.fromEntries(activeEntries);
  }, [editDrafts, users]);

  const inviteRole = inviteDraft.role;
  const isInviteAdminRole = inviteRole !== null && isAdmin(inviteRole);
  const isInviteRooftopDisabled = inviteRole === null || isInviteAdminRole;
  const isRowMutating = isUpdating || isDeleting || isLifecycleUpdating;
  const isEditingUsers = Object.keys(activeEditDrafts).length > 0;

  const dirtyEdits = useMemo(() => {
    return users.flatMap((user) => {
      const draft = activeEditDrafts[user.id];
      if (draft === undefined || !isUserEditDraftDirty(user, draft)) {
        return [];
      }

      return [
        {
          userId: user.id,
          role: draft.role,
          rooftop: normalizeDraftRooftop(draft.role, draft.rooftop),
        },
      ];
    });
  }, [activeEditDrafts, users]);

  const hasDirtyEdits = dirtyEdits.length > 0;
  const canSaveEdits =
    hasDirtyEdits && dirtyEdits.every((edit) => isUserEditDraftComplete(edit));

  const startEditingUser = (user: User): void => {
    setEditDrafts((previous) => {
      if (previous[user.id] !== undefined) {
        return previous;
      }

      return {
        ...previous,
        [user.id]: createUserEditDraft(user),
      };
    });
  };

  const discardEdits = (): void => {
    setEditDrafts({});
  };

  const setDraftRole = (userId: string, role: UserRole): void => {
    setEditDrafts((previous) => {
      const current = previous[userId];
      if (current === undefined) {
        return previous;
      }

      // Match invite draft rules: admin → all rooftops (null). Leaving admin
      // (or any empty rooftop) requires an explicit rooftop pick again.
      const nextRooftop =
        isAdmin(role) || isAdmin(current.role) ? null : current.rooftop;

      return {
        ...previous,
        [userId]: {
          role,
          rooftop: nextRooftop,
        },
      };
    });
  };

  const setDraftRooftop = (userId: string, rooftop: Rooftop): void => {
    setEditDrafts((previous) => {
      const current = previous[userId];
      if (current === undefined || isAdmin(current.role)) {
        return previous;
      }

      return {
        ...previous,
        [userId]: {
          ...current,
          rooftop,
        },
      };
    });
  };

  const handleSaveEdits = async (): Promise<void> => {
    if (!canSaveEdits) {
      return;
    }

    try {
      await saveUserEdits(dirtyEdits);
      setEditDrafts({});
    } catch {
      // Store handles toast; keep drafts so the user can retry.
    }
  };

  const handleInvite = async (): Promise<void> => {
    if (inviteValidationError !== null) {
      setInviteError(inviteValidationError);
      setShowInviteError(true);
      return;
    }

    const invitedEmail = inviteDraft.email.trim().toLowerCase();

    try {
      const result = await inviteUser(profile.role);
      if (result !== null) {
        setInviteError(result);
        setShowInviteError(true);
        return;
      }

      setInviteError(null);
      setShowInviteError(false);

      const invitedUser = useUserManagementStore
        .getState()
        .users.find(
          (user) => user.email.trim().toLowerCase() === invitedEmail,
        );

      if (invitedUser !== undefined) {
        setHighlightedUserId(invitedUser.id);
      }
    } catch (error) {
      const err = toError(
        error instanceof Error ? error : "Failed to send invite.",
        "Failed to send invite.",
      );
      setInviteError(getErrorMessage(err, "Failed to send invite."));
      setShowInviteError(true);
    }
  };

  const showTableSkeleton = isLoading && users.length === 0 && fetchError === null;
  const showTableError = fetchError !== null && users.length === 0 && !isLoading;
  const showTableEmpty =
    !isLoading && fetchError === null && users.length === 0;

  const clearHighlightedUser = (): void => {
    setHighlightedUserId(null);
  };

  const rowProps = {
    viewerRole: profile.role,
    assignableRoles,
    disabled: isRowMutating,
    editDrafts: activeEditDrafts,
    highlightedUserId,
    onHighlightEnd: clearHighlightedUser,
    onStartEditing: startEditingUser,
    onDraftRoleChange: setDraftRole,
    onDraftRooftopChange: setDraftRooftop,
    onSetStatus: setUserStatus,
    onResendInvite: resendInvitation,
    onRevokeInvite: deleteUser,
  } as const;

  const renderTableBody = (): React.JSX.Element => {
    if (showTableSkeleton) {
      return <UserTableSkeleton />;
    }

    if (showTableError && fetchError !== null) {
      return (
        <UserTableErrorState
          message={fetchError}
          isRetrying={isLoading}
          onRetry={() => {
            loadUsers(true);
          }}
        />
      );
    }

    if (showTableEmpty) {
      return <UserTableEmptyState />;
    }

    return (
      <>
        {users.map((user) => (
          <UserTableRow key={user.id} user={user} {...rowProps} />
        ))}
      </>
    );
  };

  const renderMobileList = (): React.JSX.Element => {
    if (showTableSkeleton) {
      return <MobileListSkeleton />;
    }

    if (showTableError && fetchError !== null) {
      return (
        <MobileListErrorState
          message={fetchError}
          isRetrying={isLoading}
          onRetry={() => {
            loadUsers(true);
          }}
        />
      );
    }

    if (showTableEmpty) {
      return <MobileListEmptyState />;
    }

    return (
      <div className="flex flex-col gap-3 p-3">
        {users.map((user) => (
          <UserMobileCard key={user.id} user={user} {...rowProps} />
        ))}
      </div>
    );
  };

  return (
    <section className="flex w-full flex-col gap-4" aria-busy={isLoading}>
      <div className={cn("overflow-hidden", TAB.card)}>
        <div className="border-b border-border px-4 py-3">
          <h2 className="type-card-title tracking-tight text-foreground">
            Invite user
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Send an email invite with a role and rooftop assignment.
          </p>
        </div>
        <div className="flex flex-col gap-2 px-4 py-4">
          <div className="flex flex-wrap items-end gap-2">
            <Field
              className="w-full min-w-[220px] flex-1"
              data-invalid={isInviteEmailInvalid}
            >
              <label
                htmlFor="user-invite-email"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Email
              </label>
              <Input
                id="user-invite-email"
                type="email"
                autoComplete="off"
                placeholder="name@dealership.com"
                aria-invalid={isInviteEmailInvalid}
                value={inviteDraft.email}
                disabled={isInviting}
                onChange={(event) => {
                  clearInviteError();
                  setUserInviteDraft({ email: event.target.value });
                }}
              />
            </Field>

            <Field className="w-full sm:w-44" data-invalid={isInviteRoleInvalid}>
              <label
                htmlFor="user-invite-role"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Role
              </label>
              <Select
                value={inviteDraft.role ?? ""}
                disabled={isInviting}
                onValueChange={(value) => {
                  const role = invitableRoles.find((entry) => entry === value);

                  if (role !== undefined) {
                    clearInviteError();
                    setUserInviteDraft({ role });
                  }
                }}
              >
                <SelectTrigger
                  id="user-invite-role"
                  className="w-full"
                  aria-invalid={isInviteRoleInvalid}
                >
                  <SelectValue placeholder="Select a role">
                    {(value) =>
                      isUserRole(value)
                        ? formatRoleLabel(value)
                        : "Select a role"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {invitableRoles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {formatRoleLabel(role)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field
              className="w-full sm:w-44"
              data-invalid={isInviteRooftopInvalid}
            >
              <label
                htmlFor="user-invite-rooftop"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Rooftop
              </label>
              <Select
                value={inviteDraft.rooftop ?? ""}
                disabled={isInviteRooftopDisabled || isInviting}
                onValueChange={(value) => {
                  if (value !== null && isRooftop(value)) {
                    clearInviteError();
                    setUserInviteDraft({ rooftop: value });
                  }
                }}
              >
                <SelectTrigger
                  id="user-invite-rooftop"
                  className="w-full"
                  aria-invalid={isInviteRooftopInvalid}
                >
                  <SelectValue
                    placeholder={
                      isInviteAdminRole ? "All rooftops" : "Select a rooftop"
                    }
                  >
                    {(value) => {
                      if (typeof value === "string" && isRooftop(value)) {
                        return getRooftopLabel(value);
                      }

                      if (isInviteAdminRole) {
                        return "All rooftops";
                      }

                      return "Select a rooftop";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ROOFTOP_OPTIONS.map((store) => (
                    <SelectItem key={store.id} value={store.id}>
                      {store.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <button
              ref={inviteSendButtonRef}
              type="button"
              disabled={isInviting}
              onClick={() => {
                handleInvite().catch(() => undefined);
              }}
              className="h-8 w-full shrink-0 cursor-pointer rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter] hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isInviting ? "Sending…" : "Send invite"}
            </button>
          </div>

          <FieldError>{displayedInviteError}</FieldError>
        </div>
      </div>

      <div className={cn("overflow-hidden", TAB.card)}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <h2 className="type-card-title tracking-tight text-foreground">
              Team members
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Active accounts, pending invites, and access controls.
            </p>
          </div>

          {isEditingUsers ? (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={isRowMutating}
                onClick={discardEdits}
                className="h-8 cursor-pointer rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={!canSaveEdits || isRowMutating}
                onClick={() => {
                  handleSaveEdits().catch(() => undefined);
                }}
                className="h-8 cursor-pointer rounded-lg bg-fuze-teal px-3 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter] hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:brightness-100"
              >
                {isUpdating ? "Saving…" : "Save changes"}
              </button>
            </div>
          ) : null}
        </div>

        <div className="md:hidden">{renderMobileList()}</div>

        <div className="hidden md:block">
          <Table className="w-full table-fixed">
            <colgroup>
              <col className="w-[7rem]" />
              <col />
              <col className="w-[9.5rem]" />
              <col className="w-[11.5rem]" />
              <col className="w-[9.5rem]" />
              <col className="w-[4.5rem]" />
            </colgroup>
            <TableHeader>
              <TableRow className="border-border bg-muted/50 hover:bg-muted/50">
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-center",
                    TAB.label,
                  )}
                >
                  Last login
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-center",
                    TAB.label,
                  )}
                >
                  User
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-center",
                    TAB.label,
                  )}
                >
                  Role
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-center",
                    TAB.label,
                  )}
                >
                  Rooftop
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-center",
                    TAB.label,
                  )}
                >
                  Status
                </TableHead>
                <TableHead
                  className={cn(
                    "h-auto whitespace-normal px-2.5 py-2.5 text-center",
                    TAB.label,
                  )}
                >
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>{renderTableBody()}</TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}

type UserRowSharedProps = Readonly<{
  user: User;
  viewerRole: UserRole;
  assignableRoles: UserRole[];
  disabled: boolean;
  editDrafts: Record<string, UserEditDraft>;
  highlightedUserId: string | null;
  onHighlightEnd: () => void;
  onStartEditing: (user: User) => void;
  onDraftRoleChange: (userId: string, role: UserRole) => void;
  onDraftRooftopChange: (userId: string, rooftop: Rooftop) => void;
  onSetStatus: (userId: string, status: UserAccountStatus) => Promise<void>;
  onResendInvite: (userId: string) => Promise<void>;
  onRevokeInvite: (userId: string, userRole: UserRole) => Promise<void>;
}>;

function UserRoleControl({
  user,
  role,
  isEditing,
  assignableRoles,
  disabled,
  onRoleChange,
}: Readonly<{
  user: User;
  role: UserRole;
  isEditing: boolean;
  assignableRoles: UserRole[];
  disabled: boolean;
  onRoleChange: (value: string | null) => void;
}>): React.JSX.Element {
  if (!isEditing) {
    return <UserRoleValue role={role} />;
  }

  return (
    <Select value={role} disabled={disabled} onValueChange={onRoleChange}>
      <SelectTrigger
        className="h-8 w-full min-w-0"
        aria-label={`Role for ${getUserDisplayName(user)}`}
      >
        <SelectValue>
          {(value) =>
            isUserRole(value) ? formatRoleLabel(value) : formatRoleLabel(role)
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {assignableRoles.map((assignableRole) => (
          <SelectItem key={assignableRole} value={assignableRole}>
            {formatRoleLabel(assignableRole)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function UserRooftopValue({
  role,
  rooftop,
}: Readonly<{
  role: UserRole;
  rooftop: Rooftop | null;
}>): React.JSX.Element {
  return (
    <span className="block truncate text-xs text-foreground">
      {isAdmin(role) ? "All rooftops" : getRooftopLabel(rooftop)}
    </span>
  );
}

function UserRooftopControl({
  user,
  role,
  rooftop,
  isEditing,
  disabled,
  onRooftopChange,
}: Readonly<{
  user: User;
  role: UserRole;
  rooftop: Rooftop | null;
  isEditing: boolean;
  disabled: boolean;
  onRooftopChange: (value: string | null) => void;
}>): React.JSX.Element {
  const isRoleAdmin = isAdmin(role);

  if (!isEditing) {
    return <UserRooftopValue role={role} rooftop={rooftop} />;
  }

  return (
    <Select
      value={rooftop ?? ""}
      disabled={disabled || isRoleAdmin}
      onValueChange={onRooftopChange}
    >
      <SelectTrigger
        className="h-8 w-full min-w-0"
        aria-label={`Rooftop for ${getUserDisplayName(user)}`}
      >
        <SelectValue
          placeholder={isRoleAdmin ? "All rooftops" : "Select a rooftop"}
        >
          {(value) => {
            if (typeof value === "string" && isRooftop(value)) {
              return getRooftopLabel(value);
            }

            if (isRoleAdmin) {
              return "All rooftops";
            }

            return "Select a rooftop";
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {ROOFTOP_OPTIONS.map((store) => (
          <SelectItem key={store.id} value={store.id}>
            {store.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function scrollHighlightedElementIntoView(element: HTMLElement | null): void {
  if (element?.offsetParent == null) {
    return;
  }

  element.scrollIntoView({
    behavior: "smooth",
    block: "nearest",
  });
}

function applyDraftRoleChange(
  value: string | null,
  userId: string,
  onDraftRoleChange: (userId: string, role: UserRole) => void,
): void {
  if (value === null || !isUserRole(value)) {
    return;
  }

  onDraftRoleChange(userId, value);
}

function applyDraftRooftopChange(
  value: string | null,
  userId: string,
  onDraftRooftopChange: (userId: string, rooftop: Rooftop) => void,
): void {
  if (value === null || !isRooftop(value)) {
    return;
  }

  onDraftRooftopChange(userId, value);
}

function UserTableRow({
  user,
  viewerRole,
  assignableRoles,
  disabled,
  editDrafts,
  highlightedUserId,
  onHighlightEnd,
  onStartEditing,
  onDraftRoleChange,
  onDraftRooftopChange,
  onSetStatus,
  onResendInvite,
  onRevokeInvite,
}: UserRowSharedProps): React.JSX.Element {
  const rowRef = useRef<HTMLTableRowElement>(null);
  const canManage = canManageUser(viewerRole, user.role);
  const draft = editDrafts[user.id];
  const isEditing = canManage && draft !== undefined;
  const isHighlighted = highlightedUserId === user.id;
  const displayRole = draft?.role ?? user.role;
  const displayRooftop = draft?.rooftop ?? user.rooftop;

  useEffect(() => {
    if (!isHighlighted) {
      return;
    }

    scrollHighlightedElementIntoView(rowRef.current);
  }, [isHighlighted]);

  return (
    <TableRow
      ref={rowRef}
      onAnimationEnd={(event) => {
        if (
          isHighlighted &&
          event.target === event.currentTarget &&
          event.animationName === "user-invite-highlight"
        ) {
          onHighlightEnd();
        }
      }}
      className={cn(
        "border-border align-middle hover:bg-muted/40",
        isHighlighted && "animate-user-invite-highlight motion-reduce:animate-none",
      )}
    >
      <TableCell className="px-2.5 py-2.5 text-center align-middle text-[11px] tabular-nums text-muted-foreground">
        <span className="block truncate">
          {formatUserLastLogin(user.lastLoginAt)}
        </span>
      </TableCell>
      <TableCell className="min-w-0 whitespace-normal px-2.5 py-2.5 text-center align-middle">
        <UserIdentity user={user} align="center" />
      </TableCell>
      <TableCell className="px-2.5 py-2.5 text-center align-middle">
        <div className="flex justify-center">
          <UserRoleControl
            user={user}
            role={displayRole}
            isEditing={isEditing}
            assignableRoles={assignableRoles}
            disabled={disabled}
            onRoleChange={(value) => {
              applyDraftRoleChange(value, user.id, onDraftRoleChange);
            }}
          />
        </div>
      </TableCell>
      <TableCell className="min-w-0 px-2.5 py-2.5 text-center align-middle">
        <div className="flex justify-center">
          <UserRooftopControl
            user={user}
            role={displayRole}
            rooftop={displayRooftop}
            isEditing={isEditing}
            disabled={disabled}
            onRooftopChange={(value) => {
              applyDraftRooftopChange(value, user.id, onDraftRooftopChange);
            }}
          />
        </div>
      </TableCell>
      <TableCell className="px-2.5 py-2.5 text-center align-middle">
        <div className="flex justify-center">
          <UserStatusBadge user={user} />
        </div>
      </TableCell>
      <TableCell className="px-2.5 py-2.5 text-center align-middle">
        {canManage ? (
          <div className="flex justify-center">
            <UserRowActions
              user={user}
              disabled={disabled}
              isEditing={isEditing}
              onEdit={() => {
                onStartEditing(user);
              }}
              onSetStatus={onSetStatus}
              onResendInvite={onResendInvite}
              onRevokeInvite={onRevokeInvite}
            />
          </div>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

function UserMobileCard({
  user,
  viewerRole,
  assignableRoles,
  disabled,
  editDrafts,
  highlightedUserId,
  onHighlightEnd,
  onStartEditing,
  onDraftRoleChange,
  onDraftRooftopChange,
  onSetStatus,
  onResendInvite,
  onRevokeInvite,
}: UserRowSharedProps): React.JSX.Element {
  const cardRef = useRef<HTMLDivElement>(null);
  const canManage = canManageUser(viewerRole, user.role);
  const draft = editDrafts[user.id];
  const isEditing = canManage && draft !== undefined;
  const isHighlighted = highlightedUserId === user.id;
  const displayRole = draft?.role ?? user.role;
  const displayRooftop = draft?.rooftop ?? user.rooftop;

  useEffect(() => {
    if (!isHighlighted) {
      return;
    }

    scrollHighlightedElementIntoView(cardRef.current);
  }, [isHighlighted]);

  return (
    <div
      ref={cardRef}
      onAnimationEnd={(event) => {
        if (
          isHighlighted &&
          event.target === event.currentTarget &&
          event.animationName === "user-invite-highlight"
        ) {
          onHighlightEnd();
        }
      }}
      className={cn(
        "rounded-xl border border-border bg-card px-4 py-3",
        isHighlighted && "animate-user-invite-highlight motion-reduce:animate-none",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <UserIdentity user={user} />
        {canManage ? (
          <UserRowActions
            user={user}
            disabled={disabled}
            isEditing={isEditing}
            onEdit={() => {
              onStartEditing(user);
            }}
            onSetStatus={onSetStatus}
            onResendInvite={onResendInvite}
            onRevokeInvite={onRevokeInvite}
          />
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <UserStatusBadge user={user} />
      </div>

      <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
        Last login · {formatUserLastLogin(user.lastLoginAt)}
      </p>

      {isEditing ? (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <UserRoleControl
            user={user}
            role={displayRole}
            isEditing
            assignableRoles={assignableRoles}
            disabled={disabled}
            onRoleChange={(value) => {
              applyDraftRoleChange(value, user.id, onDraftRoleChange);
            }}
          />
          <UserRooftopControl
            user={user}
            role={displayRole}
            rooftop={displayRooftop}
            isEditing
            disabled={disabled}
            onRooftopChange={(value) => {
              applyDraftRooftopChange(value, user.id, onDraftRooftopChange);
            }}
          />
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-0.5 text-xs text-foreground">
          <UserRoleValue role={user.role} />
          <UserRooftopValue role={user.role} rooftop={user.rooftop} />
        </div>
      )}
    </div>
  );
}

function UserRowActions({
  user,
  disabled,
  isEditing,
  onEdit,
  onSetStatus,
  onResendInvite,
  onRevokeInvite,
}: Readonly<{
  user: User;
  disabled: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onSetStatus: (userId: string, status: UserAccountStatus) => Promise<void>;
  onResendInvite: (userId: string) => Promise<void>;
  onRevokeInvite: (userId: string, userRole: UserRole) => Promise<void>;
}>): React.JSX.Element | null {
  const [confirmAction, setConfirmAction] =
    useState<UserManagementConfirmAction | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const isPending = isPendingInviteStatus(user.status);
  const canReactivate = canReactivateUserStatus(user.status);
  const canDeactivate = canDeactivateUserStatus(user.status);
  const hasLifecycleActions = isPending || canReactivate || canDeactivate;
  const subjectLabel = getUserDisplayName(user);

  if (isEditing && !hasLifecycleActions) {
    return null;
  }

  const openConfirm = (action: UserManagementConfirmAction): void => {
    // Defer until the actions menu finishes closing; otherwise the menu
    // dismiss pass closes the native dialog immediately.
    globalThis.setTimeout(() => {
      setConfirmAction(action);
    }, 0);
  };

  const handleConfirm = (): void => {
    if (confirmAction === null) {
      return;
    }

    setIsConfirming(true);

    const action =
      confirmAction === "revoke"
        ? onRevokeInvite(user.id, user.role)
        : onSetStatus(user.id, "inactive");

    action
      .catch(() => undefined)
      .finally(() => {
        setIsConfirming(false);
        setConfirmAction(null);
      });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={disabled || isConfirming}
          aria-label={`Actions for ${subjectLabel}`}
          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <EllipsisVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          {isEditing ? null : (
            <DropdownMenuItem disabled={disabled} onClick={onEdit}>
              Edit
            </DropdownMenuItem>
          )}

          {isPending ? (
            <>
              <DropdownMenuItem
                disabled={disabled}
                onClick={() => {
                  onResendInvite(user.id).catch(() => undefined);
                }}
              >
                Resend invite
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                disabled={disabled}
                onClick={() => {
                  openConfirm("revoke");
                }}
              >
                Revoke invite
              </DropdownMenuItem>
            </>
          ) : null}

          {canReactivate ? (
            <DropdownMenuItem
              disabled={disabled}
              onClick={() => {
                onSetStatus(user.id, "active").catch(() => undefined);
              }}
            >
              Reactivate
            </DropdownMenuItem>
          ) : null}

          {canDeactivate ? (
            <DropdownMenuItem
              variant="destructive"
              disabled={disabled}
              onClick={() => {
                openConfirm("deactivate");
              }}
            >
              Deactivate
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <UserManagementConfirmDialog
        open={confirmAction !== null}
        action={confirmAction}
        subjectLabel={subjectLabel}
        isPending={isConfirming}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!isConfirming) {
            setConfirmAction(null);
          }
        }}
      />
    </>
  );
}
