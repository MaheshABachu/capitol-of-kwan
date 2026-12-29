-- Meals are one log a day now, not breakfast, lunch, dinner and snacks. The column stays, unused
-- and optional, so entries made before this keep what they had.
alter table public.meals alter column meal drop not null;
