-- TNTgames database
-- -----------------
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- It's safe to run again later; it only adds what's missing and updates the stats function.
--
-- What's stored (there are no player accounts; visitors are counted by a random id per browser):
--   play_sessions  every time someone plays a game: which game, how long, device, country
--   page_views     every page someone opens on the site
--   feedback       everything sent through the feedback form
--
-- Browsers can't read or write any of this directly. Only the site's server code (which uses
-- the secret key) can, and the dashboard numbers are only shown after the dashboard password.

create table if not exists public.play_sessions (
  id           uuid primary key,
  anon_id      text not null,
  game         text not null,
  started_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  seconds      integer not null default 0 check (seconds >= 0),
  device       text,
  country      text,
  referrer     text
);
create index if not exists play_sessions_started_at on public.play_sessions (started_at);
create index if not exists play_sessions_anon_id on public.play_sessions (anon_id);
alter table public.play_sessions enable row level security;

create table if not exists public.page_views (
  id         bigint generated always as identity primary key,
  anon_id    text not null,
  path       text not null,
  referrer   text,
  device     text,
  country    text,
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_at on public.page_views (created_at);
alter table public.page_views enable row level security;

create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text,
  message    text not null,
  email      text,
  game       text,
  page       text,
  anon_id    text,
  emailed    boolean not null default false
);
create index if not exists feedback_created_at on public.feedback (created_at);
alter table public.feedback enable row level security;

-- No policies on these tables: with row level security on, browsers get nothing.

-- Newer Supabase projects don't give the server key access to new tables on their own,
-- so grant it here. Without this every visit and play is silently dropped.
grant select, insert, update, delete on public.play_sessions, public.page_views, public.feedback to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Stats for the owner dashboard (www.tntgames.fun/admin)

create or replace function public.admin_stats(days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with
  range as (
    select greatest(1, least(coalesce(days, 30), 365)) as d,
           now() - make_interval(days => greatest(1, least(coalesce(days, 30), 365))) as since
  ),
  s as (
    select * from public.play_sessions where started_at >= (select since from range)
  ),
  v as (
    select * from public.page_views where created_at >= (select since from range)
  ),
  days_series as (
    select generate_series(
      date_trunc('day', (select since from range)),
      date_trunc('day', now()),
      interval '1 day'
    )::date as day
  )
select jsonb_build_object(
  'days', (select d from range),
  'generated_at', now(),

  'totals', jsonb_build_object(
    'visitors',     (select count(distinct anon_id) from v),
    'page_views',   (select count(*) from v),
    'players',      (select count(distinct anon_id) from s where seconds >= 10),
    'plays',        (select count(*) from s where seconds >= 10),
    'seconds',      (select coalesce(sum(seconds), 0) from s),
    'avg_seconds',  (select coalesce(round(avg(seconds)), 0) from s where seconds >= 10),
    'returning',    (select count(*) from (select anon_id from s where seconds >= 10 group by anon_id having count(distinct started_at::date) > 1) r),
    'feedback',     (select count(*) from public.feedback where created_at >= (select since from range))
  ),

  'games', coalesce((
    select jsonb_agg(g order by g.seconds desc)
    from (
      select game,
             count(*) filter (where seconds >= 10)                         as plays,
             count(distinct anon_id) filter (where seconds >= 10)          as players,
             coalesce(sum(seconds), 0)                                     as seconds,
             coalesce(round(avg(seconds) filter (where seconds >= 10)), 0) as avg_seconds
      from s group by game
    ) g
  ), '[]'::jsonb),

  'daily', coalesce((
    select jsonb_agg(jsonb_build_object(
      'day', ds.day,
      'visitors', coalesce(vv.visitors, 0),
      'players',  coalesce(ss.players, 0),
      'seconds',  coalesce(ss.seconds, 0)
    ) order by ds.day)
    from days_series ds
    left join (select created_at::date as day, count(distinct anon_id) as visitors from v group by 1) vv on vv.day = ds.day
    left join (select started_at::date as day, count(distinct anon_id) filter (where seconds >= 10) as players, sum(seconds) as seconds from s group by 1) ss on ss.day = ds.day
  ), '[]'::jsonb),

  'devices', coalesce((
    select jsonb_agg(x order by x.visitors desc)
    from (select coalesce(device, 'unknown') as name, count(distinct anon_id) as visitors from v group by 1) x
  ), '[]'::jsonb),

  'countries', coalesce((
    select jsonb_agg(x order by x.visitors desc)
    from (select coalesce(country, 'unknown') as name, count(distinct anon_id) as visitors from v group by 1 order by 2 desc limit 10) x
  ), '[]'::jsonb),

  'referrers', coalesce((
    select jsonb_agg(x order by x.visitors desc)
    from (select referrer as name, count(distinct anon_id) as visitors from v where referrer is not null and referrer <> '' group by 1 order by 2 desc limit 10) x
  ), '[]'::jsonb),

  'top_players', coalesce((
    select jsonb_agg(x order by x.seconds desc)
    from (
      select 'Player ' || upper(left(anon_id, 4)) as name,
             sum(seconds) as seconds,
             count(*) filter (where seconds >= 10) as plays,
             count(distinct game) as games,
             max(last_seen_at) as last_seen
      from s
      group by anon_id
      order by 2 desc
      limit 15
    ) x
  ), '[]'::jsonb),

  'recent_sessions', coalesce((
    select jsonb_agg(x order by x.started_at desc)
    from (
      select started_at, game, seconds, device, country,
             'Player ' || upper(left(anon_id, 4)) as player
      from s
      where seconds >= 10
      order by started_at desc
      limit 25
    ) x
  ), '[]'::jsonb),

  'recent_feedback', coalesce((
    select jsonb_agg(x order by x.created_at desc)
    from (
      select created_at, kind, message, email, game, page, emailed
      from public.feedback order by created_at desc limit 30
    ) x
  ), '[]'::jsonb)
);
$$;

-- Only the site's server code (which uses the secret key) may run the stats function.
revoke all on function public.admin_stats(integer) from public, anon, authenticated;
grant execute on function public.admin_stats(integer) to service_role;
