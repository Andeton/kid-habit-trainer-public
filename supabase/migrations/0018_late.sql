-- Время вышло, но день не кончился: один раз говорим, что задание ещё можно сделать за половину звёзд.
alter table bot.entries add column late_sent boolean not null default false;
