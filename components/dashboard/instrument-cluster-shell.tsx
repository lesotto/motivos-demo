import type { ReactNode } from "react";

interface InstrumentClusterShellProps {
  readonly children: ReactNode;
  readonly visor: ReactNode;
  readonly isBusy?: boolean;
}

/**
 * Hooded 3-pod tableau — a visor over a scooped well. Depth and shadow only;
 * no clip-path, so labels stay readable.
 */
export function InstrumentClusterShell({
  children,
  visor,
  isBusy = false,
}: InstrumentClusterShellProps): React.JSX.Element {
  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-nav-panel/92 shadow-[0_16px_36px_rgba(0,0,0,0.22)]"
      aria-label="Store instrument cluster"
      aria-busy={isBusy}
    >
      <div className="relative z-20">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-fuze-teal/15 via-fuze-teal/80 to-fuze-teal/15"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-b from-black/40 via-black/20 to-transparent"
        />
        <div className="relative px-5 pt-3 pb-2 sm:px-8 sm:pt-3.5 sm:pb-2.5 xl:px-12">
          {visor}
        </div>
        <div
          aria-hidden
          className="h-px bg-linear-to-r from-transparent via-white/12 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none h-5 bg-[radial-gradient(ellipse_at_50%_0%,rgba(0,0,0,0.28),transparent_72%)]"
        />
      </div>

      <div className="relative z-10 -mt-1 px-5 pt-2 pb-5 sm:px-8 sm:pt-3 sm:pb-6 md:px-10 xl:px-14 2xl:px-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(20,184,166,0.06),transparent_58%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 shadow-[inset_0_16px_28px_rgba(0,0,0,0.18),inset_0_-10px_20px_rgba(0,0,0,0.12)]"
        />
        <div className="relative">{children}</div>
      </div>
    </section>
  );
}
