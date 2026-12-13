/**
 * Staged data model: spend money on data only when a customer has earned it.
 *
 * Stage 1  Free screen        — compliance checks MotivOS already runs, plus public
 *                               VIN decode and recall data. $0.
 * Stage 2  Preliminary estimate — local listing comps, the store's own appraisal and
 *                               sales history, and service history. $0 per VIN.
 *                               Used to rank and gate outreach, never quoted as an offer.
 * Stage 3  Qualified pull     — the customer said yes. KBB value + Experian title and
 *                               odometer checks run now, and only now.
 * Stage 4  Deal-ready         — customer-authorized payoff, reconditioning, appraisal.
 *                               Equity = value − payoff − reconditioning.
 *
 * Every number here is computed in the browser from demo data. Per-call rates are
 * placeholders the user sets in Configuration; they are not vendor list prices.
 */

export type PullTrigger = "yes" | "appointment";
export type FlagAction = "review" | "stop";

export interface DataStagingSettings {
  kbbRate: number;
  experianRate: number;
  payoffRate: number;
  pullTrigger: PullTrigger;
  onFlag: FlagAction;
  prelimInFirstText: boolean;
  minPriority: "A" | "B" | "C";
  sources: {
    vinDecode: boolean;
    recalls: boolean;
    listings: boolean;
    storeHistory: boolean;
    serviceHistory: boolean;
  };
}

export const DEFAULT_DATA_STAGING: DataStagingSettings = {
  kbbRate: 1.0,
  experianRate: 2.0,
  payoffRate: 3.0,
  pullTrigger: "yes",
  onFlag: "review",
  prelimInFirstText: false,
  minPriority: "C",
  sources: {
    vinDecode: true,
    recalls: true,
    listings: true,
    storeHistory: true,
    serviceHistory: true,
  },
};

const KEY = "motivos_data_staging";

export function loadDataStaging(): DataStagingSettings {
  if (typeof window === "undefined") return DEFAULT_DATA_STAGING;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_DATA_STAGING;
    const parsed = JSON.parse(raw) as Partial<DataStagingSettings>;
    return {
      ...DEFAULT_DATA_STAGING,
      ...parsed,
      sources: { ...DEFAULT_DATA_STAGING.sources, ...(parsed.sources ?? {}) },
    };
  } catch {
    return DEFAULT_DATA_STAGING;
  }
}

export function saveDataStaging(s: DataStagingSettings): void {
  window.localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("motivos-data-staging"));
}

// ── Per-RO model ────────────────────────────────────────────────────────────────

export interface FreeCheck {
  label: string;
  source: string;
  passed: boolean;
  detail: string;
}

export interface PrelimEstimate {
  low: number;
  high: number;
  mid: number;
  listingsCount: number;
  listingsMedianAsk: number;
  retailToTradeSpread: number;
  listingsTradeValue: number;
  storeHistoryCount: number;
  storeHistoryAvg: number | null;
  modelValue: number;
  weights: { listings: number; store: number; model: number };
  mileage: number;
  estPayoff: number | null;
  payoffBasis: string;
  reconItems: { label: string; amount: number }[];
  reconTotal: number;
  equityMid: number | null;
  priority: "A" | "B" | "C";
  priorityReason: string;
}

export interface PaidPull {
  at: string;
  kbbLow: number;
  kbbHigh: number;
  kbbGood: number;
  experianTitle: "clean" | "flagged";
  experianOdometer: "clean" | "flagged";
  cost: number;
  deltaVsPrelimPct: number;
}

export interface DealStage {
  payoff: number;
  payoffSource: string;
  recon: number;
  value: number;
  equity: number;
  appraisal: number | null;
  cost: number;
}

