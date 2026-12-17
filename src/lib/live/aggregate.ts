/**
 * Turns raw tracker events into the daily rows the dashboards read
 * (`DayRow`), plus campaign, attribution and device breakdowns.
 *
 * Pure and framework-free so it can be tested without a server. Every count is
 * of sessions (visits), not raw events: a visitor who views five products in
 * one visit counts once at the product stage, which is what a funnel means.
 */
import type { Campaign } from "@/lib/data";
import type { TemplateDef } from "@/lib/templates";
import type { EventRow } from "@/lib/event-store";
import { LEGACY_NAMES } from "../ga4-ecommerce.ts";

export const HISTORY_DAYS = 180;
const DAY = 86_400_000;

/* ------------------------------ Channels ------------------------------ */

export const CHANNEL_LABELS: Record<string, string> = {
  search: "Organic search",
  "google-ads": "Google Ads",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  x: "X / Twitter",
  reddit: "Reddit",
  email: "Email",
  referral: "Referral",
  direct: "Direct",
};

const SOCIAL: [RegExp, string][] = [
  [/(^|\.)instagram\.com$|^ig$|^instagram$/, "instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$|^facebook$|^fb$|^meta$/, "facebook"],
  [/(^|\.)tiktok\.com$|^tiktok$/, "tiktok"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$|^youtube$/, "youtube"],
  [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$|^linkedin$/, "linkedin"],
  [/(^|\.)(twitter|x)\.com$|^t\.co$|^twitter$|^x$/, "x"],
  [/(^|\.)reddit\.com$|^reddit$/, "reddit"],
];
const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|brave)\.[a-z.]+$|^search\.brave\.com$/;
const MAIL = /(^|\.)(mail\.google|outlook\.live|mail\.yahoo)\.com$/;

/** UTM tags first (they're deliberate), then the referrer, else direct. */
export function classifyChannel(utm: Record<string, string>, referrer: string): string {
  const source = (utm.source ?? "").toLowerCase().trim();
  const medium = (utm.medium ?? "").toLowerCase().trim();
  if (source || medium) {
    if (/e-?mail|newsletter/.test(medium) || /e-?mail|newsletter|mailchimp|klaviyo|substack/.test(source)) return "email";
    if (/google|adwords/.test(source) && /cpc|ppc|paid|ads?$|shopping/.test(medium)) return "google-ads";
    for (const [re, id] of SOCIAL) if (re.test(source)) return id;
    if (/google|bing|duckduckgo/.test(source)) return "search";
    if (source) return `utm:${source.slice(0, 40)}`;
  }
  if (!referrer) return "direct";
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^(www|m|l|lm)\./, "");
  } catch {
    return "referral";
  }
  if (SEARCH.test(host)) return "search";
  if (MAIL.test(host)) return "email";
  for (const [re, id] of SOCIAL) if (re.test(host)) return id;
  return "referral";
}

export function channelLabel(id: string): string {
  if (CHANNEL_LABELS[id]) return CHANNEL_LABELS[id];
  const name = id.replace(/^utm:/, "");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/* ------------------------------- Output ------------------------------- */

/** `DayRow` with the date as a string, for JSON. */
export interface LiveDayRow {
  date: string;
  stages: number[];
  byChannel: Record<string, number[]>;
  engaged: number;
  spend: number;
  revenue: number;
}

export interface LiveData {
  site: string;
  generatedAt: number;
  storage: "memory" | "turso";
  events: number;
  sessions: number;
  firstEventAt: number | null;
  lastEventAt: number | null;
  truncated: boolean;
  history: LiveDayRow[];
  channels: { id: string; label: string }[];
  /** Funnel stages whose event never arrived; listed so the UI can say so. */
  unmeasured: { id: string; event: string; label: string; filledFrom: "next" | "none" }[];
  /** For the current window only. */
  campaigns: Campaign[];
  flow: { nodes: { name: string; category: "source" | "landing" | "outcome" }[]; links: { source: number; target: number; value: number }[] };
  devices: { label: string; value: number }[][];
  topPages: { path: string; sessions: number }[];
}

interface Session {
  id: string;
  start: number;
  end: number;
  channel: string;
  utm: Record<string, string>;
  landing: string;
  device: string;
  pageviews: number;
  other: number;
  /** First time each funnel stage was reached in this session. */
  reached: (number | null)[];
  revenue: number;
}

const REVENUE_KEYS = ["revenue", "value", "total", "amount", "price"];

function revenueOf(props: EventRow["props"]): number {
  for (const k of REVENUE_KEYS) {
    const v = props[k];
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^0-9.-]/g, "")) : NaN;
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/**
 * @param now      the viewer's "now" (ms)
 * @param tzOffset the viewer's `Date#getTimezoneOffset()`, so days match their calendar
 * @param days     the dashboard's selected range, for campaigns/flow/devices
 */
