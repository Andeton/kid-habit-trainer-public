-- Язык интерфейса у каждого свой: родитель по умолчанию ru, ребёнок en.
alter table bot.users add column lang text not null default 'ru' check (lang in ('ru', 'en'));
-- Имя ребёнка задаёт родитель командой /name (до или после подключения).
alter table bot.settings add column child_name text;
