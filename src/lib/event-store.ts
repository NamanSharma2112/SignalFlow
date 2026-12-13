/**
 * Event storage for the website tracker.
 *
 * - With TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN for a remote database) set,
 *   events are stored in an `events` table in Turso / libSQL. The table is
 *   created on first use. A `file:` URL works for local development.
 * - Without it, events live in an in-memory ring buffer. That is fine for
 *   local development, but on serverless hosting each instance has its own
 *   memory, so the live feed only sees the events its own instance received.
 */
import { createClient, type Client } from "@libsql/client";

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

/** Memory fallback only; with Turso every event is kept. */
const MAX = 5000;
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

const hasDb = () => !!process.env.TURSO_DATABASE_URL;

const dbg = globalThis as unknown as { __sfDb?: { client: Client; ready: Promise<unknown> } };

/** One client per server instance; the table is created before first use. */
function db() {
  if (!dbg.__sfDb) {
    const client = createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: process.env.TURSO_AUTH_TOKEN });
    const ready = client.batch(
      [
        `create table if not exists events (
          id text primary key,
          site text not null,
          name text not null,
          visitor text not null,
          session text not null,
          path text not null,
          title text not null,
          referrer text not null,
          utm text not null,
          screen text not null,
          lang text not null,
          country text not null,
          props text not null,
          ts integer not null,
          received_at integer not null
        )`,
        "create index if not exists events_site_received on events (site, received_at desc)",
        "create index if not exists events_received on events (received_at desc)",
        "create index if not exists events_site_ts on events (site, ts)",
      ],
      "write",
    );
    // A failed setup must be retried on the next request, not cached forever.
    ready.catch(() => delete dbg.__sfDb);
    dbg.__sfDb = { client, ready };
  }
  return dbg.__sfDb;
}

export async function storeEvent(e: TrackedEvent) {
  if (!hasDb()) {
    buffer.push(e);
    if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);
    return;
  }
  try {
    const { client, ready } = db();
    await ready;
    await client.execute({
      sql: "insert into events (id, site, name, visitor, session, path, title, referrer, utm, screen, lang, country, props, ts, received_at) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      args: [e.id, e.site, e.name, e.visitor, e.session, e.path, e.title, e.referrer, JSON.stringify(e.utm), e.screen, e.lang, e.country, JSON.stringify(e.props), e.ts, e.receivedAt],
    });
  } catch {
    // Never fail collection because the database is down; keep it in memory instead.
    buffer.push(e);
    if (buffer.length > MAX) buffer.splice(0, buffer.length - MAX);
  }
}

export async function recentEvents(since = 0, site?: string): Promise<TrackedEvent[]> {
  const mem = () =>
    buffer
      .filter((e) => e.receivedAt > since && (!site || e.site === site))
      .slice(-100)
      .reverse();
  if (!hasDb()) return mem();
  try {
    const { client, ready } = db();
    await ready;
    const rs = await client.execute({
      sql: `select * from events where received_at > ? ${site ? "and site = ?" : ""} order by received_at desc limit 100`,
      args: site ? [since, site] : [since],
    });
    return rs.rows.map((r) => ({
      id: String(r.id),
      site: String(r.site),
      name: String(r.name),
      visitor: String(r.visitor),
      session: String(r.session),
      path: String(r.path),
      title: String(r.title),
      referrer: String(r.referrer),
      utm: JSON.parse(String(r.utm)),
      screen: String(r.screen),
      lang: String(r.lang),
      country: String(r.country),
      props: JSON.parse(String(r.props)),
      ts: Number(r.ts),
      receivedAt: Number(r.received_at),
    }));
  } catch {
    return mem();
  }
}

