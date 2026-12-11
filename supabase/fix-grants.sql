-- µLearn CHN Portal — one-time privilege fix
-- Run this once in Supabase → SQL Editor if the dashboard keeps bouncing to /login
-- with "permission denied for table portal_members" in the server logs.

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

-- Make sure the auth user has a portal_members row.
-- Replace the name/role if needed. Safe to re-run.
insert into public.portal_members (email, full_name, role)
values ('lead@mulearnchn.org', 'Campus Lead', 'admin')
on conflict (email) do update
  set role = excluded.role;

-- Verify
select email, full_name, role, user_id from public.portal_members;
