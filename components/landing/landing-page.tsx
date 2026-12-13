"use client";

import { ArrowRight, Check, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { MotivosLogo } from "@/components/motivos-logo";
import { cn } from "@/lib/utils";

const money = (n: number, cents = false): string =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;

const STAGES = [
  {
    n: 1,
    name: "Free screen",
    when: "RO arrives",
    cost: "$0",
    items: ["Pay type, opt-out, Do-Not-Contact, model year, recent purchase", "Text-marketing preference from the DMS", "VIN decode and open recalls (NHTSA, public)", "Odometer consistency across the store's own service visits"],
    out: "Blocks ineligible ROs before any spend",
  },
  {
    n: 2,
    name: "Preliminary estimate",
    when: "Before the first text",
    cost: "$0 per VIN",
    items: ["Local listing comps, minus a retail-to-trade spread", "The store's own appraisals and purchases of the same model", "Estimated payoff when the store financed the car", "Reconditioning from declined repairs on the RO"],
    out: "Ranks who to text first. Never quoted as an offer",
  },
  {
    n: 3,
    name: "Qualified pull",
    when: "Customer replies yes",
    cost: "KBB + Experian",
    items: ["KBB value range: the number that gets texted", "Experian branded-title and odometer checks", "Flagged title → manager review, no value sent", "Preliminary vs KBB error tracked on every pull"],
    out: "Paid data only for people who asked for a number",
  },
  {
    n: 4,
    name: "Deal-ready",
    when: "Customer books a visit",
    cost: "Payoff quote",
    items: ["Customer-authorized loan or lease payoff", "Reconditioning estimate and store appraisal", "Equity = value − payoff − reconditioning", "Lead and equity written back to the DMS for sales"],
    out: "Sales gets a deal, not just a phone number",
  },
] as const;

const FEEDS = [
  ["KBB", "Decodes the VIN and returns a value range (Fair to Good)", "The number the customer gets by text. No value, no text", "Stage 3"],
  ["Experian", "Two checks per VIN: branded title and odometer problem", "Hard stop. A flagged car means no value is texted", "Stage 3"],
  ["DMS (Tekion)", "ROs, the customer's text-marketing preference, lead write-back", "Triggers the flow, supports compliance, delivers the lead", "Stage 1 / 4"],
  ["Group data warehouse", "Sale, service and customer history; MotivOS writes KBB and flagged Experian results back", "Eligibility context and the store's own appraisal history", "Stage 1 / 2"],
  ["Twilio", "Texts, replies and opt-outs", "The customer conversation, and the yes that unlocks paid data", "All"],
] as const;

const ADDS = [
  { t: "Loan or lease payoff", s: "Stage 4", d: "Equity is value minus payoff minus reconditioning. Options to vet: dealer payoff-quote services, or customer-authorized lender access by text." },
  { t: "Reconditioning, appraisal and purchase price", s: "Stage 2 → 4", d: "Turns a KBB range into what the car is worth to this group, and lets you compare offered, appraised and paid." },
  { t: "More Experian history", s: "Stage 3", d: "Owner count, last lien date, accident count and damage history, pulled only for qualified customers." },
  { t: "More KBB values", s: "Stage 3", d: "Auction, lending and private-party values help rank which qualified cars are most worth pursuing." },
  { t: "Inventory and deal outcomes", s: "Stage 2 / ledger", d: "Stock levels target cars the store needs. Linking deals back to leads proves what MotivOS earned." },
  { t: "Marketing consent", s: "Gate", d: "Needed before mining the full customer file rather than only service visitors. Reportedly held in the marketing platform, not the DMS." },
] as const;

const SAMPLE_VINS = [
  { vin: "5FNRL6H75KB012345", label: "2019 Odyssey" },
  { vin: "1FTEW1EP6JFA12345", label: "2018 F-150" },
  { vin: "4S4BSANC6K3212345", label: "2019 Outback" },
];

interface VinResult {
  year: string;
  make: string;
  model: string;
  trim: string;
  body: string;
  engine: string;
  recalls: number | null;
  error: string | null;
  estLow: number;
  estHigh: number;
  mileage: number;
}

const MAKE_BASE: Record<string, number> = { HONDA: 31_000, HYUNDAI: 28_000, FORD: 38_000, SUBARU: 31_000, TOYOTA: 33_000, JEEP: 37_000, CHEVROLET: 36_000 };

function NumberField({
  label,
  value,
  onChange,
  step = 1,
  suffix,
  testId,
}: {
  readonly label: string;
  readonly value: number;
  readonly onChange: (n: number) => void;
  readonly step?: number;
  readonly suffix?: string;
  readonly testId: string;
}): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          step={step}
          value={value}
          data-testid={testId}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className="h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-slate-900 outline-none focus:border-teal-500"
        />
        {suffix && <span className="text-xs text-slate-500">{suffix}</span>}
      </span>
    </label>
  );
}

