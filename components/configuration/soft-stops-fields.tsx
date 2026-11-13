"use client";

import { useState } from "react";

import type { SoftStopId, SoftStopsConfig } from "@/lib/configuration-types";
import {
  SOFT_STOP_OPTIONS,
  cloneSoftStops,
  validateLowVehicleValue,
  validateRecentOfferDays,
  type SoftStopOption,
} from "@/lib/soft-stops";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

interface SoftStopsFieldsProps {
  softStops: SoftStopsConfig;
  locked: boolean;
}

export function SoftStopsFields({
  softStops,
  locked,
}: Readonly<SoftStopsFieldsProps>): React.JSX.Element {
  const setWorkflowParams = useConfigurationStore(
    (state) => state.setWorkflowParams,
  );

  const updateSoftStops = (next: SoftStopsConfig): void => {
    setWorkflowParams({ softStops: next });
  };

  return (
    <div className="flex flex-col gap-3">
      {locked ? (
        <FieldDescription className="text-xs">
          Select a rooftop from the page header to edit this step.
        </FieldDescription>
      ) : null}

      <div className="flex flex-col divide-y divide-border">
        {SOFT_STOP_OPTIONS.map((option) => (
          <div key={option.id} className="py-5 first:pt-0 last:pb-0">
            <SoftStopRow
              option={option}
              softStops={softStops}
              locked={locked}
              onUpdate={updateSoftStops}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function SoftStopRow({
  option,
  softStops,
  locked,
  onUpdate,
}: Readonly<{
  option: SoftStopOption;
  softStops: SoftStopsConfig;
  locked: boolean;
  onUpdate: (next: SoftStopsConfig) => void;
}>): React.JSX.Element {
  const isEnabled = softStops.enabled[option.id];
  const hasValueControl = option.id === "SS-1" || option.id === "SS-2";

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
        <ToggleControl
          label="Enable"
          locked={locked}
          checked={isEnabled}
          ariaLabel={`Enable ${option.id}`}
          onCheckedChange={(checked) => {
            const next = cloneSoftStops(softStops);
            next.enabled[option.id] = checked;
            onUpdate(next);
          }}
        />

        {hasValueControl ? (
          <SoftStopValueControl
            optionId={option.id}
            softStops={softStops}
            locked={locked || !isEnabled}
            onUpdate={onUpdate}
          />
        ) : null}
      </div>
    </div>
  );
}

function ToggleControl({
  label,
  locked,
  checked,
  ariaLabel,
  onCheckedChange,
}: Readonly<{
  label: string;
  locked: boolean;
  checked: boolean;
  ariaLabel: string;
  onCheckedChange: (checked: boolean) => void;
}>): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Switch
        disabled={locked}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={ariaLabel}
      />
    </div>
  );
}

function SoftStopValueControl({
  optionId,
  softStops,
  locked,
  onUpdate,
}: Readonly<{
  optionId: SoftStopId;
  softStops: SoftStopsConfig;
  locked: boolean;
  onUpdate: (next: SoftStopsConfig) => void;
}>): React.JSX.Element | null {
  const [touched, setTouched] = useState(false);

  if (optionId === "SS-1") {
    const daysError = validateRecentOfferDays(softStops.ss1.recentOfferDays);
    const showError = touched && daysError !== null ? daysError : null;

    return (
      <Field
        className="flex min-w-[10rem] flex-col items-stretch gap-1.5 sm:items-end"
        data-invalid={showError !== null}
      >
        <FieldLabel htmlFor="soft-stop-ss1-days">
          Recent offer window (days)
        </FieldLabel>
        <Input
          id="soft-stop-ss1-days"
          disabled={locked}
          type="number"
          inputMode="numeric"
          className="h-8 w-32 tabular-nums"
          step={1}
          aria-invalid={showError !== null}
          value={softStops.ss1.recentOfferDays}
          onChange={(event) => {
            setTouched(true);
            const next = cloneSoftStops(softStops);
            next.ss1.recentOfferDays = event.target.value;
            onUpdate(next);
          }}
        />
        <FieldError className="sm:text-right">{showError}</FieldError>
      </Field>
    );
  }

  if (optionId === "SS-2") {
    const valueError = validateLowVehicleValue(softStops.ss2.maxValue);
    const showError = touched && valueError !== null ? valueError : null;

    return (
      <Field
        className="flex min-w-[10rem] flex-col items-stretch gap-1.5 sm:items-end"
        data-invalid={showError !== null}
      >
        <FieldLabel htmlFor="soft-stop-ss2-max-value">
          Max vehicle value ($)
        </FieldLabel>
        <Input
          id="soft-stop-ss2-max-value"
          disabled={locked}
          type="number"
          inputMode="numeric"
          className="h-8 w-32 tabular-nums"
          step={1}
          aria-invalid={showError !== null}
          value={softStops.ss2.maxValue}
          onChange={(event) => {
            setTouched(true);
            const next = cloneSoftStops(softStops);
            next.ss2.maxValue = event.target.value;
            onUpdate(next);
          }}
        />
        <FieldError className="sm:text-right">{showError}</FieldError>
      </Field>
    );
  }

  return null;
}
