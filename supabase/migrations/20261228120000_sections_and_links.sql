-- Sections people add themselves, habits that tick when a workout is logged, and lifting detail.

-- 1. Custom lists: their items live in list_items with kind = the list's id ("c-" + 6 to 12 letters/digits).
alter table public.list_items drop constraint list_items_kind_check;
alter table public.list_items add constraint list_items_kind_check
  check (kind in ('book', 'movie', 'album', 'song') or kind ~ '^c-[a-z0-9]{6,12}$');

-- 2. A habit can be kept automatically by logging a workout: one sport, or any workout.
alter table public.habits add column workout text
  check (workout in ('any', 'walk', 'run', 'bike', 'swim', 'lift', 'yoga', 'other'));

-- 3. Lifting sessions can list exercises: [{ "name": "Squat", "sets": 3, "reps": 5, "weight": 185 }].
alter table public.workouts add column exercises jsonb
  check (exercises is null or jsonb_typeof(exercises) = 'array');

-- 4. Accounts from before this change already read a Catholic Bible plan; record it so they
--    aren't asked which Bible they read.
insert into public.user_settings (user_id, key, value)
select id, 'bible:canon', '"catholic"'::jsonb from auth.users where created_at < '2026-12-28'
on conflict (user_id, key) do nothing;