function Calculator(): React.JSX.Element {
  const [ros, setRos] = useState(2000);
  const [pass, setPass] = useState(55);
  const [yes, setYes] = useState(8);
  const [book, setBook] = useState(30);
  const [kbb, setKbb] = useState(1);
  const [exp, setExp] = useState(2);
  const [pay, setPay] = useState(3);

  const m = useMemo(() => {
    const eligible = ros * (pass / 100);
    const qualified = eligible * (yes / 100);
    const deals = qualified * (book / 100);
    const current = ros * exp + eligible * kbb;
    const staged = qualified * (kbb + exp) + deals * pay;
    return { eligible, qualified, deals, current, staged, saved: current - staged };
  }, [ros, pass, yes, book, kbb, exp, pay]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumberField label="ROs per month" value={ros} onChange={setRos} step={100} testId="calc-ros" />
        <NumberField label="Pass free checks" value={pass} onChange={setPass} suffix="%" testId="calc-pass" />
        <NumberField label="Reply yes" value={yes} onChange={setYes} suffix="%" testId="calc-yes" />
        <NumberField label="Book a visit" value={book} onChange={setBook} suffix="%" testId="calc-book" />
        <NumberField label="KBB per VIN" value={kbb} onChange={setKbb} step={0.25} suffix="$" testId="calc-kbb" />
        <NumberField label="Experian per VIN" value={exp} onChange={setExp} step={0.25} suffix="$" testId="calc-exp" />
        <NumberField label="Payoff per quote" value={pay} onChange={setPay} step={0.25} suffix="$" testId="calc-pay" />
        <p className="col-span-2 self-end text-xs leading-snug text-slate-500 sm:col-span-2">
          Rates are placeholders, not vendor prices. The demo data showed 45% of ROs passing free checks.
        </p>
      </div>
      <div className="rounded-xl bg-[#0f172a] p-5 font-mono text-[13px] leading-6 text-slate-200" data-testid="calc-output">
        <div className="text-slate-400">Pull at arrival (today)</div>
        <div>
          {ros.toLocaleString()} × Experian {money(exp, true)} + {Math.round(m.eligible).toLocaleString()} × KBB {money(kbb, true)}
        </div>
        <div className="text-right text-white">= {money(m.current)}/mo</div>
        <div className="mt-3 text-slate-400">Staged</div>
        <div>
          {Math.round(m.qualified).toLocaleString()} qualified × ({money(kbb, true)} + {money(exp, true)}) +{" "}
          {Math.round(m.deals).toLocaleString()} payoffs × {money(pay, true)}
        </div>
        <div className="text-right text-white">= {money(m.staged)}/mo</div>
        <div className="mt-4 flex items-baseline justify-between border-t border-slate-700 pt-3">
          <span className="text-slate-400">{m.saved >= 0 ? "Saved" : "Added"}</span>
          <span className="text-2xl font-bold text-teal-300">
            {money(Math.abs(m.saved))}/mo · {m.current ? Math.round((m.saved / m.current) * 100) : 0}%
          </span>
        </div>
        <div className="mt-2 text-xs text-slate-400">
          Plus {Math.round(m.deals).toLocaleString()} deal-ready leads a month arrive with payoff and equity already computed.
        </div>
      </div>
    </div>
  );
}

