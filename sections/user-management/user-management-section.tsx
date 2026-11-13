import { ConfigurationAccessGuard } from "@/components/configuration/configuration-access-guard";
import { UserManagementScrollLayout } from "@/components/user-management/user-management-scroll-layout";

export function UserManagementSection(): React.JSX.Element {
  return (
    <ConfigurationAccessGuard>
      <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col overflow-hidden">
        <UserManagementScrollLayout />
      </div>
    </ConfigurationAccessGuard>
  );
}
