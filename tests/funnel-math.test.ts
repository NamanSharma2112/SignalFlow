import assert from "node:assert/strict";
import { test } from "node:test";
import { fmtRate, funnelSteps } from "../src/lib/funnel-math.ts";

const close = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("step rate is count[i] / count[i-1], one denominator throughout", () => {
  const { steps, overall } = funnelSteps([
    { name: "Landing", count: 1906 },
    { name: "Product", count: 1123 },
    { name: "Cart", count: 300 },
    { name: "Checkout", count: 170 },
    { name: "Purchase", count: 101 },
  ]);
  assert.deepEqual(steps.map((s) => fmtRate(s.rate)), ["58.9%", "26.7%", "56.7%", "59.4%"]);
  assert.deepEqual(steps.map((s) => [s.fromCount, s.toCount]), [[1906, 1123], [1123, 300], [300, 170], [170, 101]]);
  assert.deepEqual(steps.map((s) => s.lost), [783, 823, 130, 69]);
  close(steps[1].dropRate, 1 - 300 / 1123);
  close(overall, 101 / 1906);
});

test("biggest leak is the step that loses the most people; lowest rate is reported separately", () => {
  const f = funnelSteps([
    { name: "A", count: 10000 },
    { name: "B", count: 4000 },
    { name: "C", count: 3500 },
    { name: "D", count: 100 },
  ]);
  assert.equal(f.biggestLeak, 0); // 6,000 lost
  assert.equal(f.lowestRate, 2); // 100 / 3,500
});

test("zero sessions: no rate, never 0% or Infinity", () => {
  const f = funnelSteps([
    { name: "A", count: 0 },
    { name: "B", count: 0 },
    { name: "C", count: 0 },
  ]);
  assert.deepEqual(f.steps.map((s) => s.rate), [null, null]);
  assert.deepEqual(f.steps.map((s) => s.issues), [["no-entrants"], ["no-entrants"]]);
  assert.equal(f.overall, null);
  assert.equal(f.biggestLeak, -1);
  assert.equal(fmtRate(f.steps[0].rate), "—");
});

test("a later stage of zero after real traffic is a 0% step, not missing", () => {
  const f = funnelSteps([
    { name: "A", count: 50 },
    { name: "B", count: 0 },
  ]);
  assert.equal(f.steps[0].rate, 0);
  assert.deepEqual(f.steps[0].issues, []);
  assert.equal(f.overall, 0);
});

test("missing stages: null, undefined, NaN, negative and Infinity are flagged and give no rate", () => {
  for (const bad of [null, undefined, Number.NaN, -5, Number.POSITIVE_INFINITY]) {
    const f = funnelSteps([
      { name: "A", count: 100 },
      { name: "B", count: bad },
      { name: "C", count: 20 },
    ]);
    assert.deepEqual(f.steps.map((s) => s.rate), [null, null], String(bad));
    assert.deepEqual(f.steps.map((s) => s.issues), [["missing-count"], ["missing-count"]]);
    close(f.overall, 0.2);
  }
});

test("repeated events: a stage larger than the one before is flagged, rate still as measured", () => {
  const f = funnelSteps([
    { name: "View", count: 100 },
    { name: "Add to cart", count: 140 },
    { name: "Purchase", count: 30 },
  ]);
  assert.deepEqual(f.steps[0].issues, ["more-than-previous"]);
  close(f.steps[0].rate, 1.4);
  assert.equal(f.steps[0].lost, -40);
  assert.equal(f.biggestLeak, 1);
});

test("one stage or none: no steps, no overall", () => {
  assert.deepEqual(funnelSteps([{ name: "A", count: 10 }]), { steps: [], overall: null, biggestLeak: -1, lowestRate: -1 });
  assert.deepEqual(funnelSteps([]), { steps: [], overall: null, biggestLeak: -1, lowestRate: -1 });
});
