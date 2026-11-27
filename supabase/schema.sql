-- TNTgames database
-- -----------------
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- It's safe to run again later; it only adds what's missing and updates the stats function.
--
-- What's stored:
--   saves          each signed-in player's game saves (one row per player per game)
--   play_sessions  every time someone plays a game: which game, how long, device, country
--   page_views     every page someone opens on the site
--   anon_links     connects a device's anonymous id to an account once the player signs in
--   feedback       everything sent through the feedback form
--
-- Players can only read and change their own saves. Everything else can only be read
-- by the site's server code, which checks that you are the owner before showing stats.

-- ---------------------------------------------------------------------------
-- Game saves

create table if not exists public.saves (
  user_id    uuid not null references auth.users (id) on delete cascade,
  game       text not null check (char_length(game) between 1 and 64),
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);

alter table public.saves enable row level security;

drop policy if exists "Players read their own saves" on public.saves;
create policy "Players read their own saves" on public.saves
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Players add their own saves" on public.saves;
create policy "Players add their own saves" on public.saves
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Players update their own saves" on public.saves;
create policy "Players update their own saves" on public.saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Players delete their own saves" on public.saves;
create policy "Players delete their own saves" on public.saves
  for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Analytics (written and read only by the site's server code)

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

create table if not exists public.anon_links (
  anon_id   text primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  linked_at timestamptz not null default now()
);
create index if not exists anon_links_user_id on public.anon_links (user_id);
alter table public.anon_links enable row level security;

create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text,
  message    text not null,
  email      text,
  game       text,
  page       text,
  anon_id    text,
  user_id    uuid references auth.users (id) on delete set null,
  emailed    boolean not null default false
);
create index if not exists feedback_created_at on public.feedback (created_at);
alter table public.feedback enable row level security;

-- No policies on the four tables above: browsers can't read or write them directly.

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
    select ps.*, al.user_id
    from public.play_sessions ps
    left join public.anon_links al on al.anon_id = ps.anon_id
    where ps.started_at >= (select since from range)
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
    'visitors',      (select count(distinct anon_id) from v),
    'page_views',    (select count(*) from v),
    'players',       (select count(distinct anon_id) from s where seconds >= 10),
    'plays',         (select count(*) from s where seconds >= 10),
    'seconds',       (select coalesce(sum(seconds), 0) from s),
    'avg_seconds',   (select coalesce(round(avg(seconds)), 0) from s where seconds >= 10),
    'accounts',      (select count(*) from auth.users),
    'new_accounts',  (select count(*) from auth.users where created_at >= (select since from range)),
    'feedback',      (select count(*) from public.feedback where created_at >= (select since from range))
  ),

  'games', coalesce((
    select jsonb_agg(g order by g.seconds desc)
    from (
      select game,
             count(*) filter (where seconds >= 10)                       as plays,
             count(distinct anon_id) filter (where seconds >= 10)        as players,
             coalesce(sum(seconds), 0)                                   as seconds,
             coalesce(round(avg(seconds) filter (where seconds >= 10)), 0) as avg_seconds
      from s group by game
    ) g
  ), '[]'::jsonb),

  'daily', coalesce((
    select jsonb_agg(jsonb_build_object(
      'day', ds.day,
      'visitors', coalesce(vv.visitors, 0),
      'players',  coalesce(ss.players, 0),
      'seconds',  coalesce(ss.seconds, 0),
      'signups',  coalesce(uu.signups, 0)
    ) order by ds.day)
    from days_series ds
    left join (select created_at::date as day, count(distinct anon_id) as visitors from v group by 1) vv on vv.day = ds.day
    left join (select started_at::date as day, count(distinct anon_id) filter (where seconds >= 10) as players, sum(seconds) as seconds from s group by 1) ss on ss.day = ds.day
    left join (select created_at::date as day, count(*) as signups from auth.users where created_at >= (select since from range) group by 1) uu on uu.day = ds.day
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
      select coalesce(u.email, 'Guest ' || left(s.anon_id, 6)) as name,
             (u.id is not null) as has_account,
             sum(s.seconds) as seconds,
             count(*) filter (where s.seconds >= 10) as plays,
             count(distinct s.game) as games,
             max(s.last_seen_at) as last_seen
      from s left join auth.users u on u.id = s.user_id
      group by 1, 2
      order by 3 desc
      limit 15
    ) x
  ), '[]'::jsonb),

  'recent_sessions', coalesce((
    select jsonb_agg(x order by x.started_at desc)
    from (
      select s.started_at, s.game, s.seconds, s.device, s.country,
             coalesce(u.email, 'Guest ' || left(s.anon_id, 6)) as player
      from s left join auth.users u on u.id = s.user_id
      where s.seconds >= 10
      order by s.started_at desc
      limit 25
    ) x
  ), '[]'::jsonb),

  'recent_signups', coalesce((
    select jsonb_agg(x order by x.created_at desc)
    from (
      select email, created_at, raw_app_meta_data ->> 'provider' as provider
      from auth.users order by created_at desc limit 15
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
