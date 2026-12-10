-- FGO, Phase 3: bond levels up to 16, and each user's list of bond CEs for the bond check.

-- Bond 16 (the game's cap since its latest update; Atlas's bond_growth already has 16 levels).
alter table public.fgo_owned_servants drop constraint fgo_owned_servants_bond_level_check;
alter table public.fgo_owned_servants add constraint fgo_owned_servants_bond_level_check
  check (bond_level between 0 and 16);

-- Craft Essences that raise bond for servants with certain traits ("+20% bond for Lawful Good"),
-- kept by each user: added by the CE's number on Atlas Academy (name and icon from there), the
-- conditions set by hand (Atlas only describes the simple ones).
create table public.fgo_bond_ces (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The CE's number in the game (Atlas's collectionNo), e.g. 2052; null for one typed in by hand.
  collection_no integer,
  name_en text not null,
  name_jp text,
  -- Its icon on Atlas Academy's image server.
  face_url text,
  -- Who it's for: every group must match. A group is {"mode": "all" | "any", "traits": [trait ids]}.
  -- E.g. Lawful Good: [{"mode": "all", "traits": [300, 303]}]; Chaotic seven knights:
  -- [{"mode": "all", "traits": [301]}, {"mode": "any", "traits": [100, 101, ..., 106]}].
  conditions jsonb not null default '[]' check (jsonb_typeof(conditions) = 'array'),
  -- Order in the bond check's columns.
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index fgo_bond_ces_user_id on public.fgo_bond_ces (user_id, position);

revoke all on public.fgo_bond_ces from anon, authenticated;
grant select, insert, update, delete on public.fgo_bond_ces to authenticated;
grant all on public.fgo_bond_ces to service_role;

alter table public.fgo_bond_ces enable row level security;

create policy "Users manage their own FGO bond CEs" on public.fgo_bond_ces
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
