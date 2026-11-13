import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export const isNavItemActive = (href: string, pathname: string): boolean => {
  if (href === "/dashboard") {
    return pathname === "/dashboard" || pathname === "/dashboard/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
};

export const getNavItemClass = (href: string, pathname: string): string => {
  const isActive = isNavItemActive(href, pathname);

  return cn(
    "flex items-center gap-3 border-l-2 py-2.5 pr-4 pl-[14px] type-nav transition-colors",
    isActive
      ? "border-fuze-teal bg-teal-tint text-teal-deep"
      : "border-transparent text-slate-300 hover:bg-white/5 hover:text-white",
  );
};

export const useNavigationUtils = () => {
  const pathname = usePathname();

  return {
    isNavItemActive: (href: string) => isNavItemActive(href, pathname),
    getNavItemClass: (href: string) => getNavItemClass(href, pathname),
  };
};
