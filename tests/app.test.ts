import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { handleApi, handleUpdate, tick, planReady } from "../supabase/functions/bot/app.ts";
import { T } from "../supabase/functions/bot/i18n.ts";
import { giftOf, have, offers, orderReady } from "../supabase/functions/bot/orders.ts";
import { atomic } from "../supabase/functions/bot/atomic.ts";
import type { Btn, Q, Tg } from "../supabase/functions/bot/app.ts";

const PARENT = "100";
const CHILD = "200";
const STRANGER = "300";

interface Sent {
  chat: string;
  text: string;
  buttons?: Btn[][];
}

async function setup() {
  const db = new PGlite();
  for (const f of ["0001_schema.sql", "0003_game.sql", "0004_lang.sql", "0005_build.sql", "0006_test_mode.sql", "0007_state_object.sql", "0008_twice_and_sport.sql", "0009_exercise_cards.sql", "0010_stars_and_city.sql", "0011_kids.sql", "0012_team.sql", "0013_parents.sql", "0014_siblings.sql", "0015_dates.sql", "0016_lots.sql", "0018_late.sql", "0019_orders.sql", "0020_start.sql", "0021_audit.sql"]) {
    await db.exec(readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8"));
  }
  const q: Q = async (text, params = []) => (await db.query(text, params as any[])).rows as any[];
  const sent: Sent[] = [];
  const answers: (string | undefined)[] = [];
  let mid = 0;
  const tg: Tg = {
    async send(chat, text, opts) {
      sent.push({ chat, text, buttons: opts?.buttons });
      return ++mid;
    },
    async edit(chat, _id, text, buttons) {
      sent.push({ chat, text, buttons });
    },
    async answer(_id, text) {
      answers.push(text);
    },
  };
  const msg = (from: string, text: string, now: Date) =>
    handleUpdate(q, tg, { message: { text, from: { id: Number(from), first_name: `U${from}` }, chat: { type: "private" } } }, now);
  const press = (from: string, data: string, now: Date) =>
    handleUpdate(q, tg, { callback_query: { id: "cb", data, from: { id: Number(from) }, message: { message_id: 1 } } }, now);
  const take = () => sent.splice(0);
  return { db, q, tg, msg, press, take, answers };
}

// America/New_York зимой = UTC−5. Понедельник 2026-01-05.
const at = (date: string, time: string) => new Date(`${date}T${time}:00-05:00`);

async function registered() {
  const ctx = await setup();
  const { q, msg, press, take } = ctx;
  const t0 = at("2026-01-04", "12:00");
  const [{ parent_code }] = await q("select parent_code from bot.settings");
  await msg(PARENT, `/start ${parent_code}`, t0);
  // Задание 18:00, 10 баллов, каждый день — через диалог.
  await msg(PARENT, "/add", t0);
  await msg(PARENT, "Эспандер 20 раз", t0);
  await msg(PARENT, "18:00", t0);
  await msg(PARENT, "10", t0);
  await press(PARENT, "ad:all", t0);
  await msg(PARENT, "/invite", t0);
  const [{ child_code }] = await q("select code as child_code from bot.child_invites where kid_id = 1");
  await msg(CHILD, `/start ${child_code}`, t0);
  // Ребёнок по умолчанию получает английский; остальные тесты проверяют русские тексты.
  await q("update bot.users set lang = 'ru' where role = 'child'");
  take();
  return ctx;
}

test("посторонним бот отвечает одно: нужна ссылка; регистрация только по коду", async () => {
  const { q, msg, take } = await setup();
  const now = at("2026-01-04", "12:00");
  await msg(STRANGER, "/start", now);
  await msg(STRANGER, "/start wrongcode", now);
  assert.deepEqual(take().map((m) => /invite link/.test(m.text)), [true, true]);
  await msg(STRANGER, "/tasks", now);
  assert.equal(take().length, 0);
  const [{ parent_code }] = await q("select parent_code from bot.settings");
  await msg(PARENT, `/start ${parent_code}`, now);
  assert.match(take()[0].text, /родитель/);
  // Код одноразовый.
  await msg(STRANGER, `/start ${parent_code}`, now);
  assert.match(take()[0].text, /invite link/);
  assert.equal((await q("select 1 from bot.users")).length, 1);
});

test("диалог добавления задания и подключение ребёнка", async () => {
  const { q } = await registered();
  const tasks = await q("select title, minutes, points, days from bot.tasks");
  assert.deepEqual(tasks, [{ title: "Эспандер 20 раз", minutes: 1080, points: 10, days: [1, 2, 3, 4, 5, 6, 7] }]);
  const users = await q("select tg_id::text as id, role from bot.users order by tg_id");
  assert.deepEqual(users, [
    { id: PARENT, role: "parent" },
    { id: CHILD, role: "child" },
  ]);
});

test("напоминание приходит один раз, отметка начисляет баллы", async () => {
  const { q, tg, press, take, msg } = await registered();
  await tick(q, tg, at("2026-01-05", "17:59"));
  assert.equal(take().length, 0);
  await tick(q, tg, at("2026-01-05", "18:00"));
  const first = take();
  assert.equal(first.length, 1);
  assert.equal(first[0].chat, CHILD);
  assert.match(first[0].text, /Пора/);
  assert.equal(first[0].buttons![0][0].data, "do:1:2026-01-05:0");
  await tick(q, tg, at("2026-01-05", "18:01"));
  assert.equal(take().length, 0);

  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:05"));
  const out = take();
  assert.ok(out.some((m) => m.chat === CHILD && /Неделя: <b>10<\/b> из 100/.test(m.text)));
  assert.ok(out.some((m) => m.chat === PARENT && /Эспандер/.test(m.text)));
  // Повторное нажатие баллы не удваивает.
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:06"));
  const [{ pts }] = await q("select sum(points)::int as pts from bot.entries");
  assert.equal(pts, 10);
  // После отметки повторов и пропуска нет.
  take();
  await tick(q, tg, at("2026-01-05", "20:30"));
  assert.equal(take().length, 0);
  await msg(CHILD, "/week", at("2026-01-05", "20:31"));
  assert.match(take()[0].text, /Уровень <b>1<\/b> · опыт 10 из 40[\s\S]*серия 1 дн/);
});

test("повтор через 30 минут, через 2 часа — половина звёзд, пропуск в конце дня", async () => {
  const { q, tg, press, take, answers } = await registered();
  await tick(q, tg, at("2026-01-05", "18:00"));
  take();
  await tick(q, tg, at("2026-01-05", "18:29"));
  assert.equal(take().length, 0);
  await tick(q, tg, at("2026-01-05", "18:30"));
  assert.match(take()[0].text, /Напоминаю/);
  await tick(q, tg, at("2026-01-05", "19:00"));
  assert.equal(take().length, 0);
  await tick(q, tg, at("2026-01-05", "20:00"));
  let out = take();
  assert.match(out.find((m) => m.chat === CHILD)!.text, /Ещё можно успеть сегодня[\s\S]*\+5 ⭐/);
  assert.ok(out.some((m) => m.chat === PARENT && /Ещё не сделано/.test(m.text)));
  await tick(q, tg, at("2026-01-05", "20:01"));
  await tick(q, tg, at("2026-01-05", "23:59"));
  assert.equal(take().length, 0);
  // День кончился: один тихий пропуск, вчерашнее уже не отметить.
  await tick(q, tg, at("2026-01-06", "00:00"));
  out = take();
  assert.match(out.find((m) => m.chat === CHILD)!.text, /Вчера не вышло/);
  assert.match(out.find((m) => m.chat === PARENT)!.text, /Пропуск/);
  await tick(q, tg, at("2026-01-06", "00:01"));
  assert.equal(take().length, 0);
  await press(CHILD, "do:1:2026-01-05", at("2026-01-06", "00:05"));
  assert.equal(answers.at(-1), "Это задание уже закрыто.");
  const [{ status, points }] = await q("select status, points from bot.entries");
  assert.deepEqual({ status, points }, { status: "missed", points: 0 });
});

test("опоздал: сделал в тот же день — половина звёзд, серия цела; отмена и повтор цену не поднимают", async () => {
  const { q, tg, press, take } = await registered();
  const day = "2026-01-05", id = 1;
  const api = (body: unknown, t: string) => handleApi(q, tg, signInitData(CHILD, Math.floor(at(day, t).getTime() / 1000)), body, at(day, t), TOKEN) as Promise<any>;
  await tick(q, tg, at(day, "18:00"));
  let k = (await api({}, "19:59")).json.today[0];
  assert.deepEqual([k.points, k.late, k.status], [10, false, "pending"]);
  k = (await api({}, "20:00")).json.today[0];
  assert.deepEqual([k.points, k.late, k.status], [5, true, "pending"]);
  await press(CHILD, `do:${id}:${day}`, at(day, "21:00"));
  let r = (await api({}, "21:01")).json;
  assert.deepEqual([r.week.total, r.streak, r.today[0].points, r.today[0].late], [5, 1, 5, false]);
  await api({ action: "undo", taskId: id, slot: 0 }, "21:02");
  r = (await api({ action: "done", taskId: id, slot: 0 }, "21:03")).json;
  assert.equal(r.week.total, 5);
  take();
  await tick(q, tg, at("2026-01-06", "00:00"));
  assert.equal(take().length, 0);
});

test("отложить можно один раз, напоминание приходит снова", async () => {
  const { q, tg, press, take, answers } = await registered();
  await tick(q, tg, at("2026-01-05", "18:00"));
  await press(CHILD, "sn:1:2026-01-05", at("2026-01-05", "18:02"));
  take();
  await tick(q, tg, at("2026-01-05", "18:10"));
  assert.equal(take().length, 0);
  await tick(q, tg, at("2026-01-05", "18:17"));
  const again = take();
  assert.match(again[0].text, /Время вышло/);
  assert.equal(again[0].buttons!.length, 1);
  await press(CHILD, "sn:1:2026-01-05", at("2026-01-05", "18:18"));
  assert.equal(answers.at(-1), "Отложить можно один раз.");
});

test("ребёнку недоступны команды родителя, родитель не может отметить за ребёнка", async () => {
  const { q, msg, press, take, answers } = await registered();
  const now = at("2026-01-05", "18:05");
  await msg(CHILD, "/goal 1", now);
  await msg(CHILD, "/adjust 500", now);
  take();
  const [{ weekly_goal }] = await q("select weekly_goal from bot.kids");
  assert.equal(weekly_goal, 100);
  assert.equal((await q("select 1 from bot.adjustments")).length, 0);
  await press(PARENT, "do:1:2026-01-05", now);
  assert.equal(answers.at(-1), "Отмечает ребёнок.");
  assert.equal((await q("select 1 from bot.entries where status = 'done'")).length, 0);
  // Кнопка со вчерашней датой не работает.
  await press(CHILD, "do:1:2026-01-04", now);
  assert.equal(answers.at(-1), "Это задание уже закрыто.");
});

test("задание, созданное после своего времени, сегодня не напоминает", async () => {
  const { q, tg, msg, press, take } = await registered();
  const now = at("2026-01-05", "19:00");
  await msg(PARENT, "/add", now);
  await msg(PARENT, "Чтение", now);
  await msg(PARENT, "18:30", now);
  await msg(PARENT, "5", now);
  await press(PARENT, "ad:all", now);
  await q("update bot.entries set status = 'done'"); // на случай записей первого задания
  take();
  await tick(q, tg, at("2026-01-05", "19:01"));
  assert.ok(!take().some((m) => /Чтение/.test(m.text)));
  await tick(q, tg, at("2026-01-06", "18:30"));
  assert.ok(take().some((m) => /Чтение/.test(m.text)));
});

test("настройки, ручная правка баллов и итог недели", async () => {
  const { q, tg, msg, press, take } = await registered();
  await msg(PARENT, "/goal 15", at("2026-01-05", "10:00"));
  await msg(PARENT, "/reward Кино", at("2026-01-05", "10:00"));
  await tick(q, tg, at("2026-01-05", "18:00"));
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:01"));
  await tick(q, tg, at("2026-01-06", "18:00"));
  take();
  await press(CHILD, "do:1:2026-01-06", at("2026-01-06", "18:01"));
  assert.ok(take().some((m) => m.chat === PARENT && /норма выполнена/i.test(m.text)));
  await msg(PARENT, "/adjust -5 не доделал", at("2026-01-06", "19:00"));
  const adj = take();
  assert.ok(adj.some((m) => m.chat === PARENT && /Неделя: <b>15<\/b> из 15/.test(m.text)));
  assert.ok(adj.some((m) => m.chat === CHILD && /-5/.test(m.text)));

  await q("update bot.tasks set active = false");
  await tick(q, tg, at("2026-01-12", "07:59"));
  assert.equal(take().length, 0);
  await tick(q, tg, at("2026-01-12", "08:00"));
  const summary = take();
  assert.equal(summary.length, 2);
  assert.match(summary[0].text, /Итог недели[\s\S]*15 из 15[\s\S]*Золотой сундук[\s\S]*Кино/);
  await tick(q, tg, at("2026-01-12", "08:01"));
  assert.equal(take().length, 0);
});

test("правка задания: время, дни, выключение, удаление", async () => {
  const { q, msg, press, take } = await registered();
  const now = at("2026-01-05", "10:00");
  await press(PARENT, "te:1:time", now);
  await msg(PARENT, "25:00", now);
  assert.match(take().at(-1)!.text, /Не понял время/);
  await msg(PARENT, "7:15", now);
  await press(PARENT, "te:1:days", now);
  await msg(PARENT, "пн-ср, сб", now);
  await press(PARENT, "tt:1", now);
  let [t] = await q("select minutes, days, active, deleted from bot.tasks");
  assert.deepEqual(t, { minutes: 435, days: [1, 2, 3, 6], active: false, deleted: false });
  await press(PARENT, "tdd:1", now);
  [t] = await q("select deleted from bot.tasks");
  assert.equal(t.deleted, true);
});

// ---------- Игровая механика и мини-приложение ----------

import { createHmac } from "node:crypto";
import { levelOf, verifyInitData } from "../supabase/functions/bot/game.ts";

const TOKEN = "123456:TEST-TOKEN";

function signInitData(userId: string, authDate: number, token = TOKEN): string {
  const params = new URLSearchParams({ auth_date: String(authDate), user: JSON.stringify({ id: Number(userId) }) });
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  params.set("hash", createHmac("sha256", secret).update(check).digest("hex"));
  return params.toString();
}

test("уровни", () => {
  assert.deepEqual(levelOf(0), { level: 1, xp: 0, cur: 0, need: 40 });
  assert.equal(levelOf(39).level, 1);
  assert.deepEqual(levelOf(40), { level: 2, xp: 40, cur: 0, need: 80 });
  assert.equal(levelOf(120).level, 3);
  assert.equal(levelOf(239).level, 3);
  assert.equal(levelOf(1820).level, 10);
});

test("подпись мини-приложения: верная, поддельная, просроченная", async () => {
  const now = 1_800_000_000;
  assert.equal(await verifyInitData(signInitData(CHILD, now), TOKEN, now), CHILD);
  assert.equal(await verifyInitData(signInitData(CHILD, now, "other:token"), TOKEN, now), null);
  assert.equal(await verifyInitData(signInitData(CHILD, now - 90000), TOKEN, now), null);
  const tampered = signInitData(CHILD, now).replace(/id%22%3A200/, "id%22%3A100");
  assert.equal(await verifyInitData(tampered, TOKEN, now), null);
  assert.equal(await verifyInitData("", TOKEN, now), null);
});

test("новый уровень объявляется, один пропуск в неделю серию не рвёт", async () => {
  const { q, tg, press, take } = await registered();
  await q("insert into bot.adjustments (date, points) values ('2026-01-04', 35)");
  await tick(q, tg, at("2026-01-05", "18:00"));
  take();
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:01"));
  assert.ok(take().some((m) => m.chat === CHILD && /Новый уровень: <b>2<\/b>/.test(m.text)));
  await tick(q, tg, at("2026-01-06", "18:00"));
  take();
  await tick(q, tg, at("2026-01-07", "00:00"));
  assert.match(take().find((m) => m.chat === CHILD)!.text, /Вчера не вышло[\s\S]*Серия цела/);
  await tick(q, tg, at("2026-01-07", "18:00"));
  take();
  await tick(q, tg, at("2026-01-08", "00:00"));
  assert.doesNotMatch(take().find((m) => m.chat === CHILD)!.text, /Серия цела/);
});

test("API мини-приложения: состояние, отметка, скин, доступ", async () => {
  const { q, tg, take } = await registered();
  const now = at("2026-01-05", "18:05");
  const sec = Math.floor(now.getTime() / 1000);
  const api = (uid: string, body: unknown) => handleApi(q, tg, signInitData(uid, sec), body, now, TOKEN);

  assert.equal((await api(STRANGER, {})).status, 403);
  assert.equal((await handleApi(q, tg, "hash=bad", {}, now, TOKEN)).status, 403);

  let r: any = await api(CHILD, {});
  assert.equal(r.status, 200);
  assert.equal(r.json.role, "child");
  assert.deepEqual(r.json.today, [{ late: false, id: 1, slot: 0, title: "Эспандер 20 раз", sets: null, reps: null, unit: "reps", exercise: null, video: null, time: "18:00", kind: "parent", points: 10, status: "none", opens: "17:00", wait: 0, undo: 0 }]);

  assert.equal((await api(PARENT, { action: "done", taskId: 1 })).status, 403);
  r = await api(CHILD, { action: "done", taskId: 1 });
  assert.equal(r.json.message, "+10 ⭐ · +2 🧱");
  assert.equal(r.json.today[0].status, "done");
  assert.equal(r.json.build.budget, 17); // 15 на старте и 2 за задание
  assert.equal(r.json.week.total, 10);
  assert.ok(take().some((m) => m.chat === PARENT && /Эспандер/.test(m.text)));
  r = await api(CHILD, { action: "done", taskId: 1 });
  assert.equal(r.json.message, "Уже отмечено ✅");
  assert.equal(r.json.week.total, 10);

  r = await api(CHILD, { action: "skin", skin: "toy" });
  assert.equal(r.json.skin, "toy");
  r = await api(CHILD, { action: "skin", skin: "<script>" });
  assert.equal(r.json.skin, "toy");
});

test("языки: ребёнок по умолчанию на английском, /lang переключает, /name меняет имя", async () => {
  const { q, tg, msg, press, take, answers } = await registered();
  await q("update bot.users set lang = 'en' where role = 'child'");
  await msg(PARENT, "/name Саша", at("2026-01-05", "10:00"));
  take();
  await tick(q, tg, at("2026-01-05", "18:00"));
  const r = take()[0];
  assert.match(r.text, /Time for: <b>Эспандер 20 раз<\/b>/);
  assert.deepEqual(r.buttons!.map((b) => b[0].text), ["✅ Done", "⏰ In 15 min"]);
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:01"));
  const out = take();
  assert.ok(out.some((m) => m.chat === CHILD && /Level <b>1<\/b> · XP 10 of 40[\s\S]*Week: <b>10<\/b> of 100/.test(m.text)));
  // Родителю — по-русски и с заданным именем.
  assert.ok(out.some((m) => m.chat === PARENT && /✅ Саша: Эспандер/.test(m.text)));
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:02"));
  assert.equal(answers.at(-1), "Already done ✅");

  await msg(CHILD, "/lang", at("2026-01-05", "18:03"));
  assert.equal(take()[0].text, "Язык: русский");
  await msg(CHILD, "/week", at("2026-01-05", "18:04"));
  assert.match(take()[0].text, /Неделя: <b>10<\/b> из 100/);
  await msg(PARENT, "/lang en", at("2026-01-05", "18:05"));
  assert.equal(take()[0].text, "Language: English");

  const now = at("2026-01-05", "18:06");
  const sec = Math.floor(now.getTime() / 1000);
  let a: any = await handleApi(q, tg, signInitData(CHILD, sec), { action: "lang", lang: "en" }, now, TOKEN);
  assert.equal(a.json.lang, "en");
  assert.equal(a.json.name, "Саша");
  a = await handleApi(q, tg, signInitData(CHILD, sec), { action: "lang", lang: "xx" }, now, TOKEN);
  assert.equal(a.json.lang, "en");
});

test("ребёнок сам вводит имя при первом запуске", async () => {
  const { q, msg, take } = await setup();
  const [{ parent_code }] = await q("select parent_code from bot.settings");
  await msg(PARENT, `/start ${parent_code}`, at("2026-01-05", "09:00"));
  await msg(PARENT, "/invite", at("2026-01-05", "09:02"));
  const [{ child_code }] = await q("select code as child_code from bot.child_invites where kid_id = 1");
  take();
  await msg(CHILD, `/start ${child_code}`, at("2026-01-05", "09:03"));
  let out = take();
  assert.match(out.find((m) => m.chat === CHILD)!.text, /What's your name/);
  assert.match(out.find((m) => m.chat === PARENT)!.text, /введёт своё имя/);

  await msg(CHILD, "  Sasha  ", at("2026-01-05", "09:04"));
  out = take();
  assert.match(out.find((m) => m.chat === CHILD)!.text, /^Hi, Sasha! 👋/);
  assert.match(out.find((m) => m.chat === PARENT)!.text, /назвал себя: Sasha/);
  const [u] = await q("select name, lang, state from bot.users where role = 'child'");
  assert.deepEqual([u.name, u.lang, u.state], ["Sasha", "en", null]);

  // Дальше обычный текст имя уже не меняет.
  await msg(CHILD, "hello", at("2026-01-05", "09:05"));
  assert.equal((await q("select name from bot.users where role = 'child'"))[0].name, "Sasha");
});

test("в режиме проверки родитель видит своё имя, а не имя ребёнка", async () => {
  const { q, tg, msg, take } = await registered();
  const now = at("2026-01-05", "10:00");
  await msg(PARENT, "/name Саша", now);
  await msg(PARENT, "/test", now);
  const r: any = (await handleApi(q, tg, signInitData(PARENT, Math.floor(now.getTime() / 1000)), {}, now, TOKEN)).json;
  assert.deepEqual([r.role, r.test, r.name], ["parent", true, `U${PARENT}`]);
  // Есть несброшенные баллы — при выключении бот напоминает их стереть.
  await msg(PARENT, "/adjust 5 проверка", now);
  take();
  await msg(PARENT, "/test", now);
  assert.match(take().find((m) => m.chat === PARENT)!.text, /ещё не стёрты/);
});

test("стройка: блоки по опыту, материалы по уровню, родитель только смотрит", async () => {
  const { q, tg, press } = await registered();
  const now = at("2026-01-05", "18:05");
  const sec = Math.floor(now.getTime() / 1000);
  const api = (who: string, body: unknown) => handleApi(q, tg, signInitData(who, sec), body, now, TOKEN) as Promise<any>;
  const grid = (s: string) => s.padEnd(384, ".");

  let r = await api(CHILD, {});
  assert.deepEqual([r.json.build.grid, r.json.build.budget, r.json.build.size, r.json.build.height], [grid(""), 15, 8, 6]);
  // На старте блоков хватает ровно на первый чертёж.
  assert.equal(START_BLOCKS, PLANS[0].cells.length);
  assert.equal((await api(CHILD, { action: "build", grid: grid("0".repeat(16)) })).status, 400);

  await q("insert into bot.adjustments (date, points) values ('2026-01-05', 15)");
  await tick(q, tg, at("2026-01-05", "18:00"));
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:01")); // 25 звёзд = 5 блоков, 1-й уровень
  r = await api(CHILD, { action: "build", grid: grid("01100") });
  assert.deepEqual([r.status, r.json.build.grid, r.json.build.budget], [200, grid("01100"), 20]);
  assert.equal((await api(CHILD, { action: "build", grid: grid("0".repeat(21)) })).status, 400); // на блок больше
  assert.equal((await api(CHILD, { action: "build", grid: grid("2") })).status, 400); // камень со 2-го уровня
  assert.equal((await api(CHILD, { action: "build", grid: "01" })).status, 400); // не тот размер
  assert.equal((await api(CHILD, { action: "build", grid: grid("9") })).status, 400);

  // Родитель видит стройку ребёнка, но менять не может.
  assert.equal((await api(PARENT, {})).json.build.grid, grid("01100"));
  assert.equal((await api(PARENT, { action: "build", grid: grid("") })).status, 400);

  await api(CHILD, { action: "build", grid: grid("0".repeat(20)) });
  // Родитель снял баллы: лишние блоки остаются, убирать можно, добавлять нельзя.
  await q("insert into bot.adjustments (date, points, note) values ('2026-01-05', -15, '')");
  assert.equal((await api(CHILD, {})).json.build.budget, 17);
  assert.equal((await api(CHILD, { action: "build", grid: grid("0".repeat(19)) })).status, 200);
  assert.equal((await api(CHILD, { action: "build", grid: grid("0".repeat(20)) })).status, 400);
});

test("трофеи и идеальный день: бонус один раз, когда сделаны все задания дня", async () => {
  const { q, tg, msg, press, take } = await registered();
  // Второе базовое задание на тот же день и необязательное сверх базы.
  await q("update bot.tasks set kind = 'move'");
  await q("insert into bot.tasks (title, minutes, points, days, changed_at) values ('Чтение', 1300, 5, '{1,2,3,4,5,6,7}', '2026-01-01T00:00:00Z')");
  await q("insert into bot.tasks (title, minutes, points, kind, days, changed_at) values ('Порядок', 1085, 10, 'tidy', '{1,2,3,4,5,6,7}', '2026-01-01T00:00:00Z')");
  const now = at("2026-01-05", "18:10");
  const sec = Math.floor(now.getTime() / 1000);
  const api = (body: unknown) => handleApi(q, tg, signInitData(CHILD, sec), body, now, TOKEN) as Promise<any>;
  assert.deepEqual((await api({})).json.badges, []);

  await tick(q, tg, at("2026-01-05", "18:06"));
  take();
  await press(CHILD, "do:1:2026-01-05", at("2026-01-05", "18:07"));
  let out = take();
  assert.ok(out.some((m) => m.chat === CHILD && /Новый трофей: <b>Первый шаг<\/b>/.test(m.text)));
  assert.ok(!out.some((m) => /Вся база/.test(m.text)));

  const r = await api({ action: "done", taskId: 3 });
  assert.equal(r.status, 200);
  out = take();
  assert.ok(out.some((m) => m.chat === CHILD && /Вся база сделана! \+5/.test(m.text)));
  assert.ok(out.some((m) => m.chat === PARENT && /Вся база: \+5/.test(m.text)));
  // 10 + 10 за базу и 5 бонуса.
  assert.equal(r.json.week.total, 25);
  assert.deepEqual(r.json.badges, ["first", "perfect"]);
  const [{ n }] = await q("select count(*)::int as n from bot.adjustments where note = 'perfect_day'");
  assert.equal(n, 1);
  await msg(CHILD, "/week", at("2026-01-05", "18:12"));
  assert.match(take()[0].text, /Неделя: <b>25<\/b> из 100/);
});

test("режим проверки: родитель получает напоминание, отмечает и обнуляет", async () => {
  const { q, tg, msg, press, take } = await registered();
  const day = "2026-01-05";
  const api = (body: unknown) => handleApi(q, tg, signInitData(PARENT, Math.floor(at(day, "18:01").getTime() / 1000)), body, at(day, "18:01"), TOKEN);

  // Без режима проверки родителю нельзя.
  assert.equal((await api({ action: "done", taskId: 1 })).status, 403);

  await msg(PARENT, "/test", at(day, "17:00"));
  take();
  await tick(q, tg, at(day, "18:00"));
  const reminders = take().filter((m) => m.chat === PARENT && m.buttons);
  assert.equal(reminders.length, 1);
  assert.match(reminders[0].buttons![0][0].data, /^do:1:/);

  await press(PARENT, reminders[0].buttons![0][0].data, at(day, "18:01"));
  let r: any = (await api({})).json;
  // Экран остаётся родительским: детский он смотрит отдельно, в песочнице.
  assert.equal(r.role, "parent");
  assert.equal(r.test, true);
  assert.equal(r.today[0].status, "done");
  assert.equal(r.build.budget, 17);

  // Настоящую стройку родитель не трогает даже при проверке.
  assert.equal((await api({ action: "build", grid: "0".padEnd(384, ".") })).status, 400);

  await msg(PARENT, "/reset", at(day, "18:05"));
  assert.equal(((await api({})).json as any).build.budget, 17);
  await msg(PARENT, "/reset yes", at(day, "18:05"));
  r = (await api({})).json;
  assert.equal(r.build.budget, 15); // подарок на старте остаётся
  assert.equal(r.build.grid, "".padEnd(384, "."));

  take();
  await msg(PARENT, "/test", at(day, "18:06"));
  // После обнуления бот не предлагает обнулять ещё раз.
  assert.match(take()[0].text, /Прогресс пустой/);
  r = (await api({})).json;
  assert.equal(r.role, "parent");
  assert.equal(r.test, false);
});

test("шаг диалога читается, даже если сохранён строкой внутри jsonb", async () => {
  const { q, msg, take } = await registered();
  const now = at("2026-01-05", "10:00");
  await q("update bot.users set state = to_jsonb($2::text) where tg_id = $1::bigint", [PARENT, JSON.stringify({ step: "title", draft: {} })]);
  // Триггер в базе сразу разворачивает строку в объект.
  assert.equal((await q("select jsonb_typeof(state) as kind from bot.users where tg_id = $1::bigint", [PARENT]))[0].kind, "object");
  await msg(PARENT, "Squat", now);
  assert.match(take()[0].text, /Во сколько/);
  const [u] = await q("select jsonb_typeof(state) as kind, state->>'step' as step from bot.users where tg_id = $1::bigint", [PARENT]);
  assert.deepEqual(u, { kind: "object", step: "time" });
});

test("утро и вечер: два напоминания, две отметки, баллы за каждую", async () => {
  const { q, tg, press, take } = await registered();
  const day = "2026-01-05";
  const api = (who: string, body: unknown, time = "07:00") =>
    handleApi(q, tg, signInitData(who, Math.floor(at(day, time).getTime() / 1000)), body, at(day, time), TOKEN) as Promise<any>;
  await q("update bot.tasks set active = false");
  const task = { title: "Приседания", time: "08:00", time2: "20:00", days: [1, 2, 3, 4, 5], points: 5, sets: 2, reps: 10, unit: "reps" };
  let r = await api(PARENT, { action: "admin_task", task });
  assert.equal(r.status, 200);
  const id = r.json.admin.tasks[0].id;
  take();

  await tick(q, tg, at(day, "08:00"));
  let m = take().filter((x) => x.chat === CHILD);
  assert.equal(m.length, 1);
  assert.match(m[0].text, /Приседания — 2 × 10/);
  await press(CHILD, m[0].buttons![0][0].data, at(day, "08:05"));
  take();
  r = await api(CHILD, {}, "08:06");
  assert.deepEqual(r.json.today.filter((x: any) => x.id === id).map((x: any) => [x.slot, x.time, x.status]), [[0, "08:00", "done"], [1, "20:00", "none"]]);

  await tick(q, tg, at(day, "20:00"));
  m = take().filter((x) => x.chat === CHILD);
  assert.deepEqual(m.map((x) => x.buttons![0][0].data), [`do:${id}:${day}:1`]);
  // Отложить и отметить вечернее, утреннее при этом не трогается.
  await press(CHILD, `sn:${id}:${day}:1`, at(day, "20:01"));
  take();
  await tick(q, tg, at(day, "20:16"));
  assert.equal(take().filter((x) => x.chat === CHILD).length, 1);
  r = await api(CHILD, { action: "done", taskId: id, slot: 1 }, "20:17");
  assert.equal(r.json.week.total, 10); // 5 + 5; бонус только за базу
  await tick(q, tg, at(day, "22:30"));
  assert.equal(take().filter((x) => /Пропущено/.test(x.text)).length, 0);

  // Пропуск вечернего считается отдельно.
  await tick(q, tg, at("2026-01-06", "20:00"));
  await tick(q, tg, at("2026-01-07", "00:00"));
  const rows = await q("select slot, status from bot.entries where date = '2026-01-06' and task_id = $1 order by slot", [id]);
  assert.deepEqual(rows, [{ slot: 1, status: "missed" }]);
});

test("админка: правка, проверка полей, проба, снятие отметки и удаление без следа", async () => {
  const { q, tg, press, take, answers } = await registered();
  const day = "2026-01-05";
  const now = at(day, "18:10");
  const api = (who: string, body: unknown) => handleApi(q, tg, signInitData(who, Math.floor(now.getTime() / 1000)), body, now, TOKEN) as Promise<any>;
  const task = { id: 1, title: "Эспандер", time: "18:00", time2: null, days: [1], points: 10, sets: 2, reps: 15, unit: "reps" };

  assert.equal((await api(CHILD, { action: "admin_task", task })).status, 403);
  assert.equal((await api(CHILD, {})).json.admin, undefined);
  for (const bad of [{ title: " " }, { time: "25:00" }, { time2: "09:00" }, { days: [] }, { days: [9] }, { points: -1 }, { points: 0 }, { points: 101 }, { points: 7.5 }, { sets: 0 }, { reps: null }]) {
    assert.equal((await api(PARENT, { action: "admin_task", task: { ...task, ...bad } })).status, 400, JSON.stringify(bad));
  }
  const changed = async () => (await q("select changed_at::text as c from bot.tasks where id = 1"))[0].c;
  const c0 = await changed();
  await api(PARENT, { action: "admin_task", task: { ...task, days: [1, 2, 3, 4, 5, 6, 7] } });
  assert.equal(await changed(), c0); // расписание то же — напоминание сегодня не теряется
  await api(PARENT, { action: "admin_task", task });
  assert.notEqual(await changed(), c0);

  take();
  await api(PARENT, { action: "admin_try", id: 1 });
  const [m] = take();
  assert.equal(m.chat, PARENT);
  await press(PARENT, m.buttons![0][0].data, now);
  assert.match(answers.at(-1)!, /Это проба/);
  assert.equal((await q("select count(*)::int as n from bot.entries"))[0].n, 0);

  let r = await api(CHILD, { action: "done", taskId: 1 });
  assert.equal(r.json.week.total, 10);
  r = await api(PARENT, { action: "admin_unmark", id: 1, slot: 0 });
  assert.deepEqual([r.json.week.total, r.json.today[0].status], [0, "none"]);

  await api(CHILD, { action: "done", taskId: 1 });
  r = await api(PARENT, { action: "admin_purge", id: 1 });
  assert.deepEqual([r.json.week.total, r.json.today.length, r.json.admin.tasks.length], [0, 0, 0]);
  assert.equal((await q("select count(*)::int as n from bot.tasks"))[0].n, 0);

  r = await api(PARENT, { action: "admin_settings", goal: 80, reward: "Кино", bonus: "", childName: "Саша" });
  assert.deepEqual(r.json.admin.settings, { goal: 80, reward: "Кино", bonus: "", childName: "Саша", max: 0 });
  assert.equal((await api(CHILD, {})).json.name, "Саша");
  assert.match((await api(PARENT, { action: "admin_invite" })).json.invite, /start/);
  await api(PARENT, { action: "admin_adjust", points: 7, note: "молодец" });
  assert.equal((await api(PARENT, { action: "admin_reset" })).json.week.total, 0);
});

test("карточка упражнения: анимация и видео доходят до ребёнка, чужие ссылки не проходят", async () => {
  const { q, tg } = await registered();
  const now = at("2026-01-05", "10:00");
  const api = (who: string, body: unknown) => handleApi(q, tg, signInitData(who, Math.floor(now.getTime() / 1000)), body, now, TOKEN) as Promise<any>;
  const task = { id: 1, title: "Приседания", time: "18:00", time2: "20:00", days: [1], points: 10, sets: 2, reps: 10, unit: "reps", exercise: "squat" };
  const bad = ["https://example.com/watch?v=1", "https://youtube.com.example.com/x", "javascript:alert(1)", "https://user@youtube.com/x", "https://youtube.com/", "не ссылка"];
  for (const video of bad) assert.equal((await api(PARENT, { action: "admin_task", task: { ...task, video } })).status, 400, video);
  assert.equal((await api(PARENT, { action: "admin_task", task: { ...task, video: " youtu.be/abc?t=5 " } })).status, 200);
  let r = await api(CHILD, {});
  assert.deepEqual(r.json.today.map((x: any) => [x.exercise, x.video]), [["squat", "https://youtu.be/abc?t=5"], ["squat", "https://youtu.be/abc?t=5"]]);
  await api(PARENT, { action: "admin_task", task: { ...task, exercise: "dance", video: "" } });
  r = await api(PARENT, {});
  assert.deepEqual([r.json.admin.tasks[0].exercise, r.json.admin.tasks[0].video], [null, null]);
});

test("отметить можно не раньше чем за час до времени задания", async () => {
  const { q, tg, take, answers, press } = await registered();
  const day = "2026-01-05";
  const api = (body: unknown, time: string) => {
    const now = at(day, time);
    return handleApi(q, tg, signInitData(CHILD, Math.floor(now.getTime() / 1000)), body, now, TOKEN) as Promise<any>;
  };
  await q("insert into bot.tasks (title, minutes, minutes2, points, days, changed_at) values ('Зубы', 450, 1200, 5, '{1,2,3,4,5,6,7}', '2026-01-01')");
  const [{ id }] = await q("select id from bot.tasks where title = 'Зубы'");

  let r = await api({}, "08:30");
  assert.deepEqual(r.json.today.filter((x: any) => x.id === id).map((x: any) => [x.opens, x.wait]), [["06:30", 0], ["19:00", 630]]);
  r = await api({ action: "done", taskId: id, slot: 1 }, "18:59");
  assert.deepEqual([r.status, /19:00/.test(r.json.error)], [400, true]);
  await press(CHILD, `do:${id}:${day}:1`, at(day, "18:59"));
  assert.match(answers.at(-1)!, /19:00/);
  assert.equal((await q("select count(*)::int as n from bot.entries"))[0].n, 0);

  take();
  await handleUpdate(q, tg, { message: { chat: { type: "private" }, from: { id: Number(CHILD) }, text: "/today" } }, at(day, "08:30"));
  assert.deepEqual(take()[0].buttons!.map((b) => b[0].data), [`do:${id}:${day}:0`]);

  r = await api({ action: "done", taskId: id, slot: 1 }, "19:00");
  assert.equal(r.json.today.find((x: any) => x.id === id && x.slot === 1).status, "done");
});

import { START_BLOCKS } from "../supabase/functions/bot/app.ts";
import { PLANS } from "../supabase/functions/bot/plans.ts";
import { streaks } from "../supabase/functions/bot/game.ts";

const DAY = "2026-01-05";
async function withApi() {
  const ctx = await registered();
  const api = (who: string, body: unknown, time = "18:05", date = DAY) => {
    const now = at(date, time);
    return handleApi(ctx.q, ctx.tg, signInitData(who, Math.floor(now.getTime() / 1000)), body, now, TOKEN) as Promise<any>;
  };
  const stars = (n: number) => ctx.q("insert into bot.adjustments (date, points) values ('2026-01-01', $1)", [n]);
  return { ...ctx, api, stars };
}

test("серия: один пропуск в неделю серию не рвёт, второй рвёт", () => {
  const d = (week: string, missed: number, done = true) => ({ week, missed, done });
  assert.equal(streaks([d("a", 0), d("a", 1), d("a", 0)]).cur, 3);
  assert.equal(streaks([d("a", 0), d("a", 1), d("a", 1), d("a", 0)]).cur, 1);
  assert.equal(streaks([d("a", 0), d("a", 1), d("b", 1), d("b", 0)]).cur, 4);
  assert.equal(streaks([d("a", 0), d("a", 2), d("a", 0)]).cur, 1);
  assert.deepEqual(streaks([d("a", 1)]).spared, []); // серии ещё нет — прощать нечего
});

test("звёзды: предел в день есть только у своих заданий", async () => {
  const { q, api } = await withApi();
  await q("update bot.tasks set active = false");
  for (const [kind, n] of [["parent", 3], ["own", 2]] as const)
    for (let i = 0; i < n; i++) await q("insert into bot.tasks (title, minutes, points, kind, changed_at) values ($1, 1080, 15, $2, '2026-01-01')", [`${kind}${i}`, kind]);
  let r = await api(CHILD, {});
  const ids = (k: string) => r.json.today.filter((x: any) => x.kind === k).map((x: any) => x.id);
  for (const id of ids("parent")) r = await api(CHILD, { action: "done", taskId: id });
  assert.deepEqual([r.json.week.total, r.json.stars.parent], [45, { got: 45, max: 45 }]);
  const [a, b] = ids("own");
  r = await api(CHILD, { action: "done", taskId: a });
  assert.equal(r.json.today.find((x: any) => x.id === b).points, 0);
  assert.deepEqual(r.json.stars.own, { got: 15, max: 15 });
  // Удаление сделанного своего задания предел не освобождает.
  await api(CHILD, { action: "own_delete", id: a });
  r = await api(CHILD, { action: "done", taskId: b });
  assert.equal(r.json.message, "Звёзды за сегодня уже набраны");
  assert.equal(r.json.week.total, 60);
});

test("база: каждый вид один раз, цена 10, пока родитель не поменял", async () => {
  const { api } = await withApi();
  const task = { title: "Зубы", time: "20:00", days: [1, 2, 3, 4, 5, 6, 7], unit: "reps", kind: "teeth" };
  let r = await api(PARENT, { action: "admin_task", task });
  const t = r.json.admin.tasks.find((x: any) => x.kind === "teeth");
  assert.equal(t.points, 10);
  assert.equal((await api(PARENT, { action: "admin_task", task })).status, 400);
  r = await api(PARENT, { action: "admin_task", task: { ...task, id: t.id, title: "Чистить зубы" } });
  assert.equal(r.status, 200);
  // 10 за базу и 10 за задание родителя каждый день; бонуса нет: базовое задание одно.
  assert.equal(r.json.admin.settings.max, 140);
  r = await api(PARENT, { action: "admin_task", task: { ...task, id: t.id, points: 25 } });
  assert.equal(r.json.admin.settings.max, 245);
  // Правка без цены её не сбрасывает.
  r = await api(PARENT, { action: "admin_task", task: { ...task, id: t.id } });
  assert.equal(r.json.admin.tasks.find((x: any) => x.kind === "teeth").points, 25);
});

test("цена: родитель меняет её в чате, заработанное не пересчитывается", async () => {
  const { q, api, msg, press, take } = await withApi(), now = at(DAY, "18:05");
  await q("update bot.tasks set kind = 'move' where id = 1");
  assert.equal((await api(CHILD, { action: "done", taskId: 1 })).json.week.total, 10);
  await press(PARENT, "te:1:points", now);
  take();
  await msg(PARENT, "0", now);
  assert.match(take()[0].text, /от 1 до 100/);
  await msg(PARENT, "40", now);
  const r = await api(CHILD, {});
  assert.deepEqual([r.json.week.total, r.json.stars.base], [10, { got: 10, max: 10 }]);
  assert.equal((await q("select points from bot.tasks where id = 1"))[0].points, 40);
  // Своё задание ребёнка дороже дневного предела не сделать.
  await q("update bot.tasks set kind = 'own', points = 5 where id = 1");
  await press(PARENT, "te:1:points", now);
  take();
  await msg(PARENT, "40", now);
  assert.match(take()[0].text, /не больше 15/);
  const own = { id: 1, title: "x", time: "18:00", days: [1], points: 16, unit: "reps" };
  assert.equal((await api(PARENT, { action: "admin_task", task: own })).status, 400);
});

test("своё задание: ребёнок добавляет и удаляет, пропуск ничего не стоит", async () => {
  const { q, tg, api, take } = await withApi();
  const own = { action: "own_task", title: "Лего", time: "10:00", days: [1], points: 5 };
  assert.equal((await api(PARENT, own)).status, 403);
  for (const bad of [{ title: "" }, { time: "99" }, { days: [] }, { points: 100 }]) assert.equal((await api(CHILD, { ...own, ...bad })).status, 400);
  take();
  await api(CHILD, own, "09:00");
  assert.ok(take().some((m) => m.chat === PARENT && /своё задание «Лего»/.test(m.text)));
  await tick(q, tg, at(DAY, "10:00"));
  await q("insert into bot.entries (task_id, date, status, points) values (1, $1, 'done', 30)", [DAY]);
  await q("update bot.tasks set kind = 'move' where id = 1");
  take();
  await tick(q, tg, at(DAY, "10:30"));
  assert.match(take()[0].text, /Лего<\/b>\n\+5 ⭐/); // предел базы выбран, но своё задание считается отдельно
  take();
  await tick(q, tg, at(DAY, "12:30"));
  assert.equal(take().length, 0);
  assert.equal((await api(CHILD, {}, "12:31")).json.today.find((x: any) => x.kind === "own").late, true);
  await tick(q, tg, at("2026-01-06", "00:00"));
  assert.ok(!take().some((m) => /Лего/.test(m.text)));
  assert.deepEqual([(await api(CHILD, {}, "00:01", "2026-01-06")).json.week.missed, (await q("select status from bot.entries where task_id > 1"))[0].status], [0, "missed"]);
  for (let i = 0; i < 4; i++) assert.equal((await api(CHILD, own)).status, 200);
  assert.equal((await api(CHILD, own)).status, 400);
  // Чужое задание этим действием удалить нельзя.
  await api(CHILD, { action: "own_delete", id: 1 });
  assert.equal((await q("select deleted from bot.tasks where id = 1"))[0].deleted, false);
});

test("чертежи: все клетки в поле, постройку можно собрать снизу вверх", () => {
  for (const p of PLANS) {
    const all = new Set(p.cells), seen = new Set(p.cells.filter((i) => i < 64)), queue = [...seen];
    assert.equal(all.size, p.cells.length);
    while (queue.length) {
      const i = queue.pop()!, x = i % 8, z = (i >> 3) % 8, y = i >> 6;
      for (const [X, Y, Z] of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]]) {
        const j = Y * 64 + Z * 8 + X;
        if (Math.min(X, Y, Z) >= 0 && X < 8 && Z < 8 && Y < 6 && all.has(j) && !seen.has(j)) seen.add(j), queue.push(j);
      }
    }
    assert.equal(seen.size, all.size, p.key);
  }
});

