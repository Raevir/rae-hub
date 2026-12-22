-- The games I play, for the whole hub (packages/games): `hub_settings.hidden_games`, the games turned
-- off (a game dropped for a while), moved here from Pulls' own setting (pulls_settings), and the
-- calendar's genres linked to them (`task_genres.game`). A game turned off is left out of Pulls (its
-- overview and tabs) and of the calendar (its genre in the selects, its tasks in the lists, their
-- reminders and notifications); its pulls and tasks stay, and come back when it's on again.

-- The setting -------------------------------------------------------------------------------------

create table public.hub_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- The games' ids: packages/games/src/index.ts.
  hidden_games text[] not null default '{}'
    check (hidden_games <@ array['genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace']),
  updated_at timestamptz not null default now()
);

revoke all on public.hub_settings from anon, authenticated;
grant select, insert, update, delete on public.hub_settings to authenticated;
grant all on public.hub_settings to service_role;

alter table public.hub_settings enable row level security;

create policy "Users manage their own hub settings" on public.hub_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into public.hub_settings (user_id, hidden_games, updated_at)
select user_id, hidden_games, updated_at from public.pulls_settings;

drop table public.pulls_settings;

-- The calendar's genres, linked to a game --------------------------------------------------------

alter table public.task_genres
  add column game text
    check (game in ('genshin', 'hsr', 'zzz', 'wuwa', 'endfield', 'arknights', 'nte', 'silverpalace')),
  -- One genre per game (genres that aren't a game have none).
  add constraint task_genres_user_id_game_key unique (user_id, game);

-- The genres there are, by name: mine (December 2026) and the default ones (seed_reference_data).
update public.task_genres g
set game = v.game
from (values
  ('genshin', 'genshin'), ('gi', 'genshin'),
  ('star rail', 'hsr'), ('honkai: star rail', 'hsr'), ('hsr', 'hsr'),
  ('zenless zone zero', 'zzz'), ('zzz', 'zzz'),
  ('wuthering waves', 'wuwa'), ('ww', 'wuwa'),
  ('endfield', 'endfield'), ('arknights: endfield', 'endfield'), ('ake', 'endfield'),
  ('arknights', 'arknights'), ('ak', 'arknights'),
  ('neverness to everness', 'nte'), ('nte', 'nte'),
  ('silver palace', 'silverpalace')
) as v (name, game)
where lower(g.name) = v.name;

-- Whether a genre's game is turned off, and a task's genre: PostgREST's computed fields
-- (`task_genres.game_hidden`, `tasks.genre_hidden`), read and filtered on like columns. As the caller,
-- so Row Level Security keeps each user to their own setting.
create function public.game_hidden(genre public.task_genres)
returns boolean
language sql
stable
set search_path = ''
as $$
  select genre.game is not null and exists (
    select 1 from public.hub_settings h
    where h.user_id = genre.user_id and genre.game = any (h.hidden_games)
  );
$$;

create function public.genre_hidden(task public.tasks)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.task_genres g
    where g.id = task.genre_id and public.game_hidden(g)
  );
$$;

revoke execute on function public.game_hidden(public.task_genres) from public, anon;
revoke execute on function public.genre_hidden(public.tasks) from public, anon;
grant execute on function public.game_hidden(public.task_genres) to authenticated, service_role;
grant execute on function public.genre_hidden(public.tasks) to authenticated, service_role;

-- Reminders: none for a turned-off game's tasks (as 20261213140000_category_reminders.sql, with
-- `genre_hidden`). Turned on again, a task gets the reminder its remaining time has reached.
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
      and not (g.id is not null and public.game_hidden(g))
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
