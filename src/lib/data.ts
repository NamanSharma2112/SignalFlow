/**
 * Deterministic sample-data engine.
 *
 * Everything here is generated from a seeded PRNG so the same workspace shows
 * the same numbers on every visit, while still looking like real traffic:
 * weekly seasonality, a long-run trend, per-channel quality differences and
 * a campaign spike. All of it is clearly labelled as sample data in the UI.
 */

import {
  TEMPLATES,
  type ChannelDef,
  type TemplateDef,
  type TemplateId,
} from "./templates";

/* ------------------------------------------------------------------ PRNG */

function hashString(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rng(...parts: (string | number)[]) {
  return mulberry32(hashString(parts.join(":")));
}

/** Roughly normal noise in [-1, 1]. */
function noise(r: () => number) {
  return (r() + r() + r() - 1.5) / 1.5;
}

/* ------------------------------------------------------------ Date utils */

export const DAY = 86_400_000;

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/* --------------------------------------------------------------- Ranges */

export type RangeId = "7d" | "30d" | "90d";

export const RANGES: { id: RangeId; label: string; days: number }[] = [
  { id: "7d", label: "7D", days: 7 },
  { id: "30d", label: "30D", days: 30 },
  { id: "90d", label: "90D", days: 90 },
];

export function rangeDays(id: RangeId) {
  return RANGES.find((r) => r.id === id)?.days ?? 30;
}

/* ------------------------------------------------------------ Day rows */

export interface DayRow {
  date: Date;
  /** Funnel stage totals, aligned with template.funnel. */
  stages: number[];
  /** Funnel stage totals per channel id. */
  byChannel: Record<string, number[]>;
  engaged: number;
  spend: number;
  revenue: number;
}

const HISTORY_DAYS = 180;

const WEEKLY: Record<TemplateId, number[]> = {
  // Sun … Sat
  business: [0.62, 1.08, 1.12, 1.1, 1.06, 0.98, 0.66],
  ecommerce: [1.18, 0.92, 0.9, 0.94, 0.98, 1.04, 1.16],
  creator: [1.12, 0.96, 0.98, 1.0, 0.97, 1.02, 1.08],
};

/** Long-run trend per channel: how much it grows across the history. */
const CHANNEL_TREND: Record<string, number> = {
  search: 0.28,
  "google-ads": 0.05,
  linkedin: 0.4,
  instagram: 0.35,
  tiktok: 0.6,
  youtube: 0.45,
  referral: 0.1,
  email: 0.2,
  direct: 0.12,
};

function channelStages(
  t: TemplateDef,
  ch: ChannelDef,
  top: number,
  r: () => number,
  dayIndex: number,
): number[] {
  const out: number[] = [];
  const trend = 1 + (CHANNEL_TREND[ch.id] ?? 0.15) * (dayIndex / HISTORY_DAYS);
  let prev = top * ch.share * trend * (1 + noise(r) * 0.12);
  // Fractional on purpose: per-day rounding would zero out small channels.
  out.push(prev);
  for (let k = 1; k < t.funnel.length; k++) {
    const stage = t.funnel[k];
    // Quality bends conversion after the first click-through.
    const q = k === 1 ? Math.sqrt(ch.quality) : ch.quality;
    let rate = stage.rate * q * (1 + noise(r) * 0.18);
    // A shipped checkout fix lifts e-commerce checkout completion late in the period.
    if (t.id === "ecommerce" && stage.id === "purchase" && dayIndex > HISTORY_DAYS - 24) {
      rate *= 1.12;
    }
    rate = Math.min(rate, 0.95);
    prev = prev * rate;
    out.push(prev);
  }
  return out;
}

const cache = new Map<string, DayRow[]>();

/** 180 days of history ending on `anchor` (inclusive). */
export function generateHistory(id: TemplateId, anchor: Date): DayRow[] {
  const end = startOfDay(anchor);
  const key = `${id}:${dayKey(end)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const t = TEMPLATES[id];
  const rows: DayRow[] = [];
  for (let i = 0; i < HISTORY_DAYS; i++) {
    const date = new Date(end.getTime() - (HISTORY_DAYS - 1 - i) * DAY);
    // Seed on the calendar date so a day keeps its numbers as time moves on.
    const r = rng(id, dayKey(date));
    const progress = i / HISTORY_DAYS;
    const weekly = WEEKLY[id][date.getDay()];
    // Campaign spike roughly five weeks ago, decaying over ~10 days.
    const sinceSpike = i - (HISTORY_DAYS - 36);
    const spike = sinceSpike >= 0 ? 1 + 0.45 * Math.exp(-sinceSpike / 4) : 1;
    const top = t.baseVolume * (1 + 0.18 * progress) * weekly * spike * (1 + noise(r) * 0.06);

    const byChannel: Record<string, number[]> = {};
    const stages = new Array(t.funnel.length).fill(0);
    let spend = 0;
    for (const ch of t.channels) {
      const s = channelStages(t, ch, top, r, i);
      byChannel[ch.id] = s;
      s.forEach((v, k) => (stages[k] += v));
      spend += (ch.spend / 30) * weekly * (sinceSpike >= 0 && sinceSpike < 10 ? 1.6 : 1) * (1 + noise(r) * 0.05);
    }

    let engaged: number;
    if (id === "ecommerce") engaged = stages[1];
    else if (id === "creator") engaged = Math.round(stages[0] * (0.047 + noise(r) * 0.006 + progress * 0.008));
    else engaged = Math.round(stages[1] * (0.52 + noise(r) * 0.04));

    const last = stages[stages.length - 1];
    const revenue = Math.round(last * t.value * (1 + noise(r) * 0.15));

    rows.push({ date, stages: stages.map((v) => Math.round(v)), byChannel, engaged, spend: Math.round(spend), revenue });
  }
  cache.set(key, rows);
  return rows;
}

export function windowRows(rows: DayRow[], days: number) {
  const current = rows.slice(-days);
  const previous = rows.slice(-days * 2, -days);
  return { current, previous };
}

/* ----------------------------------------------------------- Aggregates */

export function sumStages(rows: DayRow[], channel?: string): number[] {
  const n = rows[0]?.stages.length ?? 0;
  const out = new Array(n).fill(0);
  for (const r of rows) {
    const src = channel ? r.byChannel[channel] : r.stages;
    src?.forEach((v, k) => (out[k] += v));
  }
  return out;
}

const PAID = (t: TemplateDef) => t.channels.filter((c) => c.spend > 0).map((c) => c.id);

export function kpiValue(t: TemplateDef, kpiId: string, rows: DayRow[]): number {
  if (!rows.length) return 0;
  const s = sumStages(rows);
  const engaged = rows.reduce((a, r) => a + r.engaged, 0);
  switch (kpiId) {
    case "visits":
      return t.id === "ecommerce" ? s[0] : s[1];
    case "reach":
      return s[0];
    case "profile":
      return s[1];
    case "clicks":
      return s[2];
    case "leads":
      return s[2];
    case "customers":
      return s[s.length - 1];
    case "engagement": {
      const denom = t.id === "business" ? s[1] : s[0];
      return denom ? engaged / denom : 0;
    }
    case "conversion":
      return s[0] ? s[s.length - 1] / s[0] : 0;
    case "revenue":
      return rows.reduce((a, r) => a + r.revenue, 0);
    case "cpl": {
      const paid = PAID(t);
      const spend = rows.reduce((a, r) => a + r.spend, 0);
      let leads = 0;
      for (const r of rows) for (const c of paid) leads += r.byChannel[c]?.[2] ?? 0;
      return leads ? spend / leads : 0;
    }
    default:
      return 0;
  }
}

export function delta(current: number, previous: number) {
  if (!previous) return 0;
  return (current - previous) / previous;
}

/** Daily series for a KPI, for sparklines and the main chart. */
export function kpiSeries(t: TemplateDef, kpiId: string, rows: DayRow[]) {
  return rows.map((r) => ({ date: r.date, value: kpiValue(t, kpiId, [r]) }));
}

/** Weekly buckets for long ranges keep the chart readable. */
export function bucketRows(rows: DayRow[], size: number): DayRow[] {
  if (size <= 1) return rows;
  const out: DayRow[] = [];
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    const stages = sumStages(chunk);
    const byChannel: Record<string, number[]> = {};
    for (const key of Object.keys(chunk[0].byChannel)) byChannel[key] = sumStages(chunk, key);
    out.push({
      date: chunk[0].date,
      stages,
      byChannel,
      engaged: chunk.reduce((a, r) => a + r.engaged, 0),
      spend: chunk.reduce((a, r) => a + r.spend, 0),
      revenue: chunk.reduce((a, r) => a + r.revenue, 0),
    });
  }
  return out;
}

export interface ChannelStat {
  id: string;
  label: string;
  stages: number[];
  spend: number;
  /** Conversion from the first post-click stage to the last stage. */
  conversion: number;
  /** Share of top-of-funnel traffic. */
  share: number;
  costPerConversion: number;
}

export function channelStats(t: TemplateDef, rows: DayRow[]): ChannelStat[] {
  const total = sumStages(rows);
  const days = rows.length;
  return t.channels
    .map((ch) => {
      const stages = sumStages(rows, ch.id);
      const last = stages[stages.length - 1];
      const spend = Math.round((ch.spend / 30) * days);
      return {
        id: ch.id,
        label: ch.label,
        stages,
        spend,
        conversion: stages[1] ? last / stages[1] : 0,
        share: total[0] ? stages[0] / total[0] : 0,
        costPerConversion: last && spend ? spend / last : 0,
      };
    })
    .sort((a, b) => b.stages[0] - a.stages[0]);
}

/* ------------------------------------------------- Breakdown dimensions */

export const DEVICES = ["Mobile", "Desktop", "Tablet"] as const;

/** Device split of a stage, mobile leaks more on later steps. */
export function deviceSplit(t: TemplateDef, stages: number[], stageIndex: number) {
  const r = rng(t.id, "device", stageIndex);
  const mobileBias = 0.64 - stageIndex * 0.045 + noise(r) * 0.02;
  const tablet = 0.06 + noise(r) * 0.01;
  const desktop = 1 - mobileBias - tablet;
  const v = stages[stageIndex] ?? 0;
  return [
    { label: "Mobile", value: Math.round(v * mobileBias) },
    { label: "Desktop", value: Math.round(v * desktop) },
    { label: "Tablet", value: Math.round(v * tablet) },
  ];
}

/* ------------------------------------------------------------ Campaigns */

export interface Campaign {
  id: string;
  name: string;
  channel: string;
  status: "Live" | "Paused" | "Ended";
  utm: { source: string; medium: string; campaign: string; content?: string };
  spend: number;
  clicks: number;
  visits: number;
  leads: number;
  conversions: number;
  revenue: number;
}

const CAMPAIGN_NAMES: Record<TemplateId, [string, string, string][]> = {
  business: [
    ["Spring service launch", "google-ads", "cpc"],
    ["Founder story carousel", "linkedin", "paid_social"],
    ["Local reels push", "instagram", "paid_social"],
    ["Monthly newsletter", "email", "email"],
    ["Case study retargeting", "linkedin", "paid_social"],
  ],
  ecommerce: [
    ["Holiday gift guide", "google-ads", "cpc"],
    ["UGC unboxing reels", "instagram", "paid_social"],
    ["Creator collab drop", "tiktok", "paid_social"],
    ["Abandoned cart flow", "email", "email"],
    ["New arrivals spotlight", "instagram", "paid_social"],
  ],
  creator: [
    ["30-day challenge series", "instagram", "social"],
    ["Behind the scenes shorts", "tiktok", "social"],
    ["Deep-dive tutorial", "youtube", "video"],
    ["Career lessons thread", "linkedin", "social"],
    ["Newsletter giveaway", "instagram", "social"],
  ],
};

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function campaigns(t: TemplateDef, rows: DayRow[]): Campaign[] {
  const stats = channelStats(t, rows);
  return CAMPAIGN_NAMES[t.id].map(([name, channel, medium], i) => {
    const r = rng(t.id, "campaign", name);
    const ch = stats.find((s) => s.id === channel);
    const frac = 0.25 + r() * 0.35;
    const s = ch?.stages ?? [0, 0, 0, 0];
    const visitsIdx = t.id === "ecommerce" ? 0 : 1;
    const visits = Math.round((s[visitsIdx] ?? 0) * frac);
    const clicks = Math.round(visits * (1.12 + r() * 0.2));
    const leads = Math.round((s[2] ?? 0) * frac);
    const conversions = Math.round((s[s.length - 1] ?? 0) * frac);
    const spend = Math.round((ch?.spend ?? 0) * frac);
    return {
      id: `${t.id}-c${i}`,
      name,
      channel,
      status: i === 2 ? "Paused" : i === 4 && t.id !== "creator" ? "Ended" : "Live",
      utm: { source: channel.replace("-ads", ""), medium, campaign: slug(name) },
      spend,
      clicks,
      visits,
      leads,
      conversions,
      revenue: Math.round(conversions * t.value * (0.9 + r() * 0.3)),
    };
  });
}

/* -------------------------------------------------------- Attribution */

export function attributionFlow(t: TemplateDef, rows: DayRow[]) {
  const stats = channelStats(t, rows).slice(0, 5);
  const pages: Record<TemplateId, string[]> = {
    business: ["Home", "Services", "Case studies"],
    ecommerce: ["Home", "Product pages", "Collections"],
    creator: ["Link in bio", "Newsletter page", "Free guide"],
  };
  const outcomes: Record<TemplateId, [string, string]> = {
    business: ["Enquiry", "Left"],
    ecommerce: ["Purchase", "Left"],
    creator: ["Subscribed", "Left"],
  };
  const landing = pages[t.id];
  const nodes = [
    ...stats.map((s) => ({ name: s.label, category: "source" as const })),
    ...landing.map((name) => ({ name, category: "landing" as const })),
    { name: outcomes[t.id][0], category: "outcome" as const },
    { name: outcomes[t.id][1], category: "outcome" as const },
  ];
  const links: { source: number; target: number; value: number }[] = [];
  const landingTotals = landing.map(() => ({ in: 0, conv: 0 }));
  stats.forEach((s, si) => {
    const r = rng(t.id, "attr", s.id);
    const w = [0.45 + r() * 0.2, 0.25 + r() * 0.15, 0.1 + r() * 0.1];
    const sum = w.reduce((a, b) => a + b, 0);
    const visitsIdx = t.id === "ecommerce" ? 0 : 1;
    const v = s.stages[visitsIdx];
    const conv = s.stages[s.stages.length - 1] * (t.id === "business" ? 4 : 1);
    w.forEach((x, li) => {
      const value = Math.round((v * x) / sum);
      links.push({ source: si, target: stats.length + li, value });
      landingTotals[li].in += value;
      landingTotals[li].conv += Math.round((conv * x) / sum);
    });
  });
  const convIndex = stats.length + landing.length;
  landingTotals.forEach((l, li) => {
    links.push({ source: stats.length + li, target: convIndex, value: Math.max(1, l.conv) });
    links.push({ source: stats.length + li, target: convIndex + 1, value: Math.max(1, l.in - l.conv) });
  });
  return { nodes, links };
}

/* ------------------------------------------------------------- Social */

export type Platform = "Instagram" | "TikTok" | "YouTube" | "LinkedIn";
export const PLATFORMS: Platform[] = ["Instagram", "TikTok", "YouTube", "LinkedIn"];

export type ContentType = "Reel" | "Carousel" | "Photo" | "Short" | "Long-form" | "Text post";

export interface SocialPost {
  id: string;
  date: Date;
  platform: Platform;
  type: ContentType;
  title: string;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  profileVisits: number;
  linkClicks: number;
  source: "sample" | "import";
}

const TYPE_PROFILE: Record<ContentType, { reach: number; eng: number; saves: number; profile: number; platforms: Platform[] }> = {
  Reel: { reach: 1.6, eng: 0.9, saves: 0.5, profile: 0.7, platforms: ["Instagram"] },
  Carousel: { reach: 0.8, eng: 1.3, saves: 2.4, profile: 1.9, platforms: ["Instagram", "LinkedIn"] },
  Photo: { reach: 0.6, eng: 0.8, saves: 0.6, profile: 0.8, platforms: ["Instagram"] },
  Short: { reach: 1.9, eng: 0.8, saves: 0.3, profile: 0.5, platforms: ["TikTok", "YouTube"] },
  "Long-form": { reach: 0.7, eng: 1.1, saves: 1.2, profile: 2.2, platforms: ["YouTube"] },
  "Text post": { reach: 0.5, eng: 1.2, saves: 0.9, profile: 1.6, platforms: ["LinkedIn"] },
};

const TITLES: Record<TemplateId, string[]> = {
  business: [
    "How we cut onboarding time in half",
    "Meet the team behind the work",
    "3 mistakes clients make before hiring",
    "Before / after: a client redesign",
    "What a week at the studio looks like",
    "Pricing explained in 60 seconds",
    "Client testimonial: Northwind",
    "Our process, step by step",
  ],
  ecommerce: [
    "Unboxing the winter collection",
    "5 ways to style the linen shirt",
    "How it's made: ceramic mugs",
    "Gift guide under $50",
    "Customer photos of the week",
    "Restock alert: bestsellers are back",
    "Care guide for your new jacket",
    "Founders pick their favourites",
  ],
  creator: [
    "I tried waking up at 5am for 30 days",
    "The editing workflow I wish I knew sooner",
    "10 tools I use every single day",
    "What I learned from 100k followers",
    "My honest camera gear breakdown",
    "Q&A: how I plan a month of content",
    "Day in the life of a full-time creator",
    "The thumbnail test that doubled my views",
  ],
};

export function socialPosts(id: TemplateId, anchor: Date): SocialPost[] {
  const end = startOfDay(anchor).getTime();
  const types = Object.keys(TYPE_PROFILE) as ContentType[];
  const base = id === "creator" ? 18000 : id === "ecommerce" ? 9000 : 3200;
  const posts: SocialPost[] = [];
  for (let i = 0; i < 42; i++) {
    const r = rng(id, "post", i);
    const type = types[Math.floor(r() * types.length)];
    const prof = TYPE_PROFILE[type];
    const platform = prof.platforms[Math.floor(r() * prof.platforms.length)];
    const daysAgo = Math.floor((i / 42) * 88 + r() * 2);
    const reach = Math.round(base * prof.reach * (0.5 + r() * 1.2) * (1 + (88 - daysAgo) / 200));
    const engBase = reach * 0.045 * prof.eng * (0.7 + r() * 0.6);
    const likes = Math.round(engBase * 0.78);
    const comments = Math.round(engBase * 0.06);
    const shares = Math.round(engBase * 0.07);
    const saves = Math.round(engBase * 0.09 * prof.saves);
    const profileVisits = Math.round(reach * 0.022 * prof.profile * (0.7 + r() * 0.6));
    const linkClicks = Math.round(profileVisits * (0.12 + r() * 0.1));
    posts.push({
      id: `${id}-p${i}`,
      date: new Date(end - daysAgo * DAY),
      platform,
      type,
      title: TITLES[id][i % TITLES[id].length],
      reach,
      likes,
      comments,
      shares,
      saves,
      profileVisits,
      linkClicks,
      source: "sample",
    });
  }
  return posts.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function postEngagement(p: SocialPost) {
  return p.reach ? (p.likes + p.comments + p.shares + p.saves) / p.reach : 0;
}

export function followerSeries(id: TemplateId, anchor: Date, days: number) {
  const end = startOfDay(anchor).getTime();
  const start: Record<Platform, number> = {
    Instagram: id === "creator" ? 84000 : 6200,
    TikTok: id === "creator" ? 51000 : 2400,
    YouTube: id === "creator" ? 23000 : 900,
    LinkedIn: id === "creator" ? 9000 : 4100,
  };
  const growth: Record<Platform, number> = { Instagram: 0.0016, TikTok: 0.0034, YouTube: 0.0022, LinkedIn: 0.0019 };
  const out: { date: Date; Instagram: number; TikTok: number; YouTube: number; LinkedIn: number }[] = [];
  const level = { ...start };
  for (let i = 0; i < 180; i++) {
    const r = rng(id, "followers", i);
    for (const p of PLATFORMS) level[p] = level[p] * (1 + growth[p] * (0.4 + r() * 1.4));
    if (i >= 180 - days) {
      out.push({
        date: new Date(end - (179 - i) * DAY),
        Instagram: Math.round(level.Instagram),
        TikTok: Math.round(level.TikTok),
        YouTube: Math.round(level.YouTube),
        LinkedIn: Math.round(level.LinkedIn),
      });
    }
  }
  return out;
}

/* ------------------------------------------------------ Sample live feed */

export interface FeedEvent {
  id: string;
  name: string;
  path: string;
  channel: string;
  country: string;
  device: string;
  ts: number;
  live: boolean;
}

const PATHS: Record<TemplateId, string[]> = {
  business: ["/", "/services", "/pricing", "/contact", "/case-studies/northwind", "/about"],
  ecommerce: ["/", "/collections/winter", "/products/linen-shirt", "/cart", "/checkout", "/products/ceramic-mug"],
  creator: ["/links", "/newsletter", "/free-guide", "/youtube", "/instagram"],
};
const COUNTRIES = ["IN", "US", "GB", "DE", "AU", "CA", "NL", "SG", "AE", "FR"];

export function sampleEvent(t: TemplateDef, seq: number, ts: number): FeedEvent {
  const r = rng(t.id, "feed", seq);
  // Earlier stages fire far more often.
  const weights = t.funnel.map((_, i) => Math.pow(0.32, i));
  const sum = weights.reduce((a, b) => a + b, 0);
  let x = r() * sum;
  let idx = 0;
  for (; idx < weights.length - 1; idx++) {
    x -= weights[idx];
    if (x <= 0) break;
  }
  const ch = t.channels[Math.floor(r() * t.channels.length)];
  return {
    id: `s-${seq}`,
    name: t.funnel[idx].event,
    path: PATHS[t.id][Math.floor(r() * PATHS[t.id].length)],
    channel: ch.label,
    country: COUNTRIES[Math.floor(r() * COUNTRIES.length)],
    device: r() < 0.62 ? "Mobile" : r() < 0.9 ? "Desktop" : "Tablet",
    ts,
    live: false,
  };
}
