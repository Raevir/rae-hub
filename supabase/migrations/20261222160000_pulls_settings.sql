-- Pulls (modules/pulls): my settings, one row per user. `hidden_games`: the games left out of the
-- overview and the games' tabs (a game dropped for a while); their pulls stay, and come back with it.

create table public.pulls_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  hidden_games text[] not null default '{}'
    check (hidden_games <@ array['genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace']),
  updated_at timestamptz not null default now()
);

revoke all on public.pulls_settings from anon, authenticated;
grant select, insert, update, delete on public.pulls_settings to authenticated;
grant all on public.pulls_settings to service_role;

alter table public.pulls_settings enable row level security;

create policy "Users manage their own pulls settings" on public.pulls_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
