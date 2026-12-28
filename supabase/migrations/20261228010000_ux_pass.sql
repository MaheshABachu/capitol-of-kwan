-- Usability pass: walk and yoga sessions; new accounts start empty.

-- 1) Training log: add walk and yoga/stretch.
alter table public.workouts drop constraint if exists workouts_sport_check;
alter table public.workouts add constraint workouts_sport_check
  check (sport in ('walk', 'run', 'bike', 'swim', 'lift', 'yoga', 'other'));

-- 2) The app's defaults changed (no sample countries; Ramadan and Guadalupe hidden for new
--    accounts). Accounts made before this keep what they saw: save the old defaults for them.
insert into public.user_settings (user_id, key, value)
select u.id, 'trips:countries', '["Mexico","Guatemala","Colombia","Argentina","Peru"]'::jsonb
from auth.users u
where u.created_at < '2026-12-27'
on conflict (user_id, key) do nothing;

insert into public.user_settings (user_id, key, value)
select u.id, 'hidden', '[]'::jsonb
from auth.users u
where u.created_at < '2026-12-27'
on conflict (user_id, key) do nothing;
