/**
 * Funnel step maths. Every rate is computed from counts, never typed in.
 *
 * Definitions (one denominator everywhere):
 * - step rate of step i = count[i] / count[i - 1]   (people who reached i, out of those who reached i - 1)
 * - drop rate            = 1 − step rate
 * - lost                 = count[i - 1] − count[i]
 * - overall conversion   = count[last] / count[0]
 *
 * A count is "missing" when it is null, undefined, NaN, negative or infinite. A step whose
 * previous count is 0 or missing has no rate (null), never 0% or Infinity. A count that is
 * higher than the step before it usually means repeated events or a stage fired without the
 * earlier one; it is flagged, and its rate is still reported as measured.
 */

export interface FunnelStage {
  name: string;
  count: number | null | undefined;
}

export type StepIssue = "missing-count" | "no-entrants" | "more-than-previous";

export interface FunnelStep {
  from: string;
  to: string;
  fromCount: number | null;
  toCount: number | null;
  /** count[i] / count[i - 1], or null when it can't be computed. */
  rate: number | null;
  /** 1 − rate, or null. */
  dropRate: number | null;
  /** count[i - 1] − count[i] (negative when the later step is larger), or null. */
  lost: number | null;
  issues: StepIssue[];
}

export interface FunnelSummary {
  steps: FunnelStep[];
  /** count[last] / count[0], or null. */
  overall: number | null;
  /** Index into steps of the step that loses the most people (largest `lost`), or -1. */
  biggestLeak: number;
  /** Index into steps of the step with the lowest rate, or -1. */
  lowestRate: number;
}

export function cleanCount(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}

export function funnelSteps(stages: FunnelStage[]): FunnelSummary {
  const counts = stages.map((s) => cleanCount(s.count));
  const steps: FunnelStep[] = [];
  for (let i = 1; i < stages.length; i++) {
    const a = counts[i - 1];
    const b = counts[i];
    const issues: StepIssue[] = [];
    if (a === null || b === null) issues.push("missing-count");
    else if (a === 0) issues.push("no-entrants");
    else if (b > a) issues.push("more-than-previous");
    const rate = a !== null && b !== null && a > 0 ? b / a : null;
    steps.push({
      from: stages[i - 1].name,
      to: stages[i].name,
      fromCount: a,
      toCount: b,
      rate,
      dropRate: rate === null ? null : 1 - rate,
      lost: a !== null && b !== null ? a - b : null,
      issues,
    });
  }

  const first = counts[0];
  const last = counts[counts.length - 1];
  const overall = stages.length > 1 && first !== null && last !== null && first > 0 ? last / first : null;

  let biggestLeak = -1;
  let lowestRate = -1;
  steps.forEach((s, i) => {
    if (s.lost !== null && s.lost > 0 && (biggestLeak < 0 || s.lost > (steps[biggestLeak].lost ?? -Infinity))) biggestLeak = i;
    if (s.rate !== null && (lowestRate < 0 || s.rate < (steps[lowestRate].rate ?? Infinity))) lowestRate = i;
  });

  return { steps, overall, biggestLeak, lowestRate };
}

/** "58.9%" style, or "—" when there is no rate. */
export function fmtRate(rate: number | null, digits = 1) {
  return rate === null ? "—" : `${(rate * 100).toFixed(digits)}%`;
}
