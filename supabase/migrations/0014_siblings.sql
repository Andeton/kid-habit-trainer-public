-- Несколько детей в семье: у каждого свой профиль, родители общие.
alter table bot.kids add column sibling_of int references bot.kids (id) on delete cascade; -- первый ребёнок семьи; у него самого пусто
-- Задание для всех детей — связанные копии с одним номером: отметки у каждого свои, правки общие.
alter table bot.tasks add column common int;
create index tasks_common_idx on bot.tasks (common) where common is not null;

create table bot.child_invites (
  code text primary key,
  family_id int not null references bot.kids (id) on delete cascade,
  kid_id int references bot.kids (id) on delete cascade, -- пусто — новый ребёнок, иначе новый телефон этого ребёнка
  created_at timestamptz not null default now()
);
create index child_invites_family_idx on bot.child_invites (family_id);
create index child_invites_kid_idx on bot.child_invites (kid_id);
