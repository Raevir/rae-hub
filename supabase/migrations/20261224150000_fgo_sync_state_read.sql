-- FGO: the sync's state (which Atlas data version each region was last synced at, and when) readable
-- by signed-in users, for the Updates page's status (modules/fgo/src/updates/SyncStatus.tsx). Still
-- written by the sync script alone (service role).

grant select on public.fgo_sync_state to authenticated;

create policy "Signed-in users read the FGO sync state" on public.fgo_sync_state
  for select to authenticated using (true);
