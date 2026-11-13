import { AccountDeactivatedPanel } from "@/components/account-deactivated-panel";
import { AuthShell } from "@/components/AuthShell";

export default function AccountDeactivatedPage(): React.JSX.Element {
  return (
    <AuthShell>
      <AccountDeactivatedPanel />
    </AuthShell>
  );
}
