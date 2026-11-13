import { ConfigurationAccessGuard } from "@/components/configuration/configuration-access-guard";
import { ConfigurationScrollLayout } from "@/components/configuration/configuration-scroll-layout";

export function ConfigurationSection(): React.JSX.Element {
  return (
    <ConfigurationAccessGuard>
      <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col overflow-hidden">
        <ConfigurationScrollLayout />
      </div>
    </ConfigurationAccessGuard>
  );
}
