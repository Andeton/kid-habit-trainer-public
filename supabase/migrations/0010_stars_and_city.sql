-- Категории заданий. База — по одному заданию каждого вида: у всех детей она одинаковая.
-- Цена хранится в points: база 10; остальное 5, 10 или 15 (лёгкое, среднее, трудное).
alter table bot.tasks add column kind text not null default 'parent'
  check (kind in ('move', 'tidy', 'teeth', 'parent', 'own'));

update bot.tasks set points = case when points <= 5 then 5 when points <= 10 then 10 else 15 end;
update bot.tasks set kind = 'move', points = 10 where id = (select min(id) from bot.tasks where not deleted and exercise is not null);
update bot.tasks set kind = 'tidy', points = 10 where id = (select min(id) from bot.tasks where not deleted and kind = 'parent' and (title ilike '%убрать%' or title ilike '%уборк%'));
update bot.tasks set kind = 'teeth', points = 10 where id = (select min(id) from bot.tasks where not deleted and kind = 'parent' and title ilike '%зуб%');

create unique index tasks_base_once on bot.tasks (kind) where not deleted and kind in ('move', 'tidy', 'teeth');

create or replace view bot.slots with (security_invoker = true) as
  select id, 0 as slot, title, minutes, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video, kind from bot.tasks
  union all
  select id, 1, title, minutes2, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video, kind from bot.tasks where minutes2 is not null;

-- Чертежи: текущий, собран ли он на этом участке, и все собранные (они открывают особые блоки).
alter table bot.users
  add column plan text,
  add column plan_done boolean not null default false,
  add column plans text[] not null default '{}';

-- Город: сохранённые постройки. Их блоки остаются потраченными.
create table bot.city (
  id serial primary key,
  tg_id bigint not null references bot.users (tg_id) on delete cascade,
  grid text not null,
  plan text,
  created_at timestamptz not null default now()
);
create index city_tg_id_idx on bot.city (tg_id);
