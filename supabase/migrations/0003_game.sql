-- Игровая механика и мини-приложение.
alter table bot.settings
  add column bonus_reward text not null default '',
  add column hearts int not null default 3,
  add column app_url text,
  add column menu_url text;
alter table bot.users add column skin text not null default 'blocks';
