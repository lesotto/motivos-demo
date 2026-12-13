// components/dashboard/conversation-modal.tsx
"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { DealDataPanel } from "@/components/dashboard/deal-data-panel";
import { SmsMessageBubble } from "@/components/dashboard/sms-message-bubble";
import { DEFAULT_QUIET_TIME_ZONE } from "@/lib/outreach-config";
import { cn } from "@/lib/utils";
import { useConversationRun, useOutreachStore } from "@/store/useAuditLogStore";
import type { WorkflowRun } from "@/types/workflow";

interface DemoReplyFooterProps {
  readonly run: WorkflowRun;
  /** Narrowed by the caller — the mock endpoint cannot be scoped without a store. */
  readonly rooftopId: string;
}

function DemoReplyFooter({
  run,
  rooftopId,
}: DemoReplyFooterProps): React.JSX.Element {
  const sendMockSmsReply = useOutreachStore((s) => s.sendMockSmsReply);
  const isSendingMockSmsReply = useOutreachStore(
    (s) => s.isSendingMockSmsReply,
  );
  const [demoMessage, setDemoMessage] = useState("");

  const trimmedMessage = demoMessage.trim();
  const canSaveDemoReply =
    trimmedMessage.length > 0 && !isSendingMockSmsReply;

  async function handleSaveDemoReply(): Promise<void> {
    if (trimmedMessage.length === 0) {
      return;
    }

    try {
      await sendMockSmsReply({
        rooftopId,
        repairOrderId: run.repairOrderId,
        message: trimmedMessage,
      });
      setDemoMessage("");
    } catch {
      // Store already toasts the error.
    }
  }

  return (
    <div className="shrink-0 border-t border-border bg-card px-5 py-4">
      <div className="flex items-center gap-2">
        <Input
          value={demoMessage}
          disabled={isSendingMockSmsReply}
          placeholder="customer message for demo purposes only"
          aria-label="Customer message for demo purposes only"
          className="h-10 flex-1 bg-background"
          onChange={(event) => setDemoMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && canSaveDemoReply) {
              event.preventDefault();
              handleSaveDemoReply().catch(() => undefined);
            }
          }}
        />
        <button
          type="button"
          disabled={!canSaveDemoReply}
          onClick={() => {
            handleSaveDemoReply().catch(() => undefined);
          }}
          className="h-10 shrink-0 cursor-pointer rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter] hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm disabled:hover:brightness-100"
        >
          {isSendingMockSmsReply ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

export function ConversationModal(): React.JSX.Element | null {
  const run = useConversationRun();
  const setSelectedConversationRunId = useOutreachStore(
    (s) => s.setSelectedConversationRunId,
  );
  // The RO carries its store's zone, so no rooftop→config lookup is needed.
  const timeZone = run?.timeZone ?? DEFAULT_QUIET_TIME_ZONE;
  const onClose = (): void => setSelectedConversationRunId(null);

  const [visible, setVisible] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!run) {
      return;
    }

    const frame = requestAnimationFrame(() => setVisible(true));

    return () => {
      cancelAnimationFrame(frame);
      setVisible(false);
    };
  }, [run]);

  useEffect(() => {
    if (!run || !visible) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    });

    return () => cancelAnimationFrame(frame);
  }, [run, visible]);

  if (!run) {
    return null;
  }

  const conversation = run.conversation ?? [];
  const initials = run.customerName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss conversation overlay"
        className={cn(
          "absolute inset-0 bg-black/20 backdrop-blur-[2px] transition-opacity duration-300 ease-out",
          visible ? "opacity-100" : "opacity-0",
        )}
      />

      <div
        className={cn(
          "absolute inset-y-0 right-0 flex h-full w-full max-w-[480px] shrink-0 flex-col bg-card shadow-2xl transition-transform duration-300 ease-out",
          visible ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-status-dark text-sm font-bold text-white">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="type-card-title tracking-tight text-foreground">
                  {run.customerName}
                </span>
                <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground capitalize">
                  {run.state.replaceAll("_", " ")}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close conversation"
          >
            <X className="size-5" />
          </button>
        </div>

        {run.dataStages && <DealDataPanel stages={run.dataStages} />}

        <div className="flex-1 overflow-y-auto">
          <div className="flex flex-col gap-1 px-5 py-5">
            {conversation.length ? (
              <>
                {conversation.map((turn, idx) => {
                  const prevDirection = conversation[idx - 1]?.direction;

                  return (
                    <div key={`${turn.at}-${idx}`}>
                      {prevDirection && prevDirection !== turn.direction && (
                        <div className="h-3" />
                      )}
                      <SmsMessageBubble
                        direction={turn.direction}
                        body={turn.body}
                        occurredAt={turn.at}
                        timeZone={timeZone}
                        deliveryStatus={turn.deliveryStatus}
                        workflowName={turn.workflowName}
                      />
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </>
            ) : (
              <div className="flex h-40 items-center justify-center">
                <p className="text-sm text-muted-foreground">No messages yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Store-scoped mock endpoint — unavailable for ROs the API returns
            without a rooftop (admin all-stores view). */}
        {run.rooftopId !== undefined && (
          <DemoReplyFooter
            key={run.repairOrderId}
            run={run}
            rooftopId={run.rooftopId}
          />
        )}
      </div>
    </div>
  );
}
