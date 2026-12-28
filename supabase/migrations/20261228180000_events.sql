-- Trips become Events: a trip is one kind of event, alongside concerts, games, shows and more.
-- 'event' stays as the catch-all ("Other"), so existing rows keep their meaning.
alter table public.trips drop constraint trips_kind_check;
alter table public.trips add constraint trips_kind_check
  check (kind in ('trip', 'concert', 'sports', 'show', 'festival', 'party', 'birthday', 'holiday', 'event'));

-- The section's id changed from "trips" to "events"; carry over anyone who had it hidden.
update public.user_settings
set value = (select coalesce(jsonb_agg(case when v = '"tracker:trips"'::jsonb then '"tracker:events"'::jsonb else v end), '[]'::jsonb)
             from jsonb_array_elements(value) v)
where key = 'hidden' and value @> '["tracker:trips"]'::jsonb;
