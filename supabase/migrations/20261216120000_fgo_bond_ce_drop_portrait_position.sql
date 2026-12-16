-- The three fixed crop places, replaced by portrait_focus (20261216090000): no deployed version
-- reads them any more.
alter table public.fgo_bond_ces
  drop column portrait_position;
