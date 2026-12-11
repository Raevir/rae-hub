-- FGO: my corrections may be to a servant's name too (e.g. "Artoria" for the community's "Altria",
-- closer to the Japanese アルトリア), besides skills and Noble Phantasms. A servant's correction
-- uses name_jp / name_en only; source_id is fgo_servants.id. The app shows a corrected name
-- everywhere: the list, search, the bond table and the sheet.

alter table public.fgo_text_edits drop constraint fgo_text_edits_kind_check;
alter table public.fgo_text_edits add constraint fgo_text_edits_kind_check
  check (kind in ('skill', 'np', 'servant'));
