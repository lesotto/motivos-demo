"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster(): React.JSX.Element {
  return (
    <Sonner
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast: "font-sans",
        },
      }}
    />
  );
}
