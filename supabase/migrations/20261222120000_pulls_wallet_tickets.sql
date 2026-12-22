-- Pulls (modules/pulls): the planner's other tickets held: the limited weapon banner's own (WuWa's
-- Forging Tide, Silver Palace's Deduction Shot) and the standard banners' (held, not counted).
-- A game without one keeps 0 (src/currencies.ts).

alter table public.pulls_wallets
  add column weapon_tickets integer not null default 0 check (weapon_tickets >= 0),
  add column standard_tickets integer not null default 0 check (standard_tickets >= 0);
