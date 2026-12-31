-- Задание на выбранные даты вместо дней недели: тогда days пусто.
alter table bot.tasks add column dates date[] not null default '{}';

create or replace view bot.slots with (security_invoker = true) as
  select id, 0 as slot, title, minutes, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video, kind, kid_id, dates from bot.tasks
  union all
  select id, 1, title, minutes2, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video, kind, kid_id, dates from bot.tasks where minutes2 is not null;
