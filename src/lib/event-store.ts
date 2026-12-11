/**
 * Event storage for the website tracker.
 *
 * - With SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set, events are inserted
 *   into the `events` table (see supabase/schema.sql) via the REST API.
 * - Always mirrored into an in-memory ring buffer so the live feed works
 *   in local development and on a single serverless instance.
 */

export interface TrackedEvent {
  id: string;
  site: string;
  name: string;
  visitor: string;
  session: string;
  path: string;
  title: string;
  referrer: string;
  utm: Record<string, string>;
  screen: string;
  lang: string;
  country: string;
  props: Record<string, string | number | boolean>;
  ts: number;
  receivedAt: number;
}

const MAX = 500;
const g = globalThis as unknown as { __sfEvents?: TrackedEvent[] };
const buffer: TrackedEvent[] = (g.__sfEvents ??= []);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Validate and normalise an untrusted payload. Returns null if unusable. */
export function normalise(raw: unknown, country: string): TrackedEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = str(r.name, 64);
  if (!/^[a-zA-Z0-9_.:-]{1,64}$/.test(name)) return null;

  const props: TrackedEvent["props"] = {};
  if (r.props && typeof r.props === "object") {
    for (const [k, v] of Object.entries(r.props as Record<string, unknown>).slice(0, 20)) {
      if (typeof v === "string") props[k.slice(0, 40)] = v.slice(0, 200);
      else if (typeof v === "number" && Number.isFinite(v)) props[k.slice(0, 40)] = v;
      else if (typeof v === "boolean") props[k.slice(0, 40)] = v;
    }
  }
  const utm: Record<string, string> = {};
  if (r.utm && typeof r.utm === "object") {
    for (const k of ["source", "medium", "campaign", "content", "term"]) {
      const v = (r.utm as Record<string, unknown>)[k];
      if (typeof v === "string" && v) utm[k] = v.slice(0, 100);
    }
  }
  const now = Date.now();
  const ts = typeof r.ts === "number" && Math.abs(r.ts - now) < 86_400_000 ? r.ts : now;
  return {
    id: crypto.randomUUID(),
    site: str(r.site, 80) || "unknown",
    name,
    visitor: str(r.visitor, 40),
    session: str(r.session, 40),
    path: str(r.path, 300) || "/",
    title: str(r.title, 120),
    referrer: str(r.referrer, 300),
    utm,
    screen: str(r.screen, 16),
    lang: str(r.lang, 16),
    country: country.slice(0, 2).toUpperCase(),
    props,
    ts,
    receivedAt: now,
  };
}

export async function storeEvent(e: TrackedEvent) {
  buffer.push(e);
  if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/events`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        site: e.site,
        name: e.name,
        visitor_id: e.visitor,
        session_id: e.session,
        path: e.path,
        title: e.title,
        referrer: e.referrer,
        utm_source: e.utm.source ?? null,
        utm_medium: e.utm.medium ?? null,
        utm_campaign: e.utm.campaign ?? null,
        utm_content: e.utm.content ?? null,
        utm_term: e.utm.term ?? null,
        device: e.screen,
        country: e.country || null,
        props: e.props,
        occurred_at: new Date(e.ts).toISOString(),
      }),
    });
  } catch {
    // Never fail collection because the warehouse is down.
  }
}

export function recentEvents(since = 0, site?: string) {
  return buffer
    .filter((e) => e.receivedAt > since && (!site || e.site === site))
    .slice(-100)
    .reverse();
}

export function eventSummary() {
  const byName = new Map<string, number>();
  const sessions = new Set<string>();
  const visitors = new Set<string>();
  for (const e of buffer) {
    byName.set(e.name, (byName.get(e.name) ?? 0) + 1);
    sessions.add(e.session);
    visitors.add(e.visitor);
  }
  return {
    total: buffer.length,
    sessions: sessions.size,
    visitors: visitors.size,
    byName: [...byName.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    storage: process.env.SUPABASE_URL ? "supabase" : "memory",
  };
}
