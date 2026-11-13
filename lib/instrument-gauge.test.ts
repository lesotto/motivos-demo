/**
 * Nest-style dial geometry + overview label tests.
 */
import assert from "node:assert/strict";

import {
  buildGaugeTicks,
  clamp01,
  CONVERSION_GAUGE_FULL_PERCENT,
  describeGaugeArc,
  formatRosDateLabel,
  formatUpdatedLabel,
  pointOnGaugeArc,
  polar,
  GAUGE_ARC_START_DEG,
  toGaugeProgress,
} from "@/lib/instrument-gauge";

assert.equal(clamp01(-1), 0);
assert.equal(clamp01(2), 1);
assert.equal(toGaugeProgress(50, CONVERSION_GAUGE_FULL_PERCENT), 0.5);

const start = polar(100, 40, GAUGE_ARC_START_DEG);
const onArc = pointOnGaugeArc(100, 40, 0);
assert.equal(start.x, onArc.x);
assert.equal(start.y, onArc.y);
assert.match(describeGaugeArc(100, 40), /^M /);

const ticks = buildGaugeTicks(100, 40, 6);
assert.equal(ticks.length, 52);
assert.equal(ticks[0]?.ratio, 0);
assert.equal(ticks[ticks.length - 1]?.ratio, 1);
for (const tick of ticks) {
  assert.equal(tick.a.x, Math.round(tick.a.x * 1000) / 1000);
}

const now = Date.now();
assert.equal(
  formatUpdatedLabel(new Date(now - 15_000).toISOString()),
  "just now",
);
assert.equal(formatUpdatedLabel("bad"), "just now");
assert.equal(formatRosDateLabel("bad"), "");
assert.match(formatRosDateLabel("2026-03-15T12:00:00.000Z"), /2026/);

console.log("instrument-gauge tests passed");
