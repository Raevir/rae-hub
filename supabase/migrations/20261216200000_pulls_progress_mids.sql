-- Pulls (modules/pulls): the middle rarity's pulls since the last top-rarity one, per banner, beside
-- `pity` (all the pulls since). Counted as tens and single pulls are added; a top-rarity one takes
-- them into its row (`mid_unit`, `mid_weapon`, and the lowest: the rest of its pity).

alter table public.pulls_progress
  add column mid_unit integer not null default 0 check (mid_unit >= 0),
  add column mid_weapon integer not null default 0 check (mid_weapon >= 0);
