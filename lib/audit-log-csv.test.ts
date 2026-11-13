/**
 * Regression tests for the repair-order CSV export.
 *
 * Deliberately dependency-free: the repo has no test runner yet (tests are deferred to
 * a follow-up ticket), so this uses `node:assert` and runs with `bun run`. It includes
 * a small RFC 4180 parser so the escaping is checked by PARSING the output rather than
 * by string-matching it — the integration columns carry SQL with commas, quotes and
 * newlines, which is exactly what naive escaping corrupts.
 */
import assert from "node:assert/strict";

import { buildAuditLogCsv } from "@/lib/audit-log-csv";
import type { ExperianData, SnowflakeData, WorkflowRun } from "@/types/workflow";

interface QuotedRead {
  /** Text to append to the current field. */
  append: string;
  /** Index the closing/consumed character sits at. */
  next: number;
  /** Whether this character closed the quoted run. */
  closed: boolean;
}

/** One character inside a quoted field. `""` is an escaped quote, not a terminator. */
function readInsideQuotes(text: string, index: number): QuotedRead {
  const char = text[index];
  if (char !== '"') {
    return { append: char, next: index, closed: false };
  }
  if (text[index + 1] === '"') {
    return { append: '"', next: index + 1, closed: false };
  }
  return { append: "", next: index, closed: true };
}

/** Minimal RFC 4180 reader: honours quoted fields containing , " and newlines. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let index = 0;

  const endField = (): void => {
    row.push(field);
    field = "";
  };
  const endRow = (): void => {
    endField();
    rows.push(row);
    row = [];
  };

  while (index < text.length) {
    const char = text[index];

    if (quoted) {
      const read = readInsideQuotes(text, index);
      field += read.append;
      quoted = !read.closed;
      index = read.next + 1;
      continue;
    }

    index++;
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      endField();
    } else if (char === "\n") {
      endRow();
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    endRow();
  }
  return rows;
}

const BASE = {
  customerName: "Sam Rivera",
  rooftopId: "summit-honda",
  make: "Honda",
  model: "Accord",
  year: "2020",
  timeZone: "America/Chicago",
  state: "eligible",
  status: { code: "converted", label: "Converted (lead)", reason: "Interested." },
  lastUpdatedAt: "2026-08-05T12:00:00.000Z",
  phases: [],
  events: [],
  conversation: [],
} satisfies Omit<
  WorkflowRun,
  "repairOrderId" | "kbbData" | "snowflakeData" | "experianData"
>;

function run(overrides: Partial<WorkflowRun> & { repairOrderId: string }): WorkflowRun {
  return {
    ...BASE,
    kbbData: null,
    snowflakeData: null,
    experianData: null,
    ...overrides,
  };
}

/** Commas, embedded double quotes and real newlines — the corruption case. */
const NASTY_SQL = `SELECT id, name, "quoted col", COUNT(*)
FROM sales.purchases
WHERE vin = '1HGCV1F34LA000111'
  AND note = 'said "maybe, later"'
ORDER BY 1, 2`;

const MATCHED: SnowflakeData = {
  outcome: "matched",
  lastPurchaseDate: "2021-03-04T00:00:00.000Z",
  hasActiveServiceContract: true,
  marketClassCategory: "Mid-size, Car",
  serviceYears: 4,
  loyal: true,
  highDemand: false,
  error: "",
  at: "2026-08-05T11:01:00.000Z",
  queries: [
    { label: "purchase", sql: NASTY_SQL, rowCount: 1 },
    { label: "serviceHistory", sql: "SELECT a, b FROM svc\nWHERE ro = 'X'", rowCount: 12 },
    { label: "demand", sql: "SELECT 1", rowCount: 0 },
  ],
};


/** Free text straight from a vendor: commas, quotes and a colon. */
const REJECT_DETAIL =
  'Invalid check-digit: The VIN is less than 17 characters in length, "resubmit".';

