-- Итог недели фиксируем в первые минуты понедельника, а рассказываем с 08:00: told — сообщение дошло.
alter table bot.weeks add column told boolean not null default false;
update bot.weeks set told = true;
-- День, когда родителям сказали, что бот не может написать ребёнку.
alter table bot.kids add column silent_on date;
-- Последний запрос родителя: повтор после обрыва связи не должен начислить баллы второй раз.
alter table bot.users add column last_rid text;
-- Код первого ребёнка теперь живёт там же, где остальные, и перестаёт работать через 7 дней.
update bot.settings set child_code = null;
-- Сколько раз обнуляли прогресс: приложение, открытое до этого, не сохранит старую стройку обратно.
alter table bot.kids add column wipes int not null default 0;
