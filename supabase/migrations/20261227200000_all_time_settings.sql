-- The app is all-time now: settings that were keyed by the 2027 tracking year move to
-- year-free keys (Ramadan moves to its Hijri year, 1448). Copies, so old keys stay intact.
insert into public.user_settings (user_id, key, value)
select user_id,
       case key
         when 'health:races:2027' then 'health:races'
         when 'trips:countries:2027' then 'trips:countries'
         when 'ramadan:2027' then 'ramadan:1448'
       end,
       value
from public.user_settings
where key in ('health:races:2027', 'trips:countries:2027', 'ramadan:2027')
on conflict (user_id, key) do nothing;
