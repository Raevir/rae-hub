-- Pulls (modules/pulls): each game's list of top-rarity units and weapons, as its source had it when
-- I last fetched it (the Fetch button on a game's page, src/units/CatalogStatus.tsx). The pull's
-- name field suggests from it, instead of fetching the source each time. A row per game, the list
-- as JSON: it's read and written whole (a few hundred entries), and only ever by its game.

create table public.pulls_catalogs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game text not null check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace')),
  -- [{ "game", "kind": "unit" | "weapon", "sourceId", "name", "iconUrl", "crop"?, "clearBackground"?, "released"? }]
  -- (src/units/sources.ts, `SourceUnit`); entries the source stopped listing are kept.
  entries jsonb not null check (jsonb_typeof(entries) = 'array'),
  fetched_at timestamptz not null default now(),
  -- What the last fetch found that the one before it hadn't ("unit:<source id>", "weapon:<source id>").
  added text[] not null default '{}',
  -- The newest unit then, the same way; null where the source doesn't tell (src/units/catalog.ts).
  newest text,
  primary key (user_id, game)
);

revoke all on public.pulls_catalogs from anon, authenticated;
grant select, insert, update, delete on public.pulls_catalogs to authenticated;
grant all on public.pulls_catalogs to service_role;

alter table public.pulls_catalogs enable row level security;

create policy "Users manage their own pull catalogs" on public.pulls_catalogs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
