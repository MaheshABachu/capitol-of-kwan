-- Cover art for books, films and albums. Empty string = looked up, nothing found.
alter table public.list_items add column image text check (char_length(image) <= 2000);
