/**
 * Experiment statistics: two-proportion z-test with a minimum-sample guard,
 * so small or noisy tests are reported as inconclusive rather than "winners".
 */

export interface VariantResult {
  name: string;
  visitors: number;
  conversions: number;
}

export type Verdict = "winner" | "loser" | "inconclusive" | "needs-data";

export interface ExperimentAnalysis {
  rateA: number;
  rateB: number;
  /** Relative lift of B over A. */
  lift: number;
  /** 95% CI of the absolute difference (B − A). */
  ci: [number, number];
  z: number;
  pValue: number;
  /** Visitors per variant needed to detect the observed effect at 80% power. */
  requiredPerVariant: number;
  progress: number;
  verdict: Verdict;
  summary: string;
}

/** Abramowitz–Stegun approximation of the standard normal CDF. */
export function normalCdf(x: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

const Z_ALPHA = 1.959964; // two-sided 95%
const Z_BETA = 0.841621; // 80% power

/** Visitors per variant to detect a relative lift `mde` from baseline `p`. */
export function sampleSizePerVariant(p: number, mde: number) {
  if (p <= 0 || p >= 1 || mde <= 0) return Infinity;
  const p2 = Math.min(p * (1 + mde), 0.9999);
  const pBar = (p + p2) / 2;
  const a = Z_ALPHA * Math.sqrt(2 * pBar * (1 - pBar));
  const b = Z_BETA * Math.sqrt(p * (1 - p) + p2 * (1 - p2));
  return Math.ceil(((a + b) ** 2) / (p2 - p) ** 2);
}

export function analyse(a: VariantResult, b: VariantResult, alpha = 0.05): ExperimentAnalysis {
  const rateA = a.visitors ? a.conversions / a.visitors : 0;
  const rateB = b.visitors ? b.conversions / b.visitors : 0;
  const lift = rateA ? (rateB - rateA) / rateA : 0;

  const pooled = (a.conversions + b.conversions) / Math.max(1, a.visitors + b.visitors);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / Math.max(1, a.visitors) + 1 / Math.max(1, b.visitors)));
  const z = sePooled ? (rateB - rateA) / sePooled : 0;
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));

  const se = Math.sqrt(
    (rateA * (1 - rateA)) / Math.max(1, a.visitors) + (rateB * (1 - rateB)) / Math.max(1, b.visitors),
  );
  const diff = rateB - rateA;
  const ci: [number, number] = [diff - Z_ALPHA * se, diff + Z_ALPHA * se];

  // Power the test for the effect we observed, but never for less than a 5% lift
  // (smaller effects are rarely worth acting on for a small team).
  const mde = Math.max(Math.abs(lift), 0.05);
  const requiredPerVariant = sampleSizePerVariant(rateA || pooled, mde);
  const minVisitors = Math.min(a.visitors, b.visitors);
  const progress = Number.isFinite(requiredPerVariant) ? Math.min(1, minVisitors / requiredPerVariant) : 0;
  const enoughConversions = a.conversions >= 30 && b.conversions >= 30;

  let verdict: Verdict;
  if (!enoughConversions || progress < 0.5) verdict = "needs-data";
  else if (pValue < alpha) verdict = diff > 0 ? "winner" : "loser";
  else verdict = "inconclusive";

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const summary =
    verdict === "winner"
      ? `${b.name} converts ${pct(Math.abs(lift))} better. The difference is statistically meaningful (p ${pValue < 0.001 ? "< 0.001" : `= ${pValue.toFixed(3)}`}).`
      : verdict === "loser"
        ? `${b.name} converts ${pct(Math.abs(lift))} worse. Keep ${a.name}.`
        : verdict === "inconclusive"
          ? `No meaningful difference yet (p = ${pValue.toFixed(2)}). The true effect is likely between ${pct(ci[0])} and ${pct(ci[1])} points.`
          : `Too early to call: ${Math.round(progress * 100)}% of the ~${Number.isFinite(requiredPerVariant) ? requiredPerVariant.toLocaleString() : "—"} visitors per variant needed.`;

  return { rateA, rateB, lift, ci, z, pValue, requiredPerVariant, progress, verdict, summary };
}