function VinCheck(): React.JSX.Element {
  const [vin, setVin] = useState(SAMPLE_VINS[0].vin);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<VinResult | null>(null);
  const [steps, setSteps] = useState<string[]>([]);

  async function run(v: string): Promise<void> {
    const clean = v.trim().toUpperCase();
    setBusy(true);
    setRes(null);
    setSteps(["Decoding VIN with NHTSA vPIC…"]);
    try {
      const d = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(clean)}?format=json`).then((r) => r.json());
      const r = d.Results?.[0] ?? {};
      const error = r.ErrorCode && r.ErrorCode !== "0" ? String(r.ErrorText ?? "").split(";")[0] : null;
      setSteps((s) => [...s, `Decoded: ${r.ModelYear} ${r.Make} ${r.Model}`, "Checking open recalls with NHTSA…"]);
      let recalls: number | null = null;
      if (r.Make && r.Model && r.ModelYear) {
        try {
          const rc = await fetch(
            `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(r.Make)}&model=${encodeURIComponent(r.Model)}&modelYear=${r.ModelYear}`,
          ).then((x) => x.json());
          recalls = typeof rc.Count === "number" ? rc.Count : null;
        } catch {
          recalls = null;
        }
      }
      const year = Number(r.ModelYear) || 2018;
      const age = Math.max(1, 2026 - year);
      const mileage = age * 12_000;
      const base = MAKE_BASE[String(r.Make).toUpperCase()] ?? 32_000;
      const mid = Math.round((base * Math.pow(0.91, age)) / 50) * 50;
      setSteps((s) => [...s, recalls === null ? "Recall lookup unavailable" : `${recalls} recall campaigns for this model year`, "Preliminary estimate computed — paid pulls stay locked"]);
      setRes({
        year: r.ModelYear,
        make: r.Make,
        model: r.Model,
        trim: r.Trim,
        body: r.BodyClass,
        engine: [r.DisplacementL && `${Number(r.DisplacementL).toFixed(1)}L`, r.EngineCylinders && `${r.EngineCylinders} cyl`, r.FuelTypePrimary].filter(Boolean).join(" · "),
        recalls,
        error,
        estLow: Math.round((mid * 0.9) / 50) * 50,
        estHigh: Math.round((mid * 1.1) / 50) * 50,
        mileage,
      });
    } catch {
      setSteps((s) => [...s, "NHTSA did not respond. Try again in a moment."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(vin).catch(() => undefined);
          }}
        >
          <input
            value={vin}
            onChange={(e) => setVin(e.target.value)}
            maxLength={17}
            aria-label="VIN"
            data-testid="input-vin"
            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm uppercase tracking-wider text-slate-900 outline-none focus:border-teal-500"
          />
          <button
            type="submit"
            disabled={busy || vin.trim().length !== 17}
            data-testid="button-vin-check"
            className="h-10 shrink-0 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Run free stage"}
          </button>
        </form>
        <div className="mt-2 flex flex-wrap gap-2">
          {SAMPLE_VINS.map((s) => (
            <button
              key={s.vin}
              type="button"
              onClick={() => {
                setVin(s.vin);
                run(s.vin).catch(() => undefined);
              }}
              className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 hover:border-teal-500 hover:text-teal-700"
            >
              {s.label}
            </button>
          ))}
        </div>
        <ol className="mt-4 flex flex-col gap-1.5 font-mono text-xs text-slate-600" aria-live="polite">
          {steps.map((s, i) => (
            <li key={`${i}-${s}`} className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-teal-600" />
              {s}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-slate-500">
          Live calls to NHTSA&apos;s free public APIs from your browser. Sample VINs are structurally valid examples, not
          customer vehicles.
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid="vin-result">
        {res ? (
          <>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Stage 1–2 result · $0 spent</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {res.year} {res.make} {res.model} {res.trim}
            </div>
            <div className="text-sm text-slate-600">{[res.body, res.engine].filter(Boolean).join(" · ")}</div>
            {res.error && <div className="mt-1 text-xs text-amber-700">NHTSA note: {res.error}</div>}
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <dt className="text-slate-500">Open recall campaigns</dt>
              <dd className="text-right font-semibold tabular-nums text-slate-900">{res.recalls ?? "—"}</dd>
              <dt className="text-slate-500">Assumed mileage</dt>
              <dd className="text-right tabular-nums text-slate-900">{res.mileage.toLocaleString()}</dd>
              <dt className="text-slate-500">Preliminary range (model only)</dt>
              <dd className="text-right font-semibold tabular-nums text-slate-900">
                {money(res.estLow)} – {money(res.estHigh)}
              </dd>
            </dl>
            <div className="mt-3 flex flex-col gap-1.5 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <Lock className="size-3.5" /> KBB value: locked until the customer says yes
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="size-3.5" /> Experian title and odometer: locked until the customer says yes
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="size-3.5" /> Payoff: locked until the customer books a visit
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              The range here is a simple depreciation model for illustration. In the workspace, listing comps and store
              history are blended in.
            </p>
          </>
        ) : (
          <div className="flex h-full min-h-40 items-center justify-center text-sm text-slate-500">
            {busy ? "Running the free stage…" : "Pick a sample or paste a 17-character VIN."}
          </div>
        )}
      </div>
    </div>
  );
}

export function LandingPage(): React.JSX.Element {
  return (
    <div className="min-h-full bg-slate-50 text-slate-900">
      <header className="relative overflow-hidden bg-[#0f172a] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:38px_38px]"
        />
        <div className="relative mx-auto max-w-6xl px-5 py-6 sm:px-8">
          <nav className="flex items-center justify-between gap-4">
            <MotivosLogo size="sm" />
            <div className="flex items-center gap-2">
              <Link href="/sign-in" className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:text-white">
                Sign in
              </Link>
              <Link
                href="/dashboard"
                data-testid="link-enter-demo-nav"
                className="rounded-lg bg-teal-500 px-3 py-2 text-sm font-semibold text-[#0B1220] hover:bg-teal-400"
              >
                Open demo workspace
              </Link>
            </div>
          </nav>
          <div className="max-w-3xl py-14 sm:py-20">
            <div className="font-mono text-xs uppercase tracking-[0.2em] text-teal-300">Service-to-sales · staged data</div>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Spend on vehicle data only when a customer says yes.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-300">
              MotivOS screens every repair order with free data, ranks it with a preliminary estimate, and waits for an
              interested reply before it pays for KBB and Experian. Payoff and equity come last, once the customer books a
              visit.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                data-testid="link-enter-demo"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-5 py-3 text-sm font-semibold text-[#0B1220] hover:bg-teal-400"
              >
                Open demo workspace <ArrowRight className="size-4" />
              </Link>
              <a href="#calculator" className="rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-white hover:border-slate-400">
                Run the numbers
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-5 py-14 sm:px-8">
        <section>
          <h2 className="text-2xl font-bold tracking-tight">Four stages, cheapest first</h2>
          <p className="mt-2 max-w-3xl text-slate-600">
            Today KBB and Experian run on every repair order at arrival, before anyone knows whether the customer cares.
            Staging moves the paid calls behind the customer&apos;s yes.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {STAGES.map((s) => (
              <div key={s.n} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4" data-testid={`stage-${s.n}`}>
                <div className="flex items-center justify-between">
                  <span className="flex size-7 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">{s.n}</span>
                  <span className={cn("rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold", s.n <= 2 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")}>
                    {s.cost}
                  </span>
                </div>
                <div className="mt-3 font-semibold">{s.name}</div>
                <div className="text-xs text-slate-500">{s.when}</div>
                <ul className="mt-3 flex flex-1 flex-col gap-1.5 text-sm text-slate-700">
                  {s.items.map((i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-2 size-1 shrink-0 rounded-full bg-slate-400" />
                      {i}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 border-t border-slate-100 pt-2 text-xs font-medium text-teal-700">{s.out}</div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight">Try the free stage on a VIN</h2>
          <p className="mt-2 max-w-3xl text-slate-600">
            This is what MotivOS learns before it spends anything: the decoded vehicle, recall exposure and a rough range.
          </p>
          <div className="mt-6">
            <VinCheck />
          </div>
        </section>

        <section id="calculator" className="scroll-mt-6">
          <h2 className="text-2xl font-bold tracking-tight">What staging saves</h2>
          <p className="mt-2 max-w-3xl text-slate-600">
            Change any input. The math is shown in full so you can check it against your contracts and reply rates.
          </p>
          <div className="mt-6">
            <Calculator />
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight">The feeds today</h2>
          <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Feed</th>
                  <th className="px-4 py-3">What it gives MotivOS</th>
                  <th className="px-4 py-3">Why it matters</th>
                  <th className="px-4 py-3">Staged at</th>
                </tr>
              </thead>
              <tbody>
                {FEEDS.map(([f, g, w, st]) => (
                  <tr key={f} className="border-t border-slate-100 align-top">
                    <td className="px-4 py-3 font-semibold">{f}</td>
                    <td className="px-4 py-3 text-slate-700">{g}</td>
                    <td className="px-4 py-3 text-slate-700">{w}</td>
                    <td className="px-4 py-3 font-mono text-xs text-teal-700">{st}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">Inventory and appraisal data in the warehouse were still open items as of October.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight">What would add the most</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {ADDS.map((a) => (
              <div key={a.t} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold">{a.t}</div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">{a.s}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{a.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-[#0f172a] px-6 py-10 text-white sm:px-10">
          <h2 className="text-2xl font-bold tracking-tight">See it on live repair orders</h2>
          <p className="mt-2 max-w-2xl text-slate-300">
            Open any conversation in the audit log to see its four stages and every calculation. Type a customer reply to
            watch the paid pull happen. Configuration → Data staging sets the rates and sources.
          </p>
          <Link
            href="/dashboard/audit-log"
            data-testid="link-enter-demo-audit"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-teal-500 px-5 py-3 text-sm font-semibold text-[#0B1220] hover:bg-teal-400"
          >
            Open the audit log <ArrowRight className="size-4" />
          </Link>
          <p className="mt-6 text-xs text-slate-400">Demo build · synthetic data · store names are generic · no dealer systems connected.</p>
        </section>
      </main>
    </div>
  );
}
