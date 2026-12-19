create table if not exists public.portfolio_activity_events (
  event_id uuid primary key,
  session_id uuid not null,
  event_type text not null check (event_type in (
    'session_start',
    'section_view',
    'project_interaction',
    'game_launch',
    'game_completion',
    'resume_download',
    'contact_click',
    'github_click',
    'linkedin_click'
  )),
  section text not null check (section in (
    'top',
    'about',
    'work',
    'skills',
    'experience',
    'arcade',
    'playground',
    'global-activity',
    'contact',
    'general'
  )),
  game_id text check (game_id in (
    'reflex-rush',
    'memory-matrix',
    'type-blitz',
    'number-ninja',
    'sequence-sync',
    'maze-runner',
    'pixel-pop',
    'merge-lab',
    'color-trap',
    'orbit-escape'
  )),
  occurred_at timestamptz not null default now(),
  country_code char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  device_category text not null check (device_category in ('desktop', 'mobile', 'tablet'))
);

create unique index if not exists portfolio_activity_one_session_start
  on public.portfolio_activity_events (session_id)
  where event_type = 'session_start';
create index if not exists portfolio_activity_occurred_at
  on public.portfolio_activity_events (occurred_at desc);
create index if not exists portfolio_activity_session_time
  on public.portfolio_activity_events (session_id, occurred_at desc);
create index if not exists portfolio_activity_section_time
  on public.portfolio_activity_events (section, occurred_at desc);

alter table public.portfolio_activity_events enable row level security;
revoke all on table public.portfolio_activity_events from public, anon, authenticated;
grant select, insert on table public.portfolio_activity_events to service_role;

create or replace function public.record_portfolio_activity_event(
  p_event_id uuid,
  p_session_id uuid,
  p_event_type text,
  p_section text,
  p_game_id text,
  p_device_category text,
  p_country_code text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recent_events integer;
begin
  if p_event_type not in (
    'session_start', 'section_view', 'project_interaction', 'game_launch',
    'game_completion', 'resume_download', 'contact_click', 'github_click', 'linkedin_click'
  ) then
    return false;
  end if;

  if p_section not in (
    'top', 'about', 'work', 'skills', 'experience', 'arcade', 'playground',
    'global-activity', 'contact', 'general'
  ) then
    return false;
  end if;

  if p_device_category not in ('desktop', 'mobile', 'tablet') then
    return false;
  end if;

  if p_game_id is not null and (
    p_event_type not in ('game_launch', 'game_completion')
    or p_game_id not in (
      'reflex-rush', 'memory-matrix', 'type-blitz', 'number-ninja', 'sequence-sync',
      'maze-runner', 'pixel-pop', 'merge-lab', 'color-trap', 'orbit-escape'
    )
  ) then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_session_id::text, 0));

  select count(*) into recent_events
  from public.portfolio_activity_events
  where session_id = p_session_id
    and occurred_at > now() - interval '1 minute';
  if recent_events >= 30 then
    return false;
  end if;

  select count(*) into recent_events
  from public.portfolio_activity_events
  where session_id = p_session_id
    and occurred_at > now() - interval '24 hours';
  if recent_events >= 240 then
    return false;
  end if;

  insert into public.portfolio_activity_events (
    event_id,
    session_id,
    event_type,
    section,
    game_id,
    occurred_at,
    country_code,
    device_category
  )
  values (
    p_event_id,
    p_session_id,
    p_event_type,
    p_section,
    p_game_id,
    now(),
    case when p_country_code ~ '^[A-Z]{2}$' and p_country_code <> 'XX' then p_country_code else null end,
    p_device_category
  )
  on conflict do nothing;

  return found;
end;
$$;

