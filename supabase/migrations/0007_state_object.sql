-- Шаг диалога должен лежать объектом. Драйвер базы мог записать его строкой внутри jsonb —
-- тогда разворачиваем строку обратно в объект прямо при записи.
create or replace function bot.fix_state() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.state is not null and jsonb_typeof(new.state) = 'string' then
    begin
      new.state := (new.state #>> '{}')::jsonb;
    exception when others then
      new.state := null;
    end;
  end if;
  return new;
end $$;

create trigger users_fix_state before insert or update of state on bot.users
  for each row execute function bot.fix_state();

update bot.users set state = null where jsonb_typeof(state) = 'string';
