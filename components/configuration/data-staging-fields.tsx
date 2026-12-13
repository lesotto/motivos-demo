"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { restageAll } from "@/demo/mock-api";
import {
  DEFAULT_DATA_STAGING,
  loadDataStaging,
  saveDataStaging,
  type DataStagingSettings,
} from "@/lib/data-stages";

const SOURCES: { key: keyof DataStagingSettings["sources"]; label: string; hint: string }[] = [
  { key: "vinDecode", label: "VIN decode", hint: "NHTSA vPIC, public and free" },
  { key: "recalls", label: "Open recalls", hint: "NHTSA recalls, public and free" },
  { key: "listings", label: "Local listing comps", hint: "Asking prices for similar cars nearby" },
  { key: "storeHistory", label: "Store appraisal history", hint: "Your own appraisals and purchases" },
  { key: "serviceHistory", label: "Service history", hint: "Odometer readings, declined repairs" },
];

const RATES: { key: "kbbRate" | "experianRate" | "payoffRate"; label: string; hint: string }[] = [
  { key: "kbbRate", label: "KBB, per VIN", hint: "Value range" },
  { key: "experianRate", label: "Experian, per VIN", hint: "Title + odometer checks" },
  { key: "payoffRate", label: "Payoff, per quote", hint: "Customer-authorized" },
];

export function DataStagingFields(): React.JSX.Element {
  const [cfg, setCfg] = useState<DataStagingSettings>(DEFAULT_DATA_STAGING);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setCfg(loadDataStaging());
  }, []);

  const update = (next: DataStagingSettings): void => {
    setCfg(next);
    setDirty(true);
  };

  async function save(): Promise<void> {
    saveDataStaging(cfg);
    await restageAll();
    setDirty(false);
    toast.success("Data staging saved. Every RO was recalculated.");
  }

  return (
    <div className="flex flex-col gap-5 px-5 py-4">
      <div className="grid gap-2 sm:grid-cols-4">
        {[
          ["1 · Free screen", "Compliance checks, VIN decode, recalls", "$0"],
          ["2 · Preliminary", "Listings, store history, service history", "$0"],
          ["3 · Paid pull", "KBB + Experian after the customer says yes", "per VIN"],
          ["4 · Deal-ready", "Payoff, reconditioning, equity", "per quote"],
        ].map(([t, d, c]) => (
          <div key={t} className="rounded-lg border border-border bg-secondary/60 px-3 py-2">
            <div className="text-xs font-semibold text-foreground">{t}</div>
            <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{d}</div>
            <div className="mt-1 font-mono text-[11px] text-teal-deep">{c}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 text-sm font-semibold text-foreground">Per-call rates</div>
        <div className="grid gap-3 sm:grid-cols-3">
          {RATES.map((r) => (
            <label key={r.key} className="flex flex-col gap-1">
              <span className="text-sm text-foreground">{r.label}</span>
              <div className="flex items-center gap-1.5">
                <span className="text-sm text-muted-foreground">$</span>
                <Input
                  type="number"
                  min={0}
                  step={0.25}
                  value={cfg[r.key]}
                  data-testid={`input-${r.key}`}
                  onChange={(e) => update({ ...cfg, [r.key]: Math.max(0, Number(e.target.value) || 0) })}
                  className="h-9 bg-background"
                />
              </div>
              <span className="text-xs text-muted-foreground">{r.hint}</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Placeholders, not vendor prices. Enter your contracted rates to see real savings.
        </p>
      </div>

      <div>
        <div className="mb-2 text-sm font-semibold text-foreground">Preliminary sources</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {SOURCES.map((src) => (
            <div key={src.key} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
              <div>
                <div className="text-sm text-foreground">{src.label}</div>
                <div className="text-xs text-muted-foreground">{src.hint}</div>
              </div>
              <Switch
                checked={cfg.sources[src.key]}
                aria-label={src.label}
                onCheckedChange={(v: boolean) => update({ ...cfg, sources: { ...cfg.sources, [src.key]: v } })}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-status-amber-border bg-status-amber-bg px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
        <span className="font-semibold">Gate: paid pulls run only after an interested reply.</span> The first text never quotes
        a number. A branded title can now reach the first text; Experian catches it before any value is sent and the RO goes
        to the used-car manager.
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!dirty}
          onClick={() => {
            save().catch(() => undefined);
          }}
          data-testid="button-save-data-staging"
          className="h-9 rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Save data staging
        </button>
      </div>
    </div>
  );
}
