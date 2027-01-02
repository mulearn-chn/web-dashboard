-- Apply after 20261224_registration_reliability.sql. No historical rows are changed.
begin;

create table public.event_insight_settings (
  event_id uuid primary key references public.events on delete cascade,
  shared boolean not null default false,
  timing boolean not null default false,
  traffic boolean not null default false,
  charts text[] not null default '{}',
  tracking_since timestamptz
);

-- A tab-scoped random UUID, never joined to registrations or user accounts.
create table public.event_insight_visits (
  event_id uuid not null references public.events on delete cascade,
  day date not null,
  session_id uuid not null,
  views integer not null default 1,
  last_view timestamptz not null default now(),
  primary key (event_id, day, session_id)
);

alter table public.event_insight_settings enable row level security;
alter table public.event_insight_visits enable row level security;
revoke all on public.event_insight_settings, public.event_insight_visits from public, anon, authenticated;
grant select, insert, update on public.event_insight_settings, public.event_insight_visits to service_role;

create function public.record_event_visit(p_slug text, p_session uuid)
returns void language sql security invoker set search_path = public, pg_temp as $$
  insert into event_insight_visits as v (event_id, day, session_id)
  select e.id, (now() at time zone 'Asia/Kolkata')::date, p_session
  from rsvp_forms f join events e on e.id = f.event_id
  join event_insight_settings s on s.event_id = e.id
  where f.subdomain_slug = p_slug and e.status = 'published' and s.tracking_since is not null
  on conflict (event_id, day, session_id) do update
    set views = case when v.last_view < (select tracking_since from event_insight_settings where event_id = v.event_id)
                     then 1 else v.views + 1 end, last_view = now()
    where v.last_view < now() - interval '30 seconds';
$$;

-- Only the server can call this function. Public mode rejects private events
-- before aggregation and never reads unselected question values.
create function public.event_insights(p_slug text, p_public boolean)
returns jsonb language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  ev events%rowtype;
  cfg event_insight_settings%rowtype;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  result jsonb;
begin
  select * into ev from events where slug = p_slug;
  if not found then return null; end if;
  select * into cfg from event_insight_settings where event_id = ev.id;
  if p_public and (ev.status not in ('published','archived') or cfg.shared is not true)
    then return null; end if;

  with forms as (
    select id, fields, title, max_responses from rsvp_forms where event_id = ev.id
  ), registrations as (
    select r.form_id, r.submitted_at, r.submitted_at at time zone 'Asia/Kolkata' as local_time
    from rsvp_responses r join forms f on f.id = r.form_id
  ), questions as (
    select f.id, f.title, q, md5(f.id::text || q::text) as key
    from forms f cross join lateral jsonb_array_elements(f.fields) q
    where q->>'type' in ('radio','select','multiselect','checkbox','number','rating')
      and (q->>'type' in ('number','rating') or jsonb_array_length(q->'options') between 1 and 50)
  ), charts as (
    select key, title, q->>'label' as label, stats.buckets
    from questions
    cross join lateral (
      select coalesce(jsonb_object_agg(label, n),'{}') as buckets from (
        select label, count(*) as n from (
          select distinct r.id, case
            when q->>'type' in ('number','rating') then
              case when value ~ '^[0-9]{1,9}$' then case
                when value::int <= 10 then value::int::text
                when value::int < 100 then '11–99'
                when value::int < 1000 then '100–999'
                else '1000+' end end
            when (q->'options') ? value then value
          end as label
          from rsvp_responses r
          cross join lateral jsonb_array_elements_text(
            case when jsonb_typeof(r.answers->(q->>'id')) = 'array' then r.answers->(q->>'id')
                 else jsonb_build_array(r.answers->(q->>'id')) end
          ) a(value)
          where r.form_id = questions.id
        ) answers where label is not null group by label
      ) counts
    ) stats
    where not p_public or key = any(cfg.charts)
  )
  select jsonb_build_object(
    'eventId', ev.id, 'title', ev.title, 'slug', ev.slug, 'date', ev.event_sort_date,
    'asOf', now(), 'day', today,
    'total', (select count(*) from registrations),
    'capacity', (select case when bool_and(max_responses is not null) then sum(max_responses) end from forms),
    'today', (select count(*) from registrations where local_time::date = today),
    'yesterday', (select count(*) from registrations where local_time::date = today - 1),
    'week', (select count(*) from registrations where local_time::date >= date_trunc('week',today::timestamp)::date),
    'daily', (select jsonb_agg(n order by d) from (
      select d, count(local_time) n from generate_series(0,13) d
      left join registrations on local_time::date = today - 13 + d group by d
    ) series),
    'hours', (select jsonb_agg(jsonb_build_array(current_day, prior_day, all_days) order by h) from (
      select h, count(*) filter(where local_time::date = today) current_day,
             count(*) filter(where local_time::date = today - 1) prior_day, count(local_time) all_days
      from generate_series(0,23) h left join registrations on extract(hour from local_time)::int = h group by h
    ) hourly),
    'charts', coalesce((select jsonb_agg(to_jsonb(charts) order by title,label,key) from charts),'[]'),
    'visits', case when cfg.tracking_since is not null and (not p_public or cfg.traffic) then
      (select jsonb_build_object('since',cfg.tracking_since, 'views',coalesce(sum(views),0),
        'sessions',count(distinct session_id),
        'today',coalesce(sum(views) filter(where day = today),0),
        'week',coalesce(sum(views) filter(where day >= date_trunc('week',today::timestamp)::date),0),
        'registrations',(select count(*) from registrations where submitted_at >= cfg.tracking_since))
       from event_insight_visits where event_id = ev.id and last_view >= cfg.tracking_since) end,
    'settings',jsonb_build_object('shared',coalesce(cfg.shared,false),'timing',coalesce(cfg.timing,false),
      'traffic',coalesce(cfg.traffic,false),'tracking',cfg.tracking_since is not null,
      'charts',coalesce(cfg.charts,'{}'))
  ) into result;
  return result;
end;
$$;

revoke all on function public.event_insights(text,boolean), public.record_event_visit(text,uuid) from public, anon, authenticated;
grant execute on function public.event_insights(text,boolean), public.record_event_visit(text,uuid) to service_role;
commit;
