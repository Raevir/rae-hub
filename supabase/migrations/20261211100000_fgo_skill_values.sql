-- FGO, Phase 3: what each skill does, with its numbers, at its highest level (level 10 for active
-- and append skills, the only one for passives). Filled by the sync (modules/fgo/scripts/sync-atlas.mjs,
-- skillValues in atlas.mjs) from Atlas Academy's structured skill data; the effect text has no numbers.
--
-- A list of rows, one per effect: { target, label, value, unit, turns, times, chance, only, against,
-- unknown, from }. `unit` says how `value` reads ('permille': 180 = 18%, 'percent100': 3000 = 30%,
-- 'raw', 'none'); `from` holds what a triggered skill does. The module's src/api/skillValues.ts reads it.
-- Empty until the next sync. It only adds a column, so the app already deployed keeps working.

alter table public.fgo_skills add column effect_values jsonb not null default '[]';
