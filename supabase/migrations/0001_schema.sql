-- Схема bot не открыта через Data API: доступ только у Edge Function по прямому подключению.
create schema if not exists bot;

create table bot.settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'America/New_York',
  weekly_goal int not null default 100,
  reward text not null default '',
  repeat_min int not null default 30,
  grace_min int not null default 120,
  snooze_min int not null default 15,
  parent_code text default replace(gen_random_uuid()::text, '-', ''),
  child_code text,
  cron_secret text not null default gen_random_uuid()::text,
  webhook_secret text not null default gen_random_uuid()::text,
  webhook_set boolean not null default false,
  bot_username text
);
insert into bot.settings (id) values (1);

create table bot.users (
  tg_id bigint primary key,
  role text not null check (role in ('parent', 'child')),
  name text not null default '',
  state jsonb,
  created_at timestamptz not null default now()
);

create table bot.tasks (
  id serial primary key,
  title text not null,
  minutes int not null check (minutes between 0 and 1439),
  days int[] not null default '{1,2,3,4,5,6,7}',
  points int not null default 10 check (points >= 0),
  active boolean not null default true,
  deleted boolean not null default false,
  changed_at timestamptz not null default now()
);

create table bot.entries (
  id serial primary key,
  task_id int not null references bot.tasks (id),
  date date not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'missed')),
  points int not null default 0,
  reminded_at timestamptz,
  repeat_sent boolean not null default false,
  snoozed boolean not null default false,
  snooze_until timestamptz,
  done_at timestamptz,
  unique (task_id, date)
);
create index entries_date_idx on bot.entries (date);

create table bot.adjustments (
  id serial primary key,
  date date not null,
  points int not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table bot.weeks (
  week_start date primary key,
  total int not null,
  goal int not null,
  reached boolean not null,
  created_at timestamptz not null default now()
);
