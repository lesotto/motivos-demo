import { cn } from "@/lib/utils";

type MotivosLogoSize = "sm" | "lg";

interface MotivosLogoProps {
  readonly size?: MotivosLogoSize;
  readonly showWordmark?: boolean;
  readonly className?: string;
}

/** Auth (`lg`) is the reference mark; `sm` is a uniform 2/3 scale. */
const logoIcon = {
  lg: {
    outer: "size-12 rounded-[14px]",
    inner: "size-[18px] rounded-[6px]",
  },
  sm: {
    outer: "size-8 rounded-[9px]",
    inner: "size-3 rounded-[4px]",
  },
} as const;

const logoSizeStyles = {
  sm: {
    root: "gap-2.5",
    ...logoIcon.sm,
    wordmark: "type-card-title tracking-tight",
  },
  lg: {
    root: "gap-3",
    ...logoIcon.lg,
    wordmark: "text-[1.65rem] font-bold tracking-tight",
  },
} as const;

export function MotivosLogo({
  size = "sm",
  showWordmark = true,
  className,
}: MotivosLogoProps): React.JSX.Element {
  const styles = logoSizeStyles[size];

  return (
    <div className={cn("flex items-center", styles.root, className)}>
      <div
        aria-hidden
        className={cn(
          "flex shrink-0 items-center justify-center bg-fuze-teal",
          styles.outer,
        )}
      >
        <div className={cn("bg-[#0B1220]", styles.inner)} />
      </div>

      {showWordmark && (
        <span className={cn(styles.wordmark)}>
          <span className="text-white">Motiv</span>
          <span className="text-fuze-teal">OS</span>
        </span>
      )}
    </div>
  );
}
