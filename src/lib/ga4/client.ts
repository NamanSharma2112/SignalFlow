import "server-only";
import { createSign } from "node:crypto";
import type { Ga4Day, Ga4Report, Ga4Totals } from "./types";

/**
 * Google Analytics 4 over the Analytics Data API (v1beta), authenticated as a
 * service account. No SDK: the service account signs a JWT, trades it for an
 * access token, and one batchRunReports call fetches every report.
 *
 * Env:
 *   GA4_PROPERTY_ID           the numeric property ID (Admin → Property settings)
 *   GA4_SERVICE_ACCOUNT_JSON  the service account's JSON key file, pasted whole
 *   or, instead of the JSON:  GA4_CLIENT_EMAIL and GA4_PRIVATE_KEY
 */

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://analyticsdata.googleapis.com/v1beta";

export interface Credentials {
  propertyId: string;
  clientEmail: string;
  privateKey: string;
}

/** A property plus a way to get an access token for it: a service account or a user's OAuth grant. */
export interface Ga4Source {
  propertyId: string;
  /** Distinguishes cached reports between users reading the same property. */
  cacheKey: string;
  token: () => Promise<string>;
}

export const serviceAccountSource = (c: Credentials, cacheKey = "env"): Ga4Source => ({
  propertyId: c.propertyId,
  cacheKey,
  token: () => serviceAccountToken(c),
});

/** Parses a pasted service-account JSON key. */
export function parseServiceAccount(json: string): { clientEmail: string; privateKey: string } | null {
  try {
    const p = JSON.parse(json) as { client_email?: unknown; private_key?: unknown; type?: unknown };
    if (typeof p.client_email !== "string" || typeof p.private_key !== "string") return null;
    if (!p.private_key.includes("PRIVATE KEY")) return null;
    return { clientEmail: p.client_email, privateKey: p.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

/** The credentials, or the names of the variables that are missing. */
export function ga4Config(): Credentials | { missing: string[] } {
  const propertyId = (process.env.GA4_PROPERTY_ID ?? "").replace(/^properties\//, "").trim();
  let clientEmail = process.env.GA4_CLIENT_EMAIL ?? "";
  let privateKey = process.env.GA4_PRIVATE_KEY ?? "";
  const json = process.env.GA4_SERVICE_ACCOUNT_JSON;
  if (json) {
    try {
      const parsed = JSON.parse(json) as { client_email?: string; private_key?: string };
      clientEmail = parsed.client_email ?? clientEmail;
      privateKey = parsed.private_key ?? privateKey;
    } catch {
      return { missing: ["GA4_SERVICE_ACCOUNT_JSON (not valid JSON)"] };
    }
  }
  // Keys pasted into a dashboard often arrive with literal "\n".
  privateKey = privateKey.replace(/\\n/g, "\n");
  const missing: string[] = [];
  if (!propertyId) missing.push("GA4_PROPERTY_ID");
  if (!clientEmail || !privateKey) missing.push("GA4_SERVICE_ACCOUNT_JSON");
  return missing.length ? { missing } : { propertyId, clientEmail, privateKey };
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

const tokenCache = globalThis as unknown as { __ga4Tokens?: Map<string, { token: string; expires: number }> };

async function serviceAccountToken({ clientEmail, privateKey }: Pick<Credentials, "clientEmail" | "privateKey">) {
  const tokens = (tokenCache.__ga4Tokens ??= new Map());
  const cached = tokens.get(clientEmail);
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;

  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: clientEmail, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }));
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(privateKey);
  const assertion = `${header}.${claims}.${b64url(signature)}`;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
  });
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!res.ok || !body.access_token) throw new Error(`Google sign-in failed: ${body.error_description ?? body.error ?? res.status}`);
  if (tokens.size > 500) tokens.clear();
  tokens.set(clientEmail, { token: body.access_token, expires: Date.now() + (body.expires_in ?? 3600) * 1000 });
  return body.access_token;
}

interface Row {
  dimensionValues?: { value: string }[];
  metricValues?: { value: string }[];
}
interface Report {
  rows?: Row[];
}

const num = (row: Row, i: number) => Number(row.metricValues?.[i]?.value ?? 0) || 0;
const dim = (row: Row, i: number) => row.dimensionValues?.[i]?.value ?? "";

/** yyyymmdd → yyyy-mm-dd */
const isoDate = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

const TOTAL_METRICS = ["activeUsers", "sessions", "screenPageViews", "keyEvents", "engagementRate", "averageSessionDuration"];

function totalsOf(row: Row | undefined): Ga4Totals {
  if (!row) return { users: 0, sessions: 0, views: 0, keyEvents: 0, engagementRate: 0, avgSessionDuration: 0 };
  return {
    users: num(row, 0),
    sessions: num(row, 1),
    views: num(row, 2),
    keyEvents: num(row, 3),
    engagementRate: num(row, 4),
    avgSessionDuration: num(row, 5),
  };
}

const reportCache = globalThis as unknown as { __ga4Reports?: Map<string, { at: number; report: Ga4Report }> };
const CACHE_MS = 5 * 60_000;

