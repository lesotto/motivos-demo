"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

import type {
  OpportunityDetectionInputs,
  OpportunityDetectionJob,
  OpportunityDetectionJobOperation,
  WorkflowEvent,
} from "@/types/workflow";

function formatPayType(payType: string | null): string {
  return payType === null || payType.trim().length === 0 ? "—" : payType;
}

function formatAsDeleted(): string {
  return "Yes";
}

function formatAsNotDeleted(): string {
  return "No";
}

function payTypeIdentity(payType: string | null): string {
  return payType ?? "null";
}

function jobIdentity(job: OpportunityDetectionJob): string {
  const operations = job.operations
    .map((operation) => operationIdentity(operation))
    .join(";");
  return `job:${payTypeIdentity(job.payType)}:${job.deleted ? "1" : "0"}:${operations}`;
}

function operationIdentity(
  operation: OpportunityDetectionJobOperation,
): string {
  return `op:${payTypeIdentity(operation.payType)}:${operation.deleted ? "1" : "0"}`;
}

function withStableKeys<T>(
  items: readonly T[],
  identityOf: (item: T) => string,
): readonly { item: T; key: string; ordinal: number }[] {
  const seen = new Map<string, number>();
  return items.map((item, ordinal) => {
    const base = identityOf(item);
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    return {
      item,
      ordinal,
      key: occurrence === 0 ? base : `${base}#${occurrence}`,
    };
  });
}

function jobsProvidedSummary(inputs: OpportunityDetectionInputs): string {
  if (!inputs.jobsProvided) {
    return "Jobs array not provided (jobsProvided: false)";
  }

  const count = inputs.jobs.length;
  if (count === 1) {
    return "1 job provided";
  }
  return `${count} jobs provided`;
}

function JobRows({
  jobs,
}: {
  readonly jobs: readonly OpportunityDetectionJob[];
}): React.JSX.Element {
  if (jobs.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">No jobs in this decision.</p>
    );
  }

  const jobRows = withStableKeys(jobs, jobIdentity);

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[20rem] border-collapse text-left text-xs">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            <th className="px-2 py-1.5 font-semibold">Level</th>
            <th className="px-2 py-1.5 font-semibold">Pay type</th>
            <th className="px-2 py-1.5 font-semibold">Deleted</th>
          </tr>
        </thead>
        <tbody>
          {jobRows.map((row) => (
            <JobAndOperationsRows
              key={row.key}
              job={row.item}
              jobIndex={row.ordinal}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JobAndOperationsRows({
  job,
  jobIndex,
}: {
  readonly job: OpportunityDetectionJob;
  readonly jobIndex: number;
}): React.JSX.Element {
  const operationRows = withStableKeys(job.operations, operationIdentity);

  return (
    <>
      <tr className="border-t border-border">
        <td className="px-2 py-1.5 text-foreground">Job {jobIndex + 1}</td>
        <td className="px-2 py-1.5 text-foreground">
          {formatPayType(job.payType)}
        </td>
        <td className="px-2 py-1.5 text-foreground">
          {job.deleted ? formatAsDeleted() : formatAsNotDeleted()}
        </td>
      </tr>
      {operationRows.map((row) => (
        <tr key={row.key} className="border-t border-border/60">
          <td className="px-2 py-1.5 pl-4 text-muted-foreground">
            Operation {row.ordinal + 1}
          </td>
          <td className="px-2 py-1.5 text-foreground">
            {formatPayType(row.item.payType)}
          </td>
          <td className="px-2 py-1.5 text-foreground">
            {row.item.deleted ? formatAsDeleted() : formatAsNotDeleted()}
          </td>
        </tr>
      ))}
    </>
  );
}

function OpportunityInputsBody({
  inputs,
}: {
  readonly inputs: OpportunityDetectionInputs;
}): React.JSX.Element {
  const accepted =
    inputs.acceptedPayTypes.length > 0
      ? inputs.acceptedPayTypes.join(", ")
      : "None recorded";

  return (
    <div className="space-y-3">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Accepted pay types
        </p>
        <p className="mt-1 text-xs text-foreground">{accepted}</p>
      </div>

      <div>
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Jobs
        </p>
        <p className="mt-1 mb-2 text-xs text-muted-foreground">
          {jobsProvidedSummary(inputs)}
        </p>
        <JobRows jobs={inputs.jobs} />
      </div>
    </div>
  );
}

/**
 * Expandable pay-type inputs for `opportunity.detected`.
 * Empty jobs / jobsProvided false stay visible — operators need the fail-closed signal.
 */
export function OpportunityDetectedDetails({
  event,
}: {
  readonly event: WorkflowEvent;
}): React.JSX.Element | null {
  const [open, setOpen] = useState(false);
  const inputs = event.meta?.inputs;

  if (inputs === undefined) {
    return null;
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((previous) => !previous);
        }}
        className="inline-flex items-center gap-1 text-xs font-semibold text-fuze-teal hover:underline"
      >
        {open ? "Hide decision inputs" : "Show decision inputs"}
        {open ? (
          <ChevronUp className="size-3.5" aria-hidden />
        ) : (
          <ChevronDown className="size-3.5" aria-hidden />
        )}
      </button>
      {open ? (
        <div className="mt-2 rounded-lg border border-border bg-muted/30 p-3">
          <OpportunityInputsBody inputs={inputs} />
        </div>
      ) : null}
    </div>
  );
}
