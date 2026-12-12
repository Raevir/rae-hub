-- FGO, a servant's name as furigana per kanji, for learning: [[text, reading?], ...] covering the
-- Japanese name, e.g. [["沖","おき"],["田","た"],["総","そう"],["司","じ"],["〔オルタ〕"]]. Split by the sync from the
-- name's reading (ruby) with the EDRDG's dictionaries (modules/fgo/scripts/furigana.mjs). Null for
-- names without kanji, and until the sync fills it.
alter table public.fgo_servants add column name_furigana jsonb;
