import { DashboardControlsSection } from "@/components/dashboard/dashboard-controls-section";
import { InstrumentCluster } from "@/components/dashboard/instrument-cluster";
import { LeadQueueTable } from "@/components/dashboard/lead-queue-table";
import { SafetyStopPanel } from "@/components/dashboard/safety-stop-panel";
import { DashboardContentFrame } from "@/components/header/dashboard-content-frame";

export default function DashboardPage(): React.JSX.Element {
  return (
    <DashboardContentFrame contentClassName="flex w-full max-w-6xl 2xl:max-w-360 flex-col gap-8 xl:gap-10">
      <InstrumentCluster />
      <SafetyStopPanel />
      <DashboardControlsSection />
      <LeadQueueTable />
    </DashboardContentFrame>
  );
}
