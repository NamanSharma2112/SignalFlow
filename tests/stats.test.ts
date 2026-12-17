import assert from "node:assert/strict";
import { test } from "node:test";
import { analyse, normalCdf, sampleSizePerVariant } from "../src/lib/stats.ts";

// Reference values computed independently with Python's math.erfc (exact normal CDF).
const near = (a: number, b: number, eps: number, msg?: string) => assert.ok(Math.abs(a - b) < eps, `${msg ?? ""} ${a} ≈ ${b}`);

test("normal CDF matches the exact values to 1e-6", () => {
  for (const [x, p] of [[0, 0.5], [0.5, 0.6914625], [1, 0.8413447], [1.96, 0.9750021], [2.5, 0.9937903], [-1.3, 0.0968005]]) near(normalCdf(x), p, 1e-6, `x=${x}`);
});

test("two-proportion z-test: z, two-sided p and 95% CI of the difference", () => {
  const cases: [number, number, number, number, number, number, number, number][] = [
    // a visitors, a conv, b visitors, b conv, z, p, ci low, ci high
    [1000, 100, 1000, 130, 2.1027, 0.03549, 0.00207, 0.05793],
    [1200, 96, 1190, 109, 1.0123, 0.31141, -0.01086, 0.03405],
    [4820, 386, 4790, 445, 2.2355, 0.02538, 0.00158, 0.02406],
  ];
  for (const [av, ac, bv, bc, z, p, lo, hi] of cases) {
    const r = analyse({ name: "A", visitors: av, conversions: ac }, { name: "B", visitors: bv, conversions: bc });
    near(r.z, z, 1e-3, "z");
    near(r.pValue, p, 1e-5, "p");
    near(r.ci[0], lo, 1e-5, "ci low");
    near(r.ci[1], hi, 1e-5, "ci high");
  }
});

test("a non-significant difference is inconclusive or needs data, never a winner", () => {
  const r = analyse({ name: "A", visitors: 1200, conversions: 96 }, { name: "B", visitors: 1190, conversions: 109 });
  assert.notEqual(r.verdict, "winner");
  assert.ok(r.pValue > 0.05);
});

test("too few conversions is 'needs-data' even when p < 0.05", () => {
  const r = analyse({ name: "A", visitors: 200, conversions: 4 }, { name: "B", visitors: 200, conversions: 16 });
  assert.ok(r.pValue < 0.05);
  assert.equal(r.verdict, "needs-data");
});

test("a large, well-powered effect is a winner; the reverse is a loser", () => {
  const a = { name: "A", visitors: 4810, conversions: 2381 };
  const b = { name: "B", visitors: 4795, conversions: 2667 };
  assert.equal(analyse(a, b).verdict, "winner");
  assert.equal(analyse(b, a).verdict, "loser");
});

test("zero visitors does not produce NaN", () => {
  const r = analyse({ name: "A", visitors: 0, conversions: 0 }, { name: "B", visitors: 0, conversions: 0 });
  for (const v of [r.rateA, r.rateB, r.lift, r.z, r.pValue, r.ci[0], r.ci[1]]) assert.ok(Number.isFinite(v));
  assert.equal(r.verdict, "needs-data");
});

test("sample size grows as the effect shrinks, and is infinite for impossible inputs", () => {
  assert.ok(sampleSizePerVariant(0.08, 0.05) > sampleSizePerVariant(0.08, 0.2));
  assert.equal(sampleSizePerVariant(0, 0.1), Infinity);
  assert.equal(sampleSizePerVariant(0.08, 0), Infinity);
});
