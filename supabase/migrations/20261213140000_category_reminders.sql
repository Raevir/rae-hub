-- How long before a task is due its notifications start, per category. 24 hours is every reminder
-- there is; the Dailies, which come back every day, only need the last 6. The server job (tick) also
-- leaves out "New occurrence" for a category that starts later than 24 hours, until then.

alter table public.task_categories
  add column reminder_hours integer not null default 24 check (reminder_hours between 1 and 24);

update public.task_categories set reminder_hours = 6 where lower(trim(name)) = 'dailies';

-- As in 20261204110000_server_jobs.sql, with each category's own start.
create or replace function public.claim_due_reminders(p_now timestamptz default now())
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
    left join public.task_categories k on k.id = t.category_id
    where t.completed_datetime is null
      and t.due_datetime > p_now
      and t.due_datetime <= p_now + interval '24 hours'
      and t.due_datetime <= p_now + make_interval(hours => coalesce(k.reminder_hours, 24))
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
