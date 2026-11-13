"use client";

import { useClerk, useUser } from "@/demo/clerk";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { formatRoleLabel } from "@/lib/users";
import { cn } from "@/lib/utils";

interface SidebarProfileMenuProps {
  readonly isExpanded: boolean;
}

export default function SidebarProfileMenu({
  isExpanded,
}: SidebarProfileMenuProps): React.JSX.Element {
  const { isLoaded, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const { role, isRoleResolved } = useCurrentUserRole();

  const fullName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress ||
    "User";

  const initials = (
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.trim() ||
    user?.fullName?.trim()?.[0] ||
    user?.username?.[0] ||
    user?.primaryEmailAddress?.emailAddress?.[0] ||
    "U"
  ).toUpperCase();

  const roleLabel = formatRoleLabel(role);

  return (
    <div className="mt-auto border-t border-white/10">
      <div className="p-3">
        {isLoaded ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-white/5 data-popup-open:bg-white/5",
                !isExpanded && "justify-center px-0",
              )}
              aria-label="Open account menu"
            >
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-fuze-teal type-count text-[#0B1220]",
                  !isExpanded && "h-8 w-8 text-[10px]",
                )}
              >
                {initials}
              </div>

              {isExpanded && (
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="m-0 truncate p-0 text-[13px] font-semibold text-white antialiased">
                    {fullName}
                  </p>
                  {isRoleResolved ? (
                    <p className="m-0 p-0 text-[11.5px] text-slate-400 antialiased">
                      {roleLabel}
                    </p>
                  ) : (
                    <Skeleton className="h-3 w-16 bg-white/10" />
                  )}
                </div>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="start"
              sideOffset={8}
              className="min-w-[220px] rounded-xl border border-border bg-card p-2 shadow-lg ring-0"
            >
              <DropdownMenuItem
                onClick={() => openUserProfile()}
                className="type-nav cursor-pointer rounded-lg px-3 py-2.5 text-foreground focus:bg-teal-tint focus:text-teal-deep"
              >
                Manage account
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  signOut().catch(() => undefined);
                }}
                className="type-nav cursor-pointer rounded-lg px-3 py-2.5 text-status-red-label focus:bg-status-red-bg focus:text-status-red-label"
              >
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-2 py-2",
              !isExpanded && "justify-center px-0",
            )}
          >
            <Skeleton
              className={cn(
                "h-9 w-9 shrink-0 rounded-lg bg-white/10",
                !isExpanded && "h-8 w-8",
              )}
            />

            {isExpanded && (
              <div className="min-w-0 flex-1 space-y-1.5 text-left">
                <Skeleton className="h-4 w-24 bg-white/10" />
                <Skeleton className="h-3 w-16 bg-white/10" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
