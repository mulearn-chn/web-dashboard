-- Existing events keep their poster and start with an empty ordered gallery.
begin;
alter table public.events
  add column gallery_urls text[] not null default '{}'::text[],
  add constraint events_gallery_size check (
    cardinality(gallery_urls) <= 24
    and coalesce(array_ndims(gallery_urls), 1) = 1
    and array_position(gallery_urls, null) is null
  );
commit;
