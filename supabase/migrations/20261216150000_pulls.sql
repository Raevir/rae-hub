-- Pulls (modules/pulls): my top-rarity pulls in gacha games, each user's own. A row is one
-- top-rarity unit or weapon got (5★, S-rank, 6★), as the old spreadsheet's rows: the pulls before
-- it, and whether it won its 50/50. The games and their banners' rules are the module's (games.ts).

create table public.pulls (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game text not null check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights')),
  -- The banner's kind: the game's names for them are the module's (e.g. HSR's 'weapon' is Light Cone).
  banner text not null check (banner in ('character', 'weapon', 'permanent', 'collab', 'collab_weapon')),
  -- The banner's own name, where I keep one (Endfield and Arknights banners, Genshin's weapon pairs).
  banner_name text,
  -- When it was got; null where I didn't note it (Arknights).
  pulled_on date,
  -- Order within the game and banner (the sheet's #): for undated ones, and several on one day.
  position integer not null,
  -- The unit or weapon got.
  name text not null,
  -- The pulls before it, by rarity (the lowest, the middle one's units and weapons); null where not
  -- noted. `pity`: all the pulls before it (the one that got it not counted), as the sheet's.
  low integer check (low >= 0),
  mid_unit integer check (mid_unit >= 0),
  mid_weapon integer check (mid_weapon >= 0),
  pity integer not null check (pity >= 0),
  -- Its 50/50: won, lost, or the guarantee after a loss; null on a banner without one.
  outcome text check (outcome in ('win', 'loss', 'pity')),
  -- Pulls carried over to the next banner (Endfield, Arknights).
  overflow integer check (overflow >= 0),
  note text,
  created_at timestamptz not null default now()
);

create index pulls_user_game on public.pulls (user_id, game, banner, position);

-- The pulls made since the last top-rarity one, per banner (the sheet's last line under each table).
create table public.pulls_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game text not null check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights')),
  banner text not null check (banner in ('character', 'weapon', 'permanent', 'collab', 'collab_weapon')),
  pity integer not null default 0 check (pity >= 0),
  -- The next one is guaranteed (the last 50/50 was lost).
  guaranteed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, game, banner)
);

revoke all on public.pulls, public.pulls_progress from anon, authenticated;
grant select, insert, update, delete on public.pulls, public.pulls_progress to authenticated;
grant all on public.pulls, public.pulls_progress to service_role;

alter table public.pulls enable row level security;
alter table public.pulls_progress enable row level security;

create policy "Users manage their own pulls" on public.pulls
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own pull progress" on public.pulls_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
