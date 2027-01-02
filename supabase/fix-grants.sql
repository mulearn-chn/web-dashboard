-- µLearn CHN Portal — one-time privilege fix
-- Repair the service used by the dashboard without granting client roles
-- access to private tables or creating a new administrator.
grant usage on schema public to service_role;
grant all on public.portal_members, public.event_admins, public.events,
  public.rsvp_forms, public.rsvp_responses to service_role;

-- Verify
select email, full_name, role, user_id from public.portal_members;
