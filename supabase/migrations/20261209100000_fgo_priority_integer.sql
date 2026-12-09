-- Atlas's priorities aren't small numbers: a Noble Phantasm's can be its own id (Dynamite Rikyu's
-- is 2501701), past smallint's 32767. Skills' too, to be safe.
alter table public.fgo_noble_phantasms alter column priority type integer;
alter table public.fgo_servant_skills alter column priority type integer;
