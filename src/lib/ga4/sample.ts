import { rng } from "@/lib/data";
import type { Ga4Day, Ga4Report, Ga4Totals } from "./types";

/**
 * A GA4-shaped report from a seeded generator: what the dashboard shows until
 * a property is connected. Same input, same numbers.
 */
export function sampleGa4Report(days: number): Ga4Report {
  const r = rng("ga4-sample", days);
  const dayOf = (offset: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - offset);
    return d;
  };
  const usersOn = (d: Date, trend: number) => {
    const weekday = d.getUTCDay();
    const weekly = weekday === 0 || weekday === 6 ? 0.72 : 1;
    return Math.round(1180 * trend * weekly * (0.86 + r() * 0.28));
  };
  const shape = (users: number) => {
    const sessions = Math.round(users * (1.24 + r() * 0.1));
    return {
      users,
      sessions,
      views: Math.round(sessions * (2.6 + r() * 0.5)),
      keyEvents: Math.round(sessions * (0.021 + r() * 0.008)),
      engagementRate: 0.57 + r() * 0.08,
    };
  };

  const trend: Ga4Day[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = dayOf(i);
    const progress = 1 - i / Math.max(1, days);
    const cur = shape(usersOn(d, 1.04 + progress * 0.12));
    const prev = shape(usersOn(dayOf(i + days), 0.96 + progress * 0.06));
    trend.push({ date: d.toISOString().slice(0, 10), ...cur, previous: prev });
  }

  const sum = (pick: (d: Ga4Day) => number) => trend.reduce((s, d) => s + pick(d), 0);
  const sumPrev = (pick: (d: NonNullable<Ga4Day["previous"]>) => number) => trend.reduce((s, d) => s + (d.previous ? pick(d.previous) : 0), 0);
  // Users are not additive across days: a returning visitor counts once.
  const dedupe = days <= 7 ? 0.82 : days <= 30 ? 0.64 : 0.5;
  const current: Ga4Totals = {
    users: Math.round(sum((d) => d.users) * dedupe),
    sessions: sum((d) => d.sessions),
    views: sum((d) => d.views),
    keyEvents: sum((d) => d.keyEvents),
    engagementRate: 0.612,
    avgSessionDuration: 154,
  };
  const previous: Ga4Totals = {
    users: Math.round(sumPrev((d) => d.users) * dedupe),
    sessions: sumPrev((d) => d.sessions),
    views: sumPrev((d) => d.views),
    keyEvents: sumPrev((d) => d.keyEvents),
    engagementRate: 0.588,
    avgSessionDuration: 147,
  };

  const channelMix = [
    ["Organic Search", 0.36, 0.024, 0.66],
    ["Direct", 0.22, 0.029, 0.61],
    ["Paid Search", 0.14, 0.031, 0.58],
    ["Organic Social", 0.11, 0.009, 0.47],
    ["Referral", 0.07, 0.022, 0.63],
    ["Email", 0.06, 0.041, 0.71],
    ["Paid Social", 0.04, 0.012, 0.44],
  ] as const;
  const channels = channelMix.map(([name, share, conv, engaged]) => {
    const sessions = Math.round(current.sessions * share);
    return { name, sessions, keyEvents: Math.round(sessions * conv), engagementRate: engaged };
  });

  const pageMix = [
    ["/", 0.24],
    ["/collections/linen", 0.13],
    ["/products/linen-shirt", 0.09],
    ["/products/wide-trousers", 0.07],
    ["/cart", 0.06],
    ["/blog/how-to-care-for-linen", 0.05],
    ["/checkout", 0.03],
    ["/about", 0.02],
  ] as const;
  const pages = pageMix.map(([path, share]) => ({ path, views: Math.round(current.views * share), users: Math.round(current.users * share * 1.6) }));

  const u = current.users;
  const eventMix: [string, number, number][] = [
    ["page_view", current.views, u],
    ["session_start", current.sessions, u],
    ["user_engagement", Math.round(current.sessions * 1.4), Math.round(u * 0.7)],
    ["scroll", Math.round(current.views * 0.38), Math.round(u * 0.52)],
    ["first_visit", Math.round(u * 0.71), Math.round(u * 0.71)],
    ["view_item", Math.round(current.views * 0.31), Math.round(u * 0.56)],
    ["click", Math.round(current.sessions * 0.21), Math.round(u * 0.19)],
    ["add_to_cart", Math.round(u * 0.11), Math.round(u * 0.081)],
    ["form_start", Math.round(u * 0.06), Math.round(u * 0.052)],
    ["begin_checkout", Math.round(u * 0.046), Math.round(u * 0.038)],
    ["generate_lead", Math.round(u * 0.024), Math.round(u * 0.021)],
    ["sign_up", Math.round(u * 0.019), Math.round(u * 0.018)],
    ["purchase", Math.round(u * 0.021), Math.round(u * 0.019)],
  ];
  const events = eventMix.map(([name, count, users]) => ({ name, count, users })).sort((a, b) => b.count - a.count);

  return { source: "sample", propertyId: "sample", days, fetchedAt: Date.now(), totals: { current, previous }, trend, channels, pages, events };
}
