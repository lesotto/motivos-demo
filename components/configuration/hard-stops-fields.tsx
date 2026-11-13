"use client";

import { useState } from "react";

import type { HardStopsConfig } from "@/lib/configuration-types";
import {
  HARD_STOP_OPTIONS,
  cloneHardStops,
  validateRecentPurchaseMonths,
  type HardStopOption,
} from "@/lib/hard-stops";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

interface HardStopsFieldsProps {
  hardStops: HardStopsConfig;
  locked: boolean;
}

export function HardStopsFields({
  hardStops,
  locked,
}: Readonly<HardStopsFieldsProps>): React.JSX.Element {
  const setWorkflowParams = useConfigurationStore(
    (state) => state.setWorkflowParams,
  );

  const updateHardStops = (next: HardStopsConfig): void => {
    setWorkflowParams({ hardStops: next });
  };

  return (
    <div className="flex flex-col gap-3">
      {locked ? (
        <FieldDescription className="text-xs">
          Select a rooftop from the page header to edit this step.
        </FieldDescription>
      ) : null}

      <div className="flex flex-col divide-y divide-border">
        {HARD_STOP_OPTIONS.map((option) => (
          <div key={option.id} className="py-5 first:pt-0 last:pb-0">
            <HardStopRow
              option={option}
              hardStops={hardStops}
              locked={locked}
              onUpdate={updateHardStops}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function HardStopRow({
  option,
  hardStops,
  locked,
  onUpdate,
}: Readonly<{
  option: HardStopOption;
  hardStops: HardStopsConfig;
  locked: boolean;
  onUpdate: (next: HardStopsConfig) => void;
}>): React.JSX.Element {
  const isEnabled = hardStops.enabled[option.id];
  const hasValueControl = option.id === "HS-4";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="type-nav text-foreground">
          {option.id} · {option.label}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {option.description}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-muted-foreground">Enable</span>
            <Switch
              disabled={locked}
              checked={isEnabled}
              onCheckedChange={(checked) => {
                const next = cloneHardStops(hardStops);
                next.enabled[option.id] = checked;
                onUpdate(next);
              }}
              aria-label={`Enable ${option.id}`}
            />
          </div>
        </div>

        {hasValueControl ? (
          <HardStopHs4MonthsControl
            hardStops={hardStops}
            locked={locked || !isEnabled}
            onUpdate={onUpdate}
          />
        ) : null}
      </div>
    </div>
  );
}

function HardStopHs4MonthsControl({
  hardStops,
  locked,
  onUpdate,
}: Readonly<{
  hardStops: HardStopsConfig;
  locked: boolean;
  onUpdate: (next: HardStopsConfig) => void;
}>): React.JSX.Element {
  const [touched, setTouched] = useState(false);
  const monthsError = validateRecentPurchaseMonths(
    hardStops.hs4.recentPurchaseMonths,
  );
  const showError = touched && monthsError !== null ? monthsError : null;

  return (
    <Field
      className="flex min-w-[10rem] flex-col items-stretch gap-1.5 sm:items-end"
      data-invalid={showError !== null}
    >
      <FieldLabel htmlFor="hard-stop-hs4-months">
        Recent purchase window (months)
      </FieldLabel>
      <Input
        id="hard-stop-hs4-months"
        disabled={locked}
        type="number"
        inputMode="numeric"
        className="h-8 w-32 tabular-nums"
        step={1}
        aria-invalid={showError !== null}
        value={hardStops.hs4.recentPurchaseMonths}
        onChange={(event) => {
          setTouched(true);
          const next = cloneHardStops(hardStops);
          next.hs4.recentPurchaseMonths = event.target.value;
          onUpdate(next);
        }}
      />
      <FieldError className="sm:text-right">{showError}</FieldError>
    </Field>
  );
}
