-- Meals with calories, and Habits as its own section (it used to share a page with Health).

-- 1. One row per food or meal logged. Calories may be left out when they aren't known.
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default current_date,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(name) between 1 and 200),
  calories integer check (calories between 0 and 20000),
  protein integer check (protein between 0 and 2000), -- grams
  estimated boolean not null default false, -- the numbers are Claude's guess, not the person's
  created_at timestamptz not null default now()
);
create index meals_user_day_idx on public.meals (user_id, day desc);

alter table public.meals enable row level security;
create policy "meals: select own" on public.meals for select to authenticated using ((select auth.uid()) = user_id);
create policy "meals: insert own" on public.meals for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "meals: update own" on public.meals for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "meals: delete own" on public.meals for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.meals from anon;

-- 2. Anyone who had Health & Habits hidden keeps both halves hidden.
update public.user_settings
set value = value || '["tracker:habits"]'::jsonb
where key = 'hidden'
  and jsonb_typeof(value) = 'array'
  and value ? 'tracker:health'
  and not value ? 'tracker:habits';
