-- µLearn CHN Admin & Documentation Portal — Shared Supabase Postgres Schema
-- Run this in Supabase SQL Editor. Both mulearn-chn-portal and mulearn-chn-next share these tables.

create extension if not exists pgcrypto;

-- 1. Portal team roles (Admin & Documentation)
create table if not exists public.portal_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('admin', 'documentation')),
  created_at timestamptz not null default now()
);

-- Helper: check if current authenticated user is an active portal member
create or replace function public.is_portal_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.portal_members pm
    where pm.user_id = auth.uid()
       or lower(pm.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.is_portal_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.portal_members pm
    where (pm.user_id = auth.uid() or lower(pm.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      and pm.role = 'admin'
  );
$$;

-- 2. Events & Archive (poster_url stores Cloudinary HTTPS URL)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  tag text not null default 'Workshop',
  academic_year text not null default '2025-26',
  event_month text not null,
  event_date_label text not null,
  event_sort_date date not null default current_date,
  description text not null,
  poster_url text not null,
  is_featured boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_sort on public.events (status, event_sort_date desc);

-- 3. RSVP Forms with custom subdomain slug (banner_url stores Cloudinary HTTPS URL)
create table if not exists public.rsvp_forms (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  title text not null,
  description text not null default '',
  subdomain_slug text unique not null check (subdomain_slug ~ '^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$'),
  banner_url text,
  organized_by text not null default 'µLearn CHN',
  organizer_logo_url text,
  accent_color text,
  fields jsonb not null default '[]'::jsonb,
  max_responses integer check (max_responses is null or max_responses > 0),
  is_open boolean not null default true,
  export_token text not null default encode(gen_random_bytes(20), 'hex'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_rsvp_forms_slug on public.rsvp_forms (subdomain_slug);

-- 4. RSVP Submissions
create table if not exists public.rsvp_responses (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.rsvp_forms(id) on delete cascade,
  respondent_name text not null,
  respondent_email text not null,
  answers jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now()
);

create index if not exists idx_rsvp_responses_form on public.rsvp_responses (form_id, submitted_at desc);

-- Updated-at trigger
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_rsvp_forms_updated_at on public.rsvp_forms;
create trigger trg_rsvp_forms_updated_at
  before update on public.rsvp_forms
  for each row execute function public.touch_updated_at();

-- Row Level Security
alter table public.portal_members enable row level security;
alter table public.events enable row level security;
alter table public.rsvp_forms enable row level security;
alter table public.rsvp_responses enable row level security;

-- Privileges (required in Supabase projects that do not apply default grants).
-- RLS still enforces access; these grants only let the roles reach the tables.
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on functions to anon, authenticated, service_role;

-- portal_members policies
drop policy if exists "Portal members read roster" on public.portal_members;
create policy "Portal members read roster"
  on public.portal_members for select
  using (public.is_portal_member());

drop policy if exists "Admins manage portal members" on public.portal_members;
create policy "Admins manage portal members"
  on public.portal_members for all
  using (public.is_portal_admin())
  with check (public.is_portal_admin());

-- events policies (public reads published/archived; portal team manages all)
drop policy if exists "Public reads published events" on public.events;
create policy "Public reads published events"
  on public.events for select
  using (status in ('published', 'archived') or public.is_portal_member());

drop policy if exists "Portal team writes events" on public.events;
create policy "Portal team writes events"
  on public.events for all
  using (public.is_portal_member())
  with check (public.is_portal_member());

-- rsvp_forms policies (portal team manages; public reads open forms via server routes)
drop policy if exists "Portal team manages forms" on public.rsvp_forms;
create policy "Portal team manages forms"
  on public.rsvp_forms for all
  using (public.is_portal_member())
  with check (public.is_portal_member());

-- rsvp_responses policies (portal team reads/deletes; public submits via server route)
drop policy if exists "Portal team reads responses" on public.rsvp_responses;
create policy "Portal team reads responses"
  on public.rsvp_responses for select
  using (public.is_portal_member());

drop policy if exists "Portal team deletes responses" on public.rsvp_responses;
create policy "Portal team deletes responses"
  on public.rsvp_responses for delete
  using (public.is_portal_member());

-- Explicit role grants (required for newer Supabase projects / sb_secret_ keys)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select, insert, update, delete on public.portal_members, public.events, public.rsvp_forms, public.rsvp_responses to authenticated;
grant select on public.events to anon;

-- 5. Event-specific collaborator admins & Form organizer customization (incremental migration)
alter table public.rsvp_forms
  add column if not exists organized_by text not null default 'µLearn CHN',
  add column if not exists organizer_logo_url text,
  add column if not exists accent_color text;

create table if not exists public.event_admins (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  organization text not null default '',
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

create index if not exists idx_event_admins_event on public.event_admins (event_id);
create index if not exists idx_event_admins_email on public.event_admins (lower(email));

alter table public.event_admins enable row level security;

drop policy if exists "Portal team manages event admins" on public.event_admins;
create policy "Portal team manages event admins"
  on public.event_admins for all
  using (public.is_portal_member())
  with check (public.is_portal_member());

grant all on public.event_admins to service_role;
grant select, insert, update, delete on public.event_admins to authenticated;