export async function eventSummary() {
  const fromMemory = () => {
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
      storage: "memory" as "memory" | "turso",
    };
  };
  if (!hasDb()) return fromMemory();
  try {
    const { client, ready } = db();
    await ready;
    const [totals, names] = await Promise.all([
      client.execute("select count(*) as total, count(distinct session) as sessions, count(distinct visitor) as visitors from events"),
      client.execute("select name, count(*) as count from events group by name order by count desc limit 20"),
    ]);
    const t = totals.rows[0];
    return {
      total: Number(t.total),
      sessions: Number(t.sessions),
      visitors: Number(t.visitors),
      byName: names.rows.map((r) => ({ name: String(r.name), count: Number(r.count) })),
      storage: "turso" as "memory" | "turso",
    };
  } catch {
    return fromMemory();
  }
}

/* ------------------------------------------------------------------ *
 * Reads for the live dashboards
 * ------------------------------------------------------------------ */

/** The fields aggregation needs; smaller than TrackedEvent on the wire. */
export interface EventRow {
  name: string;
  visitor: string;
  session: string;
  path: string;
  referrer: string;
  utm: Record<string, string>;
  screen: string;
  props: Record<string, string | number | boolean>;
  ts: number;
}

/** Upper bound per request; beyond it the oldest days are left out. */
export const MAX_ROWS = 300_000;

export async function eventsForSite(site: string, sinceTs: number): Promise<{ rows: EventRow[]; truncated: boolean }> {
  const fromMemory = () => {
    const rows = buffer
      .filter((e) => e.site === site && e.ts >= sinceTs)
      .map(({ name, visitor, session, path, referrer, utm, screen, props, ts }) => ({ name, visitor, session, path, referrer, utm, screen, props, ts }));
    return { rows, truncated: false };
  };
  if (!hasDb()) return fromMemory();
  const { client, ready } = db();
  await ready;
  // Newest first so a cap drops the oldest days, then back to time order.
  const rs = await client.execute({
    sql: "select name, visitor, session, path, referrer, utm, screen, props, ts from events where site = ? and ts >= ? order by ts desc limit ?",
    args: [site, sinceTs, MAX_ROWS + 1],
  });
  const truncated = rs.rows.length > MAX_ROWS;
  const rows = rs.rows.slice(0, MAX_ROWS).reverse().map((r) => ({
    name: String(r.name),
    visitor: String(r.visitor),
    session: String(r.session),
    path: String(r.path),
    referrer: String(r.referrer),
    utm: JSON.parse(String(r.utm)) as Record<string, string>,
    screen: String(r.screen),
    props: JSON.parse(String(r.props)) as EventRow["props"],
    ts: Number(r.ts),
  }));
  return { rows, truncated };
}

export interface SiteSummary {
  site: string;
  events: number;
  sessions: number;
  lastSeen: number;
}

/** Every site that has sent events, busiest first. */
export async function listSites(): Promise<{ sites: SiteSummary[]; storage: "memory" | "turso" }> {
  const fromMemory = () => {
    const by = new Map<string, { events: number; sessions: Set<string>; lastSeen: number }>();
    for (const e of buffer) {
      const s = by.get(e.site) ?? { events: 0, sessions: new Set<string>(), lastSeen: 0 };
      s.events++;
      s.sessions.add(e.session);
      s.lastSeen = Math.max(s.lastSeen, e.ts);
      by.set(e.site, s);
    }
    const sites = [...by.entries()]
      .map(([site, s]) => ({ site, events: s.events, sessions: s.sessions.size, lastSeen: s.lastSeen }))
      .sort((a, b) => b.events - a.events);
    return { sites, storage: "memory" as const };
  };
  if (!hasDb()) return fromMemory();
  try {
    const { client, ready } = db();
    await ready;
    const rs = await client.execute(
      "select site, count(*) as events, count(distinct session) as sessions, max(ts) as last_seen from events group by site order by events desc limit 50",
    );
    return {
      sites: rs.rows.map((r) => ({ site: String(r.site), events: Number(r.events), sessions: Number(r.sessions), lastSeen: Number(r.last_seen) })),
      storage: "turso",
    };
  } catch {
    return fromMemory();
  }
}

export const storageKind = (): "memory" | "turso" => (hasDb() ? "turso" : "memory");