test("чертёж и Город: сборка, особый блок, сохранение и возврат", async () => {
  const { q, api, stars, take } = await withApi();
  await stars(100); // 15 + 20 блоков, 2-й уровень
  const grid = (cells: number[], c = "0") => Array.from({ length: 384 }, (_, i) => (cells.includes(i) ? c : ".")).join("");
  const well = PLANS[0].cells;
  assert.equal((await api(CHILD, { action: "plan", key: "castle" })).status, 400);
  assert.equal((await api(PARENT, { action: "plan", key: "well" })).status, 403);
  assert.equal((await api(CHILD, { action: "city_save" })).status, 400);
  let r = await api(CHILD, { action: "plan", key: "well" });
  assert.equal(r.json.build.plan, "well");
  r = await api(CHILD, { action: "build", grid: grid(well.filter((i) => i < 192)) }); // всё, кроме верхнего этажа
  assert.deepEqual([r.json.built, r.json.build.planDone], [undefined, false]);
  assert.equal((await api(CHILD, { action: "build", grid: grid(well, "a") })).status, 400); // особый блок ещё закрыт
  take();
  r = await api(CHILD, { action: "build", grid: grid(well) });
  assert.deepEqual([r.json.built, r.json.build.planDone, r.json.build.plans[0].done], ["well", true, true]);
  assert.ok(r.json.badges.includes("plan"));
  assert.equal(take().filter((m) => m.chat === PARENT && /Колодец/.test(m.text)).length, 1);
  r = await api(CHILD, { action: "build", grid: grid(well).replace("0", "a") });
  assert.deepEqual([r.status, r.json.built], [200, undefined]);
  // Второй чертёж на собранном участке не начать.
  assert.equal((await api(CHILD, { action: "plan", key: "well" })).status, 400);

  r = await api(CHILD, { action: "city_save" });
  assert.deepEqual([r.json.build.grid, r.json.build.budget, r.json.build.plan, r.json.build.city.length, r.json.build.city[0].plan], [grid([]), 20, null, 1, "well"]);
  assert.equal((await api(CHILD, { action: "city_save" })).status, 400);
  assert.equal((await api(CHILD, { action: "build", grid: grid(Array.from({ length: 21 }, (_, i) => i)) })).status, 400); // блоки Города потрачены
  const id = r.json.build.city[0].id;
  await api(CHILD, { action: "build", grid: grid([0]) });
  assert.equal((await api(CHILD, { action: "city_back", id })).status, 400);
  await api(CHILD, { action: "build", grid: grid([]) });
  r = await api(CHILD, { action: "city_back", id });
  assert.deepEqual([r.json.build.grid, r.json.build.budget, r.json.build.planDone, r.json.build.city.length], [grid(well).replace("0", "a"), 35, true, 0]);
  assert.equal((await api(PARENT, {})).json.build.grid, r.json.build.grid);

  await api(PARENT, { action: "admin_reset" });
  assert.deepEqual((await q("select build, plan, plans, (select count(*)::int from bot.city) as city from bot.users where role = 'child'"))[0], { build: "", plan: null, plans: [], city: 0 });
});

