import type { ReactNode } from "react";
import { currentUser } from "@/demo/clerk-server";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/navigation-bar/dashboard";
import { isUserRole, type UserRole } from "@/lib/users";
import { InitialRoleProvider } from "@/providers/InitialRoleProvider";

interface DashboardLayoutProps {
  readonly children: ReactNode;
}

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps): Promise<React.JSX.Element> {
  const cUser = await currentUser();

  if (!cUser) {
    redirect("/");
  }

  if (cUser.publicMetadata?.mustUpdatePassword === true) {
    redirect("/onboarding");
  }

  // Role on the first server paint so role-gated UI doesn't disappear on reload
  // while Clerk's client session is still loading.
  const clerkRole = cUser.publicMetadata?.role;
  const initialRole: UserRole | null =
    typeof clerkRole === "string" && isUserRole(clerkRole) ? clerkRole : null;

  return (
    <InitialRoleProvider role={initialRole}>
      <DashboardShell>{children}</DashboardShell>
    </InitialRoleProvider>
  );
}