/** Every report the GA4 dashboard needs, for the last `days` days against the period before. */
export async function fetchGa4Report(creds: Ga4Source, days: number): Promise<Ga4Report> {
  const key = `${creds.cacheKey}:${creds.propertyId}:${days}`;
  const cache = (reportCache.__ga4Reports ??= new Map());
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.report;

  const current = { startDate: `${days - 1}daysAgo`, endDate: "today", name: "current" };
  const previous = { startDate: `${2 * days - 1}daysAgo`, endDate: `${days}daysAgo`, name: "previous" };
  const metrics = (names: string[]) => names.map((name) => ({ name }));

  const requests = [
    // 0: totals, current and previous
    { dateRanges: [current, previous], metrics: metrics(TOTAL_METRICS) },
    // 1: daily trend for both periods
    {
      dateRanges: [current, previous],
      dimensions: [{ name: "date" }],
      metrics: metrics(["activeUsers", "sessions", "screenPageViews", "keyEvents", "engagementRate"]),
      orderBys: [{ dimension: { dimensionName: "date" } }],
      limit: 1000,
    },
    // 2: channels
    {
      dateRanges: [current],
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: metrics(["sessions", "keyEvents", "engagementRate"]),
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 8,
    },
    // 3: top pages
    {
      dateRanges: [current],
      dimensions: [{ name: "pagePath" }],
      metrics: metrics(["screenPageViews", "activeUsers"]),
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 8,
    },
    // 4: events, with the users who triggered each
    {
      dateRanges: [current],
      dimensions: [{ name: "eventName" }],
      metrics: metrics(["eventCount", "totalUsers"]),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 50,
    },
  ];

  const token = await creds.token();
  const res = await fetch(`${API}/properties/${encodeURIComponent(creds.propertyId)}:batchRunReports`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ requests }),
    cache: "no-store",
  });
  const body = (await res.json()) as { reports?: Report[]; error?: { message?: string } };
  if (!res.ok || !body.reports) throw new Error(body.error?.message ?? `GA4 request failed (${res.status})`);
  const [totalsR, trendR, channelsR, pagesR, eventsR] = body.reports;

  // With two date ranges, GA4 appends a "dateRange" dimension holding each range's name.
  const rangeOf = (row: Row, at: number) => dim(row, at);
  const totalRows = totalsR.rows ?? [];
  const totals = {
    current: totalsOf(totalRows.find((r) => rangeOf(r, 0) === "current")),
    previous: totalsOf(totalRows.find((r) => rangeOf(r, 0) === "previous")),
  };

  // GA4 leaves out days with no data, so build the full calendar and fill it.
  const byDate = new Map<string, Row>();
  const prevByDate = new Map<string, Row>();
  for (const row of trendR.rows ?? []) (rangeOf(row, 1) === "previous" ? prevByDate : byDate).set(dim(row, 0), row);
  const trend: Ga4Day[] = [];
  // Anchor on the latest day GA4 returned: its dates are in the property's time
  // zone, which can be a day off from UTC.
  const latest = [...byDate.keys()].sort().at(-1);
  const today = latest ? new Date(`${isoDate(latest)}T00:00:00Z`) : new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const p = new Date(d);
    p.setUTCDate(p.getUTCDate() - days);
    const keyOf = (x: Date) => x.toISOString().slice(0, 10).replaceAll("-", "");
    const row = byDate.get(keyOf(d));
    const prev = prevByDate.get(keyOf(p));
    trend.push({
      date: isoDate(keyOf(d)),
      users: row ? num(row, 0) : 0,
      sessions: row ? num(row, 1) : 0,
      views: row ? num(row, 2) : 0,
      keyEvents: row ? num(row, 3) : 0,
      engagementRate: row ? num(row, 4) : 0,
      previous: {
        users: prev ? num(prev, 0) : 0,
        sessions: prev ? num(prev, 1) : 0,
        views: prev ? num(prev, 2) : 0,
        keyEvents: prev ? num(prev, 3) : 0,
        engagementRate: prev ? num(prev, 4) : 0,
      },
    });
  }

  const report: Ga4Report = {
    source: "ga4",
    propertyId: creds.propertyId,
    days,
    fetchedAt: Date.now(),
    totals,
    trend,
    channels: (channelsR.rows ?? []).map((r) => ({ name: dim(r, 0) || "(not set)", sessions: num(r, 0), keyEvents: num(r, 1), engagementRate: num(r, 2) })),
    pages: (pagesR.rows ?? []).map((r) => ({ path: dim(r, 0) || "/", views: num(r, 0), users: num(r, 1) })),
    events: (eventsR.rows ?? []).map((r) => ({ name: dim(r, 0), count: num(r, 0), users: num(r, 1) })),
  };
  cache.set(key, { at: Date.now(), report });
  return report;
}

/** A one-metric report, to prove the credentials can read the property. Throws Google's message if not. */
export async function checkAccess(source: Ga4Source) {
  const token = await source.token();
  const res = await fetch(`${API}/properties/${encodeURIComponent(source.propertyId)}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ dateRanges: [{ startDate: "7daysAgo", endDate: "today" }], metrics: [{ name: "activeUsers" }], limit: 1 }),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(body.error?.message ?? `Google Analytics refused the request (${res.status})`);
  }
}
