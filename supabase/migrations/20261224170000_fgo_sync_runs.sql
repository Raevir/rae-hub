-- FGO: the syncs started from the app (the Updates page's Sync, modules/fgo/src/updates/SyncStatus.tsx):
-- each run's servant numbers, where it is, and what it did. Made by the fgo-sync function, which starts
-- the GitLab pipeline that runs it (.gitlab-ci.yml); kept up to date by the run itself
-- (modules/fgo/scripts/sync-run.mjs). Both write with the service role; signed-in users read.

create table public.fgo_sync_runs (
  id bigint generated always as identity primary key,
  requested_by uuid references auth.users (id) on delete set null,
  -- The servants' numbers (the game's list); null: everything Atlas changed since the last full sync.
  numbers integer[],
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  -- The sync's summary (or, failed, the end of its output).
  summary text,
  pipeline_url text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index fgo_sync_runs_created on public.fgo_sync_runs (created_at desc);

revoke all on public.fgo_sync_runs from anon, authenticated;
grant select on public.fgo_sync_runs to authenticated;
grant all on public.fgo_sync_runs to service_role;

alter table public.fgo_sync_runs enable row level security;

create policy "Signed-in users read FGO sync runs" on public.fgo_sync_runs
  for select to authenticated using (true);