test("перенос старых заданий: база находится по смыслу, цены округляются", async () => {
  const db = new PGlite();
  const run = (f: string) => db.exec(readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8"));
  for (const f of ["0001_schema.sql", "0003_game.sql", "0004_lang.sql", "0005_build.sql", "0006_test_mode.sql", "0007_state_object.sql", "0008_twice_and_sport.sql", "0009_exercise_cards.sql"]) await run(f);
  await db.exec("insert into bot.tasks (title, minutes, points, exercise) values ('Приседание', 450, 5, 'squat'), ('Убрать в комнате', 1110, 10, null), ('Чистить зубы', 1200, 6, null), ('Чтение', 1200, 40, null)");
  await run("0010_stars_and_city.sql");
  assert.deepEqual((await db.query("select kind, points from bot.tasks order by id")).rows, [{ kind: "move", points: 10 }, { kind: "tidy", points: 10 }, { kind: "teeth", points: 10 }, { kind: "parent", points: 15 }]);
});

test("чертежи примера совпадают с серверными", () => {
  const text = readFileSync(new URL("../webapp/demo-plans.js", import.meta.url), "utf8");
  const demo = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
  assert.deepEqual(demo.map(({ done: _done, ...p }: any) => p), PLANS);
});

// ---------- Друзья ----------

const FRIEND = "400";
async function team() {
  const ctx = await registered();
  const { q, tg, msg, take } = ctx;
  await q("update bot.tasks set kind = 'move', sets = 2, reps = 20, exercise = 'grip' where id = 1");
  const api = async (id: string, body: any, now: Date) => (await handleApi(q, tg, signInitData(id, Math.floor(now.getTime() / 1000)), body, now, TOKEN)) as { status: number; json: any };
  const join = async (id: string, name: string, now: Date) => {
    const { json } = await api(CHILD, { action: "friend_invite" }, now);
    await msg(id, json.invite.replace(/.*start[= ]/, "/start "), now);
    await msg(id, name, now);
  };
  take();
  return { ...ctx, api, join };
}

test("друг: до решения родителя ничего не работает, после — своя база", async () => {
  const { q, tg, api, join, take, press, msg } = await team();
  const now = at("2026-01-05", "12:00");
  await join(FRIEND, "Макс <b>", now);
  const asked = take();
  const ask = asked.find((m) => m.chat === PARENT)!;
  assert.match(ask.text, /<b>Макс &lt;b&gt;<\/b>/);
  const [yes, no] = ask.buttons![0].map((b) => b.data);

  assert.deepEqual((await api(FRIEND, { action: "own_task", title: "x", time: "17:00", days: [1], points: 5 }, now)).json, { waiting: true, lang: "en" });
  await msg(FRIEND, "/today", now);
  assert.match(take()[0].text, /Waiting for a grown-up/);
  await tick(q, tg, at("2026-01-05", "18:00"));
  assert.ok(take().every((m) => m.chat !== FRIEND));
  // Ни сам друг, ни сын подтвердить не могут.
  await press(FRIEND, yes, now);
  await press(CHILD, yes, now);
  assert.equal((await q("select approved from bot.kids where id = 2"))[0].approved, false);

  await press(PARENT, yes, now);
  const out = take();
  assert.ok(out.some((m) => m.chat === FRIEND && /on the team/.test(m.text)));
  assert.ok(out.some((m) => m.chat === CHILD && /в твоей команде/.test(m.text)));
  const base = await q("select kind, title, minutes, exercise, points from bot.tasks where kid_id = 2 order by id");
  assert.deepEqual(base.map((t) => t.kind), ["move", "tidy", "teeth"]);
  assert.deepEqual([base[0].minutes, base[0].points], [1080, 10]);
  assert.ok(base[0].exercise);
  // Запоздалый отказ по старой кнопке уже принятого не удаляет.
  await press(PARENT, no, now);
  assert.equal((await q("select count(*)::int as n from bot.kids"))[0].n, 2);
});

test("друг: данные детей не смешиваются", async () => {
  const { q, tg, api, join, take, press } = await team();
  const day = "2026-01-05";
  await join(FRIEND, "Max", at(day, "12:00"));
  await press(PARENT, "fa:2", at(day, "12:00"));
  take();
  const [{ id }] = await q("select id from bot.tasks where kid_id = 2 and kind = 'move'");
  await tick(q, tg, at(day, "18:00"));
  assert.deepEqual(take().map((m) => [m.chat, m.buttons![0][0].data]), [[CHILD, `do:1:${day}:0`], [FRIEND, `do:${id}:${day}:0`]]);

  // Чужое задание не отметить, не изменить и не удалить.
  const t = at(day, "18:05");
  await press(CHILD, `do:${id}:${day}:0`, t);
  assert.equal((await api(FRIEND, { action: "done", taskId: 1, slot: 0 }, t)).status, 400);
  assert.equal((await api(PARENT, { action: "admin_task", task: { id, title: "x", time: "10:00", days: [1], kind: "move" } }, t)).status, 400);
  for (const action of ["admin_delete", "admin_purge", "admin_toggle", "admin_unmark"]) await api(PARENT, { action, id, slot: 0 }, t);
  await api(FRIEND, { action: "base_time", id: 1, time: "09:00" }, t);
  assert.deepEqual(await q("select minutes, active, deleted from bot.tasks where id in (1, $1) order by id", [id]), Array(2).fill({ minutes: 1080, active: true, deleted: false }));
  assert.equal((await q("select count(*)::int as n from bot.entries where status = 'done'"))[0].n, 0);
  assert.equal((await api(FRIEND, { action: "admin_reset" }, t)).status, 403);

  take();
  const mine = (await api(FRIEND, { action: "done", taskId: id, slot: 0 }, t)).json;
  assert.equal(mine.week.total, 10);
  assert.equal(mine.week.goal, 150);
  assert.equal(mine.friends, undefined);
  assert.ok(take().every((m) => m.chat === FRIEND)); // родителю сына чужие отметки не приходят
  const son = (await api(CHILD, {}, t)).json;
  assert.deepEqual([son.week.total, son.level.xp, son.badges.length, son.today.length], [0, 0, 0, 1]);
  assert.deepEqual(son.friends, [{ name: "Max", waiting: false }]);

  // Бонус дня, своё задание, время базы и обнуление — тоже у каждого свои.
  await api(FRIEND, { action: "own_task", title: "Read", time: "17:00", days: [1], points: 15 }, t);
  assert.ok(take().every((m) => m.chat === FRIEND));
  const [teeth] = await q("select id from bot.tasks where kid_id = 2 and kind = 'teeth'");
  assert.equal((await api(FRIEND, { action: "base_time", id: teeth.id, time: "18:30" }, t)).json.today.find((x: any) => x.id === teeth.id).time, "18:30");
  assert.equal((await api(CHILD, { action: "base_time", id: 1, time: "09:00" }, t)).status, 400);
  await api(PARENT, { action: "admin_reset" }, t);
  await api(PARENT, { action: "admin_settings", goal: 90, reward: "Кино", bonus: "", childName: "Саша" }, t);
  const after = (await api(FRIEND, {}, t)).json;
  assert.deepEqual([after.week.total, after.week.goal, after.week.reward, after.name], [10, 150, "", "Max"]);

  // Итог недели считается отдельно.
  await tick(q, tg, at("2026-01-12", "08:00"));
  assert.deepEqual(await q("select kid_id, total from bot.weeks"), [{ kid_id: 2, total: 10 }]);
});

test("друг: ссылка одноразовая, живёт 7 дней, в команде не больше шести", async () => {
  const { q, api, msg, take, join } = await team();
  const now = at("2026-01-05", "12:00");
  const code = async () => (await api(CHILD, { action: "friend_invite" }, now)).json.invite.replace(/.*start[= ]/, "/start ");
  const old = await code(), fresh = await code();
  await msg(FRIEND, old, now); // новая ссылка отменяет прежнюю
  await msg(FRIEND, fresh, at("2026-01-13", "12:00"));
  assert.deepEqual(take().map((m) => m.chat === FRIEND && /invite link/.test(m.text)), [true, true]);
  assert.equal((await q("select count(*)::int as n from bot.kids"))[0].n, 1);
  const last = await code();
  await msg(FRIEND, last, now);
  await msg("401", last, now);
  assert.equal((await q("select count(*)::int as n from bot.kids"))[0].n, 2);
  for (const id of ["402", "403", "404", "405"]) await join(id, id, now);
  assert.equal((await api(CHILD, { action: "friend_invite" }, now)).status, 400);
  assert.equal((await api(FRIEND, { action: "friend_invite" }, now)).json.waiting, true);
});

test("друг: отказ и удаление стирают профиль целиком", async () => {
  const { q, api, join, take, press } = await team();
  const now = at("2026-01-05", "18:10");
  await join(FRIEND, "Max", now);
  await press(PARENT, "fr:2", now);
  assert.ok(take().some((m) => m.chat === FRIEND && /weren't added/.test(m.text)));
  assert.equal((await api(FRIEND, {}, now)).status, 403);

  await join(FRIEND, "Max", now);
  assert.equal((await api(PARENT, {}, now)).json.admin.friends[0].waiting, true);
  assert.equal((await api(PARENT, { action: "admin_friend_ok", id: 3 }, now)).status, 200);
  const [{ id }] = await q("select id from bot.tasks where kid_id = 3 and kind = 'move'");
  await api(FRIEND, { action: "done", taskId: id, slot: 0 }, now);
  await q("insert into bot.city (tg_id, grid) values ($1, 'x')", [FRIEND]);
  assert.equal((await api(PARENT, { action: "admin_friend_drop", id: 1 }, now)).status, 400); // сына так не удалить
  assert.deepEqual((await api(PARENT, { action: "admin_friend_drop", id: 3 }, now)).json.admin.friends, []);
  const [n] = await q(`select (select count(*) from bot.kids)::int as kids, (select count(*) from bot.tasks)::int as tasks, (select count(*) from bot.entries)::int as entries,
    (select count(*) from bot.city)::int as city, (select count(*) from bot.users)::int as users`);
  assert.deepEqual(n, { kids: 1, tasks: 1, entries: 0, city: 0, users: 2 });
});

test("ошибка у одного ребёнка не мешает напомнить другому", async () => {
  const { q, tg, join, press, take } = await team();
  const day = "2026-01-05";
  await join(FRIEND, "Max", at(day, "12:00"));
  await press(PARENT, "fa:2", at(day, "12:00"));
  take();
  const broken: Tg = { ...tg, send: async (chat, ...rest) => { if (chat === CHILD) throw new Error("сбой"); return tg.send(chat, ...rest); } };
  await assert.rejects(tick(q, broken, at(day, "18:00")), /сбой/);
  assert.deepEqual(take().map((m) => m.chat), [FRIEND]);
});

test("перенос на профили: норма, награда и данные сына остаются за ним", async () => {
  const db = new PGlite();
  const run = (f: string) => db.exec(readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8"));
  for (const f of ["0001_schema.sql", "0003_game.sql", "0004_lang.sql", "0005_build.sql", "0006_test_mode.sql", "0007_state_object.sql", "0008_twice_and_sport.sql", "0009_exercise_cards.sql", "0010_stars_and_city.sql"]) await run(f);
  await db.exec(`update bot.settings set weekly_goal = 150, reward = 'Кино';
    insert into bot.users (tg_id, role) values (100, 'parent'), (200, 'child');
    insert into bot.tasks (title, minutes, kind) values ('Зубы', 600, 'teeth');
    insert into bot.entries (task_id, date, status, points) values (1, '2026-01-05', 'done', 10);
    insert into bot.weeks values ('2026-01-05', 10, 150, false)`);
  await run("0011_kids.sql");
  const { rows } = await db.query(`select k.id, k.weekly_goal, k.reward, k.approved, k.invited_by,
    (select count(*) from bot.users where kid_id = k.id)::int as users, (select count(*) from bot.entries e join bot.tasks t on t.id = e.task_id where t.kid_id = k.id)::int as entries,
    (select count(*) from bot.weeks where kid_id = k.id)::int as weeks from bot.kids k`);
  assert.deepEqual(rows, [{ id: 1, weekly_goal: 150, reward: "Кино", approved: true, invited_by: null, users: 2, entries: 1, weeks: 1 }]);
});

// ---------- Команда ----------

// Сын и друг в команде с понедельника 5 января; у сына вся база.
async function crew() {
  const ctx = await team();
  const { q, api, join, press, take } = ctx;
  const mon = at("2026-01-05", "00:30");
  await q("insert into bot.tasks (title, minutes, points, kind) values ('Уборка', 1100, 10, 'tidy'), ('Зубы', 1200, 10, 'teeth')");
  await q("update bot.tasks set days = '{1,2,3,4,5}', video = 'https://youtu.be/x' where id = 1");
  await join(FRIEND, "Max", mon);
  await press(PARENT, "fa:2", mon);
  take();
  const ids = async (kid: number) => Object.fromEntries((await q("select id, kind from bot.tasks where kid_id = $1", [kid])).map((r) => [r.kind, r.id]));
  // Отметки напрямую: kid сделал count заданий базы в этот день.
  const mark = async (kid: number, date: string, count: number) => {
    const t = await ids(kid);
    for (const kind of ["move", "tidy", "teeth"].slice(0, count)) await q("insert into bot.entries (task_id, date, status, points) values ($1, $2::date, 'done', 10)", [t[kind], date]);
  };
  return { ...ctx, mark, ids };
}

test("команда: база каждый день и одно упражнение, без друзей всё возвращается", async () => {
  const { q, tg, api } = await crew();
  const moves = async () => await q("select kid_id, title, exercise, sets, reps, video, days from bot.tasks where kind = 'move' and not deleted order by kid_id");
  const [a, b] = await moves();
  assert.deepEqual([a.exercise, a.sets, a.reps], [b.exercise, b.sets, b.reps]);
  assert.deepEqual([a.days.length, a.video], [7, null]);
  assert.notEqual(a.title, b.title); // у каждого на своём языке
  // Новая неделя — новое упражнение, одно на всех.
  await tick(q, tg, at("2026-01-12", "00:05"));
  const [c, d] = await moves();
  assert.notEqual(c.exercise, a.exercise);
  assert.equal(c.exercise, d.exercise);
  // Родитель меняет время, но не дни и не упражнение.
  const now = at("2026-01-12", "09:00");
  assert.equal((await api(PARENT, { action: "admin_task", task: { id: 1, title: "x", time: "07:00", days: [1], kind: "move" } }, now)).status, 200);
  const [e] = await q("select title, minutes, days, exercise from bot.tasks where id = 1");
  assert.deepEqual([e.title, e.minutes, e.days.length, e.exercise], [c.title, 420, 7, c.exercise]);
  await api(PARENT, { action: "admin_friend_drop", id: 2 }, now);
  const [f] = await q("select title, exercise, reps, days, video, minutes from bot.tasks where id = 1");
  assert.deepEqual(f, { title: "Эспандер 20 раз", exercise: "grip", reps: 20, days: [1, 2, 3, 4, 5], video: "https://youtu.be/x", minutes: 420 });
  assert.equal((await q("select solo from bot.kids where id = 1"))[0].solo, null);
  assert.equal((await api(CHILD, {}, now)).json.team, undefined);
});

test("команда: на доске только база, максимум зависит от дня вступления", async () => {
  const { q, api, mark, join, press, ids } = await crew();
  const now = at("2026-01-08", "12:00");
  await mark(1, "2026-01-05", 3);
  await mark(1, "2026-01-06", 1);
  await mark(2, "2026-01-06", 2);
  // Второй раз за день то же задание и личное задание в зачёт не идут.
  const { move } = await ids(1);
  await q("insert into bot.entries (task_id, date, slot, status, points) values ($1, '2026-01-05', 1, 'done', 10)", [move]);
  await q("insert into bot.tasks (title, minutes, points, kind, kid_id) values ('Секрет', 600, 15, 'own', 2)");
  await q("insert into bot.entries (task_id, date, status, points) select id, '2026-01-06', 'done', 15 from bot.tasks where kind = 'own'");
  await join("401", "Lea", now);
  await press(PARENT, "fa:3", now);
  const { team } = (await api(CHILD, {}, now)).json;
  assert.deepEqual(team.members.map((m: any) => [m.name, m.marks, m.possible, m.me]), [["U200", 4, 21, true], ["Max", 2, 21, false], ["Lea", 0, 12, false]]);
  assert.deepEqual([team.marks, team.possible, team.goal], [6, 54, 33]);
  assert.ok(!JSON.stringify(team).includes("Секрет"));
  assert.equal((await api(FRIEND, {}, now)).json.team.members.length, 3); // друг видит ту же доску
  assert.equal((await api(PARENT, {}, now)).json.team, undefined);
});

test("команда: сундук открывается в понедельник один раз и даёт блоки", async () => {
  const { q, tg, api, mark, take } = await crew();
  for (let d = 5; d <= 11; d++) await mark(1, `2026-01-${String(d).padStart(2, "0")}`, 3);
  for (let d = 5; d <= 9; d++) await mark(2, `2026-01-${String(d).padStart(2, "0")}`, 1);
  const budget = async (now: Date) => (await api(FRIEND, {}, now)).json.build.budget;
  await tick(q, tg, at("2026-01-12", "07:59"));
  assert.equal((await q("select count(*)::int as n from bot.team_weeks"))[0].n, 0);
  const before = await budget(at("2026-01-12", "07:59"));
  take();
  await tick(q, tg, at("2026-01-12", "08:00"));
  await tick(q, tg, at("2026-01-12", "08:01"));
  const sums = take().filter((m) => /Итог команды|Team summary/.test(m.text));
  assert.deepEqual(sums.map((m) => m.chat).sort(), [CHILD, FRIEND]);
  const en = sums.find((m) => m.chat === FRIEND)!.text;
  assert.match(en, /26 of 42/);
  assert.match(en, /chest is open! \+10/);
  assert.match(en, /Most done: <b>U200<\/b>\n.*Steadiest: <b>Max<\/b>/);
  const now = at("2026-01-12", "09:00");
  assert.equal(await budget(now), before + 10);
  // Подаренные блоки можно поставить, лишний — нет.
  const grid = (n: number) => "0".repeat(n).padEnd(384, ".");
  assert.equal((await api(FRIEND, { action: "build", grid: grid(before + 11) }, now)).status, 400);
  assert.equal((await api(FRIEND, { action: "build", grid: grid(before + 10) }, now)).status, 200);
  assert.equal((await api(FRIEND, {}, now)).json.team.members.find((m: any) => m.me).title, "steady");
});

test("команда: ниже 60% сундук закрыт, без отметок тишина", async () => {
  const { q, tg, mark, take } = await crew();
  for (let d = 5; d <= 11; d++) await mark(1, `2026-01-${String(d).padStart(2, "0")}`, 3);
  await mark(2, "2026-01-05", 3); // 24 из 42, нужно 26
  await tick(q, tg, at("2026-01-12", "08:00"));
  assert.ok(take().some((m) => m.chat === FRIEND && /stayed closed: 26/.test(m.text)));
  assert.ok((await q("select chest from bot.team_weeks")).every((r) => !r.chest));
  await q("delete from bot.entries");
  await tick(q, tg, at("2026-01-19", "08:00"));
  assert.ok(take().every((m) => !/Team summary|Итог команды/.test(m.text)));
});

test("гости: постройку друга видно, значок один в день, чужим нельзя", async () => {
  const { q, api, join, take } = await crew();
  const now = at("2026-01-06", "12:00");
  await q("update bot.users set build = $1 where tg_id = 200", ["1".padEnd(384, ".")]);
  await q("insert into bot.city (tg_id, grid) values (200, $1)", ["2".padEnd(384, ".")]);
  const { visit } = (await api(FRIEND, { action: "visit", id: 1 }, now)).json;
  assert.deepEqual([visit.name, visit.grid[0], visit.city[0].grid[0]], ["U200", "1", "2"]);
  assert.equal((await api(FRIEND, { action: "visit", id: 2 }, now)).status, 400); // к себе в гости не ходят
  assert.equal((await api(PARENT, { action: "visit", id: 2 }, now)).status, 403);

  assert.equal((await api(FRIEND, { action: "cheer", id: 1, kind: "rude" }, now)).status, 400);
  take();
  const r = (await api(FRIEND, { action: "cheer", id: 1, kind: "wow" }, now)).json;
  assert.equal(r.team.members.find((m: any) => m.id === 1).cheered, true);
  assert.deepEqual(take().map((m) => [m.chat, m.text]), [[CHILD, "👏 <b>Max</b> о твоей стройке: Круто!"]]);
  assert.equal((await api(FRIEND, { action: "cheer", id: 1, kind: "nice" }, now)).status, 400);
  assert.equal((await api(FRIEND, { action: "cheer", id: 1, kind: "nice" }, at("2026-01-07", "12:00"))).status, 200);
  assert.deepEqual((await api(CHILD, {}, now)).json.team.cheers, { wow: 1, nice: 1 });

  // Неподтверждённый друг не виден и сам ничего не видит.
  await join("401", "Lea", now);
  assert.equal((await api(CHILD, { action: "visit", id: 3 }, now)).status, 400);
  assert.deepEqual((await api("401", { action: "visit", id: 1 }, now)).json, { waiting: true, lang: "en" });
});

// ---------- Несколько родителей ----------

const MOM = "110";
const FRIEND_DAD = "410";
const startOf = (link: string) => link.replace(/.*start[= ]/, "/start ");

test("второй родитель: ссылка одноразовая на 7 дней, задания общие, чужую правку настроек не затирает", async () => {
  const { q, api, msg, press, take } = await team();
  const now = at("2026-01-05", "12:00");
  assert.equal((await api(CHILD, { action: "admin_parent_invite" }, now)).status, 403);
  assert.equal((await api(CHILD, { action: "parent_invite" }, now)).status, 400);
  const old = (await api(PARENT, { action: "admin_parent_invite" }, now)).json.invite;
  await msg(MOM, startOf(old), at("2026-01-13", "12:00"));
  assert.equal((await q("select 1 from bot.users where tg_id = 110")).length, 0);
  const link = (await api(PARENT, { action: "admin_parent_invite" }, now)).json.invite;
  take();
  await msg(MOM, startOf(link), now);
  assert.deepEqual(take().map((m) => m.chat).sort(), [PARENT, MOM, CHILD].sort());
  await msg(STRANGER, startOf(link), now);
  assert.deepEqual(take().map((m) => m.chat), [STRANGER]);

  const task = { title: "Книга", time: "17:00", time2: null, days: [1, 2], points: 5, kind: "parent", sets: null, reps: null, unit: "reps" };
  const r = (await api(MOM, { action: "admin_task", task }, now)).json;
  assert.equal(r.role, "parent");
  assert.ok(r.admin.tasks.some((t: any) => t.title === "Книга"));
  const told = take();
  assert.deepEqual(told.map((m) => m.chat), [PARENT]);
  assert.match(told[0].text, /U110: новое задание «Книга», 17:00/);
  await press(CHILD, "do:2:2026-01-05:0", at("2026-01-05", "17:01"));
  const done = take();
  assert.ok([PARENT, MOM].every((id) => done.some((m) => m.chat === id && /Книга/.test(m.text))));

  await api(PARENT, { action: "admin_settings", reward: "Кино" }, now);
  const after = (await api(MOM, { action: "admin_settings", goal: 120 }, now)).json.admin.settings;
  assert.deepEqual([after.reward, after.goal, after.childName], ["Кино", 120, (await q("select child_name from bot.settings"))[0].child_name ?? ""]);

  // Убирает только первый родитель и не себя.
  assert.equal((await api(MOM, { action: "admin_parent_drop", id: PARENT }, now)).status, 400);
  assert.equal((await api(MOM, { action: "admin_parent_invite" }, now)).status, 400);
  assert.equal((await api(PARENT, { action: "admin_parent_drop", id: PARENT }, now)).status, 400);
  assert.equal((await api(PARENT, { action: "admin_parent_drop", id: CHILD }, now)).status, 400);
  assert.equal((await api(PARENT, { action: "admin_parent_drop", id: MOM }, now)).status, 200);
  assert.equal((await api(MOM, {}, now)).status, 403);
  assert.equal((await q("select count(*)::int as n from bot.tasks where title = 'Книга'"))[0].n, 1);
});

test("родитель друга видит и меняет только своего ребёнка", async () => {
  const { q, tg, api, join, msg, press, take } = await team();
  const now = at("2026-01-05", "12:00");
  await join(FRIEND, "Макс", now);
  assert.equal((await api(FRIEND, { action: "parent_invite" }, now)).json.invite, undefined);
  await press(PARENT, "fa:2", now);
  assert.equal((await api(FRIEND, {}, now)).json.friend, true);
  const link = (await api(FRIEND, { action: "parent_invite" }, now)).json.invite;
  await msg(FRIEND_DAD, startOf(link), now);
  take();
  const kid = (await api(FRIEND, {}, now)).json;
  assert.equal(kid.friend, false);
  const mine = (await q("select id from bot.tasks where kid_id = 2 and kind = 'tidy'"))[0].id;
  assert.equal((await api(FRIEND, { action: "base_time", id: mine, time: "10:00" }, now)).status, 400);
  assert.equal((await api(FRIEND, { action: "parent_invite" }, now)).status, 400);

  const a = (await api(FRIEND_DAD, {}, now)).json;
  assert.deepEqual([a.role, a.lang, a.admin.friend, a.admin.team, a.admin.child.name, a.admin.friends], ["parent", "en", true, true, "Макс", []]);
  assert.ok(!a.admin.tasks.some((t: any) => t.id === 1));

  // Чужое: задания сына, его имя и норма, коды и часовой пояс, состав команды.
  const before = JSON.stringify(await q("select s.child_name, s.child_code, s.timezone, k.weekly_goal, k.reward, (select json_agg(t order by t.id) from bot.tasks t where kid_id = 1) as tasks from bot.settings s, bot.kids k where k.id = 1"));
  const x = { id: 1, title: "Взлом", time: "10:00", days: [1], points: 5, kind: "parent" };
  assert.equal((await api(FRIEND_DAD, { action: "admin_task", task: x }, now)).status, 400);
  for (const body of [{ action: "admin_toggle", id: 1 }, { action: "admin_delete", id: 1 }, { action: "admin_purge", id: 1 }, { action: "admin_unmark", id: 1, slot: 0 }]) await api(FRIEND_DAD, body, now);
  assert.equal((await api(FRIEND_DAD, { action: "admin_invite" }, now)).status, 400);
  assert.equal((await api(FRIEND_DAD, { action: "admin_friend_drop", id: 1 }, now)).status, 400);
  assert.equal((await api(FRIEND_DAD, { action: "admin_parent_drop", id: PARENT }, now)).status, 400);
  await api(FRIEND_DAD, { action: "admin_settings", goal: 90, reward: "Zoo", childName: "Max" }, now);
  await q("update bot.users set lang = 'ru' where tg_id = 410");
  for (const c of ["/invite", "/tz Asia/Tokyo", "/name Max"]) await msg(FRIEND_DAD, c, now);
  await q("update bot.users set lang = 'en' where tg_id = 410");
  assert.equal(JSON.stringify(await q("select s.child_name, s.child_code, s.timezone, k.weekly_goal, k.reward, (select json_agg(t order by t.id) from bot.tasks t where kid_id = 1) as tasks from bot.settings s, bot.kids k where k.id = 1")), before);
  assert.deepEqual(await q("select k.weekly_goal, k.reward, u.name from bot.kids k join bot.users u on u.kid_id = k.id and u.role = 'child' where k.id = 2"), [{ weekly_goal: 90, reward: "Zoo", name: "Max" }]);

  // Уведомления — каждому о своём и на его языке.
  await api(FRIEND_DAD, { action: "admin_task", task: { title: "Read", time: "17:00", time2: null, days: [1], points: 5, kind: "parent", sets: null, reps: null, unit: "reps" } }, now);
  const read = (await q("select id from bot.tasks where title = 'Read' and kid_id = 2"))[0].id;
  take();
  await press(FRIEND, `do:${read}:2026-01-05:0`, at("2026-01-05", "17:01"));
  assert.deepEqual([...new Set(take().map((m) => m.chat))].sort(), [FRIEND, FRIEND_DAD]);
  await tick(q, tg, at("2026-01-05", "18:30"));
  take();
  await tick(q, tg, at("2026-01-05", "20:35"));
  const missed = take().filter((m) => m.chat === FRIEND_DAD);
  assert.ok(missed.length && missed.every((m) => !/[а-я]/i.test(m.text.replace("Макс", ""))), JSON.stringify(missed));

  // В списке команды друг один, хотя аккаунтов у профиля два; удаление отключает и его родителя.
  assert.equal((await api(PARENT, {}, now)).json.admin.friends.length, 1);
  take();
  await api(PARENT, { action: "admin_friend_drop", id: 2 }, now);
  assert.deepEqual(take().map((m) => m.chat).sort(), [FRIEND, FRIEND_DAD]);
  assert.equal((await api(FRIEND_DAD, {}, now)).status, 403);
});

test("отмена: ребёнок снимает случайную отметку в первые 10 минут", async () => {
  const { q, tg, press, take, answers } = await registered();
  const [{ id }] = await q("select id from bot.tasks");
  await q("update bot.tasks set kind = 'move', title = 'Зарядка'");
  await q("insert into bot.tasks (title, minutes, points, days, kind, kid_id, changed_at) values ('Зубы', 1080, 10, '{1,2,3,4,5,6,7}', 'teeth', 1, '2026-01-01')");
  const api = async (who: string, time: string, body: unknown) => (await handleApi(q, tg, signInitData(who, at(DAY, time).getTime() / 1000), body, at(DAY, time), TOKEN)) as { status: number; json: any };
  const other = (await q("select id from bot.tasks where kind = 'teeth'"))[0].id;
  await tick(q, tg, at(DAY, "18:00"));
  await press(CHILD, `do:${id}:${DAY}:0`, at(DAY, "18:01"));
  let r = await api(CHILD, "18:02", { action: "done", taskId: other, slot: 0 });
  assert.equal(r.json.level.xp, 25);
  assert.equal(r.json.today.find((x: any) => x.id === id).undo, 540);
  assert.ok(take().some((m) => m.chat === CHILD && m.buttons?.[0][0].data === `un:${id}:${DAY}:0`));

  // Родитель через эту кнопку ничего не снимает.
  assert.equal((await api(PARENT, "18:03", { action: "undo", taskId: id, slot: 0 })).status, 403);
  r = await api(CHILD, "18:05", { action: "undo", taskId: other, slot: 0 });
  assert.equal(r.status, 200);
  assert.equal(r.json.level.xp, 10); // вместе с бонусом дня
  assert.equal(r.json.today.find((x: any) => x.id === other).status, "pending");
  assert.ok(take().some((m) => m.chat === PARENT && m.text.includes("отметка снята — Зубы")));
  assert.equal((await api(CHILD, "18:05", { action: "undo", taskId: other, slot: 0 })).status, 400);

  // Повтор напоминания отсчитывается от отмены; отметить снова можно, звёзды те же.
  await tick(q, tg, at(DAY, "18:31"));
  assert.equal(take().length, 0);
  await tick(q, tg, at(DAY, "18:35"));
  assert.equal(take().filter((m) => m.chat === CHILD).length, 1);
  r = await api(CHILD, "18:36", { action: "done", taskId: other, slot: 0 });
  assert.equal(r.json.level.xp, 25);

  // Через чат: поздно — отказ, вовремя — снова кнопка «Сделал».
  await press(CHILD, `un:${id}:${DAY}:0`, at(DAY, "18:12"));
  assert.match(answers.at(-1)!, /первые 10 минут/);
  take();
  await press(CHILD, `un:${other}:${DAY}:0`, at(DAY, "18:40"));
  assert.equal(answers.at(-1), "Отметка снята");
  assert.equal(take().find((m) => m.chat === CHILD)?.buttons?.[0][0].data, `do:${other}:${DAY}:0`);
});

test("два ребёнка: общие и личные задания, отдельные звёзды, родители общие", async () => {
  const { q, tg, msg, press, take } = await registered();
  const now = at("2026-01-05", "12:00");
  const api = async (who: string, body: unknown, when = now) => (await handleApi(q, tg, signInitData(who, when.getTime() / 1000), body, when, TOKEN)) as { status: number; json: any };
  const [ANNA, MOM, PAL] = ["201", "101", "400"];
  await q("update bot.tasks set kind = 'move', title = 'Планка', days = '{1,2,3,4,5}', changed_at = '2026-01-01'");
  await q("update bot.settings set bot_username = 'example_bot', child_name = 'Саша'");
  await q("update bot.users set name = 'Саша' where tg_id = 200");
  await q("update bot.kids set reward = 'Кино'");
  const form = { title: "Чтение", time: "17:00", time2: null, days: [1, 2, 3, 4, 5, 6, 7], points: 5, kind: "parent", sets: null, reps: null, unit: "reps" };
  await api(PARENT, { action: "admin_task", task: { ...form, title: "Шахматы" } });

  // Второй ребёнок: база становится общей, личное задание первого к нему не попадает.
  assert.equal((await api(CHILD, { action: "admin_child_invite" })).status, 403);
  const { invite } = (await api(PARENT, { action: "admin_child_invite" })).json;
  await msg(ANNA, "/start " + invite.split("start=")[1], now);
  await msg(ANNA, "Аня", now);
  await msg(STRANGER, "/start " + invite.split("start=")[1], now);
  assert.equal((await api(STRANGER, {})).status, 403);
  await q("update bot.users set lang = 'ru'");
  const [{ kid_id: anna }] = await q("select kid_id from bot.users where tg_id = 201");
  const titles = async (kid: number) => (await q("select title from bot.tasks where kid_id = $1 and not deleted order by title", [kid])).map((r) => r.title);
  assert.deepEqual(await titles(anna), ["Планка"]);
  assert.equal((await q("select child_name from bot.settings"))[0].child_name, "Саша");
  let a = (await api(PARENT, {})).json.admin;
  assert.deepEqual(a.kids.map((k: any) => [k.name, k.main, k.on]), [["Саша", true, true], ["Аня", false, false]]);
  assert.equal(a.friends.length, 0);
  assert.equal(a.team, false); // дни и упражнение базы по-прежнему задаёт родитель
  assert.deepEqual((await api(CHILD, {})).json.friends, []);

  // Второй родитель видит обоих.
  const p = (await api(PARENT, { action: "admin_parent_invite" })).json.invite;
  await msg(MOM, "/start " + p.split("start=")[1], now);
  assert.equal((await api(MOM, {})).json.admin.kids.length, 2);

  // Переключение у одного родителя не трогает другого; чужого ребёнка выбрать нельзя.
  a = (await api(PARENT, { action: "admin_child", id: anna })).json.admin;
  assert.equal(a.child.name, "Аня");
  assert.equal(a.settings.childName, "Аня");
  assert.equal((await api(MOM, {})).json.admin.child.name, "Саша");
  assert.equal((await api(PARENT, { action: "admin_child", id: 99 })).status, 400);
  await api(PARENT, { action: "admin_settings", reward: "Книга" });
  assert.deepEqual((await q("select reward from bot.kids order by id")).map((r) => r.reward), ["Кино", "Книга"]);

  // Общее новое — у обоих, личное — у одного.
  await api(PARENT, { action: "admin_task", task: { ...form, title: "Посуда", all: true } });
  await api(PARENT, { action: "admin_task", task: { ...form, title: "Скрипка", all: false } });
  assert.deepEqual(await titles(1), ["Планка", "Посуда", "Шахматы"]);
  assert.deepEqual(await titles(anna), ["Планка", "Посуда", "Скрипка"]);

  // Правка общего меняет обоих; «только этому» отцепляет одну копию.
  const mine = async (title: string) => (await api(PARENT, {})).json.admin.tasks.find((k: any) => k.title === title);
  let dish = await mine("Посуда");
  assert.equal(dish.all, true);
  await api(PARENT, { action: "admin_task", task: { ...form, id: dish.id, title: "Посуда", time: "18:15", all: true } });
  assert.deepEqual((await q("select minutes from bot.tasks where title = 'Посуда'")).map((r) => r.minutes), [1095, 1095]);
  await api(PARENT, { action: "admin_task", task: { ...form, id: dish.id, title: "Стол", all: false } });
  assert.deepEqual(await titles(1), ["Планка", "Посуда", "Шахматы"]);
  assert.equal((await q("select count(*)::int as n from bot.tasks where common is not null and title in ('Посуда', 'Стол')"))[0].n, 0);
  // Личное можно сделать общим.
  await api(PARENT, { action: "admin_task", task: { ...form, id: (await mine("Скрипка")).id, title: "Скрипка", all: true } });
  assert.ok((await titles(1)).includes("Скрипка"));
  // Базовый вид, занятый у другого ребёнка другим заданием, общим не станет.
  await api(PARENT, { action: "admin_task", task: { ...form, title: "Комната", kind: "tidy", all: false } });
  await api(MOM, { action: "admin_task", task: { ...form, title: "Порядок", kind: "tidy", all: false } });
  const clash = await api(PARENT, { action: "admin_task", task: { ...form, id: (await mine("Комната")).id, title: "Комната", kind: "tidy", all: true } });
  assert.equal(clash.status, 400);
  assert.match(JSON.stringify(clash.json), /Саша/);

  // Отметка и звёзды — у каждого свои; чужое задание не отметить.
  const [{ id: planka }] = await q("select id from bot.tasks where title = 'Планка' and kid_id = $1", [anna]);
  const eve = at("2026-01-05", "18:01");
  await tick(q, tg, eve);
  assert.deepEqual([...new Set(take().filter((m) => /Планка/.test(m.text)).map((m) => m.chat))].sort(), [CHILD, ANNA]);
  assert.ok((await api(CHILD, { action: "done", taskId: planka, slot: 0 }, eve)).status >= 400);
  assert.equal((await api(ANNA, { action: "done", taskId: planka, slot: 0 }, eve)).status, 200);
  assert.ok((await api(ANNA, {}, eve)).json.week.total >= 10);
  assert.equal((await api(CHILD, {}, eve)).json.week.total, 0);
  take();
  // Пропуск: родителям пишем, чей он; ребёнку имя не нужно.
  await tick(q, tg, at("2026-01-05", "18:32"));
  take();
  await tick(q, tg, at("2026-01-05", "20:05"));
  const missed = take().filter((m) => /Планка/.test(m.text));
  assert.ok(missed.some((m) => m.chat === MOM && m.text.includes("(Саша)")), JSON.stringify(missed));
  assert.ok(missed.every((m) => !m.text.includes("(Аня)") && (m.chat !== CHILD || !m.text.includes("(Саша)"))));

  // Друга зовёт и второй ребёнок: команда одна, решает любой родитель, братья и сёстры друзьями не считаются.
  const link = (await api(ANNA, { action: "friend_invite" })).json.invite;
  await msg(PAL, "/start " + link.split("start=")[1], now);
  await msg(PAL, "Макс", now);
  const [{ kid_id: pal }] = await q("select kid_id from bot.users where tg_id = 400");
  assert.deepEqual((await api(PARENT, {})).json.admin.friends.map((f: any) => f.name), ["Макс"]);
  await press(MOM, `fa:${pal}`, now);
  assert.equal((await api(PARENT, {})).json.admin.team, true);
  assert.equal((await api(PARENT, { action: "admin_child", id: pal })).status, 400);
  assert.equal((await api(PARENT, { action: "admin_child_drop", id: pal })).status, 400);
  await api(PARENT, { action: "admin_friend_drop", id: anna });
  assert.equal((await api(PARENT, {})).json.admin.kids.length, 2); // ребёнка семьи как друга не убрать
  const planks = async () => (await q("select days from bot.tasks where kind = 'move' and kid_id in (1, $1)", [anna])).map((r) => r.days.length);
  assert.deepEqual(await planks(), [7, 7]);
  await api(PARENT, { action: "admin_friend_drop", id: pal });
  assert.deepEqual(await planks(), [5, 5]); // свои дни вернулись обоим

  // Удаление общего — у всех. Убрать первого ребёнка нельзя, второго — только главному родителю.
  await api(PARENT, { action: "admin_purge", id: (await mine("Скрипка")).id });
  assert.equal((await q("select 1 from bot.tasks where title = 'Скрипка'")).length, 0);
  assert.equal((await api(PARENT, { action: "admin_child_drop", id: 1 })).status, 400);
  assert.equal((await api(MOM, { action: "admin_child_drop", id: anna })).status, 400);
  a = (await api(PARENT, { action: "admin_child_drop", id: anna })).json.admin;
  assert.equal(a.kids.length, 1);
  assert.equal(a.child.name, "Саша");
  assert.ok(a.tasks.every((k: any) => !k.all));
  assert.equal((await api(ANNA, {})).status, 403);
  assert.equal((await api(MOM, {})).status, 200);
});

test("дети одной семьи без друзей: сундук считается по дням, которые задал родитель", async () => {
  const { q, tg, msg } = await registered();
  const now = at("2026-01-05", "12:00");
  const api = async (who: string, body: unknown) => (await handleApi(q, tg, signInitData(who, now.getTime() / 1000), body, now, TOKEN)) as { status: number; json: any };
  await q("update bot.tasks set kind = 'move', days = '{1,2,3,4,5}'");
  await q("update bot.settings set bot_username = 'example_bot'");
  const { invite } = (await api(PARENT, { action: "admin_child_invite" })).json;
  await msg("201", "/start " + invite.split("start=")[1], now);
  await msg("201", "Аня", now);
  const team = (await api(CHILD, {})).json.team;
  assert.equal(team.members.length, 2);
  assert.equal(team.possible, 10);
});

test("календарь: своё задание на дату видно в «Скоро», напоминает и отмечается только в свой день", async () => {
  const { q, tg, api, take } = await withApi(); // DAY — понедельник 5 января
  await q("update bot.tasks set active = false");
  const own = (extra: object, date = DAY) => api(CHILD, { action: "own_task", title: "Книга", time: "17:00", points: 10, ...extra }, "12:00", date);
  assert.equal((await own({ days: [], dates: ["2026-01-04"] })).status, 400);
  assert.equal((await own({ days: [], dates: ["2026-02-31"] })).status, 400);
  assert.equal((await own({ days: [] })).status, 400);
  take();
  let r = await own({ days: [], dates: ["2026-01-08", "2026-01-08"] });
  assert.match(take()[0].text, /8 янв/);
  assert.deepEqual(r.json.today.map((t: any) => t.title), []);
  assert.deepEqual(r.json.soon.map((t: any) => [t.title, t.date, t.time]), [["Книга", "2026-01-08", "17:00"]]);
  const id = r.json.soon[0].id;
  assert.equal((await api(CHILD, { action: "done", taskId: id }, "17:00")).status, 400);
  await tick(q, tg, at("2026-01-07", "17:00"));
  assert.equal(take().length, 0);
  await tick(q, tg, at("2026-01-08", "17:00"));
  assert.match(take()[0].text, /Книга/);
  r = await api(CHILD, { action: "done", taskId: id }, "17:05", "2026-01-08");
  assert.deepEqual([r.json.today[0].status, r.json.week.total, r.json.soon], ["done", 10, []]);
  // Прошедшие задания не занимают место среди пяти своих.
  for (let i = 0; i < 5; i++) assert.equal((await own({ days: [6] }, "2026-01-09")).status, 200);
  assert.equal((await own({ days: [6] }, "2026-01-09")).status, 400);
  // По дням недели — ближайший такой день.
  r = await api(CHILD, {}, "12:00", "2026-01-09");
  assert.deepEqual([r.json.soon.length, r.json.soon[0].date], [5, "2026-01-10"]);
});

test("календарь: родитель ставит задание на даты вперёд и возвращает к дням недели", async () => {
  const { q, tg, api, msg, press, take } = await withApi();
  const task = { title: "Велосипед", time: "11:00", kind: "parent", points: 20, unit: "reps" };
  assert.equal((await api(PARENT, { action: "admin_task", task: { ...task, kind: "tidy", days: [], dates: ["2026-01-10"] } })).status, 400);
  let r = await api(PARENT, { action: "admin_task", task: { ...task, days: [], dates: ["2026-01-24", "2026-01-10"] } });
  const find = (x: any) => x.json.admin.tasks.find((t: any) => t.title === "Велосипед");
  const { id, dates, days } = find(r);
  assert.deepEqual([days, dates], [[], ["2026-01-10", "2026-01-24"]]);
  assert.equal((await api(CHILD, {})).json.soon[0].date, "2026-01-10");
  assert.deepEqual((await api(CHILD, {}, "12:00", "2026-01-09")).json.soon.length, 1);
  assert.deepEqual((await api(CHILD, {}, "12:00", "2026-01-24")).json.today.map((t: any) => t.title), ["Велосипед", "Эспандер 20 раз"]);
  // После последней даты ещё неделю видно в списке, потом нет.
  assert.ok(find(await api(PARENT, {}, "12:00", "2026-01-30")));
  assert.equal(find(await api(PARENT, {}, "12:00", "2026-01-31")), undefined);
  // Правка прошедшего: старая дата сохраняется, новая прошлая не проходит.
  assert.equal((await api(PARENT, { action: "admin_task", task: { ...task, id, days: [], dates } }, "12:00", "2026-01-25")).status, 200);
  assert.equal((await api(PARENT, { action: "admin_task", task: { ...task, id, days: [], dates: ["2026-01-11"] } }, "12:00", "2026-01-25")).status, 400);
  // Второй ребёнок получает общее задание с теми же датами.
  await q("update bot.tasks set common = id where id = $1", [id]);
  await q("update bot.settings set bot_username = 'example_bot'");
  const { invite } = (await api(PARENT, { action: "admin_child_invite" })).json;
  await msg("201", "/start " + invite.split("start=")[1], at(DAY, "18:05"));
  assert.deepEqual((await q("select dates::text[] as d from bot.tasks where common = $1 and id <> $1", [id]))[0].d, dates);
  // Дни недели из чата заменяют даты.
  take();
  await press(PARENT, `t:${id}`, at(DAY, "18:06"));
  assert.match(take()[0].text, /10 янв.*24 янв/);
  await press(PARENT, `te:${id}:days`, at(DAY, "18:06"));
  await msg(PARENT, "сб", at(DAY, "18:06"));
  assert.deepEqual((await q("select days, dates::text[] as dates from bot.tasks where id = $1", [id]))[0], { days: [6], dates: [] });
  await tick(q, tg, at("2026-01-10", "11:00"));
  assert.ok(take().some((m) => /Велосипед/.test(m.text)));
});

test("Город: чертёж готов, когда постройка дошла до верха; место на карте не съезжает", async () => {
  const { api, stars, take } = await withApi();
  await stars(400);
  const grid = (cells: number[]) => Array.from({ length: 384 }, (_, i) => (cells.includes(i) ? "0" : ".")).join("");
  const well = PLANS[0].cells;
  const put = async (cells: number[], plan = false) => {
    if (plan) await api(CHILD, { action: "plan", key: "well" });
    const { built } = (await api(CHILD, { action: "build", grid: grid(cells) })).json;
    const r = await api(CHILD, { action: "city_save" });
    return { ...r, json: { ...r.json, built } };
  };
  const column = well.filter((i) => i % 64 === 26), part = [...column, ...well.slice(0, 2)]; // столбик до верха и два блока внизу
  assert.equal(column.length, 4);
  assert.equal((await put(column, true)).status, 400); // одного столбика мало
  take();
  let r = await put(part);
  assert.deepEqual([r.json.built, r.json.build.city[0].plan, r.json.build.plans[0].done], ["well", "well", true]);
  assert.equal(take().filter((m) => /Колодец/.test(m.text)).length, 1);
  r = await put(part, true); // второй такой же: приза уже нет
  assert.deepEqual([r.json.built, r.json.build.city.length], [undefined, 2]);
  r = await put(Array.from({ length: 15 }, (_, i) => i));
  assert.deepEqual(r.json.build.city.map((c: any) => [c.plan, c.lot]), [["well", 0], ["well", 1], [null, 2]]);
  await api(CHILD, { action: "city_back", id: r.json.build.city[1].id });
  r = await api(CHILD, { action: "map" });
  assert.deepEqual(r.json.map[0].city.map((c: any) => c.lot), [0, 2]);
  assert.equal(r.json.map[0].grid, grid(part));
  r = await api(CHILD, { action: "city_save" });
  assert.deepEqual(r.json.build.city.map((c: any) => c.lot), [0, 2, 1]);
});

test("чертёж: на каждом хватает верха и части блоков, без верха не готов", () => {
  for (const p of PLANS) {
    const top = Math.max(...p.cells) >> 6, grid = (cells: number[]) => Array.from({ length: 384 }, (_, i) => (cells.includes(i) ? "0" : ".")).join("");
    const low = p.cells.filter((i) => i >> 6 < top), high = p.cells.filter((i) => i >> 6 === top);
    assert.equal(planReady(p.cells, grid(low)), false, p.key);
    assert.equal(planReady(p.cells, grid([...low, high[0]])), true, p.key);
    assert.equal(planReady(p.cells, grid(high.slice(0, 1))), false, p.key);
    assert.equal(planReady(p.cells, ""), false, p.key);
  }
});

test("карта: команда видит острова друг друга, родитель друга — только своего ребёнка", async () => {
  const { q, api, msg, press } = await withApi();
  await q("update bot.settings set bot_username = 'example_bot'");
  const code = (r: any) => r.json.invite.split("start=")[1];
  await msg("300", "/start " + code(await api(CHILD, { action: "friend_invite" })), at(DAY, "12:00"));
  await msg("300", "Макс", at(DAY, "12:00"));
  assert.equal((await api(CHILD, { action: "map" })).json.map.length, 1); // друга ещё не приняли
  const [{ id }] = await q("select id from bot.kids where invited_by = 1");
  await press(PARENT, `fa:${id}`, at(DAY, "12:01"));
  await msg("400", "/start " + code(await api("300", { action: "parent_invite" })), at(DAY, "12:02"));
  const map = async (who: string) => (await api(who, { action: "map" })).json.map.map((m: any) => [m.name, m.me]);
  assert.equal((await map(CHILD)).length, 2);
  assert.deepEqual((await map("300")).map((m: any) => m[1]), [false, true]);
  assert.equal((await map(PARENT)).length, 2);
  assert.deepEqual(await map("400"), [["Макс", true]]);
  assert.equal((await api(CHILD, {})).json.map, undefined);
});

// ---------- Находки стресс-теста ----------

test("задание изменили после напоминания: старое напоминание и пропуск не приходят", async () => {
  const { q, tg, api, take } = await team();
  const day = "2026-01-05";
  const edit = (extra: object, time: string) =>
    api(PARENT, { action: "admin_task", task: { id: 1, title: "Эспандер", time: "18:00", time2: null, days: [1, 2, 3, 4, 5, 6, 7], points: 10, kind: "move", sets: 2, reps: 20, unit: "reps", ...extra } }, at(day, time));
  const child = () => take().filter((m) => m.chat === CHILD).map((m) => m.text);

  await tick(q, tg, at(day, "18:00"));
  assert.equal(child().length, 1);
  assert.equal((await edit({ title: "Кистевой" }, "18:05")).status, 200); // новое название ничего не отменяет
  assert.equal((await edit({ title: "Кистевой", time: "19:30" }, "18:10")).status, 200);
  take();
  await tick(q, tg, at(day, "18:40"));
  assert.deepEqual(child(), []);
  await tick(q, tg, at(day, "19:30"));
  assert.match(child()[0], /Кистевой/);
  await api(PARENT, { action: "admin_toggle", id: 1 }, at(day, "19:40"));
  take();
  await tick(q, tg, at(day, "20:01"));
  await tick(q, tg, at(day, "21:31"));
  assert.deepEqual(child(), []);
  assert.equal((await q("select 1 from bot.entries")).length, 0);
});

test("Telegram не принял напоминание: повторяем через минуту, пропуск без напоминания не ставим", async () => {
  const { q, tg, take } = await registered();
  const deaf: Tg = { ...tg, send: async () => null };
  await tick(q, deaf, at("2026-01-05", "18:00"));
  await tick(q, tg, at("2026-01-05", "18:01"));
  assert.equal(take().filter((m) => m.chat === CHILD).length, 1);
  await tick(q, deaf, at("2026-01-06", "18:00"));
  await tick(q, tg, at("2026-01-06", "20:01"));
  assert.equal((await q("select 1 from bot.entries where date = '2026-01-06'")).length, 0);
});

test("вход: повторный «Старт», стикер вместо имени, чужая ссылка у подключённого", async () => {
  const { q, tg, api, msg, take } = await team();
  const now = at("2026-01-05", "12:00");
  const code = (await api(PARENT, { action: "admin_child_invite" }, now)).json.invite;
  take();
  await msg(PARENT, startOf(code), now);
  assert.match(take()[0].text, /уже подключён/);
  await msg("201", startOf(code), now);
  await msg("201", startOf(code), now);
  await msg("201", "/start", now);
  await handleUpdate(q, tg, { message: { sticker: {}, from: { id: 201 }, chat: { type: "private" } } }, now);
  const asked = take().filter((m) => m.chat === "201");
  assert.equal(new Set(asked.map((m) => m.text)).size, 1);
  assert.equal(asked.length, 4);
  await msg("201", "Оля" + "а".repeat(36) + "😀😀", now);
  assert.equal((await q("select name from bot.users where tg_id = 201"))[0].name, "Оля" + "а".repeat(36) + "😀");
});

test("собрал чертёж и сломал: пустая постройка в Город не сдаётся", async () => {
  const { q, api, stars } = await withApi();
  await stars(100);
  const grid = (cells: number[]) => Array.from({ length: 384 }, (_, i) => (cells.includes(i) ? "0" : ".")).join("");
  await api(CHILD, { action: "plan", key: "well" });
  assert.equal((await api(CHILD, { action: "build", grid: grid(PLANS[0].cells) })).json.build.planDone, true);
  const r = await api(CHILD, { action: "build", grid: grid([]) });
  assert.deepEqual([r.json.build.planDone, r.json.build.plans[0].done], [false, true]); // приз остаётся
  assert.equal((await api(CHILD, { action: "city_save" })).status, 400);
  assert.equal((await api(CHILD, { action: "plan", key: null })).json.build.plan, null);
  assert.equal((await q("select 1 from bot.city")).length, 0);
});

test("испорченный номер задания: понятный отказ вместо сбоя", async () => {
  const { api, press } = await team();
  const now = at("2026-01-05", "12:00");
  for (const bad of [null, "abc", 1.5, 1e20, {}, -1]) {
    assert.equal((await api(CHILD, { action: "done", taskId: bad }, now)).status, 400);
    assert.equal((await api(PARENT, { action: "admin_toggle", id: bad }, now)).status, 400);
    assert.ok((await api(CHILD, { action: "city_back", id: bad }, now)).status < 500);
  }
  await press(CHILD, "do:abc:2026-01-05:0", now);
  await press(PARENT, "t:", now);
});

test("60 заданий на день: сообщение помещается в предел Telegram", async () => {
  const { q, msg, take } = await registered();
  await q("insert into bot.tasks (title, minutes, points, kind) select repeat('я', 60), 700, 10, 'parent' from generate_series(1, 60)");
  await msg(CHILD, "/today", at("2026-01-05", "12:00"));
  const [m] = take();
  assert.ok(m.text.length < 4096);
  assert.match(m.text, /… \+21/);
});

test("одно действие — одна транзакция: при сбое ничего не записано и не отправлено", async () => {
  const { db, q, tg, take } = await registered();
  const sql = { begin: (work: any) => db.transaction((tx) => work({ unsafe: async (t: string, p: any[] = []) => (await tx.query(t, p)).rows })) };
  const goal = async () => (await q("select weekly_goal from bot.kids where id = 1"))[0].weekly_goal;
  const was = await goal();
  await assert.rejects(atomic(sql, tg, async (q, tg) => {
    await q("update bot.kids set weekly_goal = 777");
    await tg.send(CHILD, "рано");
    throw new Error("сбой");
  }), /сбой/);
  assert.deepEqual([await goal(), take().length], [was, 0]);
  const r = await atomic(sql, tg, async (q, tg) => {
    await q("update bot.kids set weekly_goal = 777");
    await tg.send(CHILD, "готово");
    assert.equal(take().length, 0); // до записи в базу не отправляем
    return 5;
  });
  assert.deepEqual([r, await goal(), take().map((m) => m.text)], [5, 777, ["готово"]]);
});

// ---------- Заказы жителей ----------

const cellsGrid = (cells: Iterable<number>, c = "0") => {
  const set = new Set(cells);
  return Array.from({ length: 384 }, (_, i) => (set.has(i) ? c : ".")).join("");
};
const box = (x0: number, x1: number, z0: number, z1: number, y: number) => {
  const out: number[] = [];
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push(y * 64 + z * 8 + x);
  return out;
};

test("заказы: условия считаются верно, на сайте та же проверка", () => {
  const src = readFileSync(new URL("../webapp/orders.js", import.meta.url), "utf8");
  const site = new Function("City", src + "; return Orders;")({}) as { have: typeof have };
  const table = [...box(2, 5, 2, 4, 1), 2 * 8 + 2, 2 * 8 + 5, 4 * 8 + 2, 4 * 8 + 5]; // стол на четырёх ножках
  const g = cellsGrid(table);
  assert.equal(have({ t: "blocks", n: 1 }, g), 16);
  assert.equal(have({ t: "floors", n: 1 }, g), 2);
  assert.equal(have({ t: "roof", n: 1 }, g), 8);
  assert.equal(have({ t: "mirror", n: 1 }, g), 1);
  assert.equal(have({ t: "mirror", n: 1 }, cellsGrid([0, 1, 8, 16, 17, 18])), 0);
  assert.equal(have({ t: "mat", m: "0", n: 1 }, g), 16);
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let k = 0; k < 300; k++) {
    const p = rnd(9) + 1, r = k % 7 === 0 ? "." : "", grid = Array.from({ length: k % 5 ? 384 : 64 }, () => r || (rnd(10) < p ? "." : "0123456"[rnd(7)])).join("");
    for (const t of ["blocks", "max", "floors", "roof", "mat", "colors", "mirror"] as const) assert.equal(site.have({ t, n: 1, m: "2" }, grid), have({ t, n: 1, m: "2" }, grid), t);
  }
});

test("заказы: любой предложенный заказ выполним, всегда два разных жителя", () => {
  // Готовые дома на все случаи: из каждого получается и материал, и число видов блоков.
  const shapes = [
    [...box(2, 5, 2, 5, 2), ...box(2, 2, 2, 2, 0), ...box(2, 2, 2, 2, 1), ...box(2, 2, 2, 2, 3)], // навес на столбе с шестом
    [...box(1, 6, 2, 5, 1), 2 * 8 + 1],
    [0, 1, 2, 3, 4, 5].flatMap((y) => box(3, 4, 3, y < 3 ? 4 : 3, y)), // тонкая башня
    [0, 1, 2, 3].flatMap((y) => box(2, 4, 3, 4, y)),
  ];
  const texts = [T("ru"), T("en")];
  for (let kid = 1; kid <= 12; kid++) {
    const moved: string[] = [];
    for (let n = 0; n < 30; n++) {
      const mats = "01234567".slice(0, 2 + (n % 7)).split(""), decor = "abcdefgh".slice(0, n % 9).split("");
      const list = offers(kid, moved, mats, decor);
      assert.equal(new Set(list.map((o) => o.who)).size, 2);
      assert.deepEqual(offers(kid, moved, mats, decor), list);
      for (const o of list) {
        for (const t of texts) assert.ok(t.who[o.who][0]);
        assert.ok(!moved.slice(-3).includes(o.who));
        const want = o.needs.find((x) => x.t === "mat"), kinds = [...mats, ...decor], colors = o.needs.find((x) => x.t === "colors")?.n ?? 1;
        assert.ok(!want || kinds.includes(want.m!));
        assert.ok(shapes.some((s) => {
          for (let extra = 0; extra < 14; extra++) { // добавляем блоки, пока не хватит числа
            const cells = [...s, ...box(0, 7, 0, 0, 0), ...box(0, 7, 7, 7, 0)].slice(0, s.length + extra);
            const g = cellsGrid(cells).split("");
            [...new Set(cells)].forEach((i, k) => (g[i] = want ? want.m! : kinds[k % colors]));
            if (orderReady(o, g.join(""))) return true;
          }
          return false;
        }), JSON.stringify(o));
      }
      const gift = giftOf(kid, n);
      assert.ok(gift >= 3 && gift <= 8);
      moved.push(list[n % 2].who);
    }
  }
});

test("заказ: взять, построить, житель въезжает и дарит блоки; дом не вернуть", async () => {
  const { q, api, stars, take } = await withApi();
  await stars(300);
  assert.deepEqual((await api(CHILD, {})).json.build.offers, []); // сначала первый дом
  await api(CHILD, { action: "build", grid: cellsGrid(box(0, 7, 0, 1, 0)) });
  let r = await api(CHILD, { action: "city_save" });
  const [a, b] = r.json.build.offers;
  assert.ok(a && b && !r.json.moved);
  assert.equal((await api(PARENT, { action: "order_take", who: a.who })).status, 403);
  assert.equal((await api(CHILD, { action: "order_take", who: "нет" })).status, 400);
  r = await api(CHILD, { action: "order_take", who: a.who });
  assert.deepEqual([r.json.build.order, r.json.build.offers], [a, []]);
  assert.equal((await api(CHILD, { action: "order_take", who: b.who })).status, 400);
  r = await api(CHILD, { action: "order_drop" });
  assert.deepEqual([r.json.build.order, r.json.build.offers], [null, [a, b]]); // отказ ничего не меняет

  // Невыполненный заказ: постройка сдаётся, заказ остаётся.
  await q("update bot.users set wish = $1::text::jsonb where role = 'child'", [JSON.stringify({ who: "fish", needs: [{ t: "blocks", n: 16 }, { t: "floors", n: 3 }] })]);
  await api(CHILD, { action: "build", grid: cellsGrid(box(0, 7, 0, 1, 0)) });
  r = await api(CHILD, { action: "city_save" });
  assert.deepEqual([r.json.moved, r.json.build.order.who, r.json.build.city.length], [undefined, "fish", 2]);

  await api(CHILD, { action: "build", grid: cellsGrid([0, 1, 2].flatMap((y) => box(0, 2, 0, 1, y))) });
  const before = (await api(CHILD, {})).json.build.budget;
  take();
  r = await api(CHILD, { action: "city_save" });
  assert.equal(r.json.moved.who, "fish");
  assert.equal(r.json.build.budget, before - 18 + r.json.moved.gift);
  assert.deepEqual([r.json.build.order, r.json.build.city[2].who], [null, "fish"]);
  assert.ok(!r.json.build.offers.some((o: any) => o.who === "fish"));
  assert.equal(take().filter((m) => m.chat === PARENT && /рыбак/.test(m.text)).length, 1);
  assert.equal((await api(CHILD, { action: "city_back", id: r.json.build.city[2].id })).status, 400);
  assert.equal((await api(CHILD, { action: "city_back", id: r.json.build.city[1].id })).status, 200);
  await q("update bot.users set wish = $1::text::jsonb where role = 'child'", [JSON.stringify(a)]);
  await api(PARENT, { action: "admin_reset" });
  assert.equal((await q("select wish from bot.users where role = 'child'"))[0].wish, null);
});

test("после отметки в чате бот зовёт в игру", async () => {
  const { q, api, press, take } = await withApi();
  await q("update bot.settings set app_url = 'https://app.example'");
  const after = async (slot = 0) => {
    await q("update bot.entries set status = 'pending', done_at = null");
    take();
    await press(CHILD, `do:1:${DAY}:${slot}`, at(DAY, "18:05"));
    return take().filter((m) => m.chat === CHILD);
  };
  await tick(q, { send: async () => 1, edit: async () => {}, answer: async () => {} }, at(DAY, "18:00"));
  let m = (await after()).at(-1)!;
  assert.match(m.text, /первый дом/);
  assert.equal(m.buttons![0][0].app, "https://app.example");
  await api(CHILD, { action: "build", grid: cellsGrid(box(0, 7, 0, 1, 0)) });
  await api(CHILD, { action: "city_save" });
  assert.match((await after()).at(-1)!.text, /Просят построить дом/);
  await q("update bot.users set wish = $1::text::jsonb where role = 'child'", [JSON.stringify({ who: "fish", needs: [{ t: "blocks", n: 16 }, { t: "floors", n: 3 }] })]);
  assert.match((await after()).at(-1)!.text, /рыбаку, не хватает блоков: 1\d/);
});

test("старт среди недели: норма по оставшимся дням, пропуски и опоздания ничего не отнимают до понедельника", async () => {
  const { q, tg, msg, press, take } = await registered();
  await q("update bot.kids set weekly_goal = 160");
  await msg(PARENT, "/reset yes", at("2026-01-08", "12:00")); // четверг
  take();
  const week = async (d: string, time = "12:00") => ((await handleApi(q, tg, signInitData(CHILD, Math.floor(at(d, time).getTime() / 1000)), {}, at(d, time), TOKEN)) as any).json;
  let w = (await week("2026-01-08")).week;
  assert.deepEqual([w.goal, w.first, w.missed], [90, true, 0]);

  // Опоздал на три часа — баллы полные, и бот не говорит про половину.
  const [{ id }] = await q("select id from bot.tasks");
  await tick(q, tg, at("2026-01-08", "18:00"));
  take();
  await tick(q, tg, at("2026-01-08", "20:30"));
  assert.ok(!take().some((m) => /половин/.test(m.text)));
  await press(CHILD, `do:${id}:2026-01-08:0`, at("2026-01-08", "21:00"));
  assert.equal((await week("2026-01-08", "21:05")).week.total, 10);

  // Два дня подряд пропущены — серия цела, «золото» не потеряно.
  for (const d of ["2026-01-09", "2026-01-10"]) await tick(q, tg, at(d, "18:00"));
  take();
  await tick(q, tg, at("2026-01-11", "00:01"));
  const night = take();
  assert.ok(night.length && night.every((m) => /не считаются/.test(m.text)));
  const sunday = await week("2026-01-11");
  assert.deepEqual([sunday.week.missed, sunday.streak], [0, 1]);

  // С понедельника всё как обычно.
  await tick(q, tg, at("2026-01-12", "18:00"));
  take();
  await tick(q, tg, at("2026-01-12", "20:00"));
  assert.ok(take().some((m) => /половин/.test(m.text)));
  await tick(q, tg, at("2026-01-13", "00:01"));
  w = (await week("2026-01-13")).week;
  assert.deepEqual([w.goal, w.first, w.missed], [160, false, 1]);
});

test("старт в понедельник — обычная полная неделя", async () => {
  const { q, tg, msg } = await registered();
  await q("update bot.kids set weekly_goal = 160");
  await msg(PARENT, "/reset yes", at("2026-01-05", "12:00"));
  const now = at("2026-01-05", "12:01");
  const { week } = ((await handleApi(q, tg, signInitData(CHILD, Math.floor(now.getTime() / 1000)), {}, now, TOKEN)) as any).json;
  assert.deepEqual([week.goal, week.first], [160, false]);
});

// ---------- Проверка перед запуском ----------

const plainTask = { title: "Книга", time: "18:00", time2: null, days: [1, 2, 3, 4, 5, 6, 7], points: 10, kind: "parent", sets: null, reps: null, unit: "reps" };

test("удалённый родитель не возвращается по старой детской ссылке; ссылка на телефон живёт 7 дней", async () => {
  const { q, api, msg, take } = await team();
  const now = at("2026-01-05", "12:00");
  await msg(MOM, startOf((await api(PARENT, { action: "admin_parent_invite" }, now)).json.invite), now);
  const child = (await api(MOM, { action: "admin_invite" }, now)).json.invite;
  const sibling = (await api(MOM, { action: "admin_child_invite" }, now)).json.invite;
  assert.equal((await api(PARENT, { action: "admin_parent_drop", id: MOM }, now)).status, 200);
  for (const link of [child, sibling]) await msg(MOM, startOf(link), now);
  assert.equal((await q("select 1 from bot.users where tg_id = $1::bigint", [MOM])).length, 0);
  const fresh = (await api(PARENT, { action: "admin_invite" }, now)).json.invite;
  await q("update bot.child_invites set created_at = $1::timestamptz", [now.toISOString()]);
  take();
  await msg(STRANGER, startOf(fresh), at("2026-01-13", "12:01"));
  assert.equal((await q("select 1 from bot.users where tg_id = $1::bigint", [STRANGER])).length, 0);
});

test("новый телефон ребёнка: имя, стройка и Город переезжают, прежний аккаунт отключён", async () => {
  const { q, api, msg, take } = await withApi();
  await q("update bot.users set name = 'Саша', build = 'abc', skin = 'toy' where tg_id = $1::bigint", [CHILD]);
  await q("insert into bot.city (tg_id, grid, lot) values ($1::bigint, '000', 0)", [CHILD]);
  const link = (await api(PARENT, { action: "admin_invite" })).json.invite;
  take();
  await msg(STRANGER, startOf(link), at(DAY, "18:10"));
  const kids = await q("select tg_id::text as id, name, build, skin from bot.users where role = 'child'");
  assert.deepEqual(kids, [{ id: STRANGER, name: "Саша", build: "abc", skin: "toy" }]);
  assert.deepEqual(await q("select tg_id::text as id from bot.city"), [{ id: STRANGER }]);
  assert.deepEqual(take().map((m) => m.chat).sort(), [PARENT, CHILD, STRANGER].sort());
  assert.equal((await api(CHILD, {})).status, 403);
});

test("итог недели: норма после полуночи понедельника его не меняет, сбой Telegram его не теряет", async () => {
  const { q, tg, press, take } = await registered();
  await q("update bot.kids set weekly_goal = 10, started = null");
  await tick(q, tg, at("2026-01-05", "18:00"));
  await press(CHILD, "do:1:2026-01-05:0", at("2026-01-05", "18:05"));
  await tick(q, tg, at("2026-01-12", "00:01"));
  await q("update bot.kids set weekly_goal = 500");
  take();
  await tick(q, { ...tg, send: async () => null }, at("2026-01-12", "08:00"));
  await tick(q, tg, at("2026-01-12", "08:01"));
  assert.equal(take().filter((m) => m.text.includes(T("ru").sumTitle)).length, 2);
  await tick(q, tg, at("2026-01-12", "08:02"));
  assert.equal(take().filter((m) => m.text.includes(T("ru").sumTitle)).length, 0);
  assert.deepEqual(await q("select goal, reached from bot.weeks"), [{ goal: 10, reached: true }]);
});

test("ребёнок остановил бота: через полчаса родителям одно сообщение в день", async () => {
  const { q, tg, take } = await registered();
  const deaf: Tg = { ...tg, send: async (chat, ...a) => (chat === CHILD ? null : tg.send(chat, ...a)) };
  for (const t of ["18:00", "18:29", "18:30", "18:31", "19:00"]) await tick(q, deaf, at("2026-01-05", t));
  const told = take();
  assert.deepEqual(told.map((m) => m.chat), [PARENT]);
  assert.match(told[0].text, /не доходят/);
});

test("снять баллов можно не больше, чем есть; долга не бывает", async () => {
  const { q, api, stars } = await withApi();
  await q("delete from bot.adjustments");
  assert.equal((await api(PARENT, { action: "admin_adjust", points: -5 })).status, 400);
  await api(PARENT, { action: "admin_adjust", points: 20 });
  const r = (await api(PARENT, { action: "admin_adjust", points: -50 })).json;
  assert.equal(r.message, "-20 ⭐");
  assert.equal((await api(PARENT, { action: "admin_adjust", points: 10 })).json.week.total, 10);
  void stars;
});

test("повтор запроса после обрыва связи ничего не удваивает", async () => {
  const { q, api } = await withApi();
  const before = (await api(PARENT, {})).json.week.total;
  for (const _ of [1, 2]) assert.equal((await api(PARENT, { action: "admin_adjust", points: 10, rid: "a.1" })).status, 200);
  assert.equal((await api(PARENT, {})).json.week.total, before + 10);
  for (const _ of [1, 2]) await api(PARENT, { action: "admin_task", task: plainTask, rid: "b.1" });
  assert.equal((await q("select 1 from bot.tasks where title = 'Книга'")).length, 1);
  const id = (await q("select id from bot.tasks where title = 'Книга'"))[0].id;
  for (const _ of [1, 2]) await api(PARENT, { action: "admin_toggle", id, on: false });
  assert.equal((await q("select active from bot.tasks where id = $1", [id]))[0].active, false);
  assert.equal((await api(PARENT, { action: "admin_unmark", id, slot: 0, date: "2026-01-01" })).status, 400);
});

test("действие идёт тому ребёнку, который на экране, а чужого выбрать нельзя", async () => {
  const { q, api, msg } = await withApi();
  await msg(STRANGER, startOf((await api(PARENT, { action: "admin_child_invite" })).json.invite), at(DAY, "18:06"));
  const [{ kid }] = await q("select kid_id as kid from bot.users where tg_id = $1::bigint", [STRANGER]);
  await api(PARENT, { action: "admin_child", id: kid }); // выбрали с другого телефона
  const r = (await api(PARENT, { action: "admin_adjust", points: 7, kid: 1 })).json;
  assert.equal(r.admin.kids.find((k: any) => k.on).id, 1);
  assert.deepEqual(await q("select kid_id from bot.adjustments where points = 7"), [{ kid_id: 1 }]);
  assert.equal((await api(PARENT, { action: "admin_reset", kid: 999 })).status, 400);
});

test("старая кнопка выключенного задания, добавленное утро, отмена без напоминания, подделка имени", async () => {
  const { q, tg, api, press, msg } = await withApi();
  await q("update bot.tasks set active = false where id = 1");
  await press(CHILD, `do:1:${DAY}:0`, at(DAY, "18:05"));
  assert.equal((await q("select 1 from bot.entries where status = 'done'")).length, 0);
  await q("update bot.tasks set active = true where id = 1");
  assert.equal((await api(CHILD, { action: "done", taskId: 1, slot: 0 }, "17:30")).status, 200);
  // Добавили утро: вечерняя отметка остаётся вечерней.
  const t = (await api(PARENT, {})).json.admin.tasks[0];
  await api(PARENT, { action: "admin_task", task: { ...t, time: "08:00", time2: "18:00" } }, "17:31");
  assert.deepEqual(await q("select slot from bot.entries where status = 'done'"), [{ slot: 1 }]);
  assert.equal((await api(CHILD, { action: "undo", taskId: 1, slot: 1 }, "17:32")).status, 200);
  assert.equal((await q("select 1 from bot.entries")).length, 0);
  await q("update bot.users set state = $2::text::jsonb where tg_id = $1::bigint", [CHILD, JSON.stringify({ step: "name" })]);
  await msg(CHILD, "Макс\nВ Telegram: Анна\u202e", at(DAY, "18:10"));
  assert.equal((await q("select name from bot.users where tg_id = $1::bigint", [CHILD]))[0].name, "Макс В Telegram: Анна");
  void tg;
});

test("обнуление: открытое до него приложение не возвращает старую стройку", async () => {
  const { q, api, stars } = await withApi();
  await stars(200);
  const { build } = (await api(CHILD, {})).json, grid = (n: number) => "0".repeat(n).padEnd(build.grid.length || 384, ".");
  assert.equal((await api(CHILD, { action: "build", grid: grid(2), wipes: build.wipes })).status, 200);
  await api(PARENT, { action: "admin_reset", kid: 1 });
  assert.equal((await api(CHILD, { action: "build", grid: grid(3), wipes: build.wipes })).status, 400);
  const next = (await api(CHILD, {})).json.build;
  assert.match(next.grid, /^\.*$/);
  assert.equal((await api(CHILD, { action: "build", grid: grid(1), wipes: next.wipes })).status, 200);
  assert.equal((await q("select wipes from bot.kids where id = 1"))[0].wipes, build.wipes + 1);
});
