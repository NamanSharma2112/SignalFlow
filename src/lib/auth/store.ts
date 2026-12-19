/**
 * Accounts, sessions, sites and GA4 connections in Turso / libSQL.
 * Every query that touches a site or connection is scoped by owner.
 */
import { database, hasDb } from "../db.ts";
import { hashToken, newId, newSiteId, newToken, SESSION_DAYS } from "./core.ts";

const DAY = 86_400_000;

export class AuthUnavailable extends Error {
  constructor() {
    super("Accounts need a database: set TURSO_DATABASE_URL.");
  }
}

async function db() {
  if (!hasDb()) throw new AuthUnavailable();
  return database();
}

export interface User {
  id: string;
  email: string;
  name: string;
  hasPassword: boolean;
  google: boolean;
  createdAt: number;
}

const toUser = (r: Record<string, unknown>): User => ({
  id: String(r.id),
  email: String(r.email),
  name: String(r.name ?? ""),
  hasPassword: !!r.password_hash,
  google: !!r.google_sub,
  createdAt: Number(r.created_at),
});

/* ------------------------------ users ------------------------------ */

export async function createUser(email: string, name: string, passwordHash: string | null, googleSub: string | null = null) {
  const client = await db();
  const id = newId("u_");
  try {
    await client.execute({
      sql: "insert into users (id, email, name, password_hash, google_sub, created_at) values (?,?,?,?,?,?)",
      args: [id, email, name.slice(0, 80), passwordHash, googleSub, Date.now()],
    });
  } catch (e) {
    if (/unique/i.test(String(e))) return null;
    throw e;
  }
  return (await userById(id))!;
}

export async function userById(id: string) {
  const rs = await (await db()).execute({ sql: "select * from users where id = ?", args: [id] });
  return rs.rows[0] ? toUser(rs.rows[0]) : null;
}

/** The user and their password hash, for sign-in. */
export async function userForLogin(email: string) {
  const rs = await (await db()).execute({ sql: "select * from users where email = ?", args: [email] });
  const r = rs.rows[0];
  return r ? { user: toUser(r), passwordHash: r.password_hash ? String(r.password_hash) : null } : null;
}

export async function userByGoogle(sub: string) {
  const rs = await (await db()).execute({ sql: "select * from users where google_sub = ?", args: [sub] });
  return rs.rows[0] ? toUser(rs.rows[0]) : null;
}

export async function linkGoogle(userId: string, sub: string) {
  await (await db()).execute({ sql: "update users set google_sub = ? where id = ?", args: [sub, userId] });
}

export async function updateUser(userId: string, fields: { name?: string; passwordHash?: string }) {
  const client = await db();
  if (fields.name !== undefined) await client.execute({ sql: "update users set name = ? where id = ?", args: [fields.name.slice(0, 80), userId] });
  if (fields.passwordHash) await client.execute({ sql: "update users set password_hash = ? where id = ?", args: [fields.passwordHash, userId] });
}

export async function passwordHashOf(userId: string) {
  const rs = await (await db()).execute({ sql: "select password_hash from users where id = ?", args: [userId] });
  const v = rs.rows[0]?.password_hash;
  return v ? String(v) : null;
}

/** Removes the account and everything it owns; returns its site IDs so their events can be deleted. */
export async function deleteUser(userId: string) {
  const client = await db();
  const sites = (await listSites(userId)).map((s) => s.id);
  await client.batch(
    [
      { sql: "delete from sessions where user_id = ?", args: [userId] },
      { sql: "delete from password_resets where user_id = ?", args: [userId] },
      { sql: "delete from ga4_connections where user_id = ?", args: [userId] },
      { sql: "delete from sites where owner_id = ?", args: [userId] },
      { sql: "delete from users where id = ?", args: [userId] },
    ],
    "write",
  );
  return sites;
}

/* ----------------------------- sessions ---------------------------- */

