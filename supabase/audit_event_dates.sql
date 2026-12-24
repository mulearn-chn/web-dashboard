-- Read-only review. Custom ranges or nonstandard labels may be intentional.
select id, title, event_sort_date, event_month, event_date_label,
       to_char(event_sort_date, 'Mon') as expected_month,
       to_char(event_sort_date, 'DD/MM') as expected_label
from public.events
where lower(trim(event_month)) <> lower(to_char(event_sort_date, 'Mon'))
   or trim(event_date_label) <> to_char(event_sort_date, 'DD/MM')
order by event_sort_date desc;
