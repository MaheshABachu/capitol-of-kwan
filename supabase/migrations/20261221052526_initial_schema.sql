-- ===== Profiles: one row per auth user =====
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ===== Books & movies (and future list-style trackers) =====
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('book', 'movie')),
  title text not null check (char_length(title) between 1 and 500),
  creator text check (char_length(creator) <= 300),
  status text not null default 'todo' check (status in ('todo', 'active', 'done', 'dropped')),
  started_on date,
  finished_on date,
  rating smallint check (rating between 1 and 5),
  notes text check (char_length(notes) <= 10000),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index list_items_user_kind_position_idx on public.list_items (user_id, kind, position);
create trigger list_items_updated_at before update on public.list_items
  for each row execute function public.set_updated_at();

-- ===== Per-user settings (goals, canon choice, Ramadan dates, feast check-in...) =====
create table public.user_settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (char_length(key) <= 100),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
create trigger user_settings_updated_at before update on public.user_settings
  for each row execute function public.set_updated_at();

-- ===== Bible reading: one row per chapter read =====
create table public.bible_readings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book text not null check (char_length(book) <= 50),
  chapter smallint not null check (chapter between 1 and 150),
  read_on date not null default current_date,
  primary key (user_id, book, chapter)
);

-- ===== Fasting log (Ramadan and any other fast) =====
create table public.fast_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  status text not null check (status in ('fasted', 'missed')),
  note text check (char_length(note) <= 2000),
  primary key (user_id, day)
);

-- ===== Row-level security: every user sees only their own rows =====
alter table public.profiles enable row level security;
alter table public.list_items enable row level security;
alter table public.user_settings enable row level security;
alter table public.bible_readings enable row level security;
alter table public.fast_days enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['list_items', 'user_settings', 'bible_readings', 'fast_days'] loop
    execute format('create policy "%1$s: select own" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: insert own" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: update own" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "%1$s: delete own" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Anonymous visitors get nothing.
revoke all on public.profiles, public.list_items, public.user_settings, public.bible_readings, public.fast_days from anon;
