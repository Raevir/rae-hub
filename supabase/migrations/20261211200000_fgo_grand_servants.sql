-- FGO: Grand Servants. A servant of mine can be my Grand Servant of its class: one per standard
-- class (Saber to Berserker); in Extra I (Ruler, Avenger, Shielder, Moon Cancer) and Extra II (Beast,
-- Pretender, Alter Ego, Foreigner) up to two per group, of different classes. The app keeps to
-- those rules (src/servants/grand.ts); here only the flag.
alter table public.fgo_owned_servants add column grand boolean not null default false;

-- The bond CE party in a Grand Battle: Grand Servants (mine, and the support) hold a second CE, in a
-- slot that costs nothing; a Grand support carries two different CEs.
alter table public.fgo_bond_settings add column grand_battle boolean not null default false;
