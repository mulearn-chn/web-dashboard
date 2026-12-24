-- Apply once, before deploying the new route. No response is rewritten or removed.
begin;
set local lock_timeout = '5s';

alter table public.rsvp_responses
  add column submission_id uuid,
  add column registration_email text,
  add column registration_muid text;

-- Historical and standalone rows have NULL identity keys. Existing duplicates
-- remain readable, but the trigger below also checks them on every new signup.
create unique index rsvp_request_once on public.rsvp_responses(form_id, submission_id)
  where submission_id is not null;
create unique index rsvp_event_email_once on public.rsvp_responses(form_id, registration_email)
  where registration_email is not null;
create unique index rsvp_event_muid_once on public.rsvp_responses(form_id, registration_muid)
  where registration_muid is not null;

create index rsvp_unkeyed_by_form on public.rsvp_responses(form_id)
  where registration_email is null and registration_muid is null;

-- Forms have configurable field IDs and no dedicated muID field type.
create function public.rsvp_muid(fields jsonb, answers jsonb)
returns text language sql immutable set search_path = '' as $$
  select lower(btrim(answers ->> (field ->> 'id')))
  from jsonb_array_elements(fields) with ordinality as f(field, position)
  where field ->> 'type' in ('text','user','email')
    and (lower(field ->> 'label')
         ~ '(^|[^a-z0-9])(mu|µ|μ|mulearn|µlearn|μlearn)[ _-]*id([^a-z0-9]|$)'
         or lower(field ->> 'id') in ('muid','mu_id','mu-id'))
    and nullif(btrim(answers ->> (field ->> 'id')), '') is not null
  order by position limit 1
$$;

create function public.guard_rsvp_submission()
returns trigger language plpgsql set search_path = '' as $$
declare
  form public.rsvp_forms%rowtype;
  previous jsonb;
begin
  -- Serialize writers and form updates for this form only. At READ COMMITTED
  -- the subsequent queries see registrations committed while waiting.
  select * into strict form from public.rsvp_forms where id = new.form_id for update;

  if new.submission_id is not null then
    select answers into previous from public.rsvp_responses
      where form_id = form.id and submission_id = new.submission_id;
    if found then
      if previous = new.answers then
        raise exception using errcode = 'PR001', message = 'Already recorded';
      end if;
      raise exception using errcode = 'PR002', message = 'Submission ID reused';
    end if;
  end if;

  if not form.is_open then
    raise exception using errcode = 'PR003', message = 'Closed';
  end if;

  new.registration_email := null;
  new.registration_muid := null;
  if form.event_id is not null then
    new.registration_email := nullif(lower(btrim(new.respondent_email)), '');
    new.registration_muid := public.rsvp_muid(form.fields, new.answers);
    -- Probe the unique indexes for new rows. Only legacy rows without
    -- identity columns need normalization from the original responses.
    if exists (select 1 from public.rsvp_responses
               where form_id = form.id and registration_email = new.registration_email)
       or exists (select 1 from public.rsvp_responses
                  where form_id = form.id and registration_muid = new.registration_muid)
       or exists (
         select 1 from public.rsvp_responses r
         where r.form_id = form.id
           and r.registration_email is null and r.registration_muid is null
           and (lower(btrim(r.respondent_email)) = new.registration_email
             or (new.registration_muid is not null and
                 public.rsvp_muid(form.fields, r.answers) = new.registration_muid))
       ) then
      raise exception using errcode = 'PR004', message = 'Already registered';
    end if;
  end if;

  if form.max_responses is not null and
     (select count(*) from public.rsvp_responses where form_id = form.id) >= form.max_responses then
    raise exception using errcode = 'PR005', message = 'Full';
  end if;
  return new;
end
$$;

-- schema.sql sets broad default routine grants. Neither helper is a public
-- RPC. Keep invoker permissions and the existing table policies intact.
revoke execute on function public.rsvp_muid(jsonb, jsonb),
  public.guard_rsvp_submission() from public, anon, authenticated;
grant execute on function public.rsvp_muid(jsonb, jsonb),
  public.guard_rsvp_submission() to service_role;

create trigger guard_rsvp_submission before insert on public.rsvp_responses
  for each row execute function public.guard_rsvp_submission();

notify pgrst, 'reload schema';
commit;