/** A new session; the raw token goes in the cookie, only its hash is stored. */
export async function createSession(userId: string) {
  const client = await db();
  const token = newToken();
  const now = Date.now();
  await client.execute({
    sql: "insert into sessions (token_hash, user_id, expires_at, created_at) values (?,?,?,?)",
    args: [hashToken(token), userId, now + SESSION_DAYS * DAY, now],
  });
  // Opportunistic cleanup of expired sessions.
  if (Math.random() < 0.05) client.execute({ sql: "delete from sessions where expires_at < ?", args: [now] }).catch(() => undefined);
  return token;
}

export async function userForSession(token: string) {
  const client = await db();
  const rs = await client.execute({
    sql: "select u.*, s.expires_at as session_expires from sessions s join users u on u.id = s.user_id where s.token_hash = ?",
    args: [hashToken(token)],
  });
  const r = rs.rows[0];
  if (!r || Number(r.session_expires) < Date.now()) return null;
  return toUser(r);
}

export async function deleteSession(token: string) {
  await (await db()).execute({ sql: "delete from sessions where token_hash = ?", args: [hashToken(token)] });
}

/** Signs out every other device, e.g. after a password change. */
export async function deleteOtherSessions(userId: string, keepToken: string | null) {
  await (await db()).execute({
    sql: "delete from sessions where user_id = ? and token_hash != ?",
    args: [userId, keepToken ? hashToken(keepToken) : ""],
  });
}

/* ------------------------- password resets ------------------------- */

export async function createReset(userId: string) {
  const client = await db();
  const token = newToken();
  await client.batch(
    [
      { sql: "delete from password_resets where user_id = ? or expires_at < ?", args: [userId, Date.now()] },
      { sql: "insert into password_resets (token_hash, user_id, expires_at) values (?,?,?)", args: [hashToken(token), userId, Date.now() + 3_600_000] },
    ],
    "write",
  );
  return token;
}

/** The user a reset token belongs to; the token is used up either way. */
export async function consumeReset(token: string) {
  const client = await db();
  const h = hashToken(token);
  const rs = await client.execute({ sql: "select user_id, expires_at from password_resets where token_hash = ?", args: [h] });
  await client.execute({ sql: "delete from password_resets where token_hash = ?", args: [h] });
  const r = rs.rows[0];
  return r && Number(r.expires_at) > Date.now() ? String(r.user_id) : null;
}

/* --------------------------- rate limits --------------------------- */

/**
 * Fixed-window counter in the database, so the limit holds across serverless
 * instances. True when `key` has gone over `limit` hits in `windowMs`.
 */
export async function overLimit(key: string, limit: number, windowMs: number) {
  if (!hasDb()) return false;
  const client = await db();
  const now = Date.now();
  const rs = await client.execute({
    sql: `insert into rate_limits (key, start, n) values (?, ?, 1)
          on conflict (key) do update set
            n = case when rate_limits.start < ? then 1 else rate_limits.n + 1 end,
            start = case when rate_limits.start < ? then excluded.start else rate_limits.start end
          returning n`,
    args: [key, now, now - windowMs, now - windowMs],
  });
  if (Math.random() < 0.01) client.execute({ sql: "delete from rate_limits where start < ?", args: [now - DAY] }).catch(() => undefined);
  return Number(rs.rows[0]?.n ?? 0) > limit;
}

/* ------------------------------ sites ------------------------------ */

export interface Site {
  id: string;
  name: string;
  domain: string;
  template: string;
  createdAt: number;
}

const toSite = (r: Record<string, unknown>): Site => ({
  id: String(r.id),
  name: String(r.name),
  domain: String(r.domain ?? ""),
  template: String(r.template ?? "ecommerce"),
  createdAt: Number(r.created_at),
});

export const MAX_SITES = 20;

export async function listSites(ownerId: string) {
  const rs = await (await db()).execute({ sql: "select * from sites where owner_id = ? order by created_at", args: [ownerId] });
  return rs.rows.map(toSite);
}

export async function getSite(ownerId: string, id: string) {
  const rs = await (await db()).execute({ sql: "select * from sites where owner_id = ? and id = ?", args: [ownerId, id] });
  return rs.rows[0] ? toSite(rs.rows[0]) : null;
}

