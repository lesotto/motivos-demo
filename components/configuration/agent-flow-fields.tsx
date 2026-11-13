"use client";

import { useState } from "react";

import { WorkflowFlowCanvas } from "@/components/configuration/workflow-flow-canvas";
import {
  isConfigurableFlowNodeId,
  WorkflowNodeConfigPanel,
  type ConfigurableFlowNodeId,
} from "@/components/configuration/workflow-node-config-panel";

export function AgentFlowFields(): React.JSX.Element {
  const [selectedConfigurableNodeId, setSelectedConfigurableNodeId] =
    useState<ConfigurableFlowNodeId | null>(null);

  return (
    <div className="flex min-w-0 flex-col">
      <div className="min-w-0 flex-1">
        <WorkflowFlowCanvas
          selectedNodeId={selectedConfigurableNodeId}
          onConfigurableNodeSelect={(nodeId) => {
            if (nodeId === null) {
              setSelectedConfigurableNodeId(null);
              return;
            }

            if (isConfigurableFlowNodeId(nodeId)) {
              setSelectedConfigurableNodeId(nodeId);
            }
          }}
        />
      </div>
      {selectedConfigurableNodeId === null ? null : (
        <WorkflowNodeConfigPanel
          nodeId={selectedConfigurableNodeId}
          onClose={() => {
            setSelectedConfigurableNodeId(null);
          }}
        />
      )}
    </div>
  );
}
