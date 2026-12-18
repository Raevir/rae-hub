-- Pulls (modules/pulls): the planner, a row per game (the old sheet's Main and Other tabs): the
-- currency, premium currency and limited tickets I hold, when I last counted them, and my income
-- (each source: its name, amount, how often, and whether it's counted). The games' currencies and
-- the income a new planner starts with are the module's (src/currencies.ts); `income` null: those.

create table public.pulls_wallets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game text not null check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace')),
  currency integer not null default 0 check (currency >= 0),
  premium integer not null default 0 check (premium >= 0),
  tickets integer not null default 0 check (tickets >= 0),
  -- [{ "name": text, "amount": integer, "every": "day" | "week" | "2weeks" | "month" | "version" | "once", "counted": boolean }]
  income jsonb check (income is null or jsonb_typeof(income) = 'array'),
  -- The day the amounts above were counted (the sheet's UPDATED).
  counted_on date,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);

revoke all on public.pulls_wallets from anon, authenticated;
grant select, insert, update, delete on public.pulls_wallets to authenticated;
grant all on public.pulls_wallets to service_role;

alter table public.pulls_wallets enable row level security;

create policy "Users manage their own pull wallets" on public.pulls_wallets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
