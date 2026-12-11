-- SignalFlow event warehouse (Supabase / Postgres).
-- The collector (src/app/api/collect) inserts here when SUPABASE_URL and
-- SUPABASE_SERVICE_ROLE_KEY are set. Without them it uses an in-memory buffer.

create table if not exists public.events (
  id            bigint generated always as identity primary key,
  site          text        not null,
  name          text        not null,
  visitor_id    text        not null,
  session_id    text        not null,
  path          text        not null default '/',
  title         text,
  referrer      text,
  utm_source    text,
  utm_medium    text,
  utm_campaign  text,
  utm_content   text,
  utm_term      text,
  device        text,
  country       text,
  props         jsonb       not null default '{}'::jsonb,
  occurred_at   timestamptz not null default now(),
  received_at   timestamptz not null default now()
);

create index if not exists events_site_time_idx on public.events (site, occurred_at desc);
create index if not exists events_site_name_idx on public.events (site, name, occurred_at desc);
create index if not exists events_session_idx   on public.events (session_id);

-- Writes come only from the server (service role); no public access.
alter table public.events enable row level security;

-- Daily funnel counts per event, the shape the dashboard reads.
create or replace view public.daily_event_counts as
select site,
       date_trunc('day', occurred_at) as day,
       name,
       count(*)                        as events,
       count(distinct session_id)      as sessions,
       count(distinct visitor_id)      as visitors
from public.events
group by 1, 2, 3;

-- Experiments and campaigns (used once workspaces are persisted server-side).
create table if not exists public.experiments (
  id            uuid primary key default gen_random_uuid(),
  site          text not null,
  name          text not null,
  hypothesis    text not null,
  metric        text not null,
  surface       text,
  status        text not null default 'Running' check (status in ('Draft','Running','Completed')),
  variant_a     jsonb not null,
  variant_b     jsonb not null,
  learnings     text,
  created_at    timestamptz not null default now()
);
alter table public.experiments enable row level security;

create table if not exists public.campaigns (
  id            uuid primary key default gen_random_uuid(),
  site          text not null,
  name          text not null,
  utm_source    text not null,
  utm_medium    text not null,
  utm_campaign  text not null,
  spend         numeric(12,2) default 0,
  status        text not null default 'Live',
  created_at    timestamptz not null default now()
);
alter table public.campaigns enable row level security;
