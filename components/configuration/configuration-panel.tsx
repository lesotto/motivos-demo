"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

interface ConfigurationPanelProps {
  id: string;
  index: number;
  title: string;
  description: string;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Drop default content padding (e.g. full-bleed canvas). */
  flushContent?: boolean;
  /** Content between title and chevron; switches with open state. */
  headerTrailing?: (isOpen: boolean) => ReactNode;
}

export function ConfigurationPanel({
  id,
  index,
  title,
  description,
  children,
  defaultOpen = false,
  flushContent = false,
  headerTrailing,
}: Readonly<ConfigurationPanelProps>): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const sectionNumber = String(index).padStart(2, "0");
  const headingId = `${id}-heading`;
  const contentId = `${id}-content`;

  return (
    <section
      id={id}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/40">
        <button
          type="button"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => {
            setIsOpen((previous) => !previous);
          }}
        >
          <span
            className="shrink-0 font-mono text-sm tabular-nums text-muted-foreground"
            aria-hidden="true"
          >
            {sectionNumber}
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id={headingId}
              className="type-card-title tracking-tight text-foreground"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </button>

        {headerTrailing === undefined ? null : (
          <div className="flex shrink-0 items-center">
            {headerTrailing(isOpen)}
          </div>
        )}

        <button
          type="button"
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-expanded={isOpen}
          aria-controls={contentId}
          aria-label={isOpen ? "Collapse section" : "Expand section"}
          onClick={() => {
            setIsOpen((previous) => !previous);
          }}
        >
          <ChevronDown
            className={cn(
              "size-5 transition-transform duration-200",
              isOpen && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      </div>

      {isOpen ? (
        <section
          id={contentId}
          className={cn(
            "border-t border-border",
            flushContent ? "p-0" : "px-5 py-5",
          )}
          aria-labelledby={headingId}
        >
          {children}
        </section>
      ) : null}
    </section>
  );
}
