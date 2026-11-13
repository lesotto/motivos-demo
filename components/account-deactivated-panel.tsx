"use client";

import { useClerk } from "@/demo/clerk";
import { useState } from "react";

export function AccountDeactivatedPanel(): React.JSX.Element {
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = (): void => {
    setIsSigningOut(true);
    signOut({ redirectUrl: "/sign-in" }).catch(() => {
      setIsSigningOut(false);
    });
  };

  return (
    <div className="rounded-xl border border-border bg-card p-8 shadow-[0_1px_2px_color-mix(in_srgb,var(--foreground)_4%,transparent),0_1px_3px_color-mix(in_srgb,var(--foreground)_6%,transparent)]">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-base font-bold tracking-tight text-foreground">
          Account deactivated
        </h1>
        <p className="text-sm text-muted-foreground">
          Your account has been deactivated. Contact your administrator for
          help.
        </p>
      </div>

      <button
        type="button"
        disabled={isSigningOut}
        onClick={handleSignOut}
        className="mt-6 flex h-9 w-full cursor-pointer items-center justify-center rounded-md bg-fuze-teal text-sm font-semibold text-white outline-none transition-[filter] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSigningOut ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}
