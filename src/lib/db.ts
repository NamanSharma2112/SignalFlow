/**
 * The one libSQL / Turso client per server instance, and the schema.
 *
 * TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN for a remote database) selects the
 * database; a `file:` URL works locally. Tables are created on first use and
 * every statement is idempotent, so a redeploy never needs a migration step.
 */
import { createClient, type Client } from "@libsql/client";

export const hasDb = () => !!process.env.TURSO_DATABASE_URL;

const SCHEMA = [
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
  `create table if not exists users (
    id text primary key,
    email text not null unique,
    name text not null default '',
    password_hash text,
    google_sub text unique,
    created_at integer not null
  )`,
  `create table if not exists sessions (
    token_hash text primary key,
    user_id text not null references users (id) on delete cascade,
    expires_at integer not null,
    created_at integer not null
  )`,
  "create index if not exists sessions_user on sessions (user_id)",
  `create table if not exists sites (
    id text primary key,
    owner_id text not null references users (id) on delete cascade,
    name text not null,
    domain text not null default '',
    template text not null default 'ecommerce',
    created_at integer not null
  )`,
  "create index if not exists sites_owner on sites (owner_id)",
  `create table if not exists ga4_connections (
    user_id text primary key references users (id) on delete cascade,
    method text not null,
    secret text not null,
    account_email text not null default '',
    property_id text not null default '',
    property_name text not null default '',
    created_at integer not null
  )`,
  `create table if not exists password_resets (
    token_hash text primary key,
    user_id text not null references users (id) on delete cascade,
    expires_at integer not null
  )`,
  `create table if not exists rate_limits (
    key text primary key,
    start integer not null,
    n integer not null
  )`,
];

const g = globalThis as unknown as { __sfDb?: { client: Client; ready: Promise<unknown> } };

/** The client, once the schema exists. A failed setup is retried on the next call. */
export async function database(): Promise<Client> {
  if (!g.__sfDb) {
    const client = createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: process.env.TURSO_AUTH_TOKEN });
    const ready = client
      .execute("pragma foreign_keys = on")
      .catch(() => undefined)
      .then(() => client.batch(SCHEMA, "write"))
      .then(() =>
        // Added after the first release; fails harmlessly once the column exists.
        client.execute("alter table events add column extra text not null default '{}'").catch(() => undefined),
      );
    ready.catch(() => delete g.__sfDb);
    g.__sfDb = { client, ready };
  }
  await g.__sfDb.ready;
  return g.__sfDb.client;
}