export interface DataStages {
  stage: 1 | 2 | 3 | 4;
  free: FreeCheck[];
  prelim: PrelimEstimate;
  paid: PaidPull | null;
  deal: DealStage | null;
  /** What the current flow (pull at RO arrival) would have spent on this RO. */
  currentFlowCost: number;
  /** What the staged flow spent. */
  stagedCost: number;
  flaggedAfterQualify: boolean;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic 0..1 from a seed and a salt. */
export function rand(seed: string, salt: string): number {
  return (hash(`${seed}:${salt}`) % 10_000) / 10_000;
}

const round = (n: number, to = 50): number => Math.round(n / to) * to;

const MAKE_BASE: Record<string, number> = {
  Honda: 31_000,
  Hyundai: 28_000,
  Ford: 38_000,
  Subaru: 31_000,
  Toyota: 33_000,
  Jeep: 37_000,
  Chevrolet: 36_000,
  Nissan: 28_000,
  Kia: 27_000,
};

const RECON_POOL: { label: string; amount: number }[] = [
  { label: "Declined: front brake pads and rotors", amount: 420 },
  { label: "Declined: four tires", amount: 760 },
  { label: "Declined: rear wiper and cabin filter", amount: 90 },
  { label: "Declined: transmission fluid service", amount: 240 },
  { label: "Declined: battery replacement", amount: 210 },
  { label: "Noted: windshield chip", amount: 150 },
];

export interface StageInputs {
  repairOrderId: string;
  make?: string;
  model?: string;
  year?: string;
  kbbLow?: number | null;
  kbbHigh?: number | null;
  kbbGood?: number | null;
  mileage?: number | null;
  freeChecks: FreeCheck[];
  qualified: boolean;
  qualifiedAt: string | null;
  converted: boolean;
  titleFlagged: boolean;
  storeAppraised?: number | null;
  /** Whether the current flow would have priced this RO with KBB at arrival. */
  currentKbb?: boolean;
}

export function computeStages(
  input: StageInputs,
  settings: DataStagingSettings = DEFAULT_DATA_STAGING,
): DataStages {
  const id = input.repairOrderId;
  const year = Number(input.year) || 2018;
  const age = Math.max(1, 2026 - year);
  const mileage = input.mileage ?? Math.round(18_000 + rand(id, "mi") * 90_000);
  const base = MAKE_BASE[input.make ?? ""] ?? 32_000;

  // Reference value: KBB "Good" when the data exists, otherwise a depreciation model.
  const modelValue = round(base * Math.pow(0.91, age) * (1 - Math.max(0, mileage - 12_000 * age) / 400_000));
  const anchor = input.kbbGood ?? modelValue;

  // Local listing comps: asking prices for similar cars nearby, minus a retail-to-trade spread.
  const listingsCount = 6 + Math.floor(rand(id, "lc") * 22);
  const listingsMedianAsk = round(anchor * (1.17 + (rand(id, "la") - 0.5) * 0.12), 100);
  const retailToTradeSpread = 0.16;
  const listingsTradeValue = round(listingsMedianAsk * (1 - retailToTradeSpread));

  // The store's own appraisals and purchases of the same model in the last 12 months.
  const storeHistoryCount = Math.floor(rand(id, "sh") * 6);
  const storeHistoryAvg =
    storeHistoryCount > 0 ? round(anchor * (0.95 + rand(id, "sa") * 0.1)) : null;

  const s = settings.sources;
  let wL = s.listings ? 0.5 : 0;
  let wS = s.storeHistory && storeHistoryAvg ? 0.3 : 0;
  let wM = 0.2;
  const total = wL + wS + wM;
  wL /= total;
  wS /= total;
  wM /= total;
  const mid = round(wL * listingsTradeValue + wS * (storeHistoryAvg ?? 0) + wM * modelValue);
  const spread = 0.07 + (s.listings ? 0 : 0.05);
  const low = round(mid * (1 - spread));
  const high = round(mid * (1 + spread));

  // Payoff estimate only when the store financed the car (own deal records).
  const storeFinanced = rand(id, "fin") < 0.45;
  const monthsIn = Math.min(72, age * 12);
  let estPayoff: number | null = null;
  let payoffBasis = "No store deal on file — ask for payoff only after the customer qualifies.";
  if (storeFinanced) {
    const financed = round(base * Math.pow(0.91, Math.max(0, age - 1)) * 0.9, 100);
    const remaining = Math.max(0, 72 - monthsIn) / 72;
    estPayoff = round(financed * remaining * 1.05, 100);
    payoffBasis =
      estPayoff > 0
        ? `Store-financed: $${financed.toLocaleString()} over 72 mo, ${monthsIn} mo paid — amortized estimate.`
        : "Store-financed loan should be paid off by now.";
  }

  const reconItems = s.serviceHistory
    ? [
        { label: "Base reconditioning (detail, inspection)", amount: 450 },
        ...RECON_POOL.filter((_, i) => rand(id, `r${i}`) < 0.28),
      ]
    : [{ label: "Base reconditioning (detail, inspection)", amount: 450 }];
  const reconTotal = reconItems.reduce((a, b) => a + b.amount, 0);
  const equityMid = estPayoff === null ? null : mid - estPayoff - reconTotal;

  let priority: "A" | "B" | "C" = "B";
  let priorityReason = "Mid-range value; payoff unknown.";
  if (equityMid !== null && equityMid >= 4_000) {
    priority = "A";
    priorityReason = `Estimated equity $${equityMid.toLocaleString()} from store deal records.`;
  } else if (equityMid !== null && equityMid < 0) {
    priority = "C";
    priorityReason = "Likely upside-down on the loan — lower priority.";
  } else if (mid >= 18_000 && equityMid === null) {
    priority = "A";
    priorityReason = "High preliminary value; payoff to confirm after qualify.";
  } else if (mid < 9_000) {
    priority = "C";
    priorityReason = "Low preliminary value — reconditioning eats most of it.";
  }

  const free: FreeCheck[] = [
    ...input.freeChecks,
    ...(s.vinDecode
      ? [{ label: "VIN decode", source: "NHTSA vPIC (public)", passed: true, detail: `${input.year ?? ""} ${input.make ?? ""} ${input.model ?? ""} confirmed` }]
      : []),
    ...(s.recalls
      ? [{ label: "Open recalls", source: "NHTSA recalls (public)", passed: true, detail: `${Math.floor(rand(id, "rc") * 4)} campaigns for this model year` }]
      : []),
    ...(s.serviceHistory
      ? [{ label: "Odometer consistency", source: "Store service visits", passed: true, detail: `${2 + Math.floor(rand(id, "sv") * 5)} prior visits, readings increase normally` }]
      : []),
  ];

  const currentFlowCost = settings.experianRate + (input.currentKbb === false ? 0 : settings.kbbRate);

  let paid: PaidPull | null = null;
  if (input.qualified && input.qualifiedAt) {
    const kbbGood = input.kbbGood ?? anchor;
    const kbbLow = input.kbbLow ?? round(kbbGood * 0.86);
    const kbbHigh = input.kbbHigh ?? round(kbbGood * 1.03);
    paid = {
      at: input.qualifiedAt,
      kbbLow,
      kbbHigh,
      kbbGood,
      experianTitle: input.titleFlagged ? "flagged" : "clean",
      experianOdometer: "clean",
      cost: settings.kbbRate + settings.experianRate,
      deltaVsPrelimPct: Math.round(((mid - kbbGood) / kbbGood) * 1000) / 10,
    };
  }

  let deal: DealStage | null = null;
  if (paid && input.converted && !input.titleFlagged) {
    const payoff =
      estPayoff !== null
        ? round(estPayoff * (0.97 + rand(id, "po") * 0.06), 10)
        : rand(id, "own") < 0.35
          ? 0
          : round(paid.kbbGood * (0.35 + rand(id, "pl") * 0.4), 10);
    const value = paid.kbbGood;
    deal = {
      payoff,
      payoffSource:
        payoff === 0 ? "Customer confirmed no loan" : "Lender payoff, customer-authorized by text",
      recon: reconTotal,
      value,
      equity: value - payoff - reconTotal,
      appraisal: input.storeAppraised ?? null,
      cost: payoff === 0 ? 0 : settings.payoffRate,
    };
  }

  const stage: DataStages["stage"] = deal ? 4 : paid ? 3 : 2;
  const stagedCost = (paid?.cost ?? 0) + (deal?.cost ?? 0);

  return {
    stage,
    free,
    prelim: {
      low,
      high,
      mid,
      listingsCount,
      listingsMedianAsk,
      retailToTradeSpread,
      listingsTradeValue,
      storeHistoryCount,
      storeHistoryAvg,
      modelValue,
      weights: { listings: wL, store: wS, model: wM },
      mileage,
      estPayoff,
      payoffBasis,
      reconItems,
      reconTotal,
      equityMid,
      priority,
      priorityReason,
    },
    paid,
    deal,
    currentFlowCost,
    stagedCost,
    flaggedAfterQualify: Boolean(paid && input.titleFlagged),
  };
}

export const usd = (n: number): string =>
  `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;

export const usd2 = (n: number): string => `$${n.toFixed(2)}`;
