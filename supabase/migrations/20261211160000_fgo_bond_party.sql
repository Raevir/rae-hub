-- FGO, the bond CE party: the five of my servants and the bond CEs among them that earn the most
-- bond within the party's cost (the Bond CEs tab). It needs costs, and my settings for it.

-- A servant's cost in a party (Atlas `cost`: 16 for 5 stars, 12 for 4, ... Mash 0). Filled by the
-- sync; 0 until the next one.
alter table public.fgo_servants add column cost smallint not null default 0;

-- A bond CE's cost (Atlas `cost`: 12 for 5 stars, 9 for 4, ...). Null until looked up on Atlas (the
-- app does it for CEs added before this column).
alter table public.fgo_bond_ces add column cost smallint;

-- My settings for finding the party: the cost limit (my Master level's), servants always in it and
-- servants never in it (fgo_servants ids). One row per user.
create table public.fgo_bond_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  cost_limit smallint not null default 117 check (cost_limit between 0 and 999),
  pinned integer[] not null default '{}',
  excluded integer[] not null default '{}',
  updated_at timestamptz not null default now()
);

revoke all on public.fgo_bond_settings from anon, authenticated;
grant select, insert, update, delete on public.fgo_bond_settings to authenticated;
grant all on public.fgo_bond_settings to service_role;

alter table public.fgo_bond_settings enable row level security;

create policy "Users manage their own FGO bond settings" on public.fgo_bond_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
