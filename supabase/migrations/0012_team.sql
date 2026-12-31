-- Команда: ребёнок, который приглашает, и его подтверждённые друзья. Доска недели считается из отметок.
alter table bot.kids
  add column approved_at timestamptz, -- с этого дня друг в зачёте; пусто у того, кто приглашает
  add column solo jsonb; -- база ребёнка до команды: вернём её, когда друзей не останется
update bot.kids set approved_at = created_at where invited_by is not null and approved;

-- Итог недели: по строке на ребёнка. chest — общий сундук открылся, за него каждому положены блоки.
create table bot.team_weeks (
  kid_id int not null references bot.kids (id) on delete cascade,
  week_start date not null,
  marks int not null,
  possible int not null,
  title text check (title in ('most', 'growth', 'steady')),
  chest boolean not null,
  primary key (kid_id, week_start)
);

-- Значок за постройку друга: один в день на каждого.
create table bot.cheers (
  from_kid int not null references bot.kids (id) on delete cascade,
  to_kid int not null references bot.kids (id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('wow', 'nice', 'idea')),
  primary key (from_kid, to_kid, date)
);
create index cheers_to_kid_idx on bot.cheers (to_kid);
