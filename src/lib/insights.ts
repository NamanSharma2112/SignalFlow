/**
 * Rule-based growth recommendations. Each rule looks at the current window
 * of data, decides whether it applies, and explains itself with evidence.
 * Deliberately simple and transparent — AI explanations can layer on later.
 */

import {
  channelStats,
  delta,
  kpiValue,
  postEngagement,
  sumStages,
  type DayRow,
  type SocialPost,
} from "./data";
import { analyse } from "./stats";
import type { Experiment } from "./experiments";
import type { TemplateDef } from "./templates";
import { fmtCurrency, fmtDelta, fmtNumber, fmtPercent } from "./format";

export type InsightKind = "opportunity" | "warning" | "win";

export interface Insight {
  id: string;
  kind: InsightKind;
  area: "Funnel" | "Channels" | "Content" | "Experiments" | "Trend";
  title: string;
  body: string;
  evidence: { label: string; value: string }[];
  action: string;
  /** Rough priority 0–100 used for ordering. */
  score: number;
  /** Prefill for "Turn into experiment". */
  experiment?: { name: string; hypothesis: string; metric: string };
  /** One headline figure, always labelled (never a bare percentage). */
  headline?: { value: string; label: string };
  /** Plain-language reading of the evidence, from the counts. */
  evidenceText?: string;
  /** Hypotheses worth checking before changing anything. */
  explanations?: string[];
  /** The test to run next. */
  suggestedTest?: string;
  /** Primary metric and guardrail for that test. */
  measure?: string;
}

/** What usually breaks each step, keyed by the stage being entered. */
const STEP_PLAYBOOK: Record<string, { explanations: string[]; test: string }> = {
  product: {
    explanations: ["Landing page doesn't match the ad or post that sent people.", "Slow first load on mobile.", "No obvious path from the landing page to products."],
    test: "Test a landing page that repeats the ad's promise and links straight to the featured products.",
  },
  cart: {
    explanations: ["Unclear pricing or shipping information.", "Insufficient product information.", "Poor mobile product experience."],
    test: "Test showing shipping information and customer reviews closer to the add-to-cart action.",
  },
  checkout: {
    explanations: ["Shipping costs or taxes appear for the first time in the cart.", "No guest checkout; people are asked to create an account.", "Cart page lacks trust signals (returns, secure payment)."],
    test: "Test showing the full delivered price, and a guest-checkout option, on the cart page.",
  },
  purchase: {
    explanations: ["Preferred payment method missing.", "Form errors or a long checkout form.", "Delivery date or cost surprises at the last step."],
    test: "Test adding an express wallet (Apple Pay / Google Pay) above the card form.",
  },
  enquiry: {
    explanations: ["Contact form asks for too much.", "No clear call to action above the fold.", "Little proof (reviews, case studies) near the form."],
    test: "Test a shorter form with three fields and a review beside it.",
  },
  customer: {
    explanations: ["Slow follow-up on new enquiries.", "Price expectations not set before the call.", "Enquiries from low-intent channels."],
    test: "Test replying to every enquiry within one hour, with pricing in the first reply.",
  },
  click: {
    explanations: ["Link in bio is hard to find or not mentioned in posts.", "Profile doesn't say what people get by clicking.", "Too many links compete for the click."],
    test: "Test a single link with a one-line promise, mentioned at the end of each post.",
  },
};

const GENERIC_PLAYBOOK = {
  explanations: ["The step asks for more effort than people expect.", "Key information is missing at the moment of decision.", "A technical issue on some devices or browsers."],
  test: "Test one change that removes the biggest source of friction on this step.",
};

