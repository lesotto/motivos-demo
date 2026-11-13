"use client";

import { useState } from "react";
import { X } from "lucide-react";

import { ConfigurationSaveConfirmDialog } from "@/components/configuration/configuration-save-confirm-dialog";
import { FirstContactFields } from "@/components/configuration/first-contact-fields";
import { HardStopsFields } from "@/components/configuration/hard-stops-fields";
import { SoftStopsFields } from "@/components/configuration/soft-stops-fields";
import {
  FLOW_NODES,
  type FlowNodeId,
} from "@/components/configuration/workflow-flow-data";
import { SelectedRooftopPill } from "@/components/configuration/workflow-params-fields";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  summarizeAgentFlowChanges,
  type ConfigurationChangeRow,
} from "@/lib/configuration-change-summary";
import { isAgentFlowScopeDirty } from "@/lib/configuration-dirty";
import type { WorkflowParamsConfig } from "@/lib/configuration-types";
import {
  getHardStopsSaveError,
  EMPTY_HARD_STOPS,
} from "@/lib/hard-stops";
import {
  getBrandIdentitySaveError,
} from "@/lib/outreach-config";
import {
  getSoftStopsSaveError,
  EMPTY_SOFT_STOPS,
} from "@/lib/soft-stops";
import { cn } from "@/lib/utils";
import { validateEscalationCap } from "@/lib/workflow-params";
import { useConfigurationStore } from "@/store/useConfigurationStore";

const EMPTY_WORKFLOW_PARAMS: WorkflowParamsConfig = {
  escalationCap: "",
  conversationTimeout: "",
  sendWindowStart: "",
  sendWindowEnd: "",
  safetyStopAlertRate: "",
  safetyStopAutoPauseRate: "",
  safetyStopWindowDays: "",
  softStops: EMPTY_SOFT_STOPS,
  hardStops: EMPTY_HARD_STOPS,
};

export const CONFIGURABLE_FLOW_NODE_IDS = [
  "hardStops",
  "softStops",
  "firstContact",
  "escalation",
] as const satisfies readonly FlowNodeId[];

export type ConfigurableFlowNodeId = (typeof CONFIGURABLE_FLOW_NODE_IDS)[number];

export function isConfigurableFlowNodeId(
  nodeId: FlowNodeId,
): nodeId is ConfigurableFlowNodeId {
  return (CONFIGURABLE_FLOW_NODE_IDS as readonly string[]).includes(nodeId);
}

interface WorkflowNodeConfigPanelProps {
  nodeId: ConfigurableFlowNodeId;
  onClose: () => void;
}

