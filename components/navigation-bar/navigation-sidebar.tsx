"use client";

import Link from "next/link";
import { X } from "lucide-react";

import {
  getAdminNavItems,
  getInsightsNavItem,
  getMainNavItems,
  type NavItem,
} from "@/components/navigation-bar/naveitem";
import { MotivosLogo } from "@/components/motivos-logo";
import { SidebarCollapseIcon } from "@/components/Icons/SidebarCollapseIcon";
import SidebarProfileMenu from "@/components/navigation-bar/sidebar-profile-menu";
import { useCurrentUserRole } from "@/hooks/useCurrentUserRole";
import { navIconProps } from "@/lib/iconography";
import { canAccessInsights, isAdmin } from "@/lib/users";
import { cn } from "@/lib/utils";
import { useNavigationUtils } from "@/utils/sidebar-utils";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavigationSidebarProps {
  readonly mode: "desktop" | "mobile";
  readonly isExpanded: boolean;
  readonly onToggleExpanded: () => void;
  readonly onClose?: () => void;
}

export function NavigationSidebar({
  mode,
  isExpanded,
  onToggleExpanded,
  onClose,
}: NavigationSidebarProps): React.JSX.Element {
  const { getNavItemClass, isNavItemActive } = useNavigationUtils();
  const { role, isRoleResolved } = useCurrentUserRole();
  const isAdminRole = isRoleResolved && isAdmin(role);
  const mainNavItems = [
    ...getMainNavItems(),
    ...(isRoleResolved && canAccessInsights(role)
      ? [getInsightsNavItem()]
      : []),
  ];
  const adminNavItems = isAdminRole ? getAdminNavItems() : [];
  const showLabels = mode === "mobile" || isExpanded;

  const renderNavItem = (item: NavItem) => {
    const linkProps = {
      href: item.href,
      className: cn(
        getNavItemClass(item.href),
        !showLabels && "justify-center px-2 pl-2",
      ),
      "data-onboarding": "sidebar-navigation",
      onClick: onClose,
    };

    const label = (
      <span className="flex flex-1 items-center justify-between gap-2">
        <span>{item.label}</span>
        {item.badge !== undefined && (
          <span className="type-count flex h-5 min-w-5 items-center justify-center rounded-pill bg-red-500 px-2 text-white">
            {item.badge}
          </span>
        )}
      </span>
    );

    if (!showLabels) {
      return (
        <Tooltip key={item.href}>
          <TooltipTrigger
            render={
              <Link {...linkProps}>
                <item.icon
                  {...navIconProps}
                  className={cn(
                    "shrink-0",
                    isNavItemActive(item.href)
                      ? "text-teal-deep"
                      : "text-slate-400",
                  )}
                />
              </Link>
            }
          />
          <TooltipContent side="right">
            <p>{item.label}</p>
          </TooltipContent>
        </Tooltip>
      );
    }

    return (
      <Link key={item.href} {...linkProps}>
        {label}
      </Link>
    );
  };

  const renderHeader = () => {
    if (mode === "mobile") {
      return (
        <>
          <MotivosLogo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-control text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-5" strokeWidth={1.9} />
          </button>
        </>
      );
    }
    
    if (isExpanded) {
      return (
        <>
          <div className="flex items-center">
            <MotivosLogo />
          </div>
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label="Collapse sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-control text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <SidebarCollapseIcon />
          </button>
        </>
      );
    }
    
    return (
      <button
        type="button"
        onClick={onToggleExpanded}
        aria-label="Expand sidebar"
        className="mx-auto flex items-center justify-center"
      >
        <MotivosLogo showWordmark={false} />
      </button>
    );
  };

  const header = (
    <div className="flex h-14 shrink-0 items-center justify-between px-4">
      {renderHeader()}
    </div>
  );

  const nav = (
    <>
      <nav className="space-y-0.5 px-4 pt-8">{mainNavItems.map(renderNavItem)}</nav>

      {adminNavItems.length > 0 && showLabels && (
        <div className="mt-6 px-4">
          <p className="type-label px-3 pb-3 text-slate-500">ADMIN</p>
          <nav className="space-y-0.5">{adminNavItems.map(renderNavItem)}</nav>
        </div>
      )}

      {adminNavItems.length > 0 && !showLabels && (
        <nav className="mt-6 space-y-0.5 px-4">
          {adminNavItems.map(renderNavItem)}
        </nav>
      )}
    </>
  );

  const body = (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {nav}
    </div>
  );

  if (mode === "mobile") {
    return (
      <>
        {header}
        {body}
        <SidebarProfileMenu isExpanded />
      </>
    );
  }

  return (
    <TooltipProvider delay={200}>
      {header}
      {body}
      <SidebarProfileMenu isExpanded={isExpanded} />
    </TooltipProvider>
  );
}
