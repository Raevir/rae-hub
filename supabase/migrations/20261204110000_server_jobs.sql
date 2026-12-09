-- Database side of the once-a-minute server job (supabase/functions/tick), replacing the desktop
-- app's background jobs. Each function does its write in one statement or transaction, so two
-- runs that overlap can't create a recurring task or send a reminder twice. Only the service role
-- (the job) may call them.

-- Recurring tasks ---------------------------------------------------------------------------------

-- Creates the next occurrence of a recurring task and moves the recurrence to it, like
-- `insert_successor` in the desktop app. The job works out the new period's start and due time
-- (in the user's timezone) and passes the source task's `created_at` exactly as it read it: if the
-- task has changed since, or another run got there first, nothing happens and null is returned.
-- Returns the new task's id.
create function public.create_recurring_successor(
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
    recurrence_type, recurrence_value, background_image
  )
  values (
    source.user_id, p_created_at, p_due_datetime, source.category_id, source.genre_id,
    source.title, source.description, source.recurrence_type, source.recurrence_value,
    source.background_image
  )
  returning id into new_id;

  update public.tasks
  set recurrence_type = null, recurrence_value = null
  where id = source.id;

  return new_id;
end;
$$;

-- Due-soon reminders ------------------------------------------------------------------------------

-- Finds open tasks that crossed a reminder threshold (24 h, 12 h, then every hour from 6 h to 1 h
-- before they are due) since their last reminder, records the reminders as sent, and returns them
-- for the job to deliver. Same rules as reminders.rs in the desktop app:
-- - after a gap (job not running), only the most recent threshold is sent;
-- - reminders are keyed by the due time they were sent for, so moving a task starts them over.
-- A reminder already recorded by an overlapping run is skipped (on conflict do nothing).
create function public.claim_due_reminders(p_now timestamptz default now())
returns table (
  task_id bigint,
  user_id uuid,
  title text,
  genre_name text,
  due_datetime timestamptz,
  threshold_hours integer,
  timezone text
)
language plpgsql
set search_path = ''
as $$
begin
  -- Forget reminders for tasks that were deleted, completed or moved to another due time.
  delete from public.task_reminders r
  where not exists (
    select 1 from public.tasks t
    where t.id = r.task_id
      and t.due_datetime = r.due_datetime
      and t.completed_datetime is null
  );

  return query
  with candidates as (
    select
      t.id,
      t.user_id,
      t.title,
      g.name as genre_name,
      t.due_datetime,
      -- The smallest threshold the remaining time has reached.
      (select min(h) from unnest(array[24, 12, 6, 5, 4, 3, 2, 1]) as h
       where t.due_datetime - p_now <= make_interval(hours => h)) as threshold,
      (select min(r.threshold_hours) from public.task_reminders r
       where r.task_id = t.id and r.due_datetime = t.due_datetime) as last_sent
    from public.tasks t
    left join public.task_genres g on g.id = t.genre_id
    where t.completed_datetime is null
      and t.due_datetime > p_now
      and t.due_datetime <= p_now + interval '24 hours'
  ),
  claimed as (
    insert into public.task_reminders (task_id, due_datetime, threshold_hours, sent_at)
    select c.id, c.due_datetime, c.threshold, p_now
    from candidates c
    where c.threshold is not null
      and (c.last_sent is null or c.threshold < c.last_sent)
    on conflict do nothing
    returning task_reminders.task_id, task_reminders.threshold_hours
  )
  select c.id, c.user_id, c.title, c.genre_name, c.due_datetime, cl.threshold_hours,
         coalesce(s.timezone, 'UTC')
  from claimed cl
  join candidates c on c.id = cl.task_id
  left join public.settings s on s.user_id = c.user_id
  order by c.due_datetime;
end;
$$;

-- Access ------------------------------------------------------------------------------------------

revoke execute on function public.create_recurring_successor(bigint, timestamptz, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.claim_due_reminders(timestamptz)
  from public, anon, authenticated;
grant execute on function public.create_recurring_successor(bigint, timestamptz, timestamptz, timestamptz)
  to service_role;
grant execute on function public.claim_due_reminders(timestamptz) to service_role;