export function aggregate(
  t: TemplateDef,
  events: EventRow[],
  opts: { site: string; now: number; tzOffset: number; days: number; storage: "memory" | "turso"; truncated: boolean },
): LiveData {
  const { now, tzOffset, days } = opts;
  const localDay = (ts: number) => Math.floor((ts - tzOffset * 60_000) / DAY);
  const today = localDay(now);
  const firstDay = today - HISTORY_DAYS + 1;
  const windowStart = today - days + 1;
  const stageOf = new Map(t.funnel.map((s, i) => [s.event, i]));
  // GA4 recommended names count toward the same stages as SignalFlow's custom ones.
  for (const [legacy, ga4] of Object.entries(LEGACY_NAMES)) {
    const i = stageOf.get(legacy);
    if (i !== undefined && !stageOf.has(ga4)) stageOf.set(ga4, i);
  }
  const nStages = t.funnel.length;
  const lastStage = nStages - 1;

  /* 1. Sessions. */
  const sessions = new Map<string, Session>();
  const stageSeen = new Array(nStages).fill(false);
  for (const e of events) {
    const key = e.session || `${e.visitor}:${localDay(e.ts)}`;
    let s = sessions.get(key);
    if (!s) {
      s = {
        id: key,
        start: e.ts,
        end: e.ts,
        channel: classifyChannel(e.utm, e.referrer),
        utm: e.utm,
        landing: e.path || "/",
        device: e.screen || "Desktop",
        pageviews: 0,
        other: 0,
        reached: new Array(nStages).fill(null),
        revenue: 0,
      };
      sessions.set(key, s);
    }
    s.end = Math.max(s.end, e.ts);
    if (e.name === "pageview" || e.name === "page_view") s.pageviews++;
    else s.other++;
    const k = stageOf.get(e.name);
    if (k !== undefined) {
      stageSeen[k] = true;
      if (s.reached[k] === null) s.reached[k] = e.ts;
      if (k === lastStage) s.revenue += revenueOf(e.props);
    }
  }

  /*
   * 2. Stages nobody has sent. The first stage of the business/creator
   * templates is reach (impressions), which a website can't see: it's shown
   * as the next stage so the funnel starts at visits. A later stage that never
   * arrived stays at zero rather than being invented.
   */
  const unmeasured: LiveData["unmeasured"] = [];
  t.funnel.forEach((st, k) => {
    if (stageSeen[k]) return;
    const fill = k === 0 && nStages > 1 && stageSeen[1] ? "next" : "none";
    unmeasured.push({ id: st.id, event: st.event, label: st.label, filledFrom: fill });
  });
  const fillFirst = unmeasured.some((u) => u.id === t.funnel[0].id && u.filledFrom === "next");

  /* 3. Day rows. */
  const blank = () => new Array(nStages).fill(0);
  const rows: LiveDayRow[] = Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const d = firstDay + i;
    // Local midnight for that calendar day, as the browser would build it.
    const date = new Date((d * DAY) + tzOffset * 60_000).toISOString();
    return { date, stages: blank(), byChannel: {}, engaged: 0, spend: 0, revenue: 0 };
  });
  const channelSessions = new Map<string, number>();

  for (const s of sessions.values()) {
    const di = localDay(s.start) - firstDay;
    if (di < 0 || di >= HISTORY_DAYS) continue;
    const row = rows[di];
    const ch = (row.byChannel[s.channel] ??= blank());
    s.reached.forEach((ts, k) => {
      if (ts === null) return;
      row.stages[k]++;
      ch[k]++;
    });
    if (fillFirst && s.reached[1] !== null) {
      row.stages[0]++;
      ch[0]++;
    }
    const engaged = s.pageviews >= 2 || s.other > 0 || s.end - s.start >= 10_000;
    if (engaged) row.engaged++;
    row.revenue += s.revenue;
    channelSessions.set(s.channel, (channelSessions.get(s.channel) ?? 0) + 1);
  }
  for (const r of rows) r.revenue = Math.round(r.revenue * 100) / 100;

  const channels = [...channelSessions.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => ({ id, label: channelLabel(id) }));
  // Every row carries every channel, as the sample data does.
  for (const r of rows) for (const c of channels) r.byChannel[c.id] ??= blank();

  /* 4. Current-window breakdowns. */
  const inWindow = [...sessions.values()].filter((s) => {
    const d = localDay(s.start);
    return d >= windowStart && d <= today;
  });
  const resultStage = t.id === "business" ? Math.min(2, lastStage) : lastStage;
  const reachedStage = (s: Session, k: number) => s.reached[k] !== null || (k === 0 && fillFirst && s.reached[1] !== null);

  // Campaigns: real utm_campaign values.
  const byCampaign = new Map<string, Session[]>();
  for (const s of inWindow) {
    const name = s.utm.campaign?.trim();
    if (!name) continue;
    const list = byCampaign.get(name) ?? [];
    list.push(s);
    byCampaign.set(name, list);
  }
  const campaigns: Campaign[] = [...byCampaign.entries()]
    .map(([name, list], i) => {
      const counts = new Map<string, number>();
      for (const s of list) counts.set(s.channel, (counts.get(s.channel) ?? 0) + 1);
      const channel = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const last = Math.max(...list.map((s) => s.end));
      const u = list[0].utm;
      return {
        id: `live-${i}-${slug(name)}`,
        name,
        channel,
        status: (now - last < 7 * DAY ? "Live" : "Ended") as Campaign["status"],
        utm: { source: u.source ?? "", medium: u.medium ?? "", campaign: name, ...(u.content ? { content: u.content } : {}) },
        spend: 0,
        clicks: list.length,
        visits: list.filter((s) => s.pageviews > 0).length,
        leads: list.filter((s) => reachedStage(s, Math.min(2, lastStage))).length,
        conversions: list.filter((s) => s.reached[lastStage] !== null).length,
        revenue: Math.round(list.reduce((a, s) => a + s.revenue, 0)),
      };
    })
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 20);

  // Attribution: channel → landing page → outcome.
  const topChannels = [...new Set(inWindow.map((s) => s.channel))]
    .map((id) => ({ id, n: inWindow.filter((s) => s.channel === id).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map((c) => c.id);
  const pageCounts = new Map<string, number>();
  for (const s of inWindow) pageCounts.set(s.landing, (pageCounts.get(s.landing) ?? 0) + 1);
  const topPages = [...pageCounts.entries()].sort((a, b) => b[1] - a[1]).map(([path, n]) => ({ path, sessions: n }));
  const landing = topPages.slice(0, 3).map((p) => p.path);
  const hasOther = topPages.length > 3;
  const landingNames = [...landing, ...(hasOther ? ["Other pages"] : [])];
  const outcomeName = t.funnel[resultStage].label;
  const nodes: LiveData["flow"]["nodes"] = [
    ...topChannels.map((id) => ({ name: channelLabel(id), category: "source" as const })),
    ...landingNames.map((name) => ({ name, category: "landing" as const })),
    { name: outcomeName, category: "outcome" },
    { name: "Left", category: "outcome" },
  ];
  const linkMap = new Map<string, number>();
  const add = (a: number, b: number) => linkMap.set(`${a}>${b}`, (linkMap.get(`${a}>${b}`) ?? 0) + 1);
  const landingIdx = (path: string) => {
    const i = landing.indexOf(path);
    return topChannels.length + (i >= 0 ? i : landing.length);
  };
  const outcomeIdx = topChannels.length + landingNames.length;
  for (const s of inWindow) {
    const ci = topChannels.indexOf(s.channel);
    if (ci < 0) continue;
    const li = landingIdx(s.landing);
    if (li - topChannels.length >= landingNames.length) continue;
    add(ci, li);
    add(li, reachedStage(s, resultStage) ? outcomeIdx : outcomeIdx + 1);
  }
  const links = [...linkMap.entries()].map(([k, value]) => {
    const [source, target] = k.split(">").map(Number);
    return { source, target, value };
  });

  // Devices per stage.
  const DEVICES = ["Mobile", "Desktop", "Tablet"];
  const devices = t.funnel.map((_, k) =>
    DEVICES.map((label) => ({
      label,
      value: inWindow.filter((s) => (s.device === label || (label === "Desktop" && !DEVICES.includes(s.device))) && reachedStage(s, k)).length,
    })),
  );

  const times = events.length ? [events[0].ts, events[events.length - 1].ts] : null;
  return {
    site: opts.site,
    generatedAt: now,
    storage: opts.storage,
    events: events.length,
    sessions: sessions.size,
    firstEventAt: times ? Math.min(...times) : null,
    lastEventAt: times ? Math.max(...times) : null,
    truncated: opts.truncated,
    history: rows,
    channels,
    unmeasured,
    campaigns,
    flow: { nodes, links },
    devices,
    topPages: topPages.slice(0, 10),
  };
}