export function WorkflowNodeConfigPanel({
  nodeId,
  onClose,
}: Readonly<WorkflowNodeConfigPanelProps>): React.JSX.Element {
  const node = FLOW_NODES[nodeId];
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmChanges, setConfirmChanges] = useState<
    ConfigurationChangeRow[]
  >([]);
  const [escalationCapTouched, setEscalationCapTouched] = useState(false);

  const selectedRooftopId = useConfigurationStore(
    (state) => state.selectedWorkflowParamsRooftopId,
  );
  const workflowParamsByRooftop = useConfigurationStore(
    (state) => state.workflowParamsByRooftop,
  );
  const setWorkflowParams = useConfigurationStore(
    (state) => state.setWorkflowParams,
  );
  const isSavingAgentFlow = useConfigurationStore(
    (state) => state.isSavingAgentFlow,
  );
  const canSave = useConfigurationStore((state) => {
    const rooftopId = state.selectedWorkflowParamsRooftopId;
    if (
      rooftopId === null ||
      state.isSavingAgentFlow ||
      state.isLoadingConfig
    ) {
      return false;
    }

    const params = state.workflowParamsByRooftop[rooftopId];
    const committed = state.committedConfigByRooftop[rooftopId];
    if (params === undefined || committed === undefined) {
      return false;
    }

    const brandIdentity = state.brandIdentityByRooftop[rooftopId];

    if (
      !isAgentFlowScopeDirty(nodeId, params, brandIdentity, committed)
    ) {
      return false;
    }

    if (nodeId === "escalation") {
      return validateEscalationCap(params.escalationCap) === null;
    }

    if (nodeId === "hardStops") {
      return getHardStopsSaveError(params.hardStops) === null;
    }

    if (nodeId === "softStops") {
      return getSoftStopsSaveError(params.softStops) === null;
    }

    if (brandIdentity === undefined) {
      return false;
    }

    return getBrandIdentitySaveError(brandIdentity) === null;
  });

  const hasSelectedRooftop = selectedRooftopId !== null;
  const workflowParams = hasSelectedRooftop
    ? (workflowParamsByRooftop[selectedRooftopId] ?? EMPTY_WORKFLOW_PARAMS)
    : EMPTY_WORKFLOW_PARAMS;

  const escalationCapError = validateEscalationCap(workflowParams.escalationCap);
  const showEscalationCapError =
    escalationCapTouched && escalationCapError !== null
      ? escalationCapError
      : null;

  const handleOpenConfirm = (): void => {
    const {
      selectedWorkflowParamsRooftopId,
      workflowParamsByRooftop: paramsByRooftop,
      brandIdentityByRooftop,
      committedConfigByRooftop,
    } = useConfigurationStore.getState();
    if (selectedWorkflowParamsRooftopId === null) {
      return;
    }

    const params = paramsByRooftop[selectedWorkflowParamsRooftopId];
    const committed =
      committedConfigByRooftop[selectedWorkflowParamsRooftopId];
    if (params === undefined || committed === undefined) {
      return;
    }

    const brandIdentity =
      brandIdentityByRooftop[selectedWorkflowParamsRooftopId];

    setConfirmChanges(
      summarizeAgentFlowChanges(nodeId, params, brandIdentity, committed),
    );
    setIsConfirmOpen(true);
  };

  const handleCancelConfirm = (): void => {
    setIsConfirmOpen(false);
  };

  const handleConfirmSave = (): void => {
    const { saveAgentFlowConfig } = useConfigurationStore.getState();
    saveAgentFlowConfig(nodeId)
      .catch(() => undefined)
      .finally(() => {
        setIsConfirmOpen(false);
      });
  };

  return (
    <aside
      className="w-full shrink-0 border-t border-border bg-card px-4 py-4 sm:px-6"
      aria-label={`${node.title} configuration`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="type-nav text-foreground">{node.title}</p>
          {node.detail ? (
            <p className="mt-0.5 text-sm text-muted-foreground">{node.detail}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SelectedRooftopPill />
          <button
            type="button"
            disabled={!canSave}
            onClick={handleOpenConfirm}
            className="h-8 shrink-0 cursor-pointer rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter] hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:shadow-sm disabled:hover:brightness-100"
          >
            {isSavingAgentFlow ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close configuration panel"
            onClick={onClose}
          >
            <X className="size-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      <ConfigurationSaveConfirmDialog
        open={isConfirmOpen}
        title={`Confirm ${node.title} changes`}
        description="These updates will apply to this store's agent workflow step."
        changes={confirmChanges}
        isSaving={isSavingAgentFlow}
        onCancel={handleCancelConfirm}
        onConfirm={handleConfirmSave}
      />

      <div
        className={cn(
          "mt-4",
          nodeId !== "firstContact" && !hasSelectedRooftop && "opacity-60",
        )}
        aria-disabled={nodeId !== "firstContact" && !hasSelectedRooftop}
      >
        {renderNodeFields({
          nodeId,
          workflowParams,
          hasSelectedRooftop,
          selectedRooftopId,
          escalationCapError: showEscalationCapError,
          onEscalationCapChange: (nextValue) => {
            setEscalationCapTouched(true);
            setWorkflowParams({ escalationCap: nextValue });
          },
        })}
      </div>
    </aside>
  );
}

function renderNodeFields({
  nodeId,
  workflowParams,
  hasSelectedRooftop,
  selectedRooftopId,
  escalationCapError,
  onEscalationCapChange,
}: {
  nodeId: ConfigurableFlowNodeId;
  workflowParams: WorkflowParamsConfig;
  hasSelectedRooftop: boolean;
  selectedRooftopId: string | null;
  escalationCapError: string | null;
  onEscalationCapChange: (value: string) => void;
}): React.JSX.Element {
  if (nodeId === "escalation") {
    return (
      <div className="flex flex-col gap-3">
        {hasSelectedRooftop ? null : (
          <FieldDescription className="text-xs">
            Select a rooftop from the page header to edit this step.
          </FieldDescription>
        )}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Field data-invalid={escalationCapError !== null}>
            <FieldLabel htmlFor="node-escalation-cap">
              Escalation cap ($)
            </FieldLabel>
            <Input
              id="node-escalation-cap"
              disabled={!hasSelectedRooftop}
              className="tabular-nums"
              inputMode="numeric"
              aria-invalid={escalationCapError !== null}
              value={workflowParams.escalationCap}
              onChange={(event) => {
                const nextValue = event.target.value.replaceAll(/[^\d,]/g, "");
                onEscalationCapChange(nextValue);
              }}
            />
            <FieldDescription className="text-xs">
              When the vehicle valuation exceeds this amount, the conversation
              hands off to a human.
            </FieldDescription>
            <FieldError>{escalationCapError}</FieldError>
          </Field>
        </div>
      </div>
    );
  }

  if (nodeId === "softStops") {
    return (
      <SoftStopsFields
        softStops={workflowParams.softStops}
        locked={!hasSelectedRooftop}
      />
    );
  }

  if (nodeId === "hardStops") {
    return (
      <HardStopsFields
        hardStops={workflowParams.hardStops}
        locked={!hasSelectedRooftop}
      />
    );
  }

  return (
    <FirstContactFields
      locked={!hasSelectedRooftop}
      rooftopId={selectedRooftopId}
    />
  );
}
