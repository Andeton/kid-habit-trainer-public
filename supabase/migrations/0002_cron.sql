-- Раз в минуту дергаем функцию bot: она рассылает напоминания и закрывает пропуски.
-- <PROJECT_REF> подставляется при применении миграции.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'bot-tick',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/bot',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select cron_secret from bot.settings where id = 1)
    ),
    body := '{}'::jsonb
  );
  $$
);
