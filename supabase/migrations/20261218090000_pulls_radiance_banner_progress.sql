-- Pulls (modules/pulls): Genshin's Capturing Radiance, and the banner a progress is on.
--
-- 'radiance': a 50/50 won by Capturing Radiance (Genshin, from 5.0). Its counter isn't stored: the
-- module works it out from the outcomes since 5.0, so it follows every pull added, changed or deleted.
--
-- pulls_progress.banner_name: the banner the pulls since the last top-rarity one are on, where
-- banners keep their names (Endfield, Arknights, Genshin's weapon pairs); null: the last pull's.
-- Endfield's featured count (120 on each banner) is worked out from it and the rows.

alter table public.pulls drop constraint pulls_outcome_check;
alter table public.pulls add constraint pulls_outcome_check
  check (outcome in ('win', 'loss', 'pity', 'radiance'));

alter table public.pulls_progress add column banner_name text;
