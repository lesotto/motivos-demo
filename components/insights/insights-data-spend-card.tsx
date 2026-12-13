"use client";

import { useEffect, useState } from "react";

import { getStagingSummary, type StagingSummary } from "@/demo/mock-api";
import { usd, usd2 } from "@/lib/data-stages";

function Bar({ label, value, max, tone }: { readonly label: string; readonly value: number; readonly max: number; readonly tone: string }): React.JSX.Element {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono tabular-nums text-foreground">{value}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted">
        <div className={`h-2 rounded-full ${tone}`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

export function InsightsDataSpendCard(): React.JSX.Element | null {
  const [sum, setSum] = useState<StagingSummary | null>(null);

  useEffect(() => {
    const load = (): void => {
      getStagingSummary().then(setSum).catch(() => undefined);
    };
    load();
    window.addEventListener("motivos-data-staging", load);
    return () => window.removeEventListener("motivos-data-staging", load);
  }, []);

  if (!sum) return null;
  const saved = sum.currentCost - sum.stagedCost;
  const pct = sum.currentCost ? Math.round((saved / sum.currentCost) * 100) : 0;

  return (
    <section className="rounded-xl border border-border bg-card p-5" data-testid="card-data-spend">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Data spend · staged vs pull-at-arrival
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Same {sum.ros} repair orders, all rooftops. Paid data only after an interested reply.
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold tabular-nums text-teal-deep">{usd2(saved)} saved</div>
          <div className="text-xs text-muted-foreground">{pct}% less paid data spend</div>
        </div>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div className="flex flex-col gap-2.5">
          <Bar label="Repair orders received" value={sum.ros} max={sum.ros} tone="bg-slate-400" />
          <Bar label="Stopped by free checks ($0)" value={sum.screenedOut} max={sum.ros} tone="bg-slate-300" />
          <Bar label="Texted (preliminary estimate only)" value={sum.texted} max={sum.ros} tone="bg-fuze-teal/60" />
          <Bar label="Qualified → KBB + Experian pulled" value={sum.qualified} max={sum.ros} tone="bg-fuze-teal" />
          <Bar label="Deal-ready → payoff + equity" value={sum.dealReady} max={sum.ros} tone="bg-teal-deep" />
        </div>
        <div className="rounded-lg bg-secondary/70 p-3 font-mono text-xs leading-6 text-foreground">
          <div className="text-muted-foreground">Pull at arrival</div>
          <div>
            {sum.ros} Experian × {usd2(sum.rates.experian)} + {sum.currentCalls - sum.ros} KBB × {usd2(sum.rates.kbb)} ={" "}
            <span className="font-semibold">{usd2(sum.currentCost)}</span>
          </div>
          <div className="mt-2 text-muted-foreground">Staged</div>
          <div>
            {sum.qualified} × ({usd2(sum.rates.kbb)} + {usd2(sum.rates.experian)}) + payoff quotes ={" "}
            <span className="font-semibold">{usd2(sum.stagedCost)}</span>
          </div>
          <div className="mt-2 text-muted-foreground">Quality</div>
          <div>Preliminary vs KBB, avg error: ±{sum.avgPrelimErrorPct}%</div>
          <div>Title flags caught after the yes: {sum.flagged}</div>
          <div>Equity handed to sales: {usd(sum.equityToSales)}</div>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Demo reply rates are far higher than a live store will see; savings grow as reply rates fall. Rates are placeholders
        set in Configuration → Data staging.
      </p>
    </section>
  );
}
