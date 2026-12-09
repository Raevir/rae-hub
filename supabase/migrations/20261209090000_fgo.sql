-- The FGO module (modules/fgo): game data from Atlas Academy, and each user's progress.
--
-- Catalog (fgo_traits, fgo_servants, fgo_skills, fgo_servant_skills, fgo_noble_phantasms,
-- fgo_servant_traits): the game's data, the same for everyone. Written only by the module's sync
-- script (modules/fgo/scripts/sync-atlas.mjs, with the service-role key); signed-in users read it.
-- Ids are Atlas Academy's, which are the game's own and the same in the JP and NA data.
--
-- Progress (fgo_owned_servants, fgo_owned_skills): which servants a user has and how far they are,
-- under row-level security. Apart from the catalog, so a sync never touches it.
--
-- English text: `*_en` is null until there is some; `name_en_source` says where a name came from:
-- 'official' (the NA game) or 'community' (Atlas's community translations of JP-only content).
-- Effect text (`detail_en`) is official only.

-- Catalog -----------------------------------------------------------------------------------------

create table public.fgo_traits (
  id integer primary key,
  -- Atlas's name for it, e.g. 'humanoid', 'genderFemale'. Only traits Atlas has named are kept.
  key text not null,
  -- The name shown, e.g. 'Humanoid': made from the key when the trait is first synced, then left
  -- alone by later syncs, so it can be changed by hand.
  name_en text not null
);

create table public.fgo_servants (
  -- Atlas's servant id, e.g. 100100.
  id integer primary key,
  -- The number in the game's servant list, e.g. 2.
  collection_no integer not null unique,
  name_jp text not null,
  name_en text,
  name_en_source text check (name_en_source in ('official', 'community')),
  -- Atlas's class name, e.g. 'saber', 'alterEgo', 'moonCancer'.
  class_name text not null,
  rarity smallint not null check (rarity between 0 and 5),
  -- 'human', 'sky', 'earth', 'star' or 'beast'.
  attribute text not null,
  gender text not null,
  -- Command cards, e.g. {quick,arts,arts,buster,buster}.
  cards text[] not null,
  lv_max smallint not null,
  -- Total bond points needed for each bond level, from level 1.
  bond_growth integer[] not null default '{}',
  -- Paths in the `fgo-art` bucket, e.g. 'servants/100100/face.webp'.
  face_path text,
  portrait_path text,
  -- Released on the NA (English) servers.
  na_released boolean not null default false,
  synced_at timestamptz not null default now(),
  check ((name_en is null) = (name_en_source is null))
);

create table public.fgo_skills (
  -- Atlas's skill id. Append skills are shared by every servant.
  id integer primary key,
  name_jp text not null,
  name_en text,
  name_en_source text check (name_en_source in ('official', 'community')),
  ruby text,
  detail_jp text,
  detail_en text,
  -- Cooldown at each skill level (1-10); empty for passive skills.
  cooldown smallint[] not null default '{}',
  -- Path in the `fgo-art` bucket, e.g. 'skills/skill_00300.webp' (icons are shared).
  icon_path text,
  synced_at timestamptz not null default now(),
  check ((name_en is null) = (name_en_source is null))
);

-- A servant's skills. One slot can hold several skills: its rank-ups, each unlocked by a quest; the
-- unlocked one with the highest priority is the one in use.
create table public.fgo_servant_skills (
  servant_id integer not null references public.fgo_servants (id) on delete cascade,
  skill_id integer not null references public.fgo_skills (id) on delete cascade,
  kind text not null check (kind in ('active', 'passive', 'append')),
  -- 1-3 for active skills, 1-5 for append skills, the order shown for passive ones.
  slot smallint not null,
  priority smallint not null default 1,
  -- Unlocked at this ascension (0-4)...
  cond_ascension smallint not null default 0,
  -- ...and after this quest (0: none).
  cond_quest_id integer not null default 0,
  primary key (servant_id, kind, skill_id)
);

create index fgo_servant_skills_skill_id on public.fgo_servant_skills (skill_id);

create table public.fgo_noble_phantasms (
  id integer not null,
  servant_id integer not null references public.fgo_servants (id) on delete cascade,
  -- Of a servant's Noble Phantasms (upgrades), the unlocked one with the highest priority is used.
  priority smallint not null default 1,
  cond_quest_id integer not null default 0,
  name_jp text not null,
  name_en text,
  name_en_source text check (name_en_source in ('official', 'community')),
  ruby text,
  rank text,
  -- Its kind as the game writes it, e.g. '対城宝具' / 'Anti-Fortress'.
  type_jp text,
  type_en text,
  -- 'quick', 'arts' or 'buster'.
  card text not null,
  detail_jp text,
  detail_en text,
  -- Atlas's flags: 'attackEnemyAll', 'attackEnemyOne', 'support'.
  effect_flags text[] not null default '{}',
  synced_at timestamptz not null default now(),
  primary key (servant_id, id),
  check ((name_en is null) = (name_en_source is null))
);

create table public.fgo_servant_traits (
  servant_id integer not null references public.fgo_servants (id) on delete cascade,
  trait_id integer not null references public.fgo_traits (id) on delete cascade,
  primary key (servant_id, trait_id)
);

create index fgo_servant_traits_trait_id on public.fgo_servant_traits (trait_id);

-- What the last sync saw of each region (Atlas's /info): unchanged data needn't be fetched again.
create table public.fgo_sync_state (
  region text primary key check (region in ('JP', 'NA')),
  atlas_hash text not null,
  atlas_timestamp bigint not null,
  synced_at timestamptz not null default now()
);

-- Progress ----------------------------------------------------------------------------------------

create table public.fgo_owned_servants (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  servant_id integer not null references public.fgo_servants (id) on delete cascade,
  level smallint not null default 1 check (level between 1 and 120),
  ascension smallint not null default 0 check (ascension between 0 and 4),
  np_level smallint not null default 1 check (np_level between 1 and 5),
  bond_level smallint not null default 0 check (bond_level between 0 and 15),
  -- Points still needed for the next bond level, as the game shows them ("Next"); 0 when the
  -- level is full.
  bond_points_left integer not null default 0 check (bond_points_left >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, servant_id)
);

-- Skill levels; no row means level 1 for an active skill, not yet unlocked for an append skill.
create table public.fgo_owned_skills (
  user_id uuid not null default auth.uid(),
  servant_id integer not null,
  kind text not null check (kind in ('active', 'append')),
  slot smallint not null check (slot between 1 and 5),
  level smallint not null check (level between 1 and 10),
  primary key (user_id, servant_id, kind, slot),
  foreign key (user_id, servant_id)
    references public.fgo_owned_servants (user_id, servant_id) on delete cascade
);

-- Access ------------------------------------------------------------------------------------------

-- As in the calendar's tables: explicit grants. Signed-in users read the catalog and manage their
-- own progress; anonymous requests get nothing; the sync (service role) writes the catalog.
revoke all on public.fgo_traits, public.fgo_servants, public.fgo_skills, public.fgo_servant_skills,
  public.fgo_noble_phantasms, public.fgo_servant_traits, public.fgo_sync_state,
  public.fgo_owned_servants, public.fgo_owned_skills from anon, authenticated;

grant select on public.fgo_traits, public.fgo_servants, public.fgo_skills,
  public.fgo_servant_skills, public.fgo_noble_phantasms, public.fgo_servant_traits to authenticated;

grant select, insert, update, delete on public.fgo_owned_servants, public.fgo_owned_skills
  to authenticated;

grant all on public.fgo_traits, public.fgo_servants, public.fgo_skills, public.fgo_servant_skills,
  public.fgo_noble_phantasms, public.fgo_servant_traits, public.fgo_sync_state,
  public.fgo_owned_servants, public.fgo_owned_skills to service_role;

alter table public.fgo_traits enable row level security;
alter table public.fgo_servants enable row level security;
alter table public.fgo_skills enable row level security;
alter table public.fgo_servant_skills enable row level security;
alter table public.fgo_noble_phantasms enable row level security;
alter table public.fgo_servant_traits enable row level security;
alter table public.fgo_sync_state enable row level security;
alter table public.fgo_owned_servants enable row level security;
alter table public.fgo_owned_skills enable row level security;

create policy "Signed-in users read FGO traits" on public.fgo_traits
  for select to authenticated using (true);
create policy "Signed-in users read FGO servants" on public.fgo_servants
  for select to authenticated using (true);
create policy "Signed-in users read FGO skills" on public.fgo_skills
  for select to authenticated using (true);
create policy "Signed-in users read FGO servants' skills" on public.fgo_servant_skills
  for select to authenticated using (true);
create policy "Signed-in users read FGO Noble Phantasms" on public.fgo_noble_phantasms
  for select to authenticated using (true);
create policy "Signed-in users read FGO servants' traits" on public.fgo_servant_traits
  for select to authenticated using (true);

-- fgo_sync_state: no policies, so only the service role (which bypasses RLS) can use it.

create policy "Users manage their own FGO servants" on public.fgo_owned_servants
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own FGO skill levels" on public.fgo_owned_skills
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Images ------------------------------------------------------------------------------------------

-- `fgo-art` (public): servant faces and portraits, skill icons, shrunk to WebP by the sync. Game
-- art, nothing personal, so public: it loads like a normal image. No policies: only the service
-- role (the sync) uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fgo-art', 'fgo-art', true, 2097152, array['image/webp']);