export function generateInsights(
  t: TemplateDef,
  current: DayRow[],
  previous: DayRow[],
  posts: SocialPost[],
  experiments: Experiment[],
): Insight[] {
  const out: Insight[] = [];
  const stages = sumStages(current);

  // 1. The step that loses the most people. Steps that start from impressions
  // are skipped: almost everyone "drops" there, and it isn't a site problem.
  let worst = { idx: -1, lost: 0, rate: 0, gap: 0 };
  for (let k = 1; k < t.funnel.length; k++) {
    if (t.funnel[k - 1].event === "impression") continue;
    if (!stages[k - 1]) continue;
    const lost = stages[k - 1] - stages[k];
    const rate = stages[k] / stages[k - 1];
    if (lost > worst.lost) worst = { idx: k, lost, rate, gap: (rate - t.funnel[k].benchmark) / t.funnel[k].benchmark };
  }
  if (worst.idx > 0) {
    const from = t.funnel[worst.idx - 1];
    const to = t.funnel[worst.idx];
    const lost = stages[worst.idx - 1] - stages[worst.idx];
    const potential = Math.round(stages[worst.idx - 1] * to.benchmark - stages[worst.idx]);
    const play = STEP_PLAYBOOK[to.id] ?? GENERIC_PLAYBOOK;
    const per100 = (n: number) => {
      const v = stages[0] ? (n / stages[0]) * 100 : 0;
      return v >= 10 ? v.toFixed(0) : v.toFixed(1);
    };
    out.push({
      id: "funnel-leak",
      kind: "warning",
      area: "Funnel",
      title: `Investigate the ${from.label} → ${to.label} drop-off`,
      body: `This step loses more people than any other: ${fmtPercent(worst.rate)} move from ${from.label.toLowerCase()} to ${to.label.toLowerCase()}, against a typical ${fmtPercent(to.benchmark, 0)}.${potential > 0 ? ` Reaching the benchmark would add about ${fmtNumber(potential)} ${to.label.toLowerCase()}s this period.` : ""}`,
      headline: { value: fmtPercent(1 - worst.rate, 0), label: `drop-off from ${from.label.toLowerCase()} to ${to.label.toLowerCase()}` },
      evidenceText: `Per 100 people entering the funnel, ${per100(stages[worst.idx - 1])} reached ${from.label.toLowerCase()}, but only ${per100(stages[worst.idx])} continued to ${to.label.toLowerCase()}.`,
      evidence: [
        { label: "Step conversion", value: fmtPercent(worst.rate) },
        { label: "Benchmark", value: fmtPercent(to.benchmark, 0) },
        { label: "People lost", value: fmtNumber(lost, { compact: true }) },
      ],
      explanations: play.explanations,
      suggestedTest: play.test,
      measure: `${from.label} → ${to.label} conversion, with ${t.funnel[t.funnel.length - 1].label.toLowerCase()} conversion as a guardrail.`,
      action: `Open the funnel explorer on “${to.label}” and test one change to this step.`,
      score: 90,
      experiment: {
        name: `Improve ${from.label} → ${to.label}`,
        hypothesis: `If we reduce friction between ${from.label.toLowerCase()} and ${to.label.toLowerCase()}, more people will reach ${to.label.toLowerCase()}, because the step currently converts below benchmark.`,
        metric: `${from.label} → ${to.label}`,
      },
    });
  }

  // 2. Channels: traffic without conversion, and the hidden gem.
  const stats = channelStats(t, current);
  const avgConv = stats.reduce((a, s) => a + s.conversion * s.share, 0);
  const leaky = stats
    .filter((s) => s.share > 0.12 && s.conversion < avgConv * 0.7)
    .sort((a, b) => a.conversion - b.conversion)[0];
  if (leaky) {
    out.push({
      id: `channel-leaky-${leaky.id}`,
      kind: "opportunity",
      area: "Channels",
      title: `${leaky.label} brings traffic, but few ${t.conversionLabel.toLowerCase()}`,
      body: `${leaky.label} drives ${fmtPercent(leaky.share, 0)} of your audience but converts at ${fmtPercent(leaky.conversion, 2)}, versus ${fmtPercent(avgConv, 2)} on average. The message on the post or ad may not match the page people land on.`,
      evidence: [
        { label: "Traffic share", value: fmtPercent(leaky.share, 0) },
        { label: "Conversion", value: fmtPercent(leaky.conversion, 2) },
        { label: "Average", value: fmtPercent(avgConv, 2) },
      ],
      action: `Send ${leaky.label} traffic to a dedicated landing page that continues the post's message.`,
      score: 80,
      experiment: {
        name: `${leaky.label} message-match landing page`,
        hypothesis: `If ${leaky.label} visitors land on a page that repeats the promise of the post, conversion will rise because the jump from social to site feels continuous.`,
        metric: `${leaky.label} conversion`,
      },
    });
  }
  const gem = stats
    .filter((s) => s.conversion > avgConv * 1.3)
    .sort((a, b) => b.conversion - a.conversion)[0];
  if (gem) {
    out.push({
      id: `channel-gem-${gem.id}`,
      kind: "win",
      area: "Channels",
      title: `${gem.label} converts ${(gem.conversion / Math.max(avgConv, 1e-9)).toFixed(1)}× better than average`,
      body: `Only ${fmtPercent(gem.share, 0)} of traffic comes from ${gem.label}, but it produces ${t.conversionLabel.toLowerCase()} at ${fmtPercent(gem.conversion, 2)}.${gem.spend ? ` Cost per conversion: ${fmtCurrency(gem.costPerConversion)}.` : ""} It is your most efficient channel to scale.`,
      evidence: [
        { label: "Conversion", value: fmtPercent(gem.conversion, 2) },
        { label: "Traffic share", value: fmtPercent(gem.share, 0) },
        { label: t.conversionLabel, value: fmtNumber(gem.stages[gem.stages.length - 1]) },
      ],
      action: `Shift budget or posting time toward ${gem.label} and track if quality holds as volume grows.`,
      score: 70,
    });
  }

  // 3. Trend: top line moving.
  const kpi = t.kpis[0];
  const cur = kpiValue(t, kpi.id, current);
  const prev = kpiValue(t, kpi.id, previous);
  const d = delta(cur, prev);
  if (Math.abs(d) > 0.05) {
    out.push({
      id: "trend",
      kind: d > 0 ? "win" : "warning",
      area: "Trend",
      title: `${kpi.label} ${d > 0 ? "up" : "down"} ${fmtDelta(d)} on the previous period`,
      body:
        d > 0
          ? `Growth is coming mostly from ${stats[0].label} and ${stats[1]?.label ?? "other channels"}. Check that conversion is keeping pace, so new audience isn't only vanity reach.`
          : `Fewer people are arriving than before. Look at which channel fell the most before changing anything on the site.`,
      evidence: [
        { label: "This period", value: fmtNumber(cur, { compact: true }) },
        { label: "Previous", value: fmtNumber(prev, { compact: true }) },
      ],
      action: d > 0 ? "Compare conversion rate over the same period." : "Open Campaigns to find the channel that dropped.",
      score: 50,
    });
  }

  // 4. Content: which format earns profile visits (not just likes).
  if (posts.length >= 6) {
    const byType = new Map<string, { reach: number; profile: number; eng: number; n: number }>();
    for (const p of posts) {
      const v = byType.get(p.type) ?? { reach: 0, profile: 0, eng: 0, n: 0 };
      v.reach += p.reach;
      v.profile += p.profileVisits;
      v.eng += postEngagement(p);
      v.n++;
      byType.set(p.type, v);
    }
    const rows = [...byType.entries()].map(([type, v]) => ({
      type,
      profileRate: v.reach ? v.profile / v.reach : 0,
      avgReach: v.reach / v.n,
    }));
    const best = [...rows].sort((a, b) => b.profileRate - a.profileRate)[0];
    const reachKing = [...rows].sort((a, b) => b.avgReach - a.avgReach)[0];
    if (best && reachKing && best.type !== reachKing.type) {
      out.push({
        id: "content-format",
        kind: "opportunity",
        area: "Content",
        title: `${best.type}s win profile visits; ${reachKing.type}s only win reach`,
        body: `${reachKing.type}s reach the most people, but ${best.type}s turn ${fmtPercent(best.profileRate, 1)} of viewers into profile visits — ${(best.profileRate / Math.max(rows.find((r) => r.type === reachKing.type)!.profileRate, 1e-9)).toFixed(1)}× the rate. Reach is a vanity metric if nobody follows through.`,
        evidence: [
          { label: `${best.type} → profile`, value: fmtPercent(best.profileRate, 1) },
          { label: `${reachKing.type} avg reach`, value: fmtNumber(reachKing.avgReach, { compact: true }) },
        ],
        action: `Use ${reachKing.type}s for discovery and end each with a pointer to a ${best.type.toLowerCase()} or your link.`,
        score: t.id === "creator" ? 85 : 45,
        experiment: {
          name: `${reachKing.type} with ${best.type.toLowerCase()} follow-up`,
          hypothesis: `If high-reach ${reachKing.type.toLowerCase()}s end with a call to action pointing at deeper ${best.type.toLowerCase()} content, profile visits per view will rise.`,
          metric: "View → profile visit",
        },
      });
    }
  }

  // 5. Experiments ready to call or stuck.
  for (const e of experiments) {
    if (e.status !== "Running") continue;
    const a = analyse(e.a, e.b);
    if (a.verdict === "winner" || a.verdict === "loser") {
      out.push({
        id: `exp-${e.id}`,
        kind: "win",
        area: "Experiments",
        title: `“${e.name}” is ready to call`,
        body: a.summary,
        evidence: [
          { label: "Lift", value: fmtDelta(a.lift) },
          { label: "p-value", value: a.pValue.toFixed(3) },
        ],
        action: "Stop the test, roll out the winner and document what you learned.",
        score: 75,
      });
    } else if (a.verdict === "needs-data" && a.progress < 0.3) {
      out.push({
        id: `exp-slow-${e.id}`,
        kind: "warning",
        area: "Experiments",
        title: `“${e.name}” needs far more traffic`,
        body: `${a.summary} At this pace the test may never reach a reliable answer; consider testing a bolder change.`,
        evidence: [{ label: "Progress", value: fmtPercent(a.progress, 0) }],
        action: "Test a bigger change or move the test to a higher-traffic page.",
        score: 40,
      });
    }
  }

  return out.sort((a, b) => b.score - a.score);
}
