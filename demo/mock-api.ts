/**
 * In-browser stand-in for the MotivOS API.
 *
 * Read data comes from /demo/fixtures.json: responses captured from the real API
 * running locally against a throwaway database, seeded with its own demo scenarios
 * and simulated customer replies. Store names, staff and RO numbers are generic.
 * Writes (config, safeguards, reviews, users, demo replies) live in memory for the
 * browser session only. Nothing leaves the browser.
 */
import type {
  ConversationTurn,
  RepairOrderListResponse,
  WorkflowEvent,
  WorkflowPhaseType,
  WorkflowRun,
} from "@/types/workflow";
import {
  computeStages,
  loadDataStaging,
  usd,
  usd2,
  type FreeCheck,
} from "@/lib/data-stages";

type Json = Record<string, unknown>;

interface Fixtures {
  capturedAt: string;
  stats: Record<string, Json>;
  insights: Record<string, Record<string, Json>>;
  safeguards: Record<string, Json>;
  config: Record<string, Json>;
  operator: Record<string, Json>;
  reviews: Record<string, { true: Json[]; false: Json[] }>;
  ros: Record<string, WorkflowRun[]>;
}

interface DemoUser {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  role: string;
  rooftop: string | null;
  lastLoginAt: string | null;
  status: string;
}

