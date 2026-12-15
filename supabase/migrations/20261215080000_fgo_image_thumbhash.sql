-- Blurred previews of FGO's game images. The sync creates these from Atlas's source files.
alter table public.fgo_servants
  add column face_thumbhash text,
  add column portrait_thumbhash text;

alter table public.fgo_skills
  add column icon_thumbhash text;

alter table public.fgo_ces
  add column face_thumbhash text,
  add column portrait_path text,
  add column portrait_thumbhash text;

alter table public.fgo_bond_ces
  add column face_thumbhash text,
  add column portrait_url text,
  add column portrait_thumbhash text,
  add column portrait_position text not null default 'center'
    check (portrait_position in ('top', 'center', 'bottom'));
