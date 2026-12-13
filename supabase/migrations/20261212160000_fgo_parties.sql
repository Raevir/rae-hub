-- FGO, the party manager (the Party tab): my named parties, and the rates its bond adding uses.

-- A party: six slots, the front three first, each a servant with a CE or empty (null):
-- [{"servant_id": 100100, "ce_id": 12, "support": false}, null, ...]. One slot may hold a support
-- (any servant, mine or not: no cost, no bond). ce_id is one of my bond CEs (fgo_bond_ces.id).
create table public.fgo_parties (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  slots jsonb not null default '[null, null, null, null, null, null]',
  -- The order they're listed in.
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index fgo_parties_user on public.fgo_parties (user_id, position);

revoke all on public.fgo_parties from anon, authenticated;
grant select, insert, update, delete on public.fgo_parties to authenticated;
grant all on public.fgo_parties to service_role;

alter table public.fgo_parties enable row level security;

create policy "Users manage their own FGO parties" on public.fgo_parties
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- How adding a quest's bond to a party counts, as I've set it on the page: each bonus's rate (%) and
-- group (bonuses in a group add up; the groups multiply), and the rounding. Empty: the app's defaults
-- (modules/fgo/src/party/bondGain.ts).
alter table public.fgo_bond_settings add column bond_rules jsonb not null default '{}';