function experian(over: Partial<ExperianData> = {}): ExperianData {
  return {
    outcome: "clean",
    titleStatus: "clean",
    source: "experian",
    detail: "",
    at: "2026-09-03T12:00:00.000Z",
    ...over,
  };
}

interface Parsed {
  headers: string[];
  rowsById: Map<string, Record<string, string>>;
}

function exportRuns(runs: readonly WorkflowRun[]): Parsed {
  const grid = parseCsv(buildAuditLogCsv(runs));
  const headers = grid[0];
  const rowsById = new Map<string, Record<string, string>>();

  for (const cells of grid.slice(1)) {
    assert.equal(
      cells.length,
      headers.length,
      `column bleed: row has ${String(cells.length)} fields, header has ${String(headers.length)}`,
    );
    const record: Record<string, string> = {};
    headers.forEach((header, index) => (record[header] = cells[index]));
    rowsById.set(record.repair_order_id, record);
  }

  return { headers, rowsById };
}

const checks: [string, () => void][] = [
  [
    "experianData exports the raw payload, and never the string \"null\"",
    () => {
      const payload = experian({ outcome: "branded", titleStatus: "branded" });
      const { rowsById } = exportRuns([
        run({ repairOrderId: "RO-RAW", experianData: payload }),
        run({ repairOrderId: "RO-RAW-NULL" }),
      ]);

      const parsed: unknown = JSON.parse(rowsById.get("RO-RAW")?.experianData ?? "");
      assert.deepEqual(parsed, payload);

      // The blob keeps the raw wire value — it must not be "helpfully" relabelled.
      const raw = rowsById.get("RO-RAW")?.experianData ?? "";
      assert.ok(raw.includes('"titleStatus":"branded"'));
      assert.ok(!raw.toLowerCase().includes("salvage"));

      const empty = rowsById.get("RO-RAW-NULL")?.experianData;
      assert.equal(empty, "");
      assert.notEqual(empty, "null");
    },
  ],
  [
    "branded NEVER renders as salvage, and names no specific brand",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-BRANDED",
          experianData: experian({ outcome: "branded", titleStatus: "branded" }),
        }),
      ]);
      const row = rowsById.get("RO-BRANDED");
      assert.ok(row);
      assert.equal(row.title_check_status, "Branded (type not specified)");
      assert.equal(row.title_check_outcome, "Checked — branded");
      // The whole point: no specific brand may be asserted.
      for (const brand of ["Salvage", "Flood", "Fire", "Major accident"]) {
        assert.ok(
          !row.title_check_status.includes(brand),
          `branded must not be reported as ${brand}`,
        );
      }
    },
  ],
  [
    "a null experianData is NOT clean — it reads as not checked",
    () => {
      const { rowsById } = exportRuns([run({ repairOrderId: "RO-NULL" })]);
      const row = rowsById.get("RO-NULL");
      assert.ok(row);
      assert.equal(row.title_check_outcome, "Not checked");
      assert.equal(row.title_check_status, "");
      assert.equal(row.title_check_source, "");
      assert.equal(row.title_check_detail, "");
      assert.equal(row.title_checked_at, "");
      // Guard the specific misreading this column exists to prevent.
      for (const cell of Object.values(row)) {
        assert.ok(!cell.includes("Checked — clean"));
      }
      assert.ok(!row.title_check_status.includes("Clean"));
    },
  ],
  [
    "clean / vin_rejected / error / not_configured are four DISTINCT outcomes",
    () => {
      const { rowsById } = exportRuns([
        run({ repairOrderId: "RO-CLEAN", experianData: experian() }),
        run({
          repairOrderId: "RO-REJECT",
          experianData: experian({
            outcome: "vin_rejected",
            titleStatus: "unknown",
            detail: REJECT_DETAIL,
          }),
        }),
        run({
          repairOrderId: "RO-ERROR",
          experianData: experian({
            outcome: "error",
            titleStatus: "unknown",
            detail: "socket hang up",
          }),
        }),
        run({
          repairOrderId: "RO-NOTCONF",
          experianData: experian({ outcome: "not_configured", titleStatus: "unknown" }),
        }),
        run({ repairOrderId: "RO-NULL" }),
      ]);

      const check = (id: string): string => rowsById.get(id)?.title_check_outcome ?? "";
      assert.equal(check("RO-CLEAN"), "Checked — clean");
      assert.equal(check("RO-REJECT"), "VIN rejected");
      assert.equal(check("RO-ERROR"), "Lookup failed");
      assert.equal(check("RO-NOTCONF"), "Not checked");
      assert.equal(check("RO-NULL"), "Not checked");

      // vin_rejected and error must not be conflated with each other or with clean.
      assert.notEqual(check("RO-REJECT"), check("RO-ERROR"));
      assert.notEqual(check("RO-REJECT"), check("RO-CLEAN"));
      assert.notEqual(check("RO-ERROR"), check("RO-CLEAN"));

      // All three unknowns share titleStatus, which is why `outcome` is exported.
      for (const id of ["RO-REJECT", "RO-ERROR", "RO-NOTCONF"]) {
        assert.equal(rowsById.get(id)?.title_check_status, "Not verified");
      }
    },
  ],
  [
    "a mocked answer is never silent, even when it says clean",
    () => {
      const { rowsById } = exportRuns([
        run({ repairOrderId: "RO-REAL", experianData: experian({ source: "experian" }) }),
        run({ repairOrderId: "RO-MOCK", experianData: experian({ source: "mock" }) }),
      ]);
      const real = rowsById.get("RO-REAL");
      const mock = rowsById.get("RO-MOCK");
      assert.ok(real && mock);
      assert.equal(real.title_check_source, "Experian");
      assert.equal(mock.title_check_source, "MOCK — not a real title record");
      // Both say clean; the rows must still be distinguishable.
      assert.equal(real.title_status, mock.title_status);
      assert.notEqual(real.title_check_source, mock.title_check_source);
      assert.ok(mock.title_check_source.includes("MOCK"));
    },
  ],
  [
    "vendor detail with commas and quotes survives CSV escaping",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-DETAIL",
          experianData: experian({
            outcome: "vin_rejected",
            titleStatus: "unknown",
            detail: REJECT_DETAIL,
          }),
        }),
      ]);
      assert.equal(rowsById.get("RO-DETAIL")?.title_check_detail, REJECT_DETAIL);
    },
  ],
  [
    "title_checked_at renders in the store zone, not UTC or the browser's",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-TZ",
          timeZone: "America/Chicago",
          experianData: experian({ at: "2026-09-03T12:00:00.000Z" }),
        }),
      ]);
      const cell = rowsById.get("RO-TZ")?.title_checked_at ?? "";
      // 12:00Z is 07:00 in Chicago (CDT, UTC-5).
      assert.ok(cell.includes("7:00"), `expected store-local 7:00 in "${cell}"`);
      assert.ok(cell.includes("UTC-5"), `expected the offset in "${cell}"`);
    },
  ],
  [
    "an unrecognised wire value is surfaced verbatim, never guessed as clean",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-FUTURE",
          experianData: {
            ...experian(),
            // A value this build predates.
            titleStatus: "rebuilt" as ExperianData["titleStatus"],
            outcome: "throttled" as ExperianData["outcome"],
          },
        }),
      ]);
      const row = rowsById.get("RO-FUTURE");
      assert.ok(row);
      assert.equal(row.title_check_status, "rebuilt");
      assert.equal(row.title_check_outcome, "throttled");
      assert.notEqual(row.title_check_status, "Clean");
    },
  ],
  [
    "appends the integration columns at the very end, once each",
    () => {
      const { headers } = exportRuns([run({ repairOrderId: "RO-1" })]);
      assert.deepEqual(headers.slice(-9), [
        "kbbData",
        "snowflakeData",
        "snowflakeQuery",
        "experianData",
        "title_check_status",
        "title_check_outcome",
        "title_check_source",
        "title_check_detail",
        "title_checked_at",
      ]);
      // `title_status` (the vehicle's own, provenance-free value) must remain a
      // SEPARATE, single column — the lookup does not overwrite or duplicate it.
      assert.equal(headers.filter((h) => h === "title_status").length, 1);
      for (const name of ["kbbData", "title_check_status", "title_check_outcome"]) {
        assert.equal(headers.filter((h) => h === name).length, 1);
      }
    },
  ],
  [
    "existing columns keep their index when integrations are present",
    () => {
      const without = exportRuns([run({ repairOrderId: "RO-1" })]).headers;
      const with_ = exportRuns([
        run({ repairOrderId: "RO-1", snowflakeData: MATCHED }),
      ]).headers;
      // Everything before the three new columns is positionally identical.
      assert.deepEqual(with_.slice(0, -9), without.slice(0, -9));
      assert.equal(without.indexOf("repair_order_id"), 0);
    },
  ],
  [
    "a repair order with no integration data exports three EMPTY cells",
    () => {
      const { rowsById } = exportRuns([run({ repairOrderId: "RO-NONE" })]);
      const row = rowsById.get("RO-NONE");
      assert.ok(row);
      assert.equal(row.kbbData, "");
      assert.equal(row.snowflakeData, "");
      assert.equal(row.snowflakeQuery, "");
      // Guard the exact failure modes called out in the ticket.
      for (const value of [row.kbbData, row.snowflakeData, row.snowflakeQuery]) {
        assert.ok(!["null", "undefined", "[object Object]"].includes(value));
      }
    },
  ],
  [
    "priced kbbData round-trips, including KBB's own condition keys",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-KBB",
          kbbData: {
            outcome: "priced",
            error: "",
            at: "2026-08-05T11:00:00.000Z",
            vehicleId: 449512,
            vehicleOptionIds: [1, 2, 3],
            configurationValid: true,
            mileage: 61234,
            zipCode: "77002",
            valuationDate: "2026-08-05",
            typicalMileage: 72000,
            low: 16266,
            high: 19519,
            rangeText: "$16,266 - $19,519",
            conditions: {
              Fair: { rangeLow: 16266, rangeHigh: 17500, configuredValue: 16900 },
              Good: { rangeLow: 17501, rangeHigh: 19519, configuredValue: 18500 },
            },
          },
        }),
      ]);
      const parsed: unknown = JSON.parse(rowsById.get("RO-KBB")?.kbbData ?? "");
      assert.deepEqual(parsed, {
        outcome: "priced",
        error: "",
        at: "2026-08-05T11:00:00.000Z",
        vehicleId: 449512,
        vehicleOptionIds: [1, 2, 3],
        configurationValid: true,
        mileage: 61234,
        zipCode: "77002",
        valuationDate: "2026-08-05",
        typicalMileage: 72000,
        low: 16266,
        high: 19519,
        // rangeText contains a comma — proves the cell survived quoting.
        rangeText: "$16,266 - $19,519",
        conditions: {
          Fair: { rangeLow: 16266, rangeHigh: 17500, configuredValue: 16900 },
          Good: { rangeLow: 17501, rangeHigh: 19519, configuredValue: 18500 },
        },
      });
    },
  ],
  [
    "errored kbbData carries no pricing fields",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-ERR",
          kbbData: {
            outcome: "error",
            error: 'KBB 502: "upstream, timeout"',
            at: "2026-08-05T11:02:00.000Z",
          },
        }),
      ]);
      const parsed = JSON.parse(rowsById.get("RO-ERR")?.kbbData ?? "") as Record<
        string,
        unknown
      >;
      assert.deepEqual(Object.keys(parsed).sort(), ["at", "error", "outcome"]);
      assert.equal(parsed.error, 'KBB 502: "upstream, timeout"');
    },
  ],
  [
    "snowflakeData omits queries but keeps every other field",
    () => {
      const { rowsById } = exportRuns([
        run({ repairOrderId: "RO-SNOW", snowflakeData: MATCHED }),
      ]);
      const parsed = JSON.parse(rowsById.get("RO-SNOW")?.snowflakeData ?? "") as Record<
        string,
        unknown
      >;
      assert.ok(!("queries" in parsed), "queries must not be duplicated here");
      // Spelled out rather than derived from MATCHED, so the expectation cannot drift
      // along with the implementation.
      assert.deepEqual(parsed, {
        outcome: "matched",
        lastPurchaseDate: "2021-03-04T00:00:00.000Z",
        hasActiveServiceContract: true,
        marketClassCategory: "Mid-size, Car",
        serviceYears: 4,
        loyal: true,
        highDemand: false,
        error: "",
        at: "2026-08-05T11:01:00.000Z",
      });
    },
  ],
  [
    "snowflakeQuery formats each query and joins with a blank line",
    () => {
      const { rowsById } = exportRuns([
        run({ repairOrderId: "RO-SNOW", snowflakeData: MATCHED }),
      ]);
      const cell = rowsById.get("RO-SNOW")?.snowflakeQuery ?? "";
      assert.equal(
        cell,
        [
          `purchase (1 rows): ${NASTY_SQL}`,
          "serviceHistory (12 rows): SELECT a, b FROM svc\nWHERE ro = 'X'",
          "demand (0 rows): SELECT 1",
        ].join("\n\n"),
      );
      // The hostile SQL must survive byte-for-byte through quoting + parsing.
      assert.ok(cell.includes(NASTY_SQL));
    },
  ],
  [
    "handles fewer than three queries, and an empty queries array",
    () => {
      const { rowsById } = exportRuns([
        run({
          repairOrderId: "RO-ONE",
          snowflakeData: {
            ...MATCHED,
            queries: [{ label: "purchase", sql: "SELECT 1, 2", rowCount: 0 }],
          },
        }),
        run({
          repairOrderId: "RO-EMPTY",
          snowflakeData: { ...MATCHED, outcome: "no_match", queries: [] },
        }),
      ]);
      assert.equal(rowsById.get("RO-ONE")?.snowflakeQuery, "purchase (0 rows): SELECT 1, 2");
      assert.equal(rowsById.get("RO-EMPTY")?.snowflakeQuery, "");
      // An empty queries list still exports the rest of the payload.
      assert.notEqual(rowsById.get("RO-EMPTY")?.snowflakeData, "");
    },
  ],
  [
    "mixed rows in one export stay aligned",
    () => {
      const { rowsById } = exportRuns([
        run({ repairOrderId: "RO-A", snowflakeData: MATCHED }),
        run({ repairOrderId: "RO-B" }),
        run({
          repairOrderId: "RO-C",
          kbbData: { outcome: "error", error: "boom", at: "2026-08-05T00:00:00.000Z" },
        }),
      ]);
      assert.equal(rowsById.size, 3);
      assert.ok((rowsById.get("RO-A")?.snowflakeQuery ?? "").includes("purchase (1 rows)"));
      assert.equal(rowsById.get("RO-B")?.snowflakeQuery, "");
      assert.equal(rowsById.get("RO-C")?.snowflakeData, "");
    },
  ],
];

let failed = 0;
for (const [name, check] of checks) {
  try {
    check();
    console.log(`  ok    ${name}`);
  } catch (error) {
    failed++;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${error instanceof Error ? error.message : String(error)}`);
  }
}

console.log(
  failed === 0
    ? `\n${String(checks.length)} passed`
    : `\n${String(failed)} of ${String(checks.length)} FAILED`,
);
if (failed > 0) process.exit(1);
