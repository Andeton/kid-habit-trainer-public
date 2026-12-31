-- Карточка упражнения: какая анимация показана и ссылка на видео, выбранная родителем.
alter table bot.tasks
  add column exercise text check (exercise in ('grip', 'squat', 'pushup', 'plank', 'jacks', 'stretch', 'lunge', 'bridge')),
  add column video text check (length(video) <= 300);

create or replace view bot.slots with (security_invoker = true) as
  select id, 0 as slot, title, minutes, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video from bot.tasks
  union all
  select id, 1, title, minutes2, days, points, sets, reps, unit, active, deleted, changed_at, exercise, video from bot.tasks where minutes2 is not null;

-- Уже созданным заданиям подбираем анимацию по названию.
update bot.tasks set exercise = case
    when title ilike '%эспандер%' then 'grip'
    when title ilike '%присед%' then 'squat'
    when title ilike '%отжим%' then 'pushup'
    when title ilike '%планк%' then 'plank'
    when title ilike '%растяж%' then 'stretch'
  end
  where exercise is null;
