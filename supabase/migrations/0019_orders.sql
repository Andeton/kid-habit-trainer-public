-- Заказы жителей: взятый заказ — у ребёнка, выполненный — у постройки в Городе.
alter table bot.users add column wish jsonb;
alter table bot.city add column who text;
alter table bot.city add column gift int not null default 0;
