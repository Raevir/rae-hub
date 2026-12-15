-- Bond CEs can add a percent or a fixed number of bond points.
alter table public.fgo_bond_ces
  add column bonus_type text not null default 'percent'
    check (bonus_type in ('percent', 'points'));
