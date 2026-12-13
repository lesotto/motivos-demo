export interface ConfigurationSectionItem {
  id: string;
  label: string;
  title: string;
  description: string;
}

export const CONFIGURATION_SECTIONS: ConfigurationSectionItem[] = [
  {
    id: "workflow-params",
    label: "Workflow params",
    title: "Workflow parameters",
    description: "Workflow related configurable thresholds",
  },
  {
    id: "agent-flow",
    label: "Agent flow",
    title: "Agent flow",
    description: "Configure the live Service to Sales workflow",
  },
  {
    id: "data-staging",
    label: "Data staging",
    title: "Data staging",
    description: "Free data first; paid KBB, Experian and payoff calls only once a customer qualifies",
  },
  {
    id: "notifications",
    label: "Notifications",
    title: "Notification routing",
    description:
      "Configure where each alert type is sent and who receives it · all channels logged to audit trail",
  },
  {
    id: "sms-content",
    label: "SMS content",
    title: "SMS content",
    description: "Customize SMS outreach messaging and templates",
  },
];

export const CONFIGURATION_SECTION_IDS: readonly string[] =
  CONFIGURATION_SECTIONS.map((section) => section.id);
