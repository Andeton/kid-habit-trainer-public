-- Место постройки на карте Города: не меняется, когда соседнюю вернули на участок.
alter table bot.city add column lot int not null default 0;
update bot.city c set lot = x.n from (select id, row_number() over (partition by tg_id order by id) - 1 as n from bot.city) x where x.id = c.id;
