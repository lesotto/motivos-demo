"use client";

import type { ReactNode } from "react";

import { AgentFlowFields } from "@/components/configuration/agent-flow-fields";
import { DataStagingFields } from "@/components/configuration/data-staging-fields";
import { ConfigurationPanel } from "@/components/configuration/configuration-panel";
import { CONFIGURATION_SECTIONS } from "@/components/configuration/constants";
import {
  NotificationFields,
  NotificationsHeaderTrailing,
} from "@/components/configuration/notification-fields";
import { SmsContentFields, SmsContentHeaderTrailing } from "@/components/configuration/sms-content-fields";
import {
  WorkflowParamsHeaderTrailing,
  WorkflowParamsFields,
} from "@/components/configuration/workflow-params-fields";
import { DashboardContentFrame } from "@/components/header/dashboard-content-frame";

export function ConfigurationBody(): React.JSX.Element {
  return (
    <DashboardContentFrame contentClassName="flex min-w-0 flex-col gap-4">
      {CONFIGURATION_SECTIONS.map((section, index) => (
        <ConfigurationPanel
          key={section.id}
          id={section.id}
          index={index + 1}
          title={section.title}
          description={section.description}
          defaultOpen
          flushContent={section.id === "agent-flow"}
          headerTrailing={getHeaderTrailing(section.id)}
        >
          {renderSectionContent(section.id)}
        </ConfigurationPanel>
      ))}
    </DashboardContentFrame>
  );
}

function workflowParamsHeaderTrailing(isOpen: boolean): ReactNode {
  return <WorkflowParamsHeaderTrailing isOpen={isOpen} />;
}

function notificationsHeaderTrailing(isOpen: boolean): ReactNode {
  return <NotificationsHeaderTrailing isOpen={isOpen} />;
}

function smsContentHeaderTrailing(isOpen: boolean): ReactNode {
  return <SmsContentHeaderTrailing isOpen={isOpen} />;
}

function getHeaderTrailing(
  sectionId: string,
): ((isOpen: boolean) => ReactNode) | undefined {
  if (sectionId === "workflow-params") {
    return workflowParamsHeaderTrailing;
  }

  if (sectionId === "notifications") {
    return notificationsHeaderTrailing;
  }

  if (sectionId === "sms-content") {
    return smsContentHeaderTrailing;
  }

  return undefined;
}

function renderSectionContent(sectionId: string): ReactNode {
  switch (sectionId) {
    case "workflow-params":
      return <WorkflowParamsFields />;
    case "agent-flow":
      return <AgentFlowFields />;
    case "data-staging":
      return <DataStagingFields />;
    case "notifications":
      return <NotificationFields />;
    case "sms-content":
      return <SmsContentFields />;
    default:
      return null;
  }
}
