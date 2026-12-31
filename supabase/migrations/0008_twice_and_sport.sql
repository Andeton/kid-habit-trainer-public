-- Второе напоминание в день (утро и вечер) и подходы для спортивных заданий.
alter table bot.tasks
  add column minutes2 int check (minutes2 between 0 and 1439),
  add column sets int check (sets between 1 and 20),
  add column reps int check (reps between 1 and 1000),
  add column unit text not null default 'reps' check (unit in ('reps', 'sec')),
  add constraint tasks_times_order check (minutes2 is null or minutes2 > minutes),
  add constraint tasks_sport check ((sets is null) = (reps is null));

-- slot: 0 — первое время дня, 1 — второе. Каждое отмечается отдельно.
alter table bot.entries add column slot int not null default 0 check (slot in (0, 1));
alter table bot.entries drop constraint entries_task_id_date_key;
alter table bot.entries add constraint entries_task_date_slot_key unique (task_id, date, slot);

-- Задание, развёрнутое по временам дня.
create view bot.slots with (security_invoker = true) as
  select id, 0 as slot, title, minutes, days, points, sets, reps, unit, active, deleted, changed_at from bot.tasks
  union all
  select id, 1, title, minutes2, days, points, sets, reps, unit, active, deleted, changed_at from bot.tasks where minutes2 is not null;
