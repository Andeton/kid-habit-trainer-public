-- Приглашение взрослого к профилю ребёнка: одноразовое, у профиля действует только последнее.
-- Взрослый — строка bot.users с ролью parent и kid_id этого ребёнка; на профиль их может быть несколько.
create table bot.parent_invites (
  kid_id int primary key references bot.kids (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
