-- Стройка ребёнка: строка из 120 символов (10×12), "." — пусто, "0"–"7" — материал.
alter table bot.users add column build text not null default '';
