-- Where a bond CE's portrait is cropped on the Party page: the height its strip is centred on, from
-- 0 (the top) to 1 (the bottom). Found from where the CE's icon is in the portrait, or set by hand.
-- Null: not found yet (the middle is shown). It replaces the three fixed places of portrait_position,
-- which the app no longer reads (kept until the version still reading it is gone: drop it then).
alter table public.fgo_bond_ces
  add column portrait_focus real check (portrait_focus between 0 and 1);

update public.fgo_bond_ces
  set portrait_focus = case portrait_position when 'top' then 0 else 1 end
  where portrait_position in ('top', 'bottom');

-- A quest's bond, to weigh CEs that add points against those that add a percent in the best party.
alter table public.fgo_bond_settings
  add column quest_bond integer not null default 1000 check (quest_bond > 0);