interface DemoState {
  fx: Fixtures;
  reviews: Record<string, Json[]>;
  users: DemoUser[];
  seq: number;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function rebase<T>(value: T, offsetMs: number, offsetDays: number): T {
  if (typeof value === "string") {
    if (ISO_RE.test(value)) {
      return new Date(Date.parse(value) + offsetMs).toISOString() as T;
    }
    if (DAY_RE.test(value) && offsetDays !== 0) {
      const d = new Date(`${value}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + offsetDays);
      return d.toISOString().slice(0, 10) as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((v) => rebase(v, offsetMs, offsetDays)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = rebase(v, offsetMs, offsetDays);
    return out as T;
  }
  return value;
}

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}

function seedUsers(): DemoUser[] {
  const u = (
    id: string,
    first: string,
    last: string,
    role: string,
    rooftop: string | null,
    status: string,
    lastLoginH: number | null,
  ): DemoUser => ({
    id,
    firstName: first,
    lastName: last,
    username: `${first}.${last}`.toLowerCase(),
    email: `${first}.${last}@summitauto.example`.toLowerCase(),
    role,
    rooftop,
    status,
    lastLoginAt: lastLoginH === null ? null : hoursAgo(lastLoginH),
  });
  return [
    u("user_demo_admin", "Jordan", "Avery", "client-admin", null, "active", 0.1),
    u("user_demo_admin2", "Ellen", "Cho", "client-admin", null, "active", 20),
    u("user_demo_operator", "Priya", "Shah", "operator", "SUMMIT_HONDA", "active", 1.5),
    u("user_demo_op2", "Tom", "Becker", "operator", "SUMMIT_HYUNDAI", "active", 4),
    u("user_demo_op3", "Dana", "Ruiz", "operator", "RED_ROCK_FORD", "active", 9),
    u("user_demo_op4", "Sam", "Ortiz", "operator", "CANYON_SUBARU", "pending", null),
    u("user_demo_viewer", "Marcus", "Lee", "viewer", "SUMMIT_HONDA", "active", 30),
    u("user_demo_v2", "Jordan", "Park", "viewer", "RED_ROCK_FORD", "inactive", 400),
  ];
}

let statePromise: Promise<DemoState> | null = null;

function loadState(): Promise<DemoState> {
  if (!statePromise) {
    statePromise = fetch("/demo/fixtures.json")
      .then((r) => r.json() as Promise<Fixtures>)
      .then((raw) => {
        const offsetMs = Date.now() - Date.parse(raw.capturedAt);
        const offsetDays = Math.round(offsetMs / DAY_MS);
        const fx = rebase(raw, offsetMs, offsetDays);
        stageAll(fx);
        const reviews: Record<string, Json[]> = {};
        for (const [r, v] of Object.entries(fx.reviews)) {
          reviews[r] = [...v.false, ...v.true];
        }
        return { fx, reviews, users: seedUsers(), seq: 1 };
      });
  }
  return statePromise;
}

class MockHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const clone = <T,>(v: T): T => structuredClone(v);

function deepMerge(target: Json, patch: Json): Json {
  const out: Json = { ...target };
  for (const [k, v] of Object.entries(patch)) {
    const cur = out[k];
    if (
      v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      cur &&
      typeof cur === "object" &&
      !Array.isArray(cur)
    ) {
      out[k] = deepMerge(cur as Json, v as Json);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function allRuns(s: DemoState): WorkflowRun[] {
  return Object.values(s.fx.ros).flat();
}

function runCreatedAt(run: WorkflowRun): number {
  const first = run.events[0]?.occurredAt ?? run.lastUpdatedAt;
  return Date.parse(first);
}

function listRepairOrders(s: DemoState, q: URLSearchParams): RepairOrderListResponse {
  const rooftopId = q.get("rooftopId");
  let items = rooftopId ? (s.fx.ros[rooftopId] ?? []) : allRuns(s);
  const statuses = q.getAll("status").filter(Boolean);
  if (statuses.length) {
    items = items.filter((r) => statuses.includes(r.status.code) || statuses.includes(r.state));
  }
  const customer = q.get("customer")?.toLowerCase();
  if (customer) {
    items = items.filter(
      (r) =>
        r.customerName.toLowerCase().includes(customer) ||
        r.repairOrderId.toLowerCase() === customer,
    );
  }
  const from = q.get("dateFrom");
  const to = q.get("dateTo");
  if (from) items = items.filter((r) => runCreatedAt(r) >= Date.parse(from));
  if (to) items = items.filter((r) => runCreatedAt(r) <= Date.parse(to));
  items = [...items].sort((a, b) => Date.parse(b.lastUpdatedAt) - Date.parse(a.lastUpdatedAt));
  const page = Math.max(1, Number(q.get("page") ?? 1));
  const limit = Math.max(1, Math.min(100, Number(q.get("limit") ?? 20)));
  const total = items.length;
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    items: clone(items.slice((page - 1) * limit, page * limit)),
  };
}

function pickInsights(s: DemoState, q: URLSearchParams): Json {
  const scope = q.get("rooftopId") ?? "ALL";
  const byDays = s.fx.insights[scope] ?? s.fx.insights.ALL;
  let days = Number(q.get("days") ?? 7);
  const from = q.get("dateFrom");
  const to = q.get("dateTo");
  if (from && to) {
    days = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1);
  }
  const keys = Object.keys(byDays).map(Number).sort((a, b) => a - b);
  const key = keys.find((k) => k >= days) ?? keys[keys.length - 1];
  return clone(byDays[String(key)]);
}

// ── Demo customer replies: a light replay of the real routing rules ────────────

const STATUS: Record<string, { code: string; label: string; reason: string }> = {
  opted_out: { code: "opted_out", label: "Opted out", reason: "Customer replied STOP — all outreach suppressed." },
  declined: { code: "declined", label: "Declined", reason: "Customer is not interested." },
  second_sms_sent: { code: "second_sms_sent", label: "Valuation sent", reason: "Trade-in estimate shared with customer." },
  clarification_sent: { code: "clarification_sent", label: "Clarification sent", reason: "Asked the customer a follow-up question." },
  converted: { code: "converted", label: "Converted (lead)", reason: "Customer interested — handed to sales." },
};


// ── Staged data flow ───────────────────────────────────────────────────────────
// The captured history ran the current flow: KBB and Experian on every RO at
// arrival. This rewrites each run as the staged flow would have handled it: free
// checks and a preliminary estimate first, paid pulls only once the customer
// says yes. Hidden originals ride along on `_kbb` for the live demo replies.

const FREE_CODES: Record<string, string> = {
  "HS-1": "Opt-out registry",
  "HS-3": "Current model year",
  "HS-4": "Recent purchase",
  "HS-5": "Do-Not-Contact list",
  "HS-6": "Recent offer",
};

type StagedRun = WorkflowRun & {
  _kbb?: { low: number; high: number; good: number; mileage: number | null } | null;
  _titleFlag?: boolean;
};

function failedCode(run: WorkflowRun, code: string): boolean {
  return run.events.some(
    (e) => e.eventType === "compliance.evaluated" && e.meta?.code === code && e.meta?.passed === false,
  );
}

function stageInputs(run: StagedRun) {
  const freeChecks: FreeCheck[] = Object.entries(FREE_CODES).map(([code, label]) => ({
    label: `${code} ${label}`,
    source: code === "HS-4" ? "Group sales history" : "MotivOS compliance",
    passed: !failedCode(run, code),
    detail: failedCode(run, code) ? "Blocked — no text sent" : "Passed",
  }));
  freeChecks.unshift({
    label: "Text-marketing preference",
    source: "DMS customer record",
    passed: !failedCode(run, "HS-1"),
    detail: "Checked before any data spend",
  });
  const firstIn = (run.conversation ?? []).find((t) => t.direction === "inbound");
  const qualified = (run.conversation ?? []).some((t) => t.workflowName === "WF2") || Boolean(run._titleFlag && firstIn);
  return {
    repairOrderId: run.repairOrderId,
    make: run.make,
    model: run.model,
    year: run.year,
    kbbLow: run._kbb?.low ?? null,
    kbbHigh: run._kbb?.high ?? null,
    kbbGood: run._kbb?.good ?? null,
    mileage: run._kbb?.mileage ?? null,
    freeChecks,
    qualified,
    qualifiedAt: qualified && firstIn ? firstIn.at : null,
    converted: run.status.code === "converted",
    titleFlagged: Boolean(run._titleFlag),
    storeAppraised: run.storeAppraised ?? null,
    currentKbb: Boolean(run._kbb),
  };
}

export function refreshStages(run: WorkflowRun): void {
  const r = run as StagedRun & { dataStages?: unknown };
  r.dataStages = computeStages(stageInputs(r), loadDataStaging());
}

function mkEvent(run: WorkflowRun, phase: WorkflowPhaseType, at: string, partial: Partial<WorkflowEvent> & Pick<WorkflowEvent, "eventType" | "title" | "detail">): WorkflowEvent {
  return {
    id: `${run.repairOrderId}:${partial.eventType}:${Math.random().toString(36).slice(2, 8)}`,
    phase,
    state: "completed",
    occurredAt: at,
    footprint: "system",
    actor: "system",
    viewed: false,
    message: null,
    meta: null,
    ...partial,
  };
}

function putEvent(run: WorkflowRun, ev: WorkflowEvent): void {
  run.events.push(ev);
  run.events.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
  const p = run.phases.find((x) => x.phase === ev.phase);
  if (p) {
    p.events.push(ev);
    p.events.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
    p.eventCount = p.events.length;
    p.reached = true;
  }
}

function dropEvents(run: WorkflowRun, pred: (e: WorkflowEvent) => boolean): void {
  run.events = run.events.filter((e) => !pred(e));
  for (const p of run.phases) {
    p.events = p.events.filter((e) => !pred(e));
    p.eventCount = p.events.length;
  }
}

const later = (iso: string, ms: number): string => new Date(Date.parse(iso) + ms).toISOString();

function addPrelimEvent(run: StagedRun): void {
  refreshStages(run);
  const st = (run as unknown as { dataStages: ReturnType<typeof computeStages> }).dataStages;
  const at = run.events.find((e) => e.eventType === "repair_order.received")?.occurredAt ?? run.lastUpdatedAt;
  const pr = st.prelim;
  putEvent(
    run,
    mkEvent(run, "compliance", later(at, 3), {
      eventType: "data.prelim_estimate",
      title: `Preliminary estimate ${usd(pr.low)} – ${usd(pr.high)} · priority ${pr.priority}`,
      detail: `${pr.listingsCount} local listings (median ask ${usd(pr.listingsMedianAsk)} − 16% retail spread = ${usd(pr.listingsTradeValue)})${pr.storeHistoryAvg ? `, ${pr.storeHistoryCount} store appraisals avg ${usd(pr.storeHistoryAvg)}` : ""}, model ${usd(pr.modelValue)}. Paid data spend: $0.`,
    }),
  );
}

function addPaidEvents(run: StagedRun, at: string): void {
  refreshStages(run);
  const st = (run as unknown as { dataStages: ReturnType<typeof computeStages> }).dataStages;
  if (!st.paid) return;
  const cfg = loadDataStaging();
  putEvent(run, mkEvent(run, "sms", later(at, 400), {
    eventType: "data.qualified",
    title: "Customer qualified — paid data unlocked",
    detail: "Interested reply received. MotivOS now spends on KBB and Experian for this VIN only.",
  }));
  putEvent(run, mkEvent(run, "sms", later(at, 900), {
    eventType: "valuation.computed",
    title: `KBB valuation pulled ${usd(st.paid.kbbLow)} – ${usd(st.paid.kbbHigh)}`,
    detail: `Good condition ${usd(st.paid.kbbGood)}. Preliminary estimate was ${st.paid.deltaVsPrelimPct > 0 ? "+" : ""}${st.paid.deltaVsPrelimPct}% off. Cost ${usd2(cfg.kbbRate)}.`,
    meta: { rangeText: `${usd(st.paid.kbbLow)} - ${usd(st.paid.kbbHigh)}` },
  }));
  putEvent(run, mkEvent(run, "sms", later(at, 1100), {
    eventType: "data.experian",
    state: st.paid.experianTitle === "flagged" ? "blocked" : "completed",
    title: st.paid.experianTitle === "flagged" ? "Experian: branded title — no value texted" : "Experian title and odometer — clean",
    detail: `Two checks on this VIN. Cost ${usd2(cfg.experianRate)}.`,
  }));
}

function addDealEvents(run: StagedRun, at: string): void {
  refreshStages(run);
  const st = (run as unknown as { dataStages: ReturnType<typeof computeStages> }).dataStages;
  if (!st.deal) return;
  const d = st.deal;
  putEvent(run, mkEvent(run, "classification", later(at, 1500), {
    eventType: "data.payoff",
    title: d.payoff === 0 ? "Customer confirmed no loan" : `Payoff received ${usd(d.payoff)}`,
    detail: d.payoffSource + (d.cost ? `. Cost ${usd2(d.cost)}.` : "."),
  }));
  putEvent(run, mkEvent(run, "classification", later(at, 1700), {
    eventType: "data.equity",
    title: `Equity ${usd(d.equity)} handed to sales`,
    detail: `KBB Good ${usd(d.value)} − payoff ${usd(d.payoff)} − reconditioning ${usd(d.recon)} = ${usd(d.equity)}.`,
  }));
}

function stageRun(run: StagedRun): void {
  run._kbb = run.kbbData?.outcome === "priced"
    ? {
        low: run.kbbData.low ?? 0,
        high: run.kbbData.high ?? 0,
        good: (run.kbbData.conditions?.Good?.configuredValue as number | undefined) ?? Math.round(((run.kbbData.low ?? 0) + (run.kbbData.high ?? 0)) / 2),
        mileage: run.kbbData.mileage ?? null,
      }
    : null;
  const titleOnly = failedCode(run, "HS-2") && !Object.keys(FREE_CODES).some((c) => failedCode(run, c));
  // Paid feeds no longer run at arrival.
  dropEvents(run, (e) => e.eventType === "valuation.computed" || (e.eventType === "compliance.evaluated" && e.meta?.code === "HS-2"));

  if (titleOnly) {
    // Staged flow: the title is unknown before the first text. The customer says
    // yes, Experian flags the title, and the RO goes to a manager with no value sent.
    run._titleFlag = true;
    dropEvents(run, (e) => e.eventType === "hard_stop.suppression" || (e.phase === "compliance" && e.eventType === "outreach.state_changed"));
    const t0 = later(run.events.find((e) => e.eventType === "repair_order.received")?.occurredAt ?? run.lastUpdatedAt, 2000);
    const first = run.customerName.split(" ")[0];
    const store = run.rooftopId ? run.rooftopId.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") : "the store";
    const tIn = later(t0, 47 * 60_000);
    run.conversation = [
      { direction: "outbound", body: `Hi ${first}, this is Ava, ${store}'s virtual assistant. We can put together a no-obligation trade-in estimate for your ${run.year} ${run.make}. Would that be helpful?`, at: t0, workflowName: "WF1", deliveryStatus: "delivered" },
      { direction: "outbound", body: "Reply STOP to opt out.", at: later(t0, 20), workflowName: "WF1", deliveryStatus: "delivered" },
      { direction: "inbound", body: "Yes, what's it worth?", at: tIn, workflowName: null, deliveryStatus: null },
      { direction: "outbound", body: `Thanks, ${first}. Our used-car manager will reach out personally to walk through your options.`, at: later(tIn, 2000), workflowName: "WF2", deliveryStatus: "delivered" },
    ];
    for (const p of run.phases) {
      if (p.phase === "compliance") p.state = "completed";
      if (p.phase === "sms") { p.state = "completed"; p.reached = true; }
    }
    putEvent(run, mkEvent(run, "sms", t0, { eventType: "sms.sent", footprint: "conversation", title: "First contact sent", detail: "WF1 opener delivered." }));
    putEvent(run, mkEvent(run, "sms", tIn, { eventType: "sms.received", actor: "customer", footprint: "conversation", title: "Customer response received", detail: "Yes, what's it worth?", message: "Yes, what's it worth?" }));
    run.status = {
      code: "needs_review",
      label: "Needs review",
      reason: "Experian flagged the title after the customer said yes. No value texted; routed to the used-car manager.",
    };
    run.lastUpdatedAt = later(tIn, 2000);
    run.kbbData = null;
    run.valuation = null;
    run.experianData = { outcome: "flagged", titleStatus: "branded", source: "mock", detail: "Branded title", at: later(tIn, 1100) } as unknown as WorkflowRun["experianData"];
    addPrelimEvent(run);
    addPaidEvents(run, tIn);
    return;
  }

  const firstIn = (run.conversation ?? []).find((t) => t.direction === "inbound");
  const qualified = (run.conversation ?? []).some((t) => t.workflowName === "WF2");
  if (!qualified) {
    run.kbbData = null;
    run.experianData = null;
    run.valuation = null;
  } else if (run.experianData && firstIn) {
    run.experianData = { ...run.experianData, at: later(firstIn.at, 1100) };
    if (run.kbbData) run.kbbData = { ...run.kbbData, at: later(firstIn.at, 900), valuationDate: later(firstIn.at, 900) };
  }
  addPrelimEvent(run);
  if (qualified && firstIn) addPaidEvents(run, firstIn.at);
  if (run.status.code === "converted") {
    const lastIn = [...(run.conversation ?? [])].reverse().find((t) => t.direction === "inbound");
    if (lastIn) addDealEvents(run, lastIn.at);
  }
  refreshStages(run);
}

export interface StagingSummary {
  ros: number;
  screenedOut: number;
  texted: number;
  qualified: number;
  flagged: number;
  dealReady: number;
  currentCalls: number;
  stagedCalls: number;
  currentCost: number;
  stagedCost: number;
  avgPrelimErrorPct: number;
  equityToSales: number;
  rates: { kbb: number; experian: number; payoff: number };
}

/** Same ROs, two flows: everything at arrival vs. the staged gate. */
export async function getStagingSummary(): Promise<StagingSummary> {
  const s = await loadState();
  const cfg = loadDataStaging();
  const runs = allRuns(s);
  let screenedOut = 0, texted = 0, qualified = 0, flagged = 0, dealReady = 0;
  let currentCalls = 0, stagedCalls = 0, currentCost = 0, stagedCost = 0, errSum = 0, equity = 0;
  for (const run of runs) {
    refreshStages(run);
    const st = (run as WorkflowRun).dataStages;
    if (!st) continue;
    const blocked = st.free.some((c) => !c.passed);
    if (blocked) screenedOut++;
    if ((run.conversation ?? []).some((t) => t.direction === "outbound")) texted++;
    currentCalls += 1 + ((run as StagedRun)._kbb ? 1 : 0);
    currentCost += st.currentFlowCost;
    stagedCost += st.stagedCost;
    if (st.paid) {
      qualified++;
      stagedCalls += 2;
      errSum += Math.abs(st.paid.deltaVsPrelimPct);
    }
    if (st.flaggedAfterQualify) flagged++;
    if (st.deal) {
      dealReady++;
      if (st.deal.cost > 0) stagedCalls += 1;
      equity += st.deal.equity;
    }
  }
  return {
    ros: runs.length,
    screenedOut,
    texted,
    qualified,
    flagged,
    dealReady,
    currentCalls,
    stagedCalls,
    currentCost,
    stagedCost,
    avgPrelimErrorPct: qualified ? Math.round((errSum / qualified) * 10) / 10 : 0,
    equityToSales: equity,
    rates: { kbb: cfg.kbbRate, experian: cfg.experianRate, payoff: cfg.payoffRate },
  };
}

/** Recalculate every RO after Configuration → Data staging is saved. */
export async function restageAll(): Promise<void> {
  const s = await loadState();
  for (const run of allRuns(s)) refreshStages(run);
}

/** Rewind a run to "first text sent, no reply yet" so the live demo can show the yes → paid pull. */
function makeAwaiting(run: WorkflowRun): void {
  const conv = run.conversation ?? [];
  const firstIn = conv.findIndex((t) => t.direction === "inbound");
  if (firstIn < 0) return;
  const cut = Date.parse(conv[firstIn].at);
  run.conversation = conv.slice(0, firstIn);
  dropEvents(run, (e) => Date.parse(e.occurredAt) >= cut);
  for (const p of run.phases) {
    if (p.phase === "sms") p.state = "in_progress" as typeof p.state;
    if (p.phase === "classification") { p.state = "pending" as typeof p.state; p.reached = false; }
  }
  run.state = "awaiting_reply";
  run.status = { code: "first_sms_sent", label: "First SMS sent", reason: "Opener delivered. Waiting for the customer." };
  run.lastUpdatedAt = run.conversation[run.conversation.length - 1]?.at ?? run.lastUpdatedAt;
}

function stageAll(fx: Fixtures): void {
  for (const runs of Object.values(fx.ros)) {
    runs.filter((r) => r.status.code === "second_sms_sent").slice(0, 2).forEach(makeAwaiting);
    for (const r of runs) stageRun(r as StagedRun);
  }
}

function harvestStatuses(s: DemoState): void {
  for (const run of allRuns(s)) {
    if (STATUS[run.status.code]) STATUS[run.status.code] = { ...run.status };
  }
}

function addEvent(
  s: DemoState,
  run: WorkflowRun,
  phase: WorkflowPhaseType,
  partial: Pick<WorkflowEvent, "eventType" | "title" | "detail"> &
    Partial<WorkflowEvent>,
): void {
  const ev: WorkflowEvent = {
    id: `demo-ev-${s.seq++}`,
    phase,
    state: "completed",
    occurredAt: new Date().toISOString(),
    footprint: "conversation",
    actor: "system",
    viewed: false,
    message: null,
    meta: null,
    ...partial,
  };
  run.events.push(ev);
  const p = run.phases.find((x) => x.phase === phase);
  if (p) {
    p.events.push(ev);
    p.eventCount = p.events.length;
    p.reached = true;
  }
}

function setPhase(run: WorkflowRun, phase: WorkflowPhaseType, state: WorkflowRun["phases"][number]["state"]): void {
  const p = run.phases.find((x) => x.phase === phase);
  if (p) {
    p.state = state;
    p.reached = true;
  }
}

function outbound(run: WorkflowRun, body: string, workflowName: string): ConversationTurn {
  const turn: ConversationTurn = {
    direction: "outbound",
    body,
    at: new Date(Date.now() + 1500).toISOString(),
    workflowName,
    deliveryStatus: "delivered",
  };
  run.conversation = [...(run.conversation ?? []), turn];
  return turn;
}

function handleReply(s: DemoState, body: Json): Json {
  const rooftopId = String(body.rooftopId ?? "");
  const repairOrderId = String(body.repairOrderId ?? "");
  const message = String(body.message ?? "").trim();
  const run = (s.fx.ros[rooftopId] ?? []).find((r) => r.repairOrderId === repairOrderId);
  if (!run) throw new MockHttpError(404, "Repair order not found");
  if (run.state === "blocked" || run.state === "closed" || run.state === "converted") {
    throw new MockHttpError(409, "This conversation is closed — no workflow will reply.");
  }

  const now = new Date().toISOString();
  run.conversation = [
    ...(run.conversation ?? []),
    { direction: "inbound", body: message, at: now, workflowName: null, deliveryStatus: null },
  ];
  addEvent(s, run, "sms", {
    eventType: "sms.received",
    title: "Customer response received",
    detail: message,
    message,
    actor: "customer",
  });

  const text = message.toLowerCase();
  const first = (run.conversation.find((t) => t.direction === "outbound")?.body ?? "").match(/^Hi (\w+)/)?.[1];
  let range = run.valuation?.rangeText;
  const staged = run as StagedRun;

  if (/\b(stop|unsubscribe|quit|cancel|end)\b/.test(text)) {
    run.state = "blocked";
    run.status = STATUS.opted_out;
    setPhase(run, "sms", "opted_out");
    addEvent(s, run, "sms", {
      eventType: "outreach.opt_out",
      state: "opted_out",
      title: "Customer opted out",
      detail: "STOP keyword received. Customer added to the opt-out registry.",
    });
    outbound(run, "You're unsubscribed and won't receive more messages from us.", "WF1");
  } else if (/\b(no|not interested|keep it|pass|nope)\b/.test(text)) {
    run.state = "closed";
    run.status = STATUS.declined;
    setPhase(run, "classification", "completed");
    addEvent(s, run, "classification", {
      eventType: "outreach.state_changed",
      title: "Closed — customer not interested",
      detail: "Reply classified as a decline. No further outreach.",
    });
    outbound(run, `No problem${first ? `, ${first}` : ""}. If anything changes, just reply here.`, "WF3");
  } else if (run.state === "awaiting_reply") {
    run.state = "workflow2_routed";
    run.status = STATUS.second_sms_sent;
    addEvent(s, run, "sms", {
      eventType: "outreach.state_changed",
      title: "Customer interested — routed to valuation",
      detail: "Reply classified as interested.",
    });
    // Staged flow: the yes is what unlocks paid data. Pull KBB + Experian now.
    const pre = computeStages({ ...stageInputs(staged), qualified: true, qualifiedAt: now }, loadDataStaging());
    if (pre.paid) {
      range = `${usd(pre.paid.kbbLow)} - ${usd(pre.paid.kbbHigh)}`;
      run.valuation = { low: pre.paid.kbbLow, high: pre.paid.kbbHigh, rangeText: range, recallCount: 0 };
    }
    const reply = range
      ? `Great question. Based on the mileage and history on file, we're estimating ${range} for your vehicle. Want to stop by for a quick 15-minute appraisal to lock it in?`
      : "Thanks for getting back to us. Our appraisal team can give you a firm number in about 15 minutes. Would a weekday or Saturday visit work better?";
    outbound(run, reply, "WF2");
    addPaidEvents(staged, now);
    addEvent(s, run, "sms", {
      eventType: "workflow.invoked",
      title: "Valuation text generated",
      detail: range ? `Trade-in range ${range} shared.` : "Appraisal invitation sent.",
    });
  } else if (/\b(yes|sure|ok|okay|sounds good|let'?s|come in|saturday|tomorrow|today|appointment|book)\b/.test(text)) {
    run.state = "converted";
    run.status = STATUS.converted;
    setPhase(run, "classification", "completed");
    addEvent(s, run, "classification", {
      eventType: "outreach.state_changed",
      title: "Converted — handed to sales",
      detail: "Reply classified as a hot lead.",
    });
    addEvent(s, run, "classification", {
      eventType: "outreach.lead_created",
      title: "Hot lead created",
      detail: "Lead assigned to the store's sales desk.",
    });
    outbound(
      run,
      "Perfect. A member of our team will reach out shortly to confirm a time. If you have a loan on it, you can share your payoff securely here so we can firm up your number: summitauto.example/payoff",
      "WF3",
    );
    addDealEvents(staged, now);
  } else {
    run.state = "workflow3_routed";
    run.status = STATUS.clarification_sent;
    addEvent(s, run, "sms", {
      eventType: "workflow.invoked",
      title: "Follow-up text generated",
      detail: "Reply was unclear — asked a clarifying question.",
    });
    outbound(run, "Happy to help. Are you mainly curious about the value, or thinking about upgrading soon?", "WF3");
  }
  run.lastUpdatedAt = new Date(Date.now() + 1500).toISOString();
  refreshStages(run);
  return { repairOrderId, state: run.state, workflow: "demo" };
}

function injectScenarios(s: DemoState, rooftopId: string): Json {
  const source = s.fx.ros[rooftopId];
  if (!source) throw new MockHttpError(400, "Unknown store");
  const seen = new Set<string>();
  const templates = source.filter((r) => {
    const k = `${r.state}|${r.status.code}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const results: Json[] = [];
  templates.forEach((tpl, i) => {
    const run = clone(tpl);
    const newId = `RO-${490000 + s.seq++}`;
    const latest = Math.max(...run.events.map((e) => Date.parse(e.occurredAt)));
    const shift = Date.now() - (templates.length - i) * 45_000 - latest;
    const shifted = rebase(run, shift, 0);
    const json = JSON.stringify(shifted).replaceAll(tpl.repairOrderId, newId);
    const fresh = JSON.parse(json) as WorkflowRun;
    source.unshift(fresh);
    results.push({ key: newId, outcome: "ingested" });
  });
  return { rooftopId, count: results.length, results };
}

// ── Router ─────────────────────────────────────────────────────────────────────

function route(s: DemoState, method: string, path: string, q: URLSearchParams, body: Json): unknown {
  const rooftopId = q.get("rooftopId");
  const need = (): string => {
    if (!rooftopId) throw new MockHttpError(400, "rooftopId is required");
    return rooftopId;
  };

  if (method === "GET" && path === "/outreach/stats") {
    return clone(s.fx.stats[rooftopId ?? "ALL"] ?? s.fx.stats.ALL);
  }
  if (method === "GET" && path === "/outreach/insights") return pickInsights(s, q);
  if (path === "/outreach/repair-orders" && method === "GET") return listRepairOrders(s, q);

  if (path === "/outreach/safeguards") {
    const r = need();
    const sg = s.fx.safeguards[r];
    if (method === "GET") return clone(sg);
    if (method === "PATCH") {
      const next = String(body.state);
      const was = sg.state;
      sg.state = next;
      const nowIso = new Date().toISOString();
      if (next === "paused") {
        sg.pausedAt = nowIso;
        return { ...clone(sg), alreadyPaused: was === "paused" };
      }
      sg.resumedAt = nowIso;
      sg.resumedBy = "user_demo_admin";
      sg.resumedByEmail = "jordan.avery@summitauto.example";
      return { ...clone(sg), alreadyResumed: was === "active" };
    }
  }

  if (path === "/outreach/config") {
    const r = need();
    if (method === "GET") return clone(s.fx.config[r]);
    if (method === "PATCH") {
      s.fx.config[r] = deepMerge(s.fx.config[r], body);
      return clone(s.fx.config[r]);
    }
  }
  if (path === "/outreach/config/operator") {
    const r = need();
    if (method === "GET") return clone(s.fx.operator[r]);
    if (method === "PATCH") {
      s.fx.operator[r] = { ...s.fx.operator[r], ...body };
      return clone(s.fx.operator[r]);
    }
  }

  if (path === "/outreach/reviews" && method === "GET") {
    const r = need();
    const want = q.get("reviewed");
    const list = s.reviews[r] ?? [];
    return clone(want === null ? list : list.filter((x) => String(Boolean(x.reviewed)) === want));
  }
  if (path === "/outreach/reviews/reviewed" && method === "PATCH") {
    const list = s.reviews[String(body.rooftopId)] ?? [];
    const rec = list.find((x) => x.repairOrderId === body.repairOrderId);
    if (!rec) throw new MockHttpError(404, "Review not found");
    rec.reviewed = Boolean(body.reviewed);
    rec.reviewedBy = body.reviewedBy;
    rec.updatedAt = new Date().toISOString();
    return clone(rec);
  }

  if (path === "/outreach/mock/sms/reply" && method === "POST") return handleReply(s, body);
  if (path === "/outreach/mock/tekion/demo-scenarios" && method === "POST") {
    return injectScenarios(s, need());
  }

  // Users
  if (method === "GET" && (path === "/users" || path === "/users/all-users")) {
    return clone(path === "/users" ? s.users.filter((u) => u.role !== "platform-admin") : s.users);
  }
  if (method === "POST" && (path === "/users/create-user" || path === "/users/create-admin")) {
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email) throw new MockHttpError(400, "Email is required");
    if (s.users.some((u) => u.email === email)) {
      throw new MockHttpError(409, "A user with this email already exists.");
    }
    const [local] = email.split("@");
    const [first = local, last = ""] = local.split(/[._-]/);
    const cap = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
    const user: DemoUser = {
      id: `user_demo_${s.seq++}`,
      firstName: String(body.firstName ?? cap(first)),
      lastName: String(body.lastName ?? cap(last)),
      username: local,
      email,
      role: path === "/users/create-admin" ? "client-admin" : String(body.role ?? "operator"),
      rooftop: (body.rooftop as string | undefined) ?? null,
      lastLoginAt: null,
      status: "pending",
    };
    s.users.push(user);
    return clone(user);
  }
  if (method === "PUT" && path === "/users/update-metadata") {
    const u = s.users.find((x) => x.id === body.userId);
    if (!u) throw new MockHttpError(404, "User not found");
    if (typeof body.role === "string") u.role = body.role;
    if ("rooftop" in body) u.rooftop = (body.rooftop as string | null) ?? null;
    return clone(u);
  }
  if (method === "PATCH" && path === "/users/status") {
    const u = s.users.find((x) => x.id === body.userId);
    if (!u) throw new MockHttpError(404, "User not found");
    u.status = String(body.status);
    return clone(u);
  }
  if (method === "PATCH" && path === "/users/update-password") {
    return { message: "Password updated" };
  }
  const resend = path.match(/^\/users\/resend-invitation\/(.+)$/);
  if (resend && method === "POST") {
    const u = s.users.find((x) => x.id === resend[1]);
    if (u) u.status = "pending";
    return { message: "Invitation sent" };
  }
  const del = path.match(/^\/users\/delete-(?:user|admin)\/(.+)$/);
  if (del && method === "DELETE") {
    s.users = s.users.filter((x) => x.id !== del[1]);
    return { message: "User deleted" };
  }
  const one = path.match(/^\/users\/([^/]+)$/);
  if (one && method === "GET") {
    const u = s.users.find((x) => x.id === one[1]);
    if (!u) throw new MockHttpError(404, "User not found");
    return clone(u);
  }

  throw new MockHttpError(404, `Not available in the demo: ${method} ${path}`);
}

let harvested = false;

export async function mockFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const s = await loadState();
  if (!harvested) {
    harvestStatuses(s);
    harvested = true;
  }
  const url = new URL(endpoint, "http://demo.local");
  const method = (options.method ?? "GET").toUpperCase();
  let body: Json = {};
  if (typeof options.body === "string" && options.body.length) {
    try {
      body = JSON.parse(options.body) as Json;
    } catch {
      body = {};
    }
  }
  // Small, realistic latency so loading states still render.
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 220));
  return route(s, method, url.pathname, url.searchParams, body) as T;
}
