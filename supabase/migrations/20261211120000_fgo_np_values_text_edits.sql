-- FGO, Phase 3: Noble Phantasms' values, and my own corrections to skill and Noble Phantasm text.

-- What each Noble Phantasm does, with its numbers: as fgo_skills.effect_values (see
-- 20261211100000_fgo_skill_values.sql), each value at NP level 1 and 100% overcharge, and when it
-- grows, `max` (at NP level 5, or at 500% overcharge) and `scales` ('np' or 'oc'). Filled by the
-- sync (npValues in modules/fgo/scripts/atlas.mjs); empty until then.
alter table public.fgo_noble_phantasms add column effect_values jsonb not null default '[]';

-- My corrections to a skill's or Noble Phantasm's name and effect text, made in the app when what
-- Atlas has doesn't match the game. Apart from the catalog, so a sync never overwrites them. A null
-- field keeps Atlas's; the app shows the original next to an edited one.
create table public.fgo_text_edits (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('skill', 'np')),
  -- fgo_skills.id or fgo_noble_phantasms.id. No foreign key: a sync replaces Noble Phantasm rows,
  -- and an edit should outlive that (the ids are the game's and stay the same).
  source_id integer not null,
  name_jp text,
  name_en text,
  detail_jp text,
  detail_en text,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, source_id)
);

revoke all on public.fgo_text_edits from anon, authenticated;
grant select, insert, update, delete on public.fgo_text_edits to authenticated;
grant all on public.fgo_text_edits to service_role;

alter table public.fgo_text_edits enable row level security;

create policy "Users manage their own FGO text edits" on public.fgo_text_edits
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
