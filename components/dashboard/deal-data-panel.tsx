"use client";

import { Check, ChevronDown, Lock, X } from "lucide-react";
import { useState } from "react";

import { usd, usd2, type DataStages } from "@/lib/data-stages";
import { cn } from "@/lib/utils";

const STAGES = [
  { n: 1, label: "Free screen" },
  { n: 2, label: "Preliminary" },
  { n: 3, label: "Paid pull" },
  { n: 4, label: "Deal-ready" },
] as const;

function Row({
  label,
  value,
  strong,
}: {
  readonly label: string;
  readonly value: string;
  readonly strong?: boolean;
}): React.JSX.Element {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("tabular-nums text-foreground", strong && "font-semibold")}>{value}</span>
    </div>
  );
}

function StageCard({
  n,
  title,
  cost,
  reached,
  children,
}: {
  readonly n: number;
  readonly title: string;
  readonly cost: string;
  readonly reached: boolean;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2.5",
        reached ? "border-border bg-card" : "border-dashed border-border bg-muted/40",
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-full text-[10px] font-bold",
              reached ? "bg-fuze-teal text-white" : "bg-muted text-muted-foreground",
            )}
          >
            {reached ? n : <Lock className="size-3" />}
          </span>
          {title}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">{cost}</span>
      </div>
      {children}
    </div>
  );
}

export function DealDataPanel({ stages }: { readonly stages: DataStages }): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const { prelim: p, paid, deal } = stages;
  const saved = stages.currentFlowCost - stages.stagedCost;

  return (
    <div className="shrink-0 border-b border-border bg-secondary/60 px-5 py-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 text-left"
        aria-expanded={open}
        data-testid="button-deal-data"
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Deal data · stage {stages.stage} of 4
          </div>
          <div className="mt-0.5 truncate text-sm text-foreground">
            {deal
              ? `Equity ${usd(deal.equity)} · handed to sales`
              : paid
                ? `KBB ${usd(paid.kbbLow)} – ${usd(paid.kbbHigh)} · Experian ${paid.experianTitle}`
                : `Preliminary ${usd(p.low)} – ${usd(p.high)} · priority ${p.priority}`}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-status-green-border bg-status-green-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-deep">
            spent {usd2(stages.stagedCost)}
          </span>
          <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </div>
      </button>

      <div className="mt-2.5 flex gap-1" aria-hidden>
        {STAGES.map((s) => (
          <div key={s.n} className="flex-1">
            <div className={cn("h-1 rounded-full", s.n <= stages.stage ? "bg-fuze-teal" : "bg-border")} />
            <div className="mt-1 text-[10px] text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {open && (
        <div className="mt-3 flex max-h-[42vh] flex-col gap-2 overflow-y-auto pb-1">
          <StageCard n={1} title="Free screen" cost="$0.00" reached>
            <ul className="flex flex-col gap-0.5">
              {stages.free.map((c) => (
                <li key={c.label} className="flex items-start gap-1.5 text-xs">
                  {c.passed ? (
                    <Check className="mt-0.5 size-3 shrink-0 text-status-green" />
                  ) : (
                    <X className="mt-0.5 size-3 shrink-0 text-status-red" />
                  )}
                  <span className="text-foreground">{c.label}</span>
                  <span className="ml-auto text-right text-muted-foreground">{c.source}</span>
                </li>
              ))}
            </ul>
          </StageCard>

          <StageCard n={2} title="Preliminary estimate" cost="$0.00" reached>
            <Row label={`${p.listingsCount} local listings, median ask`} value={usd(p.listingsMedianAsk)} />
            <Row label="− retail-to-trade spread (16%)" value={`= ${usd(p.listingsTradeValue)}`} />
            {p.storeHistoryAvg !== null && (
              <Row label={`Store's ${p.storeHistoryCount} appraisals, same model`} value={usd(p.storeHistoryAvg)} />
            )}
            <Row label={`Depreciation model (${p.mileage.toLocaleString()} mi)`} value={usd(p.modelValue)} />
            <Row
              label={`Blend ${Math.round(p.weights.listings * 100)} / ${Math.round(p.weights.store * 100)} / ${Math.round(p.weights.model * 100)}`}
              value={`${usd(p.low)} – ${usd(p.high)}`}
              strong
            />
            <div className="my-1.5 border-t border-border" />
            <Row label="Est. payoff" value={p.estPayoff === null ? "unknown" : usd(p.estPayoff)} />
            <p className="text-[11px] leading-snug text-muted-foreground">{p.payoffBasis}</p>
            <Row label="Est. reconditioning" value={usd(p.reconTotal)} />
            {p.reconItems.map((r) => (
              <p key={r.label} className="pl-2 text-[11px] text-muted-foreground">
                {r.label} · {usd(r.amount)}
              </p>
            ))}
            {p.equityMid !== null && (
              <Row
                label={`Est. equity ${usd(p.mid)} − ${usd(p.estPayoff ?? 0)} − ${usd(p.reconTotal)}`}
                value={usd(p.equityMid)}
                strong
              />
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Priority {p.priority}: {p.priorityReason} Used to rank outreach, never quoted as an offer.
            </p>
          </StageCard>

          <StageCard
            n={3}
            title="Qualified pull · KBB + Experian"
            cost={paid ? usd2(paid.cost) : "$0.00"}
            reached={Boolean(paid)}
          >
            {paid ? (
              <>
                <Row label="KBB range texted" value={`${usd(paid.kbbLow)} – ${usd(paid.kbbHigh)}`} strong />
                <Row label="KBB Good" value={usd(paid.kbbGood)} />
                <Row
                  label="Preliminary vs KBB"
                  value={`${paid.deltaVsPrelimPct > 0 ? "+" : ""}${paid.deltaVsPrelimPct}%`}
                />
                <Row label="Experian title" value={paid.experianTitle} />
                <Row label="Experian odometer" value={paid.experianOdometer} />
                {stages.flaggedAfterQualify && (
                  <p className="mt-1 text-[11px] text-status-red-label">
                    Flagged after the yes. No value was texted; routed to the used-car manager.
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Waiting for the customer to say yes. Nothing spent on paid data.
              </p>
            )}
          </StageCard>

          <StageCard n={4} title="Deal-ready · payoff and equity" cost={deal ? usd2(deal.cost) : "$0.00"} reached={Boolean(deal)}>
            {deal ? (
              <>
                <Row label="KBB Good" value={usd(deal.value)} />
                <Row label={`− payoff (${deal.payoffSource.toLowerCase()})`} value={usd(deal.payoff)} />
                <Row label="− reconditioning" value={usd(deal.recon)} />
                <Row label="= Equity" value={usd(deal.equity)} strong />
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Unlocks when the customer books a visit: customer-authorized payoff, then equity.
              </p>
            )}
          </StageCard>

          <p className="text-[11px] text-muted-foreground">
            Pulling everything at arrival would have cost {usd2(stages.currentFlowCost)} on this RO; the staged flow spent{" "}
            {usd2(stages.stagedCost)} ({saved >= 0 ? `${usd2(saved)} saved` : `${usd2(-saved)} more, for payoff`}). Rates are
            placeholders set in Configuration.
          </p>
        </div>
      )}
    </div>
  );
}
