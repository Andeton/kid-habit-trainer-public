-- Режим проверки: родитель временно получает всё, что видит и нажимает ребёнок.
alter table bot.users add column test boolean not null default false;
