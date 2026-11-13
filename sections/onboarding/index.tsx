"use client";

import { AuthShell } from "@/components/AuthShell";

import PasswordForm from "./PasswordForm";

export default function OnboardingSection(): React.JSX.Element {
  return (
    <AuthShell>
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border bg-linear-to-br from-teal-tint via-card to-card px-6 py-6 sm:px-8 sm:py-7">
          <h1 className="text-2xl font-extrabold tracking-tight text-card-foreground sm:text-[28px]">
            Set your password
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Create a secure password to finish setting up your Motiv.OS
            account.
          </p>
        </div>

        <div className="px-6 py-6 sm:px-8 sm:py-7">
          <PasswordForm />
        </div>
      </section>
    </AuthShell>
  );
}
