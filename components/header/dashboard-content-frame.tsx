import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface DashboardContentFrameProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
}

/** Shared page gutters: same left/right spacing as the dashboard. */
export function DashboardContentFrame({
  children,
  className,
  contentClassName,
}: DashboardContentFrameProps): React.JSX.Element {
  return (
    <div
      className={cn(
        "bg-background px-4 pt-8 pb-16 md:px-9 xl:px-12 2xl:px-16",
        className,
      )}
    >
      <div
        className={cn(
          "mx-auto w-full max-w-5xl xl:max-w-6xl 2xl:max-w-360",
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
