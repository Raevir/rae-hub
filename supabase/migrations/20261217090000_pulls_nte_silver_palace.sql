-- Pulls (modules/pulls): two more games, Neverness to Everness ('nte') and Silver Palace
-- ('silverpalace'), in each table that names the games (games.ts).

alter table public.pulls drop constraint pulls_game_check;
alter table public.pulls add constraint pulls_game_check
  check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace'));

alter table public.pulls_progress drop constraint pulls_progress_game_check;
alter table public.pulls_progress add constraint pulls_progress_game_check
  check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace'));

alter table public.pulls_units drop constraint pulls_units_game_check;
alter table public.pulls_units add constraint pulls_units_game_check
  check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace'));
