import { auth, currentUser } from "@/demo/clerk-server";
import { redirect } from "next/navigation";

import { HOST_API } from "@/config";
import {
  getAuthGuardRedirectPath,
  readApiErrorBody,
} from "@/lib/account-status";
import OnboardingSection from "@/sections/onboarding";

export default async function OnboardingPage(): Promise<React.JSX.Element> {
  const cUser = await currentUser();

  if (!cUser) {
    redirect("/");
  }

  if (cUser.publicMetadata?.mustUpdatePassword !== true) {
    redirect("/dashboard");
  }

  // AuthGuard is authoritative for the 7-day window. Probe an existing
  // endpoint so expired invites never see the password form.
  const { getToken } = await auth();
  const token = await getToken();
  let authGuardPath: string | null = null;

  if (token !== null) {
    try {
      const response = await fetch(`${HOST_API}/users/${cUser.id}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (!response.ok) {
        const body = readApiErrorBody(
          await response.json().catch(() => null),
        );
        authGuardPath = getAuthGuardRedirectPath(response.status, body);
      }
    } catch {
      // Network failure: keep onboarding. Client probe / submit still hit AuthGuard.
    }
  }

  if (authGuardPath !== null) {
    redirect(authGuardPath);
  }

  return <OnboardingSection />;
}
