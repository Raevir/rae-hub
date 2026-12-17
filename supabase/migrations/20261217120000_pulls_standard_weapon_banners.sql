-- Pulls (modules/pulls): standard weapon banners ('permanent_weapon'): Wuthering Waves' Standard
-- Weapon Convene, NTE's standard Arcs, Silver Palace's Standard Monologue (games.ts).

alter table public.pulls drop constraint pulls_banner_check;
alter table public.pulls add constraint pulls_banner_check
  check (banner in ('character', 'weapon', 'permanent', 'permanent_weapon', 'collab', 'collab_weapon'));

alter table public.pulls_progress drop constraint pulls_progress_banner_check;
alter table public.pulls_progress add constraint pulls_progress_banner_check
  check (banner in ('character', 'weapon', 'permanent', 'permanent_weapon', 'collab', 'collab_weapon'));
