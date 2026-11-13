"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  formatSendWindowTimeLabel,
  isSendWindowTimeWithinTcpaHours,
  SEND_WINDOW_HOUR_OPTIONS,
} from "@/lib/outreach-window";
import { cn } from "@/lib/utils";

interface SendWindowHourPickerProps {
  readonly id?: string;
  readonly value: string;
  readonly disabled?: boolean;
  /** Hour values (`HH:00`) that cannot be selected. */
  readonly disabledValues?: readonly string[];
  readonly placeholder?: string;
  readonly onChange: (value: string) => void;
}

export function SendWindowHourPicker({
  id,
  value,
  disabled = false,
  disabledValues = [],
  placeholder = "Select hour",
  onChange,
}: SendWindowHourPickerProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const disabledSet = new Set(disabledValues);
  const label =
    value === "" ? placeholder : formatSendWindowTimeLabel(value);
  const showLegacyOutOfRange =
    value !== "" && !isSendWindowTimeWithinTcpaHours(value);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        id={id}
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors hover:bg-muted/40 focus-visible:border-fuze-teal focus-visible:ring-2 focus-visible:ring-fuze-teal/15 disabled:cursor-not-allowed disabled:opacity-60",
          value === "" && "text-muted-foreground",
          showLegacyOutOfRange && "border-destructive",
        )}
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        className="z-50 w-(--anchor-width) min-w-(--anchor-width) rounded-xl border border-border bg-card p-2 shadow-lg"
      >
        <div className="grid grid-cols-4 gap-1">
          {SEND_WINDOW_HOUR_OPTIONS.map((option) => {
            const isSelected = option.value === value;
            const isOptionDisabled = disabledSet.has(option.value);

            return (
              <button
                key={option.value}
                type="button"
                disabled={isOptionDisabled}
                onClick={() => {
                  if (isOptionDisabled) {
                    return;
                  }
                  onChange(option.value);
                  setOpen(false);
                }}
                className={cn(
                  "rounded-lg px-1.5 py-2 text-center text-xs font-medium transition-colors",
                  isSelected
                    ? "bg-fuze-teal text-white"
                    : "text-foreground hover:bg-muted",
                  isOptionDisabled &&
                    "cursor-not-allowed opacity-40 hover:bg-transparent",
                )}
              >
                {option.label.replace(":00 ", " ")}
              </button>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
