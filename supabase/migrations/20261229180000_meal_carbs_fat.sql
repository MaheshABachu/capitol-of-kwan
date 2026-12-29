-- Carbs and fat for each meal, in grams, next to protein.
alter table public.meals
  add column carbs integer check (carbs between 0 and 2000),
  add column fat integer check (fat between 0 and 2000);
