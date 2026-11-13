import { InviteExpiredPanel } from "@/components/invite-expired-panel";
import { AuthShell } from "@/components/AuthShell";

export default function InviteExpiredPage(): React.JSX.Element {
  return (
    <AuthShell>
      <InviteExpiredPanel />
    </AuthShell>
  );
}
