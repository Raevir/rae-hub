-- Live updates for the app (src/api/realtime.ts): changes to these tables are sent to signed-in
-- clients. Realtime applies Row Level Security, so each user only receives their own rows.
alter publication supabase_realtime add table public.tasks, public.task_categories, public.task_genres;
