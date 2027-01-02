-- One-minute counters shared across portal instances. Run once before deployment.
begin;

create table public.portal_api_limits (
  bucket text primary key check (length(bucket) = 64),
  minute bigint not null,
  hits integer not null check (hits > 0)
);
create index portal_api_limits_minute on public.portal_api_limits (minute);
alter table public.portal_api_limits enable row level security;
revoke all on public.portal_api_limits from public, anon, authenticated;
grant select, insert, update, delete on public.portal_api_limits to service_role;

create function public.consume_portal_request(p_bucket text, p_limit integer)
returns integer language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  epoch_seconds bigint := floor(extract(epoch from clock_timestamp()));
  current_minute bigint := epoch_seconds / 60;
  accepted boolean;
begin
  if p_limit is null or p_limit not between 1 and 10000 then
    raise exception 'Invalid request limit';
  end if;
  -- Serialize increments per key. Rejected attempts do not write another row.
  insert into portal_api_limits as counters (bucket, minute, hits)
  values (p_bucket, current_minute, 1)
  on conflict (bucket) do update set
    minute = current_minute,
    hits = case when counters.minute < current_minute then 1 else counters.hits + 1 end
  where counters.minute < current_minute
     or (counters.minute = current_minute and counters.hits < p_limit)
  returning true into accepted;

  if random() < 0.01 then
    delete from portal_api_limits where bucket in (
      select bucket from portal_api_limits where minute < current_minute - 2
      order by minute limit 250 for update skip locked
    );
  end if;
  return case when accepted then 0 else 60 - (epoch_seconds % 60)::integer end;
end;
$$;
revoke all on function public.consume_portal_request(text,integer) from public, anon, authenticated;
grant execute on function public.consume_portal_request(text,integer) to service_role;

-- Only the server uses these dashboard tables. Keep the existing public
-- event read policy. Browser authentication uses Supabase Auth, not table grants.
revoke all on public.portal_members, public.event_admins, public.rsvp_forms,
  public.rsvp_responses, public.events from anon, authenticated;
grant select on public.events to anon, authenticated;
-- Private event management goes through authenticated server routes only.
drop policy if exists "Public reads published events" on public.events;
drop policy if exists "Portal team writes events" on public.events;
create policy "Public reads published events" on public.events for select
  to anon, authenticated using (status in ('published','archived'));
grant all on public.portal_members, public.event_admins, public.rsvp_forms,
  public.rsvp_responses, public.events to service_role;

commit;
