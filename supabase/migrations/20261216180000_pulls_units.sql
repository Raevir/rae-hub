-- Pulls (modules/pulls): the units and weapons I've pulled, with their icons, each user's own. A
-- row is one top-rarity unit or weapon of a game, as the site its data comes from has it
-- (modules/pulls/src/sources.ts); a pull points to it. Added when first pulled: by the import for
-- the old sheet's names, then by hand from the pull's form.

create table public.pulls_units (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game text not null check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights')),
  kind text not null check (kind in ('unit', 'weapon')),
  -- The game's own id for it, as its source gives it.
  source_id text not null,
  name text not null,
  -- The icon's path in the `pull-icons` bucket (<user id>/<game>/<source id>.webp; .png where made in
  -- Safari, which can't write webp), and its ThumbHash.
  icon text,
  icon_thumbhash text,
  created_at timestamptz not null default now(),
  unique (user_id, game, kind, source_id)
);

alter table public.pulls add column unit_id bigint references public.pulls_units (id) on delete set null;
create index pulls_unit on public.pulls (unit_id);

revoke all on public.pulls_units from anon, authenticated;
grant select, insert, update, delete on public.pulls_units to authenticated;
grant all on public.pulls_units to service_role;

alter table public.pulls_units enable row level security;

create policy "Users manage their own pulled units" on public.pulls_units
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The icons: public, so they load like a normal image (as `genre-icons`); each user writes only
-- in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pull-icons', 'pull-icons', true, 524288, array['image/webp', 'image/png']);

create policy "Users manage pull icons in their own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'pull-icons' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'pull-icons' and (storage.foldername(name))[1] = (select auth.uid())::text);
