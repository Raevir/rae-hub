-- FGO: what each sync changed in the game's data, to look over in the app (the Updates page): the
-- text and values before and after, side by side.

-- Written by the sync script (service role), read by signed-in users. "new": a servant, or a skill or
-- Noble Phantasm a servant didn't have (a rank-up: `before` is the version it follows). "changed": one
-- stored already that says something else now. before / after: {"name_jp", "name_en", "detail_jp",
-- "detail_en", "effect_values", "place"}, place being where the servant has it, e.g. "Skill 2".
create table public.fgo_sync_changes (
  id bigint generated always as identity primary key,
  -- Made from what changed, so a sync that stopped halfway and runs again doesn't list it twice.
  key text not null unique,
  kind text not null check (kind in ('servant', 'skill', 'np', 'ce')),
  source_id integer not null,
  -- Whose it is; null when several servants share it (append skills). No foreign key: the change is
  -- written before a new servant is.
  servant_id integer,
  what text not null check (what in ('new', 'changed')),
  before jsonb,
  after jsonb not null,
  found_at timestamptz not null default now()
);

-- The ones I've looked over: no longer listed.
create table public.fgo_sync_reviews (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  change_id bigint not null references public.fgo_sync_changes (id) on delete cascade,
  reviewed_at timestamptz not null default now(),
  primary key (user_id, change_id)
);

create index fgo_sync_reviews_change on public.fgo_sync_reviews (change_id);

revoke all on public.fgo_sync_changes, public.fgo_sync_reviews from anon, authenticated;
grant select on public.fgo_sync_changes to authenticated;
grant select, insert, delete on public.fgo_sync_reviews to authenticated;
grant all on public.fgo_sync_changes, public.fgo_sync_reviews to service_role;

alter table public.fgo_sync_changes enable row level security;
alter table public.fgo_sync_reviews enable row level security;

create policy "Signed-in users read FGO sync changes" on public.fgo_sync_changes
  for select to authenticated using (true);
create policy "Users manage their own FGO sync reviews" on public.fgo_sync_reviews
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