revoke all on function public.record_portfolio_activity_event(uuid, uuid, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_portfolio_activity_event(uuid, uuid, text, text, text, text, text)
  to service_role;

create or replace function public.get_portfolio_activity_dashboard(p_days integer default 365)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with settings as (
    select
      (now() at time zone 'UTC')::date as today,
      least(greatest(coalesce(p_days, 365), 1), 365) as day_count
  ),
  calendar as (
    select (s.today - (s.day_count - 1) + series.day_offset)::date as day
    from settings s
    cross join generate_series(0, s.day_count - 1) as series(day_offset)
  ),
  daily_events as (
    select
      (e.occurred_at at time zone 'UTC')::date as day,
      count(*)::integer as event_count,
      count(distinct e.session_id)::integer as unique_sessions,
      count(*) filter (where e.event_type = 'section_view')::integer as page_views,
      count(*) filter (where e.event_type = 'project_interaction')::integer as project_interactions,
      count(*) filter (where e.event_type in ('game_launch', 'game_completion'))::integer as playground_interactions
    from public.portfolio_activity_events e
    cross join settings s
    where e.occurred_at >= ((s.today - (s.day_count - 1))::timestamp at time zone 'UTC')
      and e.occurred_at < ((s.today + 1)::timestamp at time zone 'UTC')
    group by (e.occurred_at at time zone 'UTC')::date
  ),
  daily as (
    select
      c.day,
      coalesce(d.event_count, 0) as event_count,
      coalesce(d.unique_sessions, 0) as unique_sessions,
      coalesce(d.page_views, 0) as page_views,
      coalesce(d.project_interactions, 0) as project_interactions,
      coalesce(d.playground_interactions, 0) as playground_interactions
    from calendar c
    left join daily_events d using (day)
  ),
  streak_events as (
    select distinct (e.occurred_at at time zone 'UTC')::date as day
    from public.portfolio_activity_events e
    cross join settings s
    where e.occurred_at >= ((s.today - 365)::timestamp at time zone 'UTC')
      and e.occurred_at < ((s.today + 1)::timestamp at time zone 'UTC')
  ),
  anchor as (
    select case
      when exists (select 1 from streak_events where day = s.today) then s.today
      when exists (select 1 from streak_events where day = s.today - 1) then s.today - 1
      else null
    end as day
    from settings s
  ),
  streak as (
    select case
      when a.day is null then 0
      else coalesce((
        select min(series.day_offset)::integer
        from generate_series(0, 364) as series(day_offset)
        where not exists (
          select 1
          from streak_events d
          where d.day = a.day - series.day_offset
        )
      ), 365)
    end as current_streak
    from anchor a
  ),
  totals as (
    select
      count(*)::integer as total_events,
      count(distinct session_id)::integer as unique_sessions
    from public.portfolio_activity_events
  ),
  busiest as (
    select day, event_count
    from daily
    where event_count > 0
    order by event_count desc, day desc
    limit 1
  ),
  feed_buckets as (
    select
      (
        date_trunc('hour', e.occurred_at at time zone 'UTC')
        + make_interval(mins => (
          floor(extract(minute from e.occurred_at at time zone 'UTC') / 15) * 15
        )::integer)
      ) at time zone 'UTC' as bucket,
      e.event_type,
      e.section,
      e.game_id,
      e.country_code,
      e.session_id
    from public.portfolio_activity_events e
    where e.occurred_at >= now() - interval '24 hours'
  ),
  feed_groups as (
    select
      f.bucket,
      f.event_type,
      f.section,
      f.game_id,
      f.country_code,
      count(*)::integer as event_count,
      count(distinct f.session_id)::integer as unique_sessions
    from feed_buckets f
    group by f.bucket, f.event_type, f.section, f.game_id, f.country_code
    having count(distinct f.session_id) >= 3
    order by f.bucket desc
    limit 30
  )
  select jsonb_build_object(
    'generatedAt', now(),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', to_char(d.day, 'YYYY-MM-DD'),
        'eventCount', d.event_count,
        'uniqueSessions', d.unique_sessions,
        'pageViews', d.page_views,
        'projectInteractions', d.project_interactions,
        'playgroundInteractions', d.playground_interactions
      ) order by d.day)
      from daily d
    ), '[]'::jsonb),
    'summary', jsonb_build_object(
      'totalEvents', t.total_events,
      'uniqueSessions', t.unique_sessions,
      'currentStreak', st.current_streak,
      'busiestDate', (select to_char(b.day, 'YYYY-MM-DD') from busiest b),
      'busiestCount', (select b.event_count from busiest b)
    ),
    'feed', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bucket', f.bucket,
        'eventType', f.event_type,
        'section', f.section,
        'gameId', f.game_id,
        'eventCount', f.event_count,
        'uniqueSessions', f.unique_sessions,
        'countryCode', f.country_code
      ) order by f.bucket desc)
      from feed_groups f
    ), '[]'::jsonb)
  )
  from totals t
  cross join streak st;
$$;

revoke all on function public.get_portfolio_activity_dashboard(integer)
  from public, anon, authenticated;
grant execute on function public.get_portfolio_activity_dashboard(integer)
  to service_role;

create or replace function public.prune_portfolio_activity_events()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  deleted_rows integer;
begin
  delete from public.portfolio_activity_events
  where occurred_at < now() - interval '400 days';
  get diagnostics deleted_rows = row_count;
  return deleted_rows;
end;
$$;

revoke all on function public.prune_portfolio_activity_events()
  from public, anon, authenticated;
grant execute on function public.prune_portfolio_activity_events()
  to service_role;
