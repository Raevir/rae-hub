-- CE portrait assets, kept separately from the square face icons.
alter table public.fgo_ces
  add column if not exists portrait_path text,
  add column if not exists portrait_thumbhash text;

alter table public.fgo_bond_ces
  add column if not exists portrait_url text,
  add column if not exists portrait_thumbhash text,
  add column if not exists portrait_position text not null default 'center'
    check (portrait_position in ('top', 'center', 'bottom'));
