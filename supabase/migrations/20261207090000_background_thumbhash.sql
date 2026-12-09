-- A blurred preview of each task's background, drawn while the image itself loads.
--
-- `background_thumbhash` is a ThumbHash (https://evanw.github.io/thumbhash/) in base64, about 30
-- characters, made by the app when a background is uploaded (src/lib/thumbhash.ts). It comes with
-- the task list, so the preview shows at once, without a request of its own. Null for tasks without
-- a background, and for backgrounds uploaded before this column existed.

alter table public.tasks
  add column background_thumbhash text;

-- The next occurrence of a recurring task shares its background, so it gets the preview too.
-- Same as in 20261204110000_server_jobs.sql, plus that column.
create or replace function public.create_recurring_successor(
  p_task_id bigint,
  p_expected_created_at timestamptz,
  p_created_at timestamptz,
  p_due_datetime timestamptz
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  source public.tasks;
  new_id bigint;
begin
  select * into source
  from public.tasks
  where id = p_task_id
    and recurrence_type is not null
    and created_at = p_expected_created_at
  for update;

  if not found then
    return null;
  end if;

  insert into public.tasks (
    user_id, created_at, due_datetime, category_id, genre_id, title, description,
    recurrence_type, recurrence_value, background_image, background_thumbhash
  )
  values (
    source.user_id, p_created_at, p_due_datetime, source.category_id, source.genre_id,
    source.title, source.description, source.recurrence_type, source.recurrence_value,
    source.background_image, source.background_thumbhash
  )
  returning id into new_id;

  update public.tasks
  set recurrence_type = null, recurrence_value = null
  where id = source.id;

  return new_id;
end;
$$;
