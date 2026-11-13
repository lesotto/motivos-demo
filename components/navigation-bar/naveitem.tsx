import {
  LayoutDashboard,
  ClipboardList,
  BarChart3,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export const getMainNavItems = (): NavItem[] => [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    href: "/dashboard/audit-log",
    label: "Audit log",
    icon: ClipboardList,
  },
];

/** Placed under Audit log in the main nav; admin + operator visibility. */
export const getInsightsNavItem = (): NavItem => ({
  href: "/dashboard/insights",
  label: "Insights",
  icon: BarChart3,
});

export const getAdminNavItems = (): NavItem[] => [
  {
    href: "/dashboard/configuration",
    label: "Configuration",
    icon: Settings,
  },
  {
    href: "/dashboard/user-management",
    label: "User management",
    icon: Users,
  },
];

export const getAllNavItems = (): NavItem[] => [
  ...getMainNavItems(),
  getInsightsNavItem(),
  ...getAdminNavItems(),
];

export function getPageTitle(pathname: string): string {
  const normalized =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;

  const item = getAllNavItems().find((navItem) => navItem.href === normalized);

  return item?.label ?? "Dashboard";
}
