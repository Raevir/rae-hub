-- FGO, a servant's name reading (Atlas `ruby`, in katakana), for the furigana over the kanji of its
-- Japanese name in the servant sheet's title. Only for names with kanji in them; null for the rest,
-- and for every servant until the sync fills it (modules/fgo/scripts/atlas.mjs, RUBY_FIXES for the
-- few where Atlas's reading doesn't fit the name).
alter table public.fgo_servants add column ruby text;
