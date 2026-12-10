-- FGO, Phase 3: what each servant is effective against, and each servant's own bond CE.
-- Both catalog data, filled by the sync (modules/fgo/scripts/sync-atlas.mjs) from Atlas Academy.

-- Craft Essences the module shows: for now each servant's bond CE (the bond 10 reward).
create table public.fgo_ces (
  -- Atlas's CE id, e.g. 9300240 (the game's own); not its number in the CE list.
  id integer primary key,
  -- Its number in the game's CE list, e.g. 240.
  collection_no integer not null,
  name_jp text not null,
  name_en text,
  name_en_source text check (name_en_source in ('official', 'community')),
  -- Its effect as the game words it (NA's official English where released).
  detail_jp text,
  detail_en text,
  -- Path in the `fgo-art` bucket, e.g. 'ces/9300240.webp'.
  face_path text,
  synced_at timestamptz not null default now(),
  check ((name_en is null) = (name_en_source is null))
);

alter table public.fgo_servants
  add column bond_ce_id integer references public.fgo_ces (id) on delete set null;

-- Effects against an enemy's trait or state, read from Atlas's structured data (not the text): a
-- Noble Phantasm's special attack against Dragon, a skill's damage up against charmed enemies, a
-- bond CE's damage up against Chaotic, immunity to Burn, resistance to debuffs... One row per
-- servant, where it comes from, what kind, and the trait (or state).
create table public.fgo_servant_effects (
  servant_id integer not null references public.fgo_servants (id) on delete cascade,
  -- Where it comes from: its Noble Phantasm, an active, passive or append skill, or its bond CE.
  source text not null check (source in ('np', 'skill', 'passive', 'append', 'bond_ce')),
  -- The Noble Phantasm's, skill's or CE's id.
  source_id integer not null,
  -- Dealing more: np_special (the Noble Phantasm's special attack), damage_up, atk_up, crit_up,
  -- death_up (instant death chance), enemy_resist_down (the enemy resists this kind of debuff
  -- less). Protecting: def_up (less damage from it), immune (to this kind of debuff), resist_up
  -- (resists it more), removal_resist (resists having buffs removed).
  kind text not null check (kind in (
    'np_special', 'damage_up', 'atk_up', 'crit_up', 'death_up', 'enemy_resist_down',
    'def_up', 'immune', 'resist_up', 'removal_resist'
  )),
  -- The enemy's trait, or a state or kind of debuff (e.g. Burn, Charm, all debuffs): an fgo_traits id.
  trait_id integer not null references public.fgo_traits (id) on delete cascade,
  -- Given to allies (the party), not only to the servant itself.
  for_allies boolean not null default false,
  primary key (servant_id, source, source_id, kind, trait_id)
);

create index fgo_servant_effects_trait_id on public.fgo_servant_effects (trait_id);

revoke all on public.fgo_ces, public.fgo_servant_effects from anon, authenticated;
grant select on public.fgo_ces, public.fgo_servant_effects to authenticated;
grant all on public.fgo_ces, public.fgo_servant_effects to service_role;

alter table public.fgo_ces enable row level security;
alter table public.fgo_servant_effects enable row level security;

create policy "Signed-in users read FGO CEs" on public.fgo_ces
  for select to authenticated using (true);
create policy "Signed-in users read FGO servants' effects" on public.fgo_servant_effects
  for select to authenticated using (true);
