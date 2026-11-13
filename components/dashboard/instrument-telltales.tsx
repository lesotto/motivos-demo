"use client";

import { AlertTriangle, Clock3, Power, PowerOff, Radio } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface InstrumentTelltalesProps {
  readonly isLoading: boolean;
  readonly isPaused: boolean;
  readonly sendWindowOpen?: boolean;
  readonly sendWindowPending?: boolean;
  readonly escalations: number;
}

type StatusTone = "ok" | "alert";

interface StatusItemProps {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon: React.ReactNode;
}

function StatusItem({ label, tone, icon }: StatusItemProps): React.JSX.Element {
  const isOk = tone === "ok";

  return (
    <div
      className={cn(
        "type-label flex items-center gap-2",
        isOk ? "text-fuze-teal" : "text-status-red",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-sm bg-black/40",
          isOk
            ? "shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_10px_color-mix(in_srgb,var(--color-fuze-teal)_28%,transparent)]"
            : "shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_10px_color-mix(in_srgb,var(--color-status-red)_32%,transparent)]",
        )}
      >
        {icon}
      </span>
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
}

function ItemSkeleton(): React.JSX.Element {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="size-6 shrink-0 rounded-sm bg-white/10" />
      <Skeleton className="h-2.5 w-24 bg-white/10" />
    </div>
  );
}

function Loadable({
  isLoading,
  children,
}: {
  readonly isLoading: boolean;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return <>{isLoading ? <ItemSkeleton /> : children}</>;
}

function OutreachStatus({
  isPaused,
}: {
  readonly isPaused: boolean;
}): React.JSX.Element {
  const Icon = isPaused ? PowerOff : Power;

  return (
    <StatusItem
      tone={isPaused ? "alert" : "ok"}
      label={isPaused ? "Outreach paused" : "Outreach running"}
      icon={<Icon className="size-3.5" strokeWidth={2} />}
    />
  );
}

function SendWindowStatus({
  sendWindowOpen,
  sendWindowPending,
  isPaused,
}: {
  readonly sendWindowOpen?: boolean;
  readonly sendWindowPending?: boolean;
  readonly isPaused: boolean;
}): React.JSX.Element | null {
  if (typeof sendWindowOpen !== "boolean") {
    return sendWindowPending ? <ItemSkeleton /> : null;
  }

  const isOpen = sendWindowOpen && !isPaused;

  return (
    <StatusItem
      tone={isOpen ? "ok" : "alert"}
      label={isOpen ? "Send window open" : "Send window closed"}
      icon={<Clock3 className="size-3.5" strokeWidth={2} />}
    />
  );
}

export function InstrumentTelltales({
  isLoading,
  isPaused,
  sendWindowOpen,
  sendWindowPending,
  escalations,
}: InstrumentTelltalesProps): React.JSX.Element {
  return (
    <ul
      className="mt-5 flex list-none flex-wrap items-center justify-center gap-x-5 gap-y-3 p-0 sm:mt-6 sm:gap-x-8"
      aria-label="System status"
    >
      <li>
        <Loadable isLoading={isLoading}>
          <OutreachStatus isPaused={isPaused} />
        </Loadable>
      </li>
      <li>
        <Loadable isLoading={isLoading}>
          <SendWindowStatus
            sendWindowOpen={sendWindowOpen}
            sendWindowPending={sendWindowPending}
            isPaused={isPaused}
          />
        </Loadable>
      </li>
      <li>
        <Loadable isLoading={isLoading}>
          <StatusItem
            tone="ok"
            label="Tekion feed live"
            icon={<Radio className="size-3.5" strokeWidth={2} />}
          />
        </Loadable>
      </li>
      <li>
        <Loadable isLoading={isLoading}>
          <StatusItem
            tone={escalations > 0 ? "alert" : "ok"}
            label={`Escalations ${escalations}`}
            icon={<AlertTriangle className="size-3.5" strokeWidth={2} />}
          />
        </Loadable>
      </li>
    </ul>
  );
}
