import { cn } from "@/lib/utils";
import {
  DEFAULT_QUIET_TIME_ZONE,
  formatStoreLocalTime,
} from "@/lib/outreach-config";

export type SmsMessageDirection = "inbound" | "outbound";

export interface SmsMessageBubbleProps {
  readonly direction: SmsMessageDirection;
  readonly body: string;
  readonly occurredAt: string;
  /** IANA timezone for the dealership (e.g. America/Chicago). */
  readonly timeZone?: string;
  readonly deliveryStatus?: string | null;
  /** Shown in the meta line (e.g. "System" for outbound timeline events). */
  readonly metaLabel?: string | null;
  /** Conversation outbound extra — appended after the timestamp. */
  readonly workflowName?: string | null;
}

/** Keyed by what the part MEANS, so React keys stay stable as parts appear or drop. */
interface MetaPart {
  key: "actor" | "delivery" | "time" | "workflow";
  text: string;
}

function buildMetaParts({
  direction,
  deliveryStatus,
  metaLabel,
  workflowName,
  occurredAt,
  timeZone,
}: {
  readonly direction: SmsMessageDirection;
  readonly deliveryStatus?: string | null;
  readonly metaLabel?: string | null;
  readonly workflowName?: string | null;
  readonly occurredAt: string;
  readonly timeZone: string;
}): MetaPart[] {
  const parts: MetaPart[] = [];

  if (metaLabel) parts.push({ key: "actor", text: metaLabel });
  if (deliveryStatus) parts.push({ key: "delivery", text: deliveryStatus });
  parts.push({ key: "time", text: formatStoreLocalTime(occurredAt, timeZone) });
  if (direction === "outbound" && workflowName) {
    parts.push({ key: "workflow", text: workflowName });
  }

  return parts;
}

export function SmsMessageBubble({
  direction,
  body,
  occurredAt,
  timeZone = DEFAULT_QUIET_TIME_ZONE,
  deliveryStatus,
  metaLabel,
  workflowName,
}: SmsMessageBubbleProps): React.JSX.Element {
  const isOutbound = direction === "outbound";
  const metaParts = buildMetaParts({
    direction,
    deliveryStatus,
    metaLabel,
    workflowName,
    occurredAt,
    timeZone,
  });

  return (
    <div className={cn("flex", isOutbound ? "justify-start" : "justify-end")}>
      <div className="max-w-[80%]">
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
            isOutbound
              ? "rounded-tl-sm bg-muted text-foreground"
              : "rounded-tr-sm bg-status-dark text-white",
          )}
        >
          {body}
        </div>
        <div
          className={cn(
            "mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground",
            isOutbound ? "justify-start" : "justify-end",
          )}
        >
          {/* Separators are decorative, so CSS draws them instead of extra nodes. */}
          {metaParts.map((part) => (
            <span
              key={part.key}
              className="before:mr-1.5 before:content-['·'] first:before:hidden"
            >
              {part.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
