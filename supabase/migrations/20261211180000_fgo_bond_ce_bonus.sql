-- FGO: how much bond each of my bond CEs gives, so the bond CE party counts percent, not CEs.
-- From Atlas when a CE is looked up (its bond-up effect at max limit break; the support's amount
-- from its text), editable by hand. The defaults fit the trait CEs added before this (all +20%).

-- Bond percent while one of the party holds it (it works for every party member it fits).
alter table public.fgo_bond_ces add column bonus smallint not null default 20 check (bonus between 0 and 1000);
-- Bond percent when a support holds it instead; null: the same as `bonus` (Chaldea Teatime: 15
-- on a support, 5 in the party).
alter table public.fgo_bond_ces add column support_bonus smallint check (support_bonus between 0 and 1000);
-- For every servant, whatever its traits (Chaldea Lunchtime, Teatime); its conditions are then unused.
alter table public.fgo_bond_ces add column for_all boolean not null default false;
