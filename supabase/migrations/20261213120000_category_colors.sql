-- Gives every category its own colour, from the solid ones of the calendar's palette
-- (modules/calendar/src/lib/categoryColors.ts), which all look different at a glance. The familiar
-- categories get the one nearest to what they stand for, the others the rest in the order they were
-- made. Past 24 categories, the newest keep the colour they have: the dialog suggests gradients.

with named (name, color) as (
  values
    ('main story', '#f19266'),
    ('side story', '#155dfc'),
    ('exploration', '#37af08'),
    ('leisure', '#7e12a2'),
    ('combat', '#9e141e'),
    ('version', '#fdc010'),
    ('banner', '#4eedfd'),
    ('other', '#9e9e9e'),
    ('dailies', '#f77dc6')
),
rest as (
  select color, row_number() over (order by position) as place
  from unnest(array[
    '#84f616', '#e326f0', '#146720', '#f8495a', '#f7bff1', '#305686', '#9388ff', '#b17000',
    '#a8568f', '#1e8888', '#76cf8a', '#923cf0', '#4abaf4', '#724d0b', '#e10195'
  ]) with ordinality as palette (color, position)
),
-- Names are unique with their case, so only the first of "Other" and "other" counts as named.
matched as (
  select distinct on (c.user_id, n.name) c.id, n.color
  from public.task_categories c
  join named n on n.name = lower(trim(c.name))
  order by c.user_id, n.name, c.id
),
unmatched as (
  select c.id, row_number() over (partition by c.user_id order by c.id) as place
  from public.task_categories c
  where c.id not in (select id from matched)
),
recolored as (
  select id, color from matched
  union all
  select u.id, r.color from unmatched u join rest r using (place)
)
update public.task_categories c
set color = recolored.color
from recolored
where c.id = recolored.id;
