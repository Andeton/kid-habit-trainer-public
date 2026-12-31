-- Профиль ребёнка. Профиль 1 — ребёнок, которым управляет родитель; остальные — друзья по приглашению.
-- У каждого свои задания, баллы, недели и стройка. Прежние данные остаются за профилем 1.
create table bot.kids (
  id serial primary key,
  weekly_goal int not null default 100,
  reward text not null default '',
  bonus_reward text not null default '',
  invited_by int references bot.kids (id) on delete cascade, -- пусто у профиля 1
  approved boolean not null default true, -- друг ждёт решения родителя
  created_at timestamptz not null default now()
);
insert into bot.kids (weekly_goal, reward, bonus_reward) select weekly_goal, reward, bonus_reward from bot.settings where id = 1;
comment on column bot.settings.weekly_goal is 'не используется, перенесено в bot.kids';
comment on column bot.settings.reward is 'не используется, перенесено в bot.kids';
comment on column bot.settings.bonus_reward is 'не используется, перенесено в bot.kids';

-- Удаление профиля уносит все его данные.
alter table bot.users add column kid_id int not null default 1 references bot.kids (id) on delete cascade;
alter table bot.tasks add column kid_id int not null default 1 references bot.kids (id) on delete cascade;
alter table bot.adjustments add column kid_id int not null default 1 references bot.kids (id) on delete cascade;
alter table bot.weeks add column kid_id int not null default 1 references bot.kids (id) on delete cascade;
alter table bot.weeks drop constraint weeks_pkey, add primary key (kid_id, week_start);
alter table bot.entries drop constraint entries_task_id_fkey,
  add constraint entries_task_id_fkey foreign key (task_id) references bot.tasks (id) on delete cascade;
create index tasks_kid_idx on bot.tasks (kid_id);
create index adjustments_kid_idx on bot.adjustments (kid_id, date);

drop index bot.tasks_base_once;
create unique index tasks_base_once on bot.tasks (kid_id, kind) where not deleted and kind in ('move', 'tidy', 'teeth');

create or replace view bot.slots with (security_invoker = true) as
  select id, 0 as slot, title, minutes, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video, kind, kid_id from bot.tasks
  union all
  select id, 1, title, minutes2, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video, kind, kid_id from bot.tasks where minutes2 is not null;

-- Приглашение друга: одноразовое, у ребёнка действует только последнее.
create table bot.invites (
  kid_id int primary key references bot.kids (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
