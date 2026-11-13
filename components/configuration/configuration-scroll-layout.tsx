"use client";

import { useEffect } from "react";

import { ConfigurationBody } from "@/components/configuration/configuration-body";

export function ConfigurationScrollLayout(): React.JSX.Element {
  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, []);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-background">
      <ConfigurationBody />
    </div>
  );
}