/** For the collector: the site's allowed domain, or null if no such site. Cached for 15 s per instance. */
const siteCache = new Map<string, { at: number; domain: string | null }>();
export async function siteDomain(id: string) {
  const hit = siteCache.get(id);
  if (hit && Date.now() - hit.at < 15_000) return hit.domain;
  const rs = await (await db()).execute({ sql: "select domain from sites where id = ?", args: [id] });
  const domain = rs.rows[0] ? String(rs.rows[0].domain ?? "") : null;
  if (siteCache.size > 5_000) siteCache.clear();
  siteCache.set(id, { at: Date.now(), domain });
  return domain;
}

export async function createSite(ownerId: string, fields: { name: string; domain: string; template: string; id?: string }) {
  const client = await db();
  const id = fields.id ?? newSiteId();
  await client.execute({
    sql: "insert into sites (id, owner_id, name, domain, template, created_at) values (?,?,?,?,?,?)",
    args: [id, ownerId, fields.name.slice(0, 80), fields.domain, fields.template, Date.now()],
  });
  siteCache.delete(id);
  return (await getSite(ownerId, id))!;
}

export async function updateSite(ownerId: string, id: string, fields: { name?: string; domain?: string; template?: string }) {
  const client = await db();
  const sets: string[] = [];
  const args: (string | number)[] = [];
  const add = (column: string, value: string | undefined) => {
    if (value === undefined) return;
    sets.push(`${column} = ?`);
    args.push(value);
  };
  add("name", fields.name?.slice(0, 80));
  add("domain", fields.domain);
  add("template", fields.template);
  if (sets.length) await client.execute({ sql: `update sites set ${sets.join(", ")} where owner_id = ? and id = ?`, args: [...args, ownerId, id] });
  siteCache.delete(id);
  return getSite(ownerId, id);
}

export async function deleteSite(ownerId: string, id: string) {
  const rs = await (await db()).execute({ sql: "delete from sites where owner_id = ? and id = ?", args: [ownerId, id] });
  siteCache.delete(id);
  return rs.rowsAffected > 0;
}

export async function siteExists(id: string) {
  const rs = await (await db()).execute({ sql: "select 1 from sites where id = ?", args: [id] });
  return rs.rows.length > 0;
}

/* ------------------------- GA4 connections ------------------------- */

export interface Ga4Connection {
  method: "oauth" | "service-account";
  /** Encrypted refresh token or service-account JSON. */
  secret: string;
  accountEmail: string;
  propertyId: string;
  propertyName: string;
  createdAt: number;
}

export async function getGa4Connection(userId: string): Promise<Ga4Connection | null> {
  const rs = await (await db()).execute({ sql: "select * from ga4_connections where user_id = ?", args: [userId] });
  const r = rs.rows[0];
  if (!r) return null;
  return {
    method: String(r.method) === "oauth" ? "oauth" : "service-account",
    secret: String(r.secret),
    accountEmail: String(r.account_email ?? ""),
    propertyId: String(r.property_id ?? ""),
    propertyName: String(r.property_name ?? ""),
    createdAt: Number(r.created_at),
  };
}

export async function saveGa4Connection(userId: string, c: Omit<Ga4Connection, "createdAt">) {
  await (await db()).execute({
    sql: `insert into ga4_connections (user_id, method, secret, account_email, property_id, property_name, created_at) values (?,?,?,?,?,?,?)
          on conflict (user_id) do update set method = excluded.method, secret = excluded.secret, account_email = excluded.account_email,
            property_id = excluded.property_id, property_name = excluded.property_name, created_at = excluded.created_at`,
    args: [userId, c.method, c.secret, c.accountEmail, c.propertyId, c.propertyName, Date.now()],
  });
}

export async function setGa4Property(userId: string, propertyId: string, propertyName: string) {
  await (await db()).execute({
    sql: "update ga4_connections set property_id = ?, property_name = ? where user_id = ?",
    args: [propertyId, propertyName.slice(0, 120), userId],
  });
}

export async function deleteGa4Connection(userId: string) {
  await (await db()).execute({ sql: "delete from ga4_connections where user_id = ?", args: [userId] });
}
