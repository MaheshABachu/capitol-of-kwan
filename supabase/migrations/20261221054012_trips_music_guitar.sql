-- ===== Music albums + guitar songs reuse list_items; songs carry a lesson link =====
alter table public.list_items drop constraint list_items_kind_check;
alter table public.list_items add constraint list_items_kind_check
  check (kind in ('book', 'movie', 'album', 'song'));
alter table public.list_items add column link text check (char_length(link) <= 2000);

-- ===== Trips & dated events =====
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'trip' check (kind in ('trip', 'event')),
  title text not null check (char_length(title) between 1 and 300),
  place text check (char_length(place) <= 300),
  country text check (char_length(country) <= 100),
  start_on date,
  end_on date,
  status text not null default 'planned' check (status in ('idea', 'planned', 'booked', 'done', 'cancelled')),
  notes text check (char_length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_on is null or start_on is null or end_on >= start_on)
);
create index trips_user_start_idx on public.trips (user_id, start_on);
create trigger trips_updated_at before update on public.trips
  for each row execute function public.set_updated_at();

alter table public.trips enable row level security;
create policy "trips: select own" on public.trips for select to authenticated using ((select auth.uid()) = user_id);
create policy "trips: insert own" on public.trips for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "trips: update own" on public.trips for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "trips: delete own" on public.trips for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.trips from anon;
