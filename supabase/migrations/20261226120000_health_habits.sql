-- ===== Habits: a user's daily habits, and one row per day a habit was kept =====
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  icon text check (char_length(icon) <= 60),
  position integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index habits_user_idx on public.habits (user_id, position);
create trigger habits_updated_at before update on public.habits
  for each row execute function public.set_updated_at();

create table public.habit_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null,
  day date not null,
  primary key (user_id, habit_id, day),
  -- A check can only point at one of the same user's habits.
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index habit_checks_user_day_idx on public.habit_checks (user_id, day);

-- ===== Training log =====
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default current_date,
  sport text not null check (sport in ('swim', 'bike', 'run', 'lift', 'other')),
  minutes integer check (minutes between 0 and 1440),
  -- Miles for bike and run, yards for swim.
  distance numeric(7, 2) check (distance >= 0),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index workouts_user_day_idx on public.workouts (user_id, day desc);

-- ===== Row-level security: every user sees only their own rows =====
alter table public.habits enable row level security;
alter table public.habit_checks enable row level security;
alter table public.workouts enable row level security;

do $$
declare t text;
begin
  foreach t in array array['habits', 'habit_checks', 'workouts'] loop
    execute format('create policy "%1$s: select own" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: insert own" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: update own" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: delete own" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

revoke all on public.habits, public.habit_checks, public.workouts from anon;
