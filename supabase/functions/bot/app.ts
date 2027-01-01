// Логика бота. Не зависит от Deno и сети: база и Telegram передаются снаружи,
// поэтому всё проверяется тестами на Node.
import { BASE_KINDS, BASE_PRICE, CAP, groupOf, latePrice, levelOf, MAX_PRICE, maxPrice, PRICES, streaks, verifyInitData } from "./game.ts";
import type { Group } from "./game.ts";
import { loadText, T } from "./i18n.ts";
import { have, offers, giftOf, orderReady } from "./orders.ts";
import type { Order } from "./orders.ts";
import { PLANS } from "./plans.ts";
import { cheerMate, hasTeam, mapData, settleTeam, syncTeam, teamBlocks, teamData, visitMate } from "./team.ts";
import { addDays, dowOf, fmtDates, fmtDays, fmtTime, isDate, isValidTimeZone, localNow, parseDays, parseTime, weekStart } from "./time.ts";

export type Q = (text: string, params?: unknown[]) => Promise<any[]>;

export interface Btn {
  text: string;
  data: string; // у кнопки с app не используется
  app?: string; // адрес мини-приложения
}

export interface Tg {
  send(chat: string, text: string, opts?: { buttons?: Btn[][]; silent?: boolean }): Promise<number | null>;
  edit(chat: string, messageId: number, text: string, buttons?: Btn[][]): Promise<void>;
  answer(callbackId: string, text?: string): Promise<void>;
}

interface Settings {
  kid: number; // чей это профиль: все данные ребёнка ищем только по нему
  timezone: string;
  weekly_goal: number;
  reward: string;
  bonus_reward: string;
  app_url: string | null;
  repeat_min: number;
  grace_min: number;
  snooze_min: number;
  parent_code: string | null;
  child_code: string | null;
  bot_username: string | null;
  child_name: string | null;
  wipes: number; // сколько раз обнуляли: стройка, открытая до обнуления, не должна вернуться
  started: string | null; // день старта: от него зависит неполная первая неделя
}

interface User {
  id: string;
  kid: number; // у родителя — профиль его ребёнка
  family: number; // первый ребёнок семьи: через него связаны братья, сёстры и родители
  team: number; // профиль того, кто собрал команду
  friend: boolean; // профиль друга, пришёл по приглашению
  alone: boolean; // друг, у которого нет родителя в боте: базой управляет сам
  waiting: boolean; // друга ещё не подтвердили
  role: "parent" | "child";
  name: string;
  state: any;
  skin: string;
  lang: string;
  build: string;
  test: boolean;
  plan: string | null;
  plan_done: boolean;
  plans: string[];
  wish: Order | null; // взятый заказ жителя
}

// Отмечает ребёнок; родитель — только когда включил себе копию напоминаний (/test).
const plays = (u: User) => u.role === "child" || u.test;

interface Task {
  id: number;
  title: string;
  minutes: number;
  minutes2: number | null;
  days: number[]; // дни недели; пусто, если задание на даты
  dates: string[];
  points: number;
  sets: number | null;
  reps: number | null;
  unit: string;
  exercise: string | null;
  video: string | null;
  kind: string;
  common: number | null; // номер общего задания: копии есть у всех детей семьи
  active: boolean;
  changed: number; // epoch, секунды
}

// Профиль ребёнка, которым управляет родитель.
const OWNER = 1;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Обрезаем по целым символам: половинку смайла Telegram не принимает.
const cut = (s: string, n: number) => Array.from(s.replaceAll("\0", "")).slice(0, n).join("");
// Имя одной строкой: перенос или знак смены направления подделал бы соседние строки сообщения.
const person = (v: unknown) => cut(String(v ?? "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[\s\p{Cc}]+/gu, " ").trim(), 40);
// Номер из запроса или кнопки; 0 — такого точно нет.
const idOf = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) < 2 ** 31 ? Number(v) : 0);
const pgArray = (a: number[]) => `{${a.join(",")}}`;

const TASK_COLS =
  "id, title, minutes, minutes2, days, dates::text[] as dates, points, sets, reps, unit, exercise, video, kind, common, active, extract(epoch from changed_at)::float8 as changed";
// Само задание и его копии у братьев и сестёр; $1 — номер задания.
const COPIES = "(select b.id from bot.tasks a join bot.tasks b on b.id = a.id or b.common = a.common where a.id = $1)";

// Назначено ли задание на этот день.
const isOn = (t: { days: number[]; dates: string[] }, date: string) => t.days.includes(dowOf(date)) || t.dates.includes(date);
// Все даты задания раньше указанной.
const ended = (before: string) => `(dates <> '{}' and not exists (select 1 from unnest(dates) d where d >= ${before}))`;
const when = (t: { days: number[]; dates: string[] }, lang = "ru") => (t.dates.length ? fmtDates(t.dates, lang) : fmtDays(t.days));

// Название вместе с подходами: «Приседания — 2 × 10».
const named = (t: { title: string; sets?: number | null; reps?: number | null; unit?: string }, lang: string) =>
  esc(t.title) + (t.sets && t.reps ? ` — ${loadText(lang, t.sets, t.reps, t.unit)}` : "");

async function getSettings(q: Q, kid = OWNER): Promise<Settings> {
  const [s] = await q(
    `select k.id as kid, k.started::text as started, k.wipes, k.weekly_goal, k.reward, k.bonus_reward, s.timezone, s.app_url, s.repeat_min, s.grace_min, s.snooze_min,
            s.parent_code, s.child_code, s.bot_username, case when k.id = ${OWNER} then s.child_name end as child_name from bot.settings s, bot.kids k where s.id = 1 and k.id = $1`,
    [kid],
  );
  return s;
}

async function getUser(q: Q, id: string): Promise<User | null> {
  const [u] = await q(
    `select u.tg_id::text as id, u.role, u.name, u.state, u.skin, u.lang, u.build, u.test, u.plan, u.plan_done, u.plans, u.wish,
            u.kid_id as kid, coalesce(k.invited_by, k.id) as team, coalesce(k.sibling_of, k.id) as family,
            k.invited_by is not null and k.sibling_of is null as friend, not k.approved as waiting,
            k.invited_by is not null and k.sibling_of is null and not exists (select 1 from bot.users p where p.kid_id = k.id and p.role = 'parent') as alone
       from bot.users u join bot.kids k on k.id = u.kid_id where u.tg_id = $1::bigint`,
    [id],
  );
  if (!u) return null;
  // Старые записи могли сохраниться строкой внутри jsonb.
  if (typeof u.state === "string") {
    try {
      u.state = JSON.parse(u.state);
    } catch {
      u.state = null;
    }
  }
  if (typeof u.wish === "string") u.wish = JSON.parse(u.wish);
  return u;
}

// О ребёнке сообщаем только его родителям; у друга их может не быть.
// Родитель общий для всех детей семьи: kid_id у него — тот ребёнок, которого он сейчас смотрит.
const FAMILY = "(select b.id from bot.kids a join bot.kids b on coalesce(b.sibling_of, b.id) = coalesce(a.sibling_of, a.id) where a.id = $1)";

async function byRole(q: Q, kid: number, role: "parent" | "child"): Promise<{ id: string; lang: string }[]> {
  if (role === "parent") return await parentsOf(q, kid);
  return await q("select tg_id::text as id, lang from bot.users where kid_id = $1 and role = $2 order by created_at", [kid, role]);
}

async function familyKids(q: Q, kid: number): Promise<{ id: number; name: string }[]> {
  return await q(
    `select k.id, coalesce((select u.name from bot.users u where u.kid_id = k.id and u.role = 'child' order by u.created_at limit 1),
              case when k.id = ${OWNER} then (select child_name from bot.settings where id = 1) end, '') as name
       from bot.kids k where k.id in ${FAMILY} order by k.id`,
    [kid],
  );
}

// « (Саша)» для сообщений родителям, когда детей несколько.
async function whose(q: Q, kid: number): Promise<string> {
  const all = await familyKids(q, kid);
  const name = all.find((k) => k.id === kid)?.name;
  return all.length > 1 && name ? ` (${esc(name)})` : "";
}

// Кому идут напоминания: ребёнку и родителям в режиме проверки.
async function players(q: Q, kid: number): Promise<{ id: string; lang: string }[]> {
  return await q("select tg_id::text as id, lang from bot.users where kid_id = $1 and (role = 'child' or test) order by created_at", [kid]);
}

async function setState(q: Q, id: string, state: unknown) {
  // ::text обязателен: иначе драйвер базы сам кодирует параметр jsonb второй раз и шаг диалога теряется.
  await q("update bot.users set state = $2::text::jsonb where tg_id = $1::bigint", [
    id,
    state === null ? null : JSON.stringify(state),
  ]);
}

async function getTask(q: Q, kid: number, id: number): Promise<Task | null> {
  const [t] = await q(`select ${TASK_COLS} from bot.tasks where id = $1 and kid_id = $2 and not deleted`, [id, kid]);
  return t ?? null;
}

// ---------- Прогресс ----------

export interface WeekStats {
  total: number;
  goal: number;
  done: number;
  missed: number;
}

// Старт среди недели: до ближайшего понедельника ничего не отнимаем, а норму считаем по оставшимся дням.
const firstWeek = (s: Settings, date: string) => !!s.started && dowOf(s.started) > 1 && weekStart(s.started) === weekStart(date);
const goalOf = (s: Settings, date: string) =>
  firstWeek(s, date) ? Math.min(s.weekly_goal, Math.max(1, Math.round((s.weekly_goal * (8 - dowOf(s.started!))) / 35) * 5)) : s.weekly_goal;
// Пропуск, который считается. Своё задание ничего не стоит: иначе заводить их невыгодно.
const MISSED = `count(*) filter (where e.status = 'missed' and t.kind <> 'own'
  and (k.started is null or e.date >= k.started + (8 - extract(isodow from k.started)::int) % 7))::int as missed`;

export async function weekStats(q: Q, s: Settings, date: string): Promise<WeekStats> {
  const ws = weekStart(date);
  const we = addDays(ws, 6);
  const [e] = await q(
    `select coalesce(sum(e.points), 0)::int as pts,
            count(*) filter (where e.status = 'done')::int as done, ${MISSED}
       from bot.entries e join bot.tasks t on t.id = e.task_id join bot.kids k on k.id = t.kid_id
      where t.kid_id = $3 and e.date between $1::date and $2::date`,
    [ws, we, s.kid],
  );
  const [a] = await q(
    "select coalesce(sum(points), 0)::int as pts from bot.adjustments where kid_id = $3 and date between $1::date and $2::date",
    [ws, we, s.kid],
  );
  return { total: Math.max(0, e.pts + a.pts), goal: goalOf(s, date), done: e.done, missed: e.missed };
}

// Серия: сколько дней подряд без пропусков. День без заданий серию не рвёт, один пропуск в неделю закрывает щит.
export async function streakInfo(q: Q, kid: number, today: string) {
  const rows = await q(
    `select e.date::text as date, bool_or(e.status = 'done') as done, ${MISSED}
       from bot.entries e join bot.tasks t on t.id = e.task_id join bot.kids k on k.id = t.kid_id
      where t.kid_id = $2 and e.date <= $1::date group by e.date order by e.date`,
    [today, kid],
  );
  const r = streaks(rows.map((d) => ({ week: weekStart(d.date), done: d.done, missed: d.missed })));
  return { ...r, spared: r.spared.includes(weekStart(today)) };
}

// Сколько звёзд ещё можно получить сегодня в каждой категории.
async function starsLeft(q: Q, kid: number, date: string): Promise<Record<Group, number>> {
  const rows = await q(
    "select t.kind, sum(e.points)::int as pts from bot.entries e join bot.tasks t on t.id = e.task_id where t.kid_id = $2 and e.date = $1::date group by t.kind",
    [date, kid],
  );
  const left = { ...CAP };
  for (const r of rows) left[groupOf(r.kind)] -= r.pts;
  for (const g of Object.keys(left) as Group[]) left[g] = Math.max(0, left[g]);
  return left;
}
const gain = (t: { kind: string; points: number }, left: Record<Group, number>, late = false) => Math.min(late ? latePrice(t.points) : t.points, left[groupOf(t.kind)]);

// Прошло время ожидания. Если задание появилось сегодня уже после своего часа, это не опоздание.
function isLate(s: Settings, now: Date, minutes: number, changed: number): boolean {
  const ln = localNow(now, s.timezone), ch = localNow(new Date(changed * 1000), s.timezone);
  return !firstWeek(s, ln.date) && ln.minutes - minutes >= s.grace_min && !(ch.date === ln.date && ch.minutes > minutes);
}

// Опыт за всё время: он не сгорает и определяет уровень.
export async function totalXp(q: Q, kid: number): Promise<number> {
  const [r] = await q(
    `select (select coalesce(sum(e.points), 0) from bot.entries e join bot.tasks t on t.id = e.task_id where t.kid_id = $1)::int
          + (select coalesce(sum(points), 0) from bot.adjustments where kid_id = $1)::int as xp`,
    [kid],
  );
  return Math.max(0, r.xp);
}

function bar(total: number, goal: number): string {
  const filled = goal > 0 ? Math.min(10, Math.floor((total / goal) * 10)) : 10;
  return "▓".repeat(filled) + "░".repeat(10 - filled);
}

async function progressText(q: Q, s: Settings, today: string, lang: string): Promise<string> {
  const t = T(lang);
  const w = await weekStats(q, s, today);
  const { cur: st } = await streakInfo(q, s.kid, today);
  const lv = levelOf(await totalXp(q, s.kid));
  const lines = [
    t.level(lv.level, lv.cur, lv.need),
    t.streak(st),
    t.week(w.total, w.goal),
    bar(w.total, w.goal),
  ];
  if (w.total >= w.goal) lines.push(w.missed === 0 ? t.goldOpen : t.weekOpen);
  else if (s.reward) lines.push(t.inChest(esc(s.reward)));
  return lines.join("\n");
}

// ---------- Стройка ----------

// Объёмное поле 8×8 и 6 этажей; клетка = y * size² + z * size + x.
// Блоки зарабатываются опытом, материалы открываются с уровнями.
export const GRID = { size: 8, height: 6 };
export const UNLOCK = [1, 1, 2, 3, 5, 7, 9, 11]; // уровень, с которого доступен материал
const CELLS = GRID.size * GRID.size * GRID.height;
const EMPTY_GRID = ".".repeat(CELLS);
const gridOf = (build: string) => (build.length === CELLS ? build : EMPTY_GRID);
const usedIn = (grid: string) => grid.replace(/\./g, "").length;
// Блок за каждые 5 звёзд. Когда материалы и чертежи кончились, уровень дарит блоки.
const LAST_GIFT = 14;
const LEVEL_BLOCKS = 20;
export const START_BLOCKS = 15; // хватает на колодец: первое здание — в первый же день
export const blocksFor = (xp: number) => Math.floor(xp / 5) + LEVEL_BLOCKS * Math.max(0, levelOf(xp).level - LAST_GIFT);
const CITY_MIN = 15; // меньше — не постройка
const DECOR = "abcdefgh"; // особые блоки: по одному за чертёж, в том же порядке

// budget — сколько блоков можно поставить на участок.
function validGrid(grid: string, old: string, xp: number, budget: number, plans: string[]): boolean {
  if (grid.length !== CELLS || !/^[.0-7a-h]+$/.test(grid)) return false;
  const level = levelOf(xp).level;
  for (const c of new Set(grid)) {
    if (c === "." || old.includes(c)) continue;
    const decor = DECOR.indexOf(c);
    if (decor >= 0 ? !plans.includes(PLANS[decor].key) : UNLOCK[Number(c)] > level) return false;
  }
  // Убирать блоки можно всегда, даже если родитель снял баллы.
  return usedIn(grid) <= budget || usedIn(grid) <= usedIn(old);
}

interface House {
  id: number;
  grid: string;
  plan: string | null;
  lot: number;
  who: string | null; // кто въехал по заказу
  gift: number; // сколько блоков подарил
}
async function cityOf(q: Q, id: string): Promise<House[]> {
  return await q("select id, grid, plan, lot, who, gift from bot.city where tg_id = $1::bigint order by id", [id]);
}
const usedInCity = (city: { grid: string }[]) => city.reduce((n, c) => n + usedIn(c.grid), 0);

// Чертёж собран, когда постройка дошла до его верхнего этажа. Все клетки закрывать не нужно:
// здание у каждого своё, его вид зависит от того, какие блоки стоят. Доля — чтобы одного столбика не хватало.
export const PLAN_ENOUGH = 0.4;
export const planReady = (cells: number[], grid: string) => {
  const got = cells.filter((i) => grid[i] !== "." && grid[i] !== undefined), top = Math.max(...cells) >> 6;
  return got.length >= cells.length * PLAN_ENOUGH && got.some((i) => i >> 6 === top);
};

// Сломал лишнее — снова не собран.
async function markPlan(q: Q, user: User) {
  const plan = PLANS.find((p) => p.key === user.plan);
  const done = !!plan && planReady(plan.cells, user.build);
  if (done !== user.plan_done) await q("update bot.users set plan_done = $2 where tg_id = $1::bigint", [user.id, done]);
  user.plan_done = done;
}

// Особый блок и сообщение родителям — один раз за каждый чертёж. Возвращает ключ, если чертёж сдан впервые.
async function finishPlan(q: Q, tg: Tg, s: Settings, user: User, key: string): Promise<string | undefined> {
  const upd = await q("update bot.users set plans = array_append(plans, $2) where tg_id = $1::bigint and not $2 = any(plans) returning tg_id", [user.id, key]);
  if (!upd.length) return undefined;
  user.plans = [...user.plans, key];
  for (const p of await byRole(q, s.kid, "parent")) await tg.send(p.id, `${esc(user.name)}: ${T(p.lang).planBuilt(T(p.lang).plans[key])}`, { silent: true });
  return key;
}

// Блоки для участка: подарок на старте, заработанные, за сундуки команды и от жителей, минус те, что уже стоят в Городе.
const budgetOf = async (q: Q, kid: number, xp: number, city: House[]) => Math.max(0, START_BLOCKS + blocksFor(xp) + (await teamBlocks(q, kid)) + city.reduce((n, c) => n + c.gift, 0) - usedInCity(city));

// Что предлагают жители. Первый дом ребёнок строит без заказа.
function offersFor(kid: User, city: House[], xp: number): Order[] {
  if (!city.length) return [];
  const level = levelOf(xp).level;
  return offers(kid.kid, city.filter((c) => c.who).map((c) => c.who!), UNLOCK.flatMap((lv, m) => (lv <= level ? [String(m)] : [])), PLANS.flatMap((p, i) => (kid.plans.includes(p.key) ? [DECOR[i]] : [])));
}

// Что ждёт в игре: одна строка после отметки. null — звать не к чему.
async function nextStep(q: Q, user: User): Promise<string | null> {
  const t = T(user.lang), grid = gridOf(user.build), city = await cityOf(q, user.id), xp = await totalXp(q, user.kid);
  const spare = (await budgetOf(q, user.kid, xp, city)) - usedIn(grid), o = user.wish;
  if (!o) return city.length ? t.nextOffers(offersFor(user, city, xp).map((x) => t.who[x.who][0]).join(", ")) : spare > 0 ? t.nextFirst(spare) : null;
  const [name, dat] = t.who[o.who];
  if (orderReady(o, grid)) return t.nextReady(name, dat);
  const need = o.needs.find((n) => n.t === "blocks")!, lack = need.n - have(need, grid) - spare;
  return lack > 0 ? t.nextLack(name, dat, lack) : t.nextEnough(name, dat);
}

// ---------- Трофеи и бонус дня ----------

const PERFECT_NOTE = "perfect_day";
const PERFECT_BONUS = 5;
export const BADGES = ["first", "ten", "fifty", "streak3", "streak7", "lvl3", "lvl5", "chest", "perfect", "builder", "plan", "city"];

// Трофеи нигде не хранятся: они вычисляются из истории, поэтому их нельзя потерять.
export async function badges(q: Q, s: Settings, date: string, kid: User | null): Promise<string[]> {
  const [c] = await q(
    `select (select count(*) from bot.entries e join bot.tasks t on t.id = e.task_id where t.kid_id = $2 and e.status = 'done')::int as done,
            (select count(*) from bot.weeks where kid_id = $2 and reached)::int as weeks,
            (select count(*) from bot.adjustments where kid_id = $2 and note = $1)::int as perfect`,
    [PERFECT_NOTE, s.kid],
  );
  const { best } = await streakInfo(q, s.kid, date);
  const city = kid ? await cityOf(q, kid.id) : [];
  const level = levelOf(await totalXp(q, s.kid)).level;
  const w = await weekStats(q, s, date);
  const got: Record<string, boolean> = {
    first: c.done >= 1,
    ten: c.done >= 10,
    fifty: c.done >= 50,
    streak3: best >= 3,
    streak7: best >= 7,
    lvl3: level >= 3,
    lvl5: level >= 5,
    chest: c.weeks > 0 || w.total >= w.goal,
    perfect: c.perfect > 0,
    builder: usedIn(gridOf(kid?.build ?? "")) + usedInCity(city) >= 30,
    plan: !!kid?.plans.length,
    city: city.length >= 3,
  };
  return BADGES.filter((b) => got[b]);
}

// Вся база дня сделана (в ней хотя бы два задания) — один раз начисляем бонус.
async function perfectDay(q: Q, kid: number, date: string): Promise<boolean> {
  const rows = (await todayRows(q, kid, date, dowOf(date))).filter((r) => groupOf(r.kind) === "base");
  if (rows.length < 2 || rows.some((r) => r.status !== "done")) return false;
  const [had] = await q("select 1 as x from bot.adjustments where kid_id = $3 and date = $1::date and note = $2", [date, PERFECT_NOTE, kid]);
  if (had) return false;
  await q("insert into bot.adjustments (date, points, note, kid_id) values ($1::date, $2, $3, $4)", [date, PERFECT_BONUS, PERFECT_NOTE, kid]);
  return true;
}

// ---------- Задания на сегодня ----------

// Отметить можно не раньше чем за час до времени задания, иначе вечерние закрывают с утра.
const OPEN_BEFORE = 60;
const opensAt = (minutes: number) => Math.max(0, minutes - OPEN_BEFORE);
const slotTime = (t: Task, slot: number) => (slot === 1 && t.minutes2 !== null ? t.minutes2 : t.minutes);

async function todayRows(q: Q, kid: number, date: string, dow: number) {
  return await q(
    `select t.id, t.slot, t.title, t.minutes, t.points, t.sets, t.reps, t.unit, t.exercise, t.video, t.kind, extract(epoch from t.changed_at)::float8 as changed, coalesce(e.status, 'none') as status, coalesce(e.points, 0) as got, extract(epoch from e.done_at)::float8 as done_at
       from bot.slots t
       left join bot.entries e on e.task_id = t.id and e.slot = t.slot and e.date = $1::date
      where t.kid_id = $3 and not t.deleted and ((t.active and ($2 = any(t.days) or $1::date = any(t.dates))) or e.id is not null)
      order by t.minutes, t.id`,
    [date, dow, kid],
  );
}

const TODAY_ROWS = 40;

async function sendToday(q: Q, tg: Tg, user: User, s: Settings, now: Date, whom: string) {
  const ln = localNow(now, s.timezone);
  const rows = await todayRows(q, s.kid, ln.date, ln.dow);
  if (!rows.length) {
    await tg.send(user.id, T(user.lang).noTasksToday + whom);
    return;
  }
  const left = await starsLeft(q, s.kid, ln.date);
  const icon: Record<string, string> = { done: "✅", missed: "❌", pending: "⏳", none: "▫️" };
  // Длиннее 4096 символов Telegram не принимает.
  const text = rows
    .slice(0, TODAY_ROWS)
    .map((r) => `${icon[r.status]} ${fmtTime(r.minutes)} — ${named(r, user.lang)} (+${r.status === "done" ? r.got : gain(r, left, isLate(s, now, r.minutes, r.changed))} ⭐)`)
    .concat(rows.length > TODAY_ROWS ? [`… +${rows.length - TODAY_ROWS}`] : [])
    .join("\n");
  const buttons =
    plays(user)
      ? rows
          .slice(0, TODAY_ROWS)
          .filter((r) => (r.status === "none" || r.status === "pending") && ln.minutes >= opensAt(r.minutes))
          .map((r) => [{ text: `✅ ${fmtTime(r.minutes)} ${r.title}`, data: `do:${r.id}:${ln.date}:${r.slot}` }])
      : [];
  await tg.send(user.id, `<b>${T(user.lang).today}</b>${whom}\n${text}`, buttons.length ? { buttons } : {});
}

// ---------- Экран заданий для родителя ----------

async function sendTaskList(q: Q, tg: Tg, kid: number, chat: string, whom: string, date: string) {
  const tasks: Task[] = await q(`select ${TASK_COLS} from bot.tasks where kid_id = $1 and not deleted and not ${ended("$2::date")} order by minutes, id`, [kid, date]);
  const buttons: Btn[][] = tasks.map((t) => [
    { text: `${t.active ? "" : "⏸ "}${times(t)} ${t.title}`, data: `t:${t.id}` },
  ]);
  buttons.push([{ text: "➕ Добавить задание", data: "add" }]);
  await tg.send(
    chat,
    tasks.length ? `<b>Задания</b>${whom}\nНажмите на задание, чтобы изменить. Утро и вечер, даты в календаре, подходы и повторения — в приложении, кнопка «Игра».` : `Заданий пока нет${whom}. Нажмите «Добавить задание» — бот спросит название, время, сложность и дни.`,
    { buttons },
  );
}

const times = (t: Task) => fmtTime(t.minutes) + (t.minutes2 === null ? "" : ` и ${fmtTime(t.minutes2)}`);

function taskCard(t: Task): { text: string; buttons: Btn[][] } {
  return {
    text:
      `<b>${named(t, "ru")}</b>\n⏰ ${times(t)} · 📅 ${when(t)} · ⭐ ${t.points}` +
      (groupOf(t.kind) === "base" ? " · база" : t.kind === "own" ? " · своё" : "") +
      (t.common === null ? "" : " · для всех детей") +
      (t.active ? "" : "\n⏸ Выключено"),
    buttons: [
      [
        { text: "✏️ Название", data: `te:${t.id}:title` },
        { text: "⏰ Время", data: `te:${t.id}:time` },
      ],
      [
        { text: "⭐ Баллы", data: `te:${t.id}:points` },
        { text: "📅 Дни", data: `te:${t.id}:days` },
      ],
      [
        { text: t.active ? "⏸ Выключить" : "▶️ Включить", data: `tt:${t.id}` },
        { text: "🗑 Удалить", data: `td:${t.id}` },
      ],
    ],
  };
}

const DAY_BUTTONS: Btn[][] = [
  [
    { text: "Каждый день", data: "ad:all" },
    { text: "Пн–Пт", data: "ad:wd" },
  ],
  [
    { text: "Сб–Вс", data: "ad:we" },
    { text: "Свои дни…", data: "ad:custom" },
  ],
];

const PROMPTS: Record<string, string> = {
  title: "Название задания?\nНапример: Эспандер 20 раз",
  time: "Во сколько напоминать?\nНапишите часы и минуты, например: 18:30",
  points: `Сколько баллов давать за выполнение?\nОбычно: 5 — лёгкое, 10 — среднее, 15 — трудное.\nНапишите число от 1 до ${MAX_PRICE}.`,
  days: "В какие дни?\nНапишите через пробел: пн вт ср чт пт сб вс\nПримеры: пн ср пт · пн-пт · через день · все",
};

// При добавлении показываем номер шага; при правке одного поля — нет.
const STEPS: Record<string, string> = { title: "Шаг 1 из 4", time: "Шаг 2 из 4", points: "Шаг 3 из 4", pick_days: "Шаг 4 из 4" };
const stepPrompt = (step: string) => `<b>${STEPS[step]}</b>\n${PROMPTS[step]}\n\n/cancel — отменить`;

function parseField(field: string, text: string): { value?: unknown; error?: string } {
  if (field === "title") {
    const v = text.trim();
    return v && v.length <= 60 ? { value: v } : { error: "Название — от 1 до 60 символов. Напишите короче." };
  }
  if (field === "time") {
    const v = parseTime(text);
    return v === null ? { error: "Не понял время. Напишите часы и минуты, например: 18:30" } : { value: v };
  }
  if (field === "points") {
    const v = Number(text.trim());
    return Number.isInteger(v) && v >= 1 && v <= MAX_PRICE ? { value: v } : { error: `Напишите число от 1 до ${MAX_PRICE}, например: 10` };
  }
  const v = parseDays(text);
  return v ? { value: v } : { error: "Не понял дни. Напишите через пробел: пн вт ср чт пт сб вс\nПримеры: пн ср пт · пн-пт · через день · все" };
}

const TASKS_MAX = 50; // у одного ребёнка

async function createTask(q: Q, tg: Tg, user: User, draft: any, days: number[], now: Date) {
  const [{ n }] = await q("select count(*)::int as n from bot.tasks where kid_id = $1 and not deleted", [user.kid]);
  if (n >= TASKS_MAX) {
    await setState(q, user.id, null);
    return void (await tg.send(user.id, T(user.lang).tooMany(TASKS_MAX)));
  }
  const [t] = await q(
    `insert into bot.tasks (title, minutes, points, days, changed_at, kid_id)
     values ($1, $2, $3, $4::int[], $5::timestamptz, $6) returning ${TASK_COLS}`,
    [draft.title, draft.minutes, draft.points, pgArray(days), now.toISOString(), user.kid],
  );
  await setState(q, user.id, null);
  const whom = await whose(q, user.kid);
  await tellOthers(q, tg, user, (x) => x.taskBy(esc(user.name), esc(t.title), fmtTime(t.minutes)) + whom);
  const card = taskCard(t);
  const s = await getSettings(q, user.kid);
  const ln = localNow(now, s.timezone);
  const today = days.includes(ln.dow) && ln.minutes <= t.minutes;
  const when = today
    ? `Первое напоминание — сегодня в ${fmtTime(t.minutes)}.`
    : days.includes(ln.dow)
      ? "Сегодня это время уже прошло — первое напоминание придёт в следующий назначенный день."
      : "Первое напоминание придёт в ближайший назначенный день.";
  await tg.send(user.id, `Готово ✅${whom}\n\n${card.text}\n\n${when}\nВсе задания: /tasks`, { buttons: card.buttons });
}

// Шаг диалога: родитель отвечает текстом на вопрос бота.
async function handleState(q: Q, tg: Tg, user: User, text: string, now: Date) {
  const st = user.state;
  if (st.step === "edit") {
    // Задание удалили или родитель переключился на другого ребёнка.
    if (!(await getTask(q, user.kid, st.id))) {
      await setState(q, user.id, null);
      return void (await tg.send(user.id, "Этого задания здесь нет: его удалили или выбран другой ребёнок. Откройте /tasks."));
    }
    const p = parseField(st.field, text);
    if (p.error) return void (await tg.send(user.id, p.error));
    if (st.field === "points") {
      const max = maxPrice((await getTask(q, user.kid, st.id))?.kind ?? "parent");
      if (Number(p.value) > max) return void (await tg.send(user.id, `За своё задание ребёнка — не больше ${max} баллов.`));
    }
    const col = ({ title: "title", time: "minutes", points: "points", days: "days" } as Record<string, string>)[
      st.field
    ];
    const value = st.field === "days" ? pgArray(p.value as number[]) : p.value;
    const cast = st.field === "days" ? "::int[]" : "";
    const touch = st.field === "time" || st.field === "days" ? ", changed_at = $3::timestamptz" : "";
    const params = touch ? [st.id, value, now.toISOString()] : [st.id, value];
    // Время, введённое в чате, — единственное: второе задаётся в приложении. Дни недели заменяют даты.
    const single = st.field === "time" ? ", minutes2 = null" : st.field === "days" ? ", dates = '{}'" : "";
    await q(`update bot.tasks set ${col} = $2${cast}${touch}${single} where id in ${COPIES}`, params);
    await setState(q, user.id, null);
    const t = await getTask(q, user.kid, st.id);
    if (t) {
      const card = taskCard(t);
      await tg.send(user.id, card.text, { buttons: card.buttons });
    }
    return;
  }
  // Добавление: title → time → points → дни кнопками (или текстом).
  const field = st.step as string;
  const p = parseField(field, text);
  if (p.error) return void (await tg.send(user.id, p.error));
  const draft = { ...st.draft };
  if (field === "title") draft.title = p.value;
  if (field === "time") draft.minutes = p.value;
  if (field === "points") draft.points = p.value;
  if (field === "days") return void (await createTask(q, tg, user, draft, p.value as number[], now));
  const next = field === "title" ? "time" : field === "time" ? "points" : "pick_days";
  await setState(q, user.id, { step: next, draft });
  if (next === "pick_days") await tg.send(user.id, `<b>${STEPS.pick_days}</b>\nВ какие дни? Выберите кнопкой.`, { buttons: DAY_BUTTONS });
  else await tg.send(user.id, stepPrompt(next));
}

// ---------- Справка ----------

const HELP_PARENT = [
  "<b>Команды родителя</b>",
  "/tasks — задания: добавить, изменить, выключить",
  "/today — что сегодня",
  "/week — прогресс недели",
  "/goal 100 — недельная норма баллов",
  "/reward текст — награда в сундуке недели",
  "/bonus текст — добавка за неделю без пропусков",
  "/adjust -5 причина — поправить баллы вручную",
  "/tz America/New_York — часовой пояс",
  "/invite — код, чтобы подключить ребёнка",
  "/name Имя — как бот называет ребёнка",
  "/lang — язык сообщений: русский / English",
  "/test — присылать напоминания ребёнка и мне",
  "/reset — обнулить прогресс и стройку",
  "/settings — текущие настройки",
  "/cancel — отменить ввод",
].join("\n");

const helpParent = (u: { lang: string; friend: boolean }) =>
  u.lang !== "ru" ? T(u.lang).helpParent : u.friend ? HELP_PARENT.split("\n").filter((l) => !/^\/(invite|tz)\b/.test(l)).join("\n") : HELP_PARENT;

// ---------- Входящие сообщения ----------

export async function handleUpdate(q: Q, tg: Tg, update: any, now: Date): Promise<void> {
  if (update.callback_query) return await handleCallback(q, tg, update.callback_query, now);
  const msg = update.message;
  if (!msg || msg.chat?.type !== "private") return;
  const id = String(msg.from.id);
  if (!msg.text) {
    // Вместо имени прислали стикер или фото — спрашиваем ещё раз. На остальное не отвечаем.
    const u = await getUser(q, id);
    if (u?.role === "child" && u.state?.step === "name") await tg.send(id, T(u.lang).askName);
    return;
  }
  const text: string = msg.text.trim();
  let user = await getUser(q, id);
  const s = await getSettings(q, user?.kid);

  if (!user) {
    // Регистрация только по коду. Без него отвечаем одно: нужна ссылка.
    const badLink = () => tg.send(id, T(/^ru/i.test(msg.from.language_code ?? "") ? "ru" : "en").badLink);
    const code = /^\/start\s+(\S+)$/.exec(text)?.[1];
    if (!code) return void (/^\/start$/.test(text) && (await badLink()));
    const first = code === s.parent_code;
    if (!first) return void ((await joinParent(q, tg, msg.from, code, now)) || (await joinChild(q, tg, msg.from, code, now)) || (await joinByInvite(q, tg, s, msg.from, code, now)) || (await badLink()));
    await q("insert into bot.users (tg_id, role, name, lang) values ($1::bigint, 'parent', $2, 'ru')", [id, person(msg.from.first_name)]);
    await q("update bot.settings set parent_code = null where id = 1");
    return void (await tg.send(id, `Вы подключены как родитель ✅\n\n${HELP_PARENT}\n\nНачните с /tasks, затем /invite.`));
  }

  if (user.waiting) return await waitingMessage(q, tg, user, msg.from, text);
  // Пока ребёнок не назвал себя, «Старт» спрашивает имя ещё раз.
  if (user.role === "child" && user.state?.step === "name" && text.startsWith("/start")) return void (await tg.send(id, T(user.lang).askName));
  if (/^\/start\s+\S/.test(text)) return void (await tg.send(id, T(user.lang).linkNotForYou));

  const [cmd, ...rest] = text.split(/\s+/);
  const arg = text.slice(cmd.length).trim();
  const command = cmd.startsWith("/") ? cmd.slice(1).split("@")[0].toLowerCase() : null;

  if (!command) {
    if (user.role === "parent" && user.state) return await handleState(q, tg, user, text, now);
    if (user.role === "child" && user.state?.step === "name") {
      const name = person(text);
      if (!name) return void (await tg.send(id, T(user.lang).askName));
      await q("update bot.users set name = $2 where tg_id = $1::bigint", [id, name]);
      if (s.kid === OWNER) await q("update bot.settings set child_name = $1 where id = 1", [name]);
      await setState(q, id, null);
      await tg.send(id, `${T(user.lang).hello(esc(name))}\n${T(user.lang).helpChild}`);
      for (const p of await byRole(q, s.kid, "parent")) await tg.send(p.id, T(p.lang).kidNamed(esc(name)));
      return;
    }
    return void (await tg.send(id, user.role === "parent" ? helpParent(user) : T(user.lang).helpChild));
  }
  if (user.state) {
    await setState(q, id, null);
    user = { ...user, state: null };
    if (command === "cancel") return void (await tg.send(id, "Отменено."));
  }

  const ln = localNow(now, s.timezone);
  // Команды родителя действуют на ребёнка, выбранного в приложении.
  const whom = user.role === "parent" ? await whose(q, s.kid) : "";
  if (command === "today") return await sendToday(q, tg, user, s, now, whom);
  if (command === "week") return void (await tg.send(id, (whom && `<b>${whom.slice(2, -1)}</b>\n`) + await progressText(q, s, ln.date, user.lang)));
  if (command === "lang") {
    const lang = arg === "ru" || arg === "en" ? arg : user.lang === "en" ? "ru" : "en";
    await q("update bot.users set lang = $2 where tg_id = $1::bigint", [id, lang]);
    return void (await tg.send(id, T(lang).langSet));
  }
  if (user.role === "child" || command === "help" || command === "start" || command === "cancel") {
    return void (await tg.send(id, user.role === "parent" ? helpParent(user) : T(user.lang).helpChild));
  }

  // Дальше — только команды родителя. Меню в чате есть только на русском; остальным всё доступно в приложении.
  // Код ребёнка и часовой пояс — одни на бота, ими распоряжается семья, которая его завела.
  if (user.lang !== "ru" || (user.friend && (command === "invite" || command === "tz"))) return void (await tg.send(id, helpParent(user)));
  switch (command) {
    case "tasks":
      return await sendTaskList(q, tg, user.kid, id, whom, ln.date);
    case "add":
      await setState(q, id, { step: "title", draft: {} });
      return void (await tg.send(id, stepPrompt("title")));
    case "goal": {
      const n = Number(rest[0]);
      if (!Number.isInteger(n) || n < 1 || n > 100000) return void (await tg.send(id, "Пример: /goal 100"));
      await q("update bot.kids set weekly_goal = $1 where id = $2", [n, s.kid]);
      return void (await tg.send(id, `Недельная норма${whom}: ${n} ⭐`));
    }
    case "reward":
      if (!arg) return void (await tg.send(id, "Пример: /reward Поход в кино"));
      await q("update bot.kids set reward = $1 where id = $2", [cut(arg, 200), s.kid]);
      return void (await tg.send(id, `Награда за норму${whom}: ${esc(cut(arg, 200))}`));
    case "bonus":
      if (!arg) return void (await tg.send(id, "Пример: /bonus Плюс час игры"));
      await q("update bot.kids set bonus_reward = $1 where id = $2", [cut(arg, 200), s.kid]);
      return void (await tg.send(id, `Добавка за неделю без пропусков${whom}: ${esc(cut(arg, 200))}`));
    case "tz":
      if (!arg || !isValidTimeZone(arg)) return void (await tg.send(id, "Пример: /tz America/New_York"));
      await q("update bot.settings set timezone = $1 where id = 1", [arg]);
      return void (await tg.send(id, `Часовой пояс: ${esc(arg)}`));
    case "adjust": {
      const n = Number(rest[0]);
      if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 10000) {
        return void (await tg.send(id, "Пример: /adjust -5 отметил, но не сделал"));
      }
      const note = cut(rest.slice(1).join(" "), 200);
      const sign = await adjust(q, tg, s, user, ln.date, n, note);
      if (sign === null) return void (await tg.send(id, T(user.lang).nothingToTake));
      return void (await tg.send(id, `Баллы изменены${whom}: ${sign} ⭐\n\n${await progressText(q, s, ln.date, user.lang)}`));
    }
    case "invite": {
      const { code, link } = await makeInvite(q, s);
      const how = link
        ? `Откройте на телефоне ребёнка ссылку:\n${link}`
        : `Пусть ребёнок отправит боту:\n<code>/start ${code}</code>`;
      return void (await tg.send(id, `${how}\n\nКод одноразовый.${whom}`));
    }
    case "name": {
      if (!arg) return void (await tg.send(id, "Пример: /name Саша"));
      if (s.kid === OWNER) await q("update bot.settings set child_name = $1 where id = 1", [person(arg)]);
      await q("update bot.users set name = $1 where kid_id = $2 and role = 'child'", [person(arg), s.kid]);
      return void (await tg.send(id, `Имя ребёнка: ${esc(person(arg))}`));
    }
    case "test": {
      const on = arg === "on" ? true : arg === "off" ? false : !user.test;
      await q("update bot.users set test = $2 where tg_id = $1::bigint", [id, on]);
      const [left] = await q(
        `select (select count(*) from bot.entries e join bot.tasks t on t.id = e.task_id where t.kid_id = $1)::int
              + (select count(*) from bot.adjustments where kid_id = $1)::int
              + (select count(*) from bot.users where kid_id = $1 and translate(build, '.', '') <> '')::int as n`,
        [s.kid],
      );
      return void (await tg.send(
        id,
        on
          ? "Напоминания ребёнка теперь приходят и вам ✅\nКнопка «Сделал» под ними начисляет настоящие баллы. Перед подключением ребёнка сотрите их: /reset.\nПосмотреть приложение глазами ребёнка без последствий: «Игра» → «Глазами ребёнка».\nВыключить: /test"
          : left.n > 0
            ? "Напоминания ребёнка вам больше не приходят.\nБаллы, набранные при проверке, ещё не стёрты. Стереть: /reset"
            : "Напоминания ребёнка вам больше не приходят.\nПрогресс пустой — можно подключать ребёнка: /invite",
      ));
    }
    case "reset": {
      if (arg !== "yes") {
        return void (await tg.send(id, `Будут стёрты все отметки, баллы, пропуски, итоги недель и стройка${whom}. Задания и настройки останутся.\nПодтвердить: <code>/reset yes</code>`));
      }
      await resetProgress(q, s.kid, ln.date);
      return void (await tg.send(id, `Прогресс обнулён${whom}: уровень 1, баллов 0, стройка пустая.`));
    }
    case "settings":
      return void (await tg.send(
        id,
        [
          `<b>Настройки</b>${whom}`,
          `Норма недели: ${s.weekly_goal} ⭐ (/goal)`,
          `Награда: ${s.reward ? esc(s.reward) : "не задана"} (/reward)`,
          `Добавка за неделю без пропусков: ${s.bonus_reward ? esc(s.bonus_reward) : "не задана"} (/bonus)`,
          `Часовой пояс: ${esc(s.timezone)} (/tz)`,
          `Повтор напоминания: через ${s.repeat_min} мин`,
          `Половина звёзд: через ${s.grace_min} мин, пропуск — в конце дня`,
        ].join("\n"),
      ));
    default:
      return void (await tg.send(id, helpParent(user)));
  }
}

// Обнуление — это старт заново: с этого дня и считаем.
async function resetProgress(q: Q, kid: number, date: string) {
  await q("update bot.kids set started = $2::date, wipes = wipes + 1 where id = $1", [kid, date]);
  await q("delete from bot.entries where task_id in (select id from bot.tasks where kid_id = $1)", [kid]);
  await q("delete from bot.adjustments where kid_id = $1", [kid]);
  await q("delete from bot.weeks where kid_id = $1", [kid]);
  await q("delete from bot.team_weeks where kid_id = $1", [kid]);
  await q("delete from bot.city where tg_id in (select tg_id from bot.users where kid_id = $1)", [kid]);
  await q("update bot.users set build = '', plan = null, plan_done = false, plans = '{}', wish = null where kid_id = $1", [kid]);
}

const newCode = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);
const startLink = (s: Settings, code: string) => (s.bot_username ? `https://t.me/${s.bot_username}?start=${code}` : null);

async function makeInvite(q: Q, s: Settings): Promise<{ code: string; link: string | null }> {
  const code = newCode();
  await saveChildInvite(q, code, s.kid, s.kid);
  return { code, link: startLink(s, code) };
}

// ---------- Братья и сёстры ----------

// kid пусто — ссылка для нового ребёнка. Новая ссылка заменяет прежнюю такую же.
async function saveChildInvite(q: Q, code: string, family: number, kid: number | null) {
  await q("delete from bot.child_invites where family_id in " + FAMILY + " and kid_id is not distinct from $2::int", [family, kid]);
  await q(
    "insert into bot.child_invites (code, family_id, kid_id) select $1, coalesce(sibling_of, id), $3::int from bot.kids where id = $2",
    [code, family, kid],
  );
}

const TASK_COPY = "title, minutes, minutes2, days, dates, points, sets, reps, unit, exercise, video, kind, active";

// Возвращает false, если код не для ребёнка этой семьи.
async function joinChild(q: Q, tg: Tg, from: any, code: string, now: Date): Promise<boolean> {
  const since = new Date(now.getTime() - INVITE_DAYS * 86400000).toISOString();
  const [inv] = await q("delete from bot.child_invites where code = $1 and created_at > $2::timestamptz returning family_id as family, kid_id as kid", [code, since]);
  if (!inv) return false;
  const id = String(from.id);
  const [known] = await q("select lang from bot.users where role = 'child' and kid_id in " + FAMILY + " order by created_at limit 1", [inv.family]);
  const lang = known?.lang ?? "en";
  const [{ team }] = await q("select coalesce(invited_by, id) as team from bot.kids where id = $1", [inv.family]);
  let kid: number = inv.kid;
  if (kid === null) {
    if (await teamFull(q, team)) {
      await tg.send(id, T(lang).teamFull);
      return true;
    }
    // Норма и награда — как у первого ребёнка, потом родитель меняет их отдельно.
    const [made] = await q(
      `insert into bot.kids (weekly_goal, reward, bonus_reward, invited_by, sibling_of, approved, approved_at, started)
       select weekly_goal, reward, bonus_reward, $2::int, id, true, $3::timestamptz, $4::date from bot.kids where id = $1 returning id`,
      [inv.family, team, now.toISOString(), localNow(now, (await getSettings(q)).timezone).date],
    );
    kid = made.id;
    await copyTasks(q, inv.family, kid, now);
  } else {
    await q("update bot.kids set started = $2::date where id = $1 and started is null", [kid, localNow(now, (await getSettings(q)).timezone).date]);
    if (await movePhone(q, tg, from, kid)) return true;
  }
  await q("insert into bot.users (tg_id, role, name, lang, state, kid_id) values ($1::bigint, 'child', $2, $3, $4::text::jsonb, $5)", [
    id,
    person(from.first_name),
    lang,
    JSON.stringify({ step: "name" }),
    kid,
  ]);
  if (inv.kid === null) await syncTeam(q, team, (await getSettings(q, team)).timezone, now);
  await tg.send(id, T(lang).askName);
  for (const p of await byRole(q, kid, "parent")) await tg.send(p.id, T(p.lang).kidJoined);
  return true;
}

// Ссылку открыли на другом телефоне: имя, стройка и Город переезжают, прежний аккаунт отключается.
async function movePhone(q: Q, tg: Tg, from: any, kid: number): Promise<boolean> {
  const [old] = await q("select tg_id::text as id, name, lang, state is not null as unnamed from bot.users where kid_id = $1 and role = 'child' order by created_at limit 1", [kid]);
  if (!old) return false;
  const id = String(from.id);
  await q(
    `insert into bot.users (tg_id, role, name, lang, state, kid_id, skin, build, plan, plan_done, plans, wish)
     select $1::bigint, role, name, lang, state, kid_id, skin, build, plan, plan_done, plans, wish from bot.users where tg_id = $2::bigint`,
    [id, old.id],
  );
  await q("update bot.city set tg_id = $1::bigint where tg_id = $2::bigint", [id, old.id]);
  await q("delete from bot.users where kid_id = $1 and role = 'child' and tg_id <> $2::bigint", [kid, id]);
  await tg.send(old.id, T(old.lang).phoneMoved);
  await tg.send(id, old.unnamed ? T(old.lang).askName : `${T(old.lang).hello(esc(old.name))}\n${T(old.lang).helpChild}`);
  for (const p of await byRole(q, kid, "parent")) await tg.send(p.id, T(p.lang).kidMoved(esc(old.name)));
  return true;
}

// Новому ребёнку — все общие задания. С появлением второго ребёнка общей становится база.
async function copyTasks(q: Q, family: number, kid: number, now: Date) {
  const base = "kind in ('move', 'tidy', 'teeth') and not deleted";
  if ((await familyKids(q, family)).length === 2) await q(`update bot.tasks set common = id where kid_id = $1 and common is null and ${base}`, [family]);
  await q(
    `insert into bot.tasks (${TASK_COPY}, common, changed_at, kid_id)
     select distinct on (common) ${TASK_COPY}, common, $3::timestamptz, $2::int from bot.tasks
      where kid_id in ${FAMILY} and common is not null and not deleted order by common, id`,
    [family, kid, now.toISOString()],
  );
  // База, которую родитель сделал разной, тоже нужна: берём её у первого ребёнка.
  await q(
    `insert into bot.tasks (${TASK_COPY}, changed_at, kid_id)
     select ${TASK_COPY}, $3::timestamptz, $2::int from bot.tasks t
      where kid_id = $1 and ${base} and not exists (select 1 from bot.tasks x where x.kid_id = $2 and x.kind = t.kind and not x.deleted)`,
    [family, kid, now.toISOString()],
  );
}

// Первого ребёнка убрать нельзя: на нём держится семья. Вместе с профилем стираются все данные.
async function dropSibling(q: Q, tg: Tg, user: User, id: number): Promise<boolean> {
  const [main] = await parentsOf(q, user.kid);
  const [target] = await q("select id from bot.kids where id = $1 and sibling_of = $2", [id, user.family]);
  if (main?.id !== user.id || !target) return false;
  const children = await byRole(q, id, "child");
  await q("update bot.users set kid_id = $2 where kid_id = $1 and role = 'parent'", [id, user.family]);
  await q("delete from bot.kids where id = $1 and sibling_of = $2", [id, user.family]);
  if ((await familyKids(q, user.family)).length === 1) await q("update bot.tasks set common = null where kid_id = $1", [user.family]);
  for (const c of children) await tg.send(c.id, T(c.lang).kidOut);
  return true;
}

// ---------- Родители ----------

const MAX_PARENTS = 4; // на одного ребёнка

async function parentsOf(q: Q, kid: number): Promise<{ id: string; name: string; lang: string }[]> {
  return await q("select tg_id::text as id, name, lang from bot.users where kid_id in " + FAMILY + " and role = 'parent' order by created_at, tg_id", [kid]);
}

async function inviteParent(q: Q, s: Settings, family: number, now: Date): Promise<string> {
  const code = newCode();
  await q(
    `insert into bot.parent_invites (kid_id, code, created_at) values ($1, $2, $3::timestamptz)
     on conflict (kid_id) do update set code = excluded.code, created_at = excluded.created_at`,
    [family, code, now.toISOString()],
  );
  return startLink(s, code) ?? `/start ${code}`;
}

// По ссылке взрослый получает полный доступ к заданиям именно этого ребёнка. Возвращает false, если код не для родителя.
async function joinParent(q: Q, tg: Tg, from: any, code: string, now: Date): Promise<boolean> {
  const since = new Date(now.getTime() - INVITE_DAYS * 86400000).toISOString();
  const [inv] = await q("delete from bot.parent_invites where code = $1 and created_at > $2::timestamptz returning kid_id", [code, since]);
  if (!inv) return false;
  const others = await parentsOf(q, inv.kid_id);
  if (others.length >= MAX_PARENTS) return false;
  const friend = inv.kid_id !== OWNER;
  // Второй взрослый в семье получает язык первого, родитель друга — язык своего Telegram.
  const lang = others[0]?.lang ?? (/^ru/i.test(from.language_code ?? "") ? "ru" : "en");
  const id = String(from.id);
  const name = person(from.first_name);
  await q("insert into bot.users (tg_id, role, name, lang, kid_id) values ($1::bigint, 'parent', $2, $3, $4)", [id, name, lang, inv.kid_id]);
  const kids = await q("select tg_id::text as id, name, lang from bot.users where kid_id in " + FAMILY + " and role = 'child' order by created_at", [inv.kid_id]);
  await tg.send(id, `${T(lang).parentIn(esc(kids.map((k) => k.name).join(", ")), kids.length > 1)}\n\n${helpParent({ lang, friend })}`);
  for (const u of [...others, ...kids]) await tg.send(u.id, T(u.lang).parentJoined(esc(name)));
  return true;
}

// Убирать других может только тот, кто подключился первым; его самого убрать нельзя.
async function dropParent(q: Q, tg: Tg, user: User, id: string): Promise<boolean> {
  const [main, ...others] = await parentsOf(q, user.kid);
  const target = others.find((p) => p.id === id);
  if (main?.id !== user.id || !target) return false;
  await q("delete from bot.users where tg_id = $1::bigint and role = 'parent'", [id]);
  // Ссылки, которые этот взрослый мог сохранить, больше не работают.
  await q("delete from bot.child_invites where family_id in " + FAMILY, [user.kid]);
  await q("delete from bot.parent_invites where kid_id in " + FAMILY, [user.kid]);
  await tg.send(id, T(target.lang).parentOut);
  return true;
}

// ---------- Друзья ----------

const TEAM = 6; // вместе с тем, кто приглашает
const INVITE_DAYS = 7;
const FRIEND_GOAL = 150; // около 60% недели с одной базой

const teamFull = async (q: Q, owner: number) =>
  (await q("select count(*)::int as n from bot.kids where id = $1 or invited_by = $1", [owner]))[0].n >= TEAM;

async function friendsOf(q: Q, owner: number): Promise<{ id: number; name: string; waiting: boolean }[]> {
  return await q(
    `select k.id, u.name, not k.approved as waiting from bot.kids k join bot.users u on u.kid_id = k.id and u.role = 'child'
      where k.invited_by = $1 and k.sibling_of is null order by k.approved, k.id`,
    [owner],
  );
}

// По ссылке друга заводится пустой профиль: до решения родителя в нём ничего не работает.
async function joinByInvite(q: Q, tg: Tg, s: Settings, from: any, code: string, now: Date): Promise<boolean> {
  const since = new Date(now.getTime() - INVITE_DAYS * 86400000).toISOString();
  const [inv] = await q("delete from bot.invites where code = $1 and created_at > $2::timestamptz returning kid_id", [code, since]);
  if (!inv) return false;
  const id = String(from.id);
  const lang = /^ru/i.test(from.language_code ?? "") ? "ru" : "en";
  // Звать может любой ребёнок семьи, а команда у неё одна.
  const [{ team }] = await q("select coalesce(invited_by, id) as team from bot.kids where id = $1", [inv.kid_id]);
  if (await teamFull(q, team)) {
    await tg.send(id, T(lang).teamFull);
    return true;
  }
  await q(
    `with k as (insert into bot.kids (weekly_goal, invited_by, approved) values ($5, $6, false) returning id)
     insert into bot.users (tg_id, role, name, lang, state, kid_id) select $1::bigint, 'child', $2, $3, $4::text::jsonb, k.id from k`,
    [id, person(from.first_name), lang, JSON.stringify({ step: "name", host: inv.kid_id }), FRIEND_GOAL, team],
  );
  await tg.send(id, T(lang).askName);
  return true;
}

// Пока друга не подтвердили, бот только узнаёт имя и просит подождать.
async function waitingMessage(q: Q, tg: Tg, user: User, from: any, text: string) {
  const t = T(user.lang);
  if (user.state?.step !== "name") return void (await tg.send(user.id, t.waiting));
  if (text.startsWith("/")) return void (await tg.send(user.id, t.askName));
  const name = person(text);
  if (!name) return void (await tg.send(user.id, t.askName));
  await q("update bot.users set name = $2 where tg_id = $1::bigint", [user.id, name]);
  await setState(q, user.id, null);
  await tg.send(user.id, `${t.hello(esc(name))}\n${t.waiting}`);
  const [{ owner }] = await q("select invited_by as owner from bot.kids where id = $1", [user.kid]);
  const [host] = await q("select name from bot.users where kid_id = $1 and role = 'child' order by created_at limit 1", [user.state.host ?? owner]);
  const account = [from.first_name, from.last_name, from.username && `@${from.username}`].filter(Boolean).map(person).join(" ");
  for (const p of await byRole(q, owner, "parent")) {
    const pt = T(p.lang);
    await tg.send(p.id, pt.friendAsk(host ? esc(host.name) : "", esc(name), esc(account)), {
      buttons: [[{ text: pt.friendYes, data: `fa:${user.kid}` }, { text: pt.friendRefuse, data: `fr:${user.kid}` }]],
    });
  }
}

const BASE_TITLES: Record<string, Record<string, string>> = {
  ru: { move: "Зарядка", tidy: "Порядок в комнате", teeth: "Почистить зубы" },
  en: { move: "Workout", tidy: "Tidy my room", teeth: "Brush my teeth" },
};
const BASE_TIMES: Record<string, number> = { move: 8 * 60, tidy: 18 * 60 + 30, teeth: 20 * 60 };

// Возвращает имя друга или null, если решать уже нечего.
async function acceptFriend(q: Q, tg: Tg, owner: number, id: number, now: Date): Promise<string | null> {
  const [ok] = await q("update bot.kids set approved = true, approved_at = $3::timestamptz, started = $4::date where id = $1 and invited_by = $2 and not approved returning id", [id, owner, now.toISOString(), localNow(now, (await getSettings(q)).timezone).date]);
  if (!ok) return null;
  const [u] = await q("select tg_id::text as id, name, lang from bot.users where kid_id = $1 and role = 'child'", [id]);
  // База у всех одна. Время берём у того, кто пригласил, друг потом меняет его сам; упражнение ставит syncTeam.
  for (const kind of BASE_KINDS) {
    const [src] = await q("select minutes from bot.tasks where kid_id = $1 and kind = $2 and not deleted", [owner, kind]);
    await q(
      `insert into bot.tasks (kid_id, kind, title, minutes, points, changed_at) values ($1, $2, $3, $4, $5, $6::timestamptz)`,
      [id, kind, BASE_TITLES[u.lang][kind], src?.minutes ?? BASE_TIMES[kind], BASE_PRICE, now.toISOString()],
    );
  }
  await syncTeam(q, owner, (await getSettings(q, owner)).timezone, now);
  await tg.send(u.id, `${T(u.lang).friendIn}\n\n${T(u.lang).helpChild}`);
  for (const k of await familyKids(q, owner)) for (const c of await byRole(q, k.id, "child")) await tg.send(c.id, T(c.lang).friendJoined(esc(u.name)));
  return u.name;
}

// Вместе с профилем удаляются все его данные.
async function dropFriend(q: Q, tg: Tg, owner: number, id: number, now: Date, onlyWaiting = false): Promise<string | null> {
  const [u] = await q("select tg_id::text as id, name, lang from bot.users where kid_id = $1 and role = 'child'", [id]);
  const parents = await parentsOf(q, id);
  const [gone] = await q("delete from bot.kids where id = $1 and invited_by = $2 and sibling_of is null and not (approved and $3::boolean) returning approved", [id, owner, onlyWaiting]);
  if (!gone || !u) return null;
  if (gone.approved) await syncTeam(q, owner, (await getSettings(q, owner)).timezone, now);
  await tg.send(u.id, gone.approved ? T(u.lang).friendOut : T(u.lang).friendNo);
  for (const p of parents) await tg.send(p.id, T(p.lang).friendOutParent(esc(u.name)));
  return u.name;
}

async function adjust(q: Q, tg: Tg, s: Settings, by: User, date: string, n: number, note: string): Promise<string | null> {
  // Снять можно только то, что есть: иначе появился бы невидимый долг, и новые баллы пропадали бы.
  if (n < 0) n = -Math.min(-n, (await weekStats(q, s, date)).total);
  if (!n) return null;
  await q("insert into bot.adjustments (date, points, note, kid_id) values ($1::date, $2, $3, $4)", [date, n, note, s.kid]);
  const sign = n > 0 ? `+${n}` : `${n}`;
  for (const c of await byRole(q, s.kid, "child")) await tg.send(c.id, T(c.lang).adjusted(sign, esc(note)));
  const whom = await whose(q, s.kid);
  await tellOthers(q, tg, by, (t) => t.adjustedBy(esc(by.name), sign, esc(note)) + whom);
  return sign;
}

// Чтобы двое взрослых не сделали одно и то же дважды.
async function tellOthers(q: Q, tg: Tg, by: User, text: (t: ReturnType<typeof T>) => string) {
  for (const p of await parentsOf(q, by.kid)) if (p.id !== by.id) await tg.send(p.id, text(T(p.lang)), { silent: true });
}

// ---------- Отметка выполнения ----------

async function markDone(
  q: Q,
  tg: Tg,
  s: Settings,
  user: User,
  task: Task,
  date: string,
  slot: number,
  now: Date,
): Promise<{ ok: boolean; message: string; got: number; blocks: number }> {
  const t = T(user.lang);
  const before = await weekStats(q, s, date);
  const xpBefore = await totalXp(q, s.kid);
  const levelBefore = levelOf(xpBefore).level;
  const badgesBefore = await badges(q, s, date, user);
  const got = gain(task, await starsLeft(q, s.kid, date), isLate(s, now, slotTime(task, slot), task.changed));
  await q("insert into bot.entries (task_id, date, slot) values ($1, $2::date, $3) on conflict do nothing", [task.id, date, slot]);
  const upd = await q(
    `update bot.entries set status = 'done', points = $3, done_at = $4::timestamptz, snooze_until = null
      where task_id = $1 and date = $2::date and slot = $5 and status = 'pending' returning id`,
    [task.id, date, got, now.toISOString(), slot],
  );
  if (!upd.length) {
    const [e] = await q("select status from bot.entries where task_id = $1 and date = $2::date and slot = $3", [task.id, date, slot]);
    return { ok: false, message: e?.status === "done" ? t.already : t.timeUp, got: 0, blocks: 0 };
  }
  const perfect = await perfectDay(q, s.kid, date);
  const after = await weekStats(q, s, date);
  const xpAfter = await totalXp(q, s.kid);
  const level = levelOf(xpAfter).level;
  const gained = blocksFor(xpAfter) - blocksFor(xpBefore);
  const gifts = level > levelBefore
    ? [UNLOCK.includes(level) && t.newBlock, PLANS.some((p) => p.level === level) && t.newPlan, level > LAST_GIFT && t.giftBlocks(LEVEL_BLOCKS)].filter(Boolean)
    : [];
  const reached = before.total < after.goal && after.total >= after.goal;
  if (level > levelBefore) await tg.send(user.id, [t.levelUp(level), ...gifts].join("\n"));
  if (perfect) await tg.send(user.id, t.perfectDay(PERFECT_BONUS));
  if (reached) await tg.send(user.id, t.chestOpen(esc(s.reward)));
  for (const b of await badges(q, s, date, user)) {
    if (!badgesBefore.includes(b)) await tg.send(user.id, t.trophy(t.badges[b]));
  }
  for (const p of await byRole(q, s.kid, "parent")) {
    const pt = T(p.lang);
    await tg.send(
      p.id,
      `✅ ${esc(user.name)}: ${named(task, p.lang)} (+${got} ⭐)` +
        (perfect ? `\n${pt.toldPerfect(PERFECT_BONUS)}` : "") +
        (level > levelBefore ? `\n${pt.toldLevel(level)}` : "") +
        (reached ? `\n${pt.toldGoal(after.total, after.goal)}` : ""),
      { silent: !reached },
    );
  }
  return { ok: true, message: got ? `+${got} ⭐` + (gained > 0 ? ` · +${gained} 🧱` : "") : t.capped, got, blocks: gained };
}

// Случайное нажатие ребёнок исправляет сам, но недолго: дальше отметку снимает только родитель.
const UNDO_MIN = 10;
const undoFrom = (now: Date) => new Date(now.getTime() - UNDO_MIN * 60000).toISOString();

async function undoDone(q: Q, tg: Tg, s: Settings, user: User, task: Task, date: string, slot: number, now: Date): Promise<boolean> {
  // Отметил без напоминания — запись убираем совсем: иначе ночью она стала бы пропуском.
  let upd = await q(
    "delete from bot.entries where task_id = $1 and date = $2::date and slot = $3 and status = 'done' and done_at > $4::timestamptz and reminded_at is null returning id",
    [task.id, date, slot, undoFrom(now)],
  );
  // Повтор напоминания отсчитываем заново, иначе он придёт сразу после отмены.
  if (!upd.length) upd = await q(
    `update bot.entries set status = 'pending', points = 0, done_at = null,
            reminded_at = case when reminded_at is null then null else $5::timestamptz end
      where task_id = $1 and date = $2::date and slot = $3 and status = 'done' and done_at > $4::timestamptz returning id`,
    [task.id, date, slot, undoFrom(now), now.toISOString()],
  );
  if (!upd.length) return false;
  if (groupOf(task.kind) === "base") await q("delete from bot.adjustments where kid_id = $3 and note = $1 and date = $2::date", [PERFECT_NOTE, date, s.kid]);
  for (const p of await byRole(q, s.kid, "parent")) await tg.send(p.id, T(p.lang).toldUndone(esc(user.name), named(task, p.lang)), { silent: true });
  return true;
}

// ---------- Кнопки ----------

async function handleCallback(q: Q, tg: Tg, cb: any, now: Date): Promise<void> {
  const id = String(cb.from.id);
  const user = await getUser(q, id);
  if (!user) return;
  const data: string = cb.data ?? "";
  const mid: number | undefined = cb.message?.message_id;
  const parts = data.split(":");
  if (user.waiting) return await tg.answer(cb.id, T(user.lang).waiting);
  const s = await getSettings(q, user.kid);
  const ln = localNow(now, s.timezone);

  // Кнопка под пробным напоминанием из приложения: ничего не меняет.
  if (data === "try") return await tg.answer(cb.id, T(user.lang).tryAnswer);

  if (["do", "sn", "un"].includes(parts[0])) {
    const t = T(user.lang);
    if (!plays(user)) return await tg.answer(cb.id, t.childOnly);
    const taskId = idOf(parts[1]);
    const date = parts[2];
    const task = await getTask(q, user.kid, taskId);
    // В старых сообщениях номера времени нет — это первое.
    const slot = parts[3] === "1" ? 1 : 0;
    if (!task || date !== ln.date || (slot === 1 && task.minutes2 === null)) return await tg.answer(cb.id, t.closed);
    // Кнопка осталась в чате, а задание уже выключили или перенесли.
    if (parts[0] !== "un" && (!task.active || !isOn(task, ln.date))) return await tg.answer(cb.id, t.closed);

    if (parts[0] === "sn") {
      const upd = await q(
        `update bot.entries set snoozed = true, snooze_until = $3::timestamptz
          where task_id = $1 and date = $2::date and slot = $4 and status = 'pending' and not snoozed returning id`,
        [taskId, date, new Date(now.getTime() + s.snooze_min * 60000).toISOString(), slot],
      );
      if (!upd.length) return await tg.answer(cb.id, t.snoozeOnce);
      await tg.answer(cb.id);
      if (mid) {
        await tg.edit(id, mid, t.snoozed(s.snooze_min, named(task, user.lang)), [[{ text: t.done, data: `do:${taskId}:${date}:${slot}` }]]);
      }
      return;
    }

    if (parts[0] === "un") {
      if (!(await undoDone(q, tg, s, user, task, date, slot, now))) return await tg.answer(cb.id, t.undoLate(UNDO_MIN));
      await tg.answer(cb.id, t.unmarked);
      if (mid) await tg.edit(id, mid, t.remind(named(task, user.lang), gain(task, await starsLeft(q, s.kid, date), isLate(s, now, slotTime(task, slot), task.changed))), [[{ text: t.done, data: `do:${taskId}:${date}:${slot}` }]]);
      return;
    }

    const opens = opensAt(slot === 1 ? task.minutes2! : task.minutes);
    if (ln.minutes < opens) return await tg.answer(cb.id, t.tooEarly(fmtTime(opens)));
    const r = await markDone(q, tg, s, user, task, date, slot, now);
    await tg.answer(cb.id, r.message);
    if (r.ok && mid) await tg.edit(id, mid, t.doneLine(named(task, user.lang), r.got) + (r.blocks > 0 ? ` · +${r.blocks} 🧱` : ""), [[{ text: t.undo, data: `un:${taskId}:${date}:${slot}` }]]);
    if (r.ok) {
      const next = user.role === "child" ? await nextStep(q, user) : null;
      const buttons = next && s.app_url ? { buttons: [[{ text: t.play, data: "", app: s.app_url }]] } : {};
      await tg.send(id, (await progressText(q, s, ln.date, user.lang)) + (next ? `\n\n${next}` : ""), { silent: true, ...buttons });
    }
    return;
  }

  // Остальные кнопки — меню родителя.
  if (user.role !== "parent") return await tg.answer(cb.id);
  await tg.answer(cb.id);

  if (data === "add") {
    await setState(q, id, { step: "title", draft: {} });
    return void (await tg.send(id, stepPrompt("title")));
  }
  if (parts[0] === "fa" || parts[0] === "fr") {
    const yes = parts[0] === "fa";
    const name = yes ? await acceptFriend(q, tg, user.family, idOf(parts[1]), now) : await dropFriend(q, tg, user.family, idOf(parts[1]), now, true);
    const line = name === null ? T(user.lang).friendDecided : yes ? T(user.lang).friendTaken(esc(name)) : T(user.lang).friendRefused(esc(name));
    return void (mid ? await tg.edit(id, mid, line) : await tg.send(id, line));
  }
  if (parts[0] === "ad") {
    const st = user.state;
    if (!st || st.step !== "pick_days") return;
    if (parts[1] === "custom") {
      await setState(q, id, { step: "days", draft: st.draft });
      return void (await tg.send(id, PROMPTS.days));
    }
    const days = parts[1] === "wd" ? [1, 2, 3, 4, 5] : parts[1] === "we" ? [6, 7] : [1, 2, 3, 4, 5, 6, 7];
    return await createTask(q, tg, user, st.draft, days, now);
  }

  const task = await getTask(q, s.kid, idOf(parts[1]));
  if (!task) return void (await tg.send(id, "Задание не найдено."));
  if (parts[0] === "t") {
    const card = taskCard(task);
    return void (await tg.send(id, card.text, { buttons: card.buttons }));
  }
  if (parts[0] === "te" && PROMPTS[parts[2]]) {
    const common = groupOf(task.kind) === "base" && (parts[2] === "days" || (parts[2] === "title" && task.kind === "move"));
    if (common && (await hasTeam(q, user.team))) return void (await tg.send(id, "Пока есть команда, база у всех каждый день, а упражнение недели общее. Время можно менять."));
    await setState(q, id, { step: "edit", id: task.id, field: parts[2] });
    return void (await tg.send(id, PROMPTS[parts[2]]));
  }
  if (parts[0] === "tt") {
    await q("update bot.tasks set active = $3::boolean, changed_at = $2::timestamptz where id in " + COPIES, [
      task.id,
      now.toISOString(),
      !task.active,
    ]);
    const card = taskCard({ ...task, active: !task.active });
    if (mid) await tg.edit(id, mid, card.text, card.buttons);
    return;
  }
  if (parts[0] === "td") {
    const buttons = [
      [
        { text: "Да, удалить", data: `tdd:${task.id}` },
        { text: "Отмена", data: `t:${task.id}` },
      ],
    ];
    return void (await tg.send(id, `Удалить «${esc(task.title)}»${task.common === null ? "" : " у всех детей"}? Заработанные баллы сохранятся.`, { buttons }));
  }
  if (parts[0] === "tdd") {
    await q("update bot.tasks set deleted = true, active = false where id in " + COPIES, [task.id]);
    return void (await tg.send(id, `Удалено: ${esc(task.title)}`));
  }
}

// ---------- Ежеминутный проход ----------

function reminderButtons(lang: string, t: { id: number; slot: number }, date: string, s: Settings, withSnooze: boolean): Btn[][] {
  const rows: Btn[][] = [[{ text: T(lang).done, data: `do:${t.id}:${date}:${t.slot}` }]];
  if (withSnooze) rows.push([{ text: T(lang).snooze(s.snooze_min), data: `sn:${t.id}:${date}:${t.slot}` }]);
  return rows;
}

export async function tick(q: Q, tg: Tg, now: Date): Promise<void> {
  const failed: unknown[] = [];
  // Ошибка у одного ребёнка не должна оставить без напоминаний остальных.
  for (const k of await q("select id from bot.kids where approved order by id")) {
    try {
      await tickKid(q, tg, k.id, now);
    } catch (e) {
      failed.push(e);
    }
  }
  try {
    const { timezone } = await getSettings(q);
    await syncTeam(q, OWNER, timezone, now);
    await settleTeam(q, tg, OWNER, timezone, now);
  } catch (e) {
    failed.push(e);
  }
  if (failed.length) throw failed[0];
}

// Полчаса не получается написать ребёнку: скорее всего, он остановил бота. Родителям говорим раз в день.
async function tellSilent(q: Q, tg: Tg, kid: number, children: { id: string }[], parents: { id: string; lang: string }[], date: string) {
  const others = parents.filter((p) => !children.some((c) => c.id === p.id));
  if (!others.length || (await q("select 1 as x from bot.kids where id = $1 and silent_on = $2::date", [kid, date])).length) return;
  const name = esc((await familyKids(q, kid)).find((k) => k.id === kid)?.name ?? "");
  let told = false;
  for (const p of others) if ((await tg.send(p.id, T(p.lang).kidSilent(name))) !== null) told = true;
  if (told) await q("update bot.kids set silent_on = $2::date where id = $1", [kid, date]);
}

async function tickKid(q: Q, tg: Tg, kid: number, now: Date): Promise<void> {
  const s = await getSettings(q, kid);
  const children = await players(q, kid);
  if (!children.length) return;
  const parents = await byRole(q, s.kid, "parent");
  const ln = localNow(now, s.timezone);
  const iso = now.toISOString();
  const whom = await whose(q, kid);
  // Каждому ребёнку — на его языке. Возвращает, дошло ли хоть кому-то.
  const toChildren = async (make: (lang: string) => { text: string; buttons?: Btn[][]; silent?: boolean }) => {
    let sent = false;
    for (const c of children) {
      const { text, ...opts } = make(c.lang);
      if ((await tg.send(c.id, text, opts)) !== null) sent = true;
    }
    return sent;
  };

  // 0. Задание выключили, удалили или перенесли уже после напоминания: прежнее напоминание больше не считается.
  await q(
    `delete from bot.entries e using bot.tasks t
      where t.id = e.task_id and t.kid_id = $1 and e.status = 'pending'
        and (not t.active or t.deleted or t.changed_at > e.reminded_at or (e.slot = 1 and t.minutes2 is null)
             or not (extract(isodow from e.date)::int = any(t.days) or e.date = any(t.dates)))`,
    [kid],
  );

  // В напоминании — сколько звёзд задание даст на самом деле, с учётом предела на день.
  const left = await starsLeft(q, s.kid, ln.date);

  // 1. Первое напоминание по заданиям, время которых наступило.
  const tasks: (Task & { slot: number })[] = await q(
    `select id, slot, title, minutes, points, sets, reps, unit, kind, extract(epoch from changed_at)::float8 as changed from bot.slots t
      where kid_id = $4 and active and not deleted and ($1 = any(days) or $3::date = any(dates)) and minutes <= $2
        and not exists (select 1 from bot.entries e where e.task_id = t.id and e.slot = t.slot and e.date = $3::date and e.reminded_at is not null)
      order by minutes, id`,
    [ln.dow, ln.minutes, ln.date, kid],
  );
  for (const t of tasks) {
    // Задание создали или перенесли уже после его времени — сегодня не трогаем.
    const ch = localNow(new Date(t.changed * 1000), s.timezone);
    if (ch.date === ln.date && ch.minutes > t.minutes) continue;
    if (ln.minutes - t.minutes >= s.grace_min) continue;
    await q("insert into bot.entries (task_id, date, slot) values ($1, $2::date, $3) on conflict do nothing", [t.id, ln.date, t.slot]);
    const claimed = await q(
      `update bot.entries set reminded_at = $3::timestamptz
        where task_id = $1 and date = $2::date and slot = $4 and reminded_at is null and status = 'pending' returning id`,
      [t.id, ln.date, iso, t.slot],
    );
    if (!claimed.length) continue;
    const sent = await toChildren((l) => ({
      text: T(l).remind(named(t, l), gain(t, left)),
      buttons: reminderButtons(l, t, ln.date, s, true),
    }));
    // Telegram не принял сообщение — попробуем через минуту. Без напоминания и пропуска не будет.
    if (!sent) {
      await q("delete from bot.entries where id = $1 and status = 'pending'", [claimed[0].id]);
      if (ln.minutes - t.minutes >= 30) await tellSilent(q, tg, kid, children, parents, ln.date);
    }
  }

  // 2. Отложенные: время вышло — напоминаем снова.
  const snoozed = await q(
    `update bot.entries e set snooze_until = null, reminded_at = $2::timestamptz
       from bot.slots t
      where t.kid_id = $3 and t.id = e.task_id and t.slot = e.slot and e.date = $1::date and e.status = 'pending'
        and e.snooze_until is not null and e.snooze_until <= $2::timestamptz
      returning t.minutes, extract(epoch from t.changed_at)::float8 as changed, t.id, t.slot, t.title, t.points, t.sets, t.reps, t.unit, t.kind`,
    [ln.date, iso, kid],
  );
  for (const t of snoozed) {
    await toChildren((l) => ({
      text: T(l).snoozeOver(named(t, l), gain(t, left, isLate(s, now, t.minutes, t.changed))),
      buttons: reminderButtons(l, t, ln.date, s, false),
    }));
  }

  // 3. Один повтор, если не отметил.
  const repeats = await q(
    `update bot.entries e set repeat_sent = true
       from bot.slots t
      where t.kid_id = $4 and t.id = e.task_id and t.slot = e.slot and e.date = $1::date and e.status = 'pending' and not e.repeat_sent
        and e.snooze_until is null and e.reminded_at <= $2::timestamptz - make_interval(mins => $3)
      returning t.minutes, extract(epoch from t.changed_at)::float8 as changed, t.id, t.slot, t.title, t.points, t.sets, t.reps, t.unit, t.kind`,
    [ln.date, iso, s.repeat_min, kid],
  );
  for (const t of repeats) {
    await toChildren((l) => ({
      text: T(l).remindAgain(named(t, l), gain(t, left, isLate(s, now, t.minutes, t.changed))),
      buttons: reminderButtons(l, t, ln.date, s, false),
    }));
  }

  // 4. Время вышло: до конца дня задание ещё можно сделать за половину звёзд.
  const late = await q(
    `update bot.entries e set late_sent = true
       from bot.slots t
      where t.kid_id = $4 and t.id = e.task_id and t.slot = e.slot and e.date = $1::date and e.status = 'pending' and not e.late_sent
        and e.snooze_until is null and t.minutes + $3 <= $2 and e.reminded_at <= $5::timestamptz - interval '10 minutes'
      returning t.id, t.slot, t.title, t.points, t.sets, t.reps, t.unit, t.kind`,
    [ln.date, ln.minutes, s.grace_min, kid, iso],
  );
  for (const t of late) {
    if (t.kind === "own") continue; // о своих заданиях дважды не дёргаем
    // В первую неполную неделю опоздание ничего не стоит: просто напоминаем ещё раз.
    if (firstWeek(s, ln.date)) {
      await toChildren((l) => ({ text: T(l).remindAgain(named(t, l), gain(t, left)), buttons: reminderButtons(l, t, ln.date, s, false) }));
      continue;
    }
    await toChildren((l) => ({ text: T(l).late(named(t, l), gain(t, left, true)), buttons: reminderButtons(l, t, ln.date, s, false) }));
    for (const p of parents) await tg.send(p.id, T(p.lang).toldLate(esc(t.title)) + whom, { silent: true });
  }

  // 5. День закончился: несделанное — пропуск. Одним тихим сообщением, это уже ночь.
  const missed = await q(
    `update bot.entries e set status = 'missed', snooze_until = null
       from bot.slots t
      where t.kid_id = $2 and t.id = e.task_id and t.slot = e.slot and e.status = 'pending' and e.date < $1::date
      returning t.title, t.kind, t.minutes`,
    [ln.date, kid],
  );
  const gone = missed.filter((t) => t.kind !== "own").sort((a, b) => a.minutes - b.minutes).map((t) => esc(t.title));
  // Сообщение Telegram не длиннее 4096 знаков.
  const titles = gone.slice(0, 20).join(", ") + (gone.length > 20 ? ` +${gone.length - 20}` : "");
  if (titles) {
    const st = await streakInfo(q, s.kid, addDays(ln.date, -1)), free = firstWeek(s, addDays(ln.date, -1));
    await toChildren((l) => ({ text: T(l).missed(titles) + (free ? `\n${T(l).freeWeek}` : st.spared && st.cur > 0 ? `\n${T(l).spared}` : ""), silent: true }));
    for (const p of parents) await tg.send(p.id, T(p.lang).toldMissed(titles) + whom + (free ? `\n${T(p.lang).freeWeek}` : ""), { silent: true });
  }

  // 6. Итог прошлой недели. Фиксируем сразу, чтобы новая норма его не изменила; рассказываем в понедельник с 08:00.
  if (ln.dow === 1) {
    const prev = addDays(ln.date, -7);
    const w = await weekStats(q, s, prev);
    if (w.done + w.missed === 0) return;
    await q(
      "insert into bot.weeks (week_start, total, goal, reached, kid_id) values ($1::date, $2, $3, $4, $5) on conflict do nothing",
      [prev, w.total, w.goal, w.total >= w.goal, kid],
    );
    if (ln.minutes < 8 * 60) return;
    const [saved] = await q("update bot.weeks set told = true where week_start = $1::date and kid_id = $2 and not told returning total, goal, reached", [prev, kid]);
    if (!saved) return;
    const { total, goal, reached } = saved;
    const golden = reached && w.missed === 0;
    const prize = [s.reward, golden ? s.bonus_reward : ""].filter(Boolean).map(esc).join(" + ");
    const everyone = [...children, ...parents.filter((p) => !children.some((c) => c.id === p.id)).map((p) => ({ ...p, whom }))];
    let told = false;
    for (const u of everyone as { id: string; lang: string; whom?: string }[]) {
      const t = T(u.lang);
      const text = [
        `<b>${t.sumTitle}</b>${u.whom ?? ""}`,
        t.sumScore(total, goal),
        t.sumCount(w.done, w.missed),
        reached ? `${golden ? t.sumGold : t.sumOpen}${prize ? `\n${t.sumPrize(prize)}` : ""}` : t.sumClosed,
      ].join("\n");
      if ((await tg.send(u.id, text)) !== null) told = true;
    }
    // Telegram не принял ни одного — попробуем через минуту.
    if (!told) await q("update bot.weeks set told = false where week_start = $1::date and kid_id = $2", [prev, kid]);
  }
}

// ---------- Мини-приложение ----------

const SKINS = ["blocks", "toy"];

// Сколько звёзд выходит за неделю, если делать всё назначенное: от этого зависит разумная норма.
function weekMax(tasks: Task[]): number {
  let sum = 0;
  for (let dow = 1; dow <= 7; dow++) {
    const day = tasks.filter((t) => t.active && t.days.includes(dow)).flatMap((t) => (t.minutes2 === null ? [t] : [t, t]));
    const base = day.filter((t) => groupOf(t.kind) === "base");
    const pts = (list: Task[]) => list.reduce((n, t) => n + t.points, 0);
    sum += pts(base) + (base.length > 1 ? PERFECT_BONUS : 0) + pts(day.filter((t) => t.kind === "parent"));
  }
  return sum;
}

// Что видит только родитель: все задания, настройки и последние семь дней.
async function adminData(q: Q, s: Settings, user: User, child: { name: string } | null, date: string) {
  const from = addDays(date, -6);
  // Прошедшие по датам ещё неделю видны в конце списка, потом исчезают сами.
  const tasks: Task[] = await q(
    `select ${TASK_COLS} from bot.tasks where kid_id = $1 and not deleted and not ${ended("$2::date")} order by active desc, ${ended("$3::date")}, minutes, id`,
    [s.kid, from, date],
  );
  const rows = await q(
    `select e.date::text as date, count(*) filter (where e.status = 'done')::int as done,
            count(*) filter (where e.status = 'missed' and t.kind <> 'own')::int as missed
       from bot.entries e join bot.tasks t on t.id = e.task_id where t.kid_id = $3 and e.date between $1::date and $2::date group by e.date`,
    [from, date, s.kid],
  );
  return {
    child: { connected: !!child, name: child?.name ?? s.child_name ?? "" },
    friend: user.friend, // родитель друга: командой и подключением ребёнка не управляет
    friends: await friendsOf(q, user.family),
    kids: (await familyKids(q, s.kid)).map((k) => ({ ...k, main: k.id === user.family, on: k.id === s.kid })),
    kidsFull: user.friend || (await teamFull(q, user.team)),
    team: await hasTeam(q, user.team),
    parents: (await parentsOf(q, s.kid)).map((p, i) => ({ id: p.id, name: p.name, me: p.id === user.id, main: i === 0 })),
    parentsMax: MAX_PARENTS,
    settings: { goal: s.weekly_goal, reward: s.reward, bonus: s.bonus_reward, childName: (s.kid === OWNER ? s.child_name : child?.name) ?? "", max: weekMax(tasks) },
    tasks: tasks.map(({ changed: _changed, minutes, minutes2, common, ...t }) => ({
      ...t,
      all: common !== null,
      time: fmtTime(minutes),
      time2: minutes2 === null ? null : fmtTime(minutes2),
    })),
    days: Array.from({ length: 7 }, (_, i) => {
      const d = addDays(from, i);
      const r = rows.find((x) => x.date === d);
      return { date: d, dow: dowOf(d), done: r?.done ?? 0, missed: r?.missed ?? 0 };
    }),
  };
}

const intIn = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;

// Дни недели или даты не дальше года. Прошедшие даты можно только сохранить прежними. null — ничего не выбрано.
const DATES_MAX = 60;
function schedule(x: any, today: string, old?: Task | null): { days: number[]; dates: string[] } | null {
  if (Array.isArray(x.dates) && x.dates.length) {
    const dates = [...new Set<unknown>(x.dates)].filter(isDate).filter((d) => (d >= today && d <= addDays(today, 400)) || old?.dates.includes(d)).sort();
    return dates.length && dates.length <= DATES_MAX + (old?.dates.length ?? 0) ? { days: [], dates } : null;
  }
  const days: number[] = Array.isArray(x.days) ? [...new Set<number>(x.days)].filter((d) => intIn(d, 1, 7) !== null).sort() : [];
  return days.length ? { days, dates: [] } : null;
}

const EXERCISES = ["grip", "squat", "pushup", "plank", "jacks", "stretch", "lunge", "bridge"];

// Ссылка на видео — только YouTube: её открывает ребёнок. Пустая строка — без видео, null — ссылка не подходит.
function youtubeUrl(v: unknown): string | null {
  const raw = String(v ?? "").trim();
  if (!raw) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(u.hostname) || u.port || u.username) return null;
    u.protocol = "https:";
    return u.pathname.length > 1 && u.href.length <= 300 ? u.href : null;
  } catch {
    return null;
  }
}

async function adminAction(
  q: Q,
  tg: Tg,
  user: User,
  s: Settings,
  body: any,
  date: string,
  now: Date,
): Promise<{ error?: string; message?: string; invite?: string }> {
  const t = T(user.lang);
  switch (body.action) {
    case "admin_task": {
      const x = body.task ?? {};
      const title = String(x.title ?? "").trim();
      if (!title || title.length > 60) return { error: t.badTitle };
      const time = parseTime(String(x.time ?? ""));
      const time2 = x.time2 ? parseTime(String(x.time2)) : null;
      if (time === null || (x.time2 && time2 === null)) return { error: t.badTime };
      if (time2 !== null && time2 <= time) return { error: t.badOrder };
      const old = x.id == null ? null : await getTask(q, s.kid, idOf(x.id));
      if (x.id != null && !old) return { error: t.noTask };
      if (!old && (await q("select count(*)::int as n from bot.tasks where kid_id = $1 and not deleted", [s.kid]))[0].n >= TASKS_MAX) return { error: t.tooMany(TASKS_MAX) };
      // Своё задание ребёнка остаётся своим, кто бы его ни правил.
      const kind = old?.kind === "own" ? "own" : [...BASE_KINDS, "parent"].includes(x.kind) ? x.kind : (old?.kind ?? "parent");
      const base = groupOf(kind) === "base";
      // База повторяется каждую неделю, на отдельные даты её не ставят.
      const plan = schedule(base ? { days: x.days } : x, date, old);
      if (!plan) return { error: t.badDays };
      const kids = await familyKids(q, s.kid);
      const all = kids.length > 1 && kind !== "own" && (x.all === undefined ? !!old?.common : x.all === true);
      if (base) {
        // Вид базы у ребёнка один. Копии этого же задания не мешают.
        const busy = await q(
          "select kid_id from bot.tasks where kid_id = any($1::int[]) and kind = $2 and not deleted and id <> $3 and (common is null or common is distinct from $4::int)",
          [pgArray(all ? kids.map((k) => k.id) : [s.kid]), kind, old?.id ?? 0, old?.common ?? null],
        );
        if (busy.length) return { error: kids.length > 1 ? t.baseTakenBy(kids.find((k) => k.id === busy[0].kid_id)!.name) : t.baseTaken };
      }
      const points = intIn(x.points ?? old?.points ?? BASE_PRICE, 1, maxPrice(kind));
      if (points === null) return { error: t.badNumber };
      const sport = x.sets != null || x.reps != null;
      const sets = sport ? intIn(x.sets, 1, 20) : null;
      const reps = sport ? intIn(x.reps, 1, 1000) : null;
      if (sport && (sets === null || reps === null)) return { error: t.badNumber };
      const video = youtubeUrl(x.video);
      if (video === null) return { error: t.badVideo };
      const exercise = EXERCISES.includes(x.exercise) ? x.exercise : null;
      const values = [title, time, time2, pgArray(plan.days), points, sets, reps, x.unit === "sec" ? "sec" : "reps", exercise, video || null, kind, `{${plan.dates.join(",")}}`];
      const add = (kid: number, common: number | null) =>
        q(
          `insert into bot.tasks (title, minutes, minutes2, days, points, sets, reps, unit, exercise, video, kind, dates, changed_at, kid_id, common, active)
           values ($1, $2, $3, $4::int[], $5, $6, $7, $8, $9, $10, $11, $12::text[]::date[], $13::timestamptz, $14, $15, $16) returning id`,
          [...values, now.toISOString(), kid, common, old?.active ?? true],
        );
      const id: number = old?.id ?? (await add(s.kid, null))[0].id;
      if (old && !all && old.common !== null) {
        // «Только этому»: у остальных задание остаётся прежним.
        await q("update bot.tasks set common = null where id = $1", [id]);
        await q("update bot.tasks set common = null where common = $1 and (select count(*) from bot.tasks where common = $1 and not deleted) < 2", [old.common]);
      }
      if (old) {
        // Добавили утро: сегодняшняя отметка остаётся у своего, вечернего времени.
        if (old.minutes2 === null && time2 === old.minutes) {
          await q("update bot.entries set slot = 1 where date = $1::date and slot = 0 and task_id in (select id from bot.tasks where id = $2 or common = $3::int)", [date, id, all ? old.common : null]);
        }
        // Время изменения трогаем только вместе с расписанием: от него зависит, напоминать ли ещё сегодня.
        await q(
          `update bot.tasks set
             changed_at = case when (minutes, coalesce(minutes2, -1), days, dates) is distinct from ($2::int, coalesce($3::int, -1), $4::int[], $12::text[]::date[])
                               then $13::timestamptz else changed_at end,
             title = $1, minutes = $2, minutes2 = $3, days = $4::int[], points = $5, sets = $6, reps = $7, unit = $8, exercise = $9, video = $10, kind = $11, dates = $12::text[]::date[]
           where (id = $14 or common = $15::int) and not deleted`,
          [...values, now.toISOString(), id, all ? old.common : null],
        );
      }
      if (all) {
        const common = old?.common ?? id;
        await q("update bot.tasks set common = $2 where id = $1", [id, common]);
        const have = await q("select kid_id from bot.tasks where common = $1 and not deleted", [common]);
        for (const k of kids) if (!have.some((h) => h.kid_id === k.id)) await add(k.id, common);
      }
      if (old) return { message: t.saved };
      const whom = all ? "" : await whose(q, s.kid);
      await tellOthers(q, tg, user, (x) => x.taskBy(esc(user.name), esc(title), [time, time2].filter((m) => m !== null).map((m) => fmtTime(m!)).join(", ")) + whom);
      return { message: t.taskAdded };
    }
    case "admin_toggle":
    case "admin_delete": {
      const task = await getTask(q, s.kid, idOf(body.id));
      if (!task) return { error: t.noTask };
      if (body.action === "admin_toggle") await q("update bot.tasks set active = $3::boolean, changed_at = $2::timestamptz where id in " + COPIES, [task.id, now.toISOString(), typeof body.on === "boolean" ? body.on : !task.active]);
      else await q("update bot.tasks set deleted = true, active = false where id in " + COPIES, [task.id]);
      return body.action === "admin_delete" ? { message: t.deleted } : {};
    }
    case "admin_purge": {
      // Бесследно: вместе с отметками и баллами. Бонус дня остаётся, только если день и без этого задания идеальный.
      const copies = await q("select id, kid_id from bot.tasks where id in " + COPIES + " and exists (select 1 from bot.tasks where id = $1 and kid_id = $2)", [idOf(body.id), s.kid]);
      for (const c of copies) {
        const dates = (await q("delete from bot.entries where task_id = $1 returning date::text as date", [c.id])).map((r) => r.date);
        await q("delete from bot.tasks where id = $1", [c.id]);
        await q(
          `delete from bot.adjustments a where a.kid_id = $3 and note = $1 and date = any($2::text[]::date[])
             and (select count(*) from bot.entries e join bot.tasks t on t.id = e.task_id
                   where t.kid_id = $3 and e.date = a.date and e.status = 'done' and t.kind in ('move', 'tidy', 'teeth')) < 2`,
          [PERFECT_NOTE, `{${dates.join(",")}}`, c.kid_id],
        );
      }
      return { message: t.deleted };
    }
    case "admin_unmark": {
      // Экран мог остаться открытым со вчера.
      if (body.date !== undefined && body.date !== date) return { error: t.dayOver };
      // Отметка снимается целиком: ни баллов, ни пропуска.
      await q("delete from bot.entries where task_id in (select id from bot.tasks where id = $1 and kid_id = $4) and date = $2::date and slot = $3", [idOf(body.id), date, body.slot === 1 ? 1 : 0, s.kid]);
      const task = await getTask(q, s.kid, idOf(body.id));
      if (!task || groupOf(task.kind) === "base") await q("delete from bot.adjustments where kid_id = $3 and note = $1 and date = $2::date", [PERFECT_NOTE, date, s.kid]);
      return { message: t.unmarked };
    }
    case "admin_reset":
      await resetProgress(q, s.kid, date);
      return { message: t.wiped };
    case "admin_settings": {
      // Приходят только изменённые поля: иначе второй родитель со старым экраном затёр бы чужую правку.
      const goal = body.goal === undefined ? s.weekly_goal : intIn(body.goal, 1, 100000);
      if (goal === null) return { error: t.badNumber };
      const text = (v: unknown, n: number) => cut(String(v ?? "").trim(), n);
      await q("update bot.kids set weekly_goal = $1, reward = $2, bonus_reward = $3 where id = $4", [goal, text(body.reward ?? s.reward, 200), text(body.bonus ?? s.bonus_reward, 200), s.kid]);
      if (body.childName === undefined) return { message: t.saved };
      const name = person(body.childName);
      if (s.kid === OWNER) await q("update bot.settings set child_name = $1 where id = 1", [name || null]);
      if (name) await q("update bot.users set name = $1 where kid_id = $2 and role = 'child'", [name, s.kid]);
      return { message: t.saved };
    }
    case "admin_adjust": {
      const n = intIn(body.points, -10000, 10000);
      if (!n) return { error: t.badNumber };
      const sign = await adjust(q, tg, s, user, date, n, cut(String(body.note ?? "").trim(), 200));
      return sign === null ? { error: t.nothingToTake } : { message: `${sign} ⭐` };
    }
    case "admin_copy":
      await q("update bot.users set test = $2 where tg_id = $1::bigint", [user.id, body.on === true]);
      user.test = body.on === true;
      return {};
    case "admin_try": {
      const task = await getTask(q, s.kid, idOf(body.id));
      if (!task) return { error: t.noTask };
      const [c] = await byRole(q, s.kid, "child");
      const kt = T(c?.lang ?? "en");
      await tg.send(user.id, `${t.tryNote}\n\n${kt.remind(named(task, c?.lang ?? "en"), task.points)}`, {
        buttons: [[{ text: kt.done, data: "try" }], [{ text: kt.snooze(s.snooze_min), data: "try" }]],
      });
      return { message: t.trySent };
    }
    case "admin_friend_ok":
      return (await acceptFriend(q, tg, user.family, idOf(body.id), now)) === null ? { error: t.friendLate } : { message: t.friendOk };
    case "admin_friend_drop":
      return (await dropFriend(q, tg, user.family, idOf(body.id), now)) === null ? { error: t.friendLate } : { message: t.deleted };
    case "admin_child": {
      // Какого ребёнка смотрит родитель. От этого зависят все остальные действия.
      if (!(await familyKids(q, s.kid)).some((k) => k.id === body.id)) return { error: t.noTask };
      await q("update bot.users set kid_id = $2 where tg_id = $1::bigint and role = 'parent'", [user.id, body.id]);
      return {};
    }
    case "admin_child_invite": {
      if (user.friend) return { error: t.noParentInvite };
      if (await teamFull(q, user.team)) return { error: t.teamFull };
      const code = newCode();
      await saveChildInvite(q, code, user.family, null);
      return { invite: startLink(s, code) ?? `/start ${code}` };
    }
    case "admin_child_drop":
      return (await dropSibling(q, tg, user, idOf(body.id))) ? { message: t.deleted } : { error: t.noParentInvite };
    case "admin_parent_invite": {
      const all = await parentsOf(q, s.kid);
      if (all[0]?.id !== user.id || all.length >= MAX_PARENTS) return { error: t.noParentInvite };
      return { invite: await inviteParent(q, s, user.family, now) };
    }
    case "admin_parent_drop":
      return (await dropParent(q, tg, user, String(body.id))) ? { message: t.deleted } : { error: t.noParentInvite };
    case "admin_invite": {
      if (user.friend) return { error: t.noParentInvite };
      const { code, link } = await makeInvite(q, s);
      return { invite: link ?? `/start ${code}` };
    }
    default:
      return { error: "unknown action" };
  }
}

// Что впереди у ребёнка: свои задания и родительские на две недели. Сегодняшние сюда не входят.
async function soonRows(q: Q, kid: number, date: string) {
  const tasks: Task[] = await q(`select ${TASK_COLS} from bot.tasks where kid_id = $1 and kind in ('parent', 'own') and active and not deleted`, [kid]);
  return tasks
    .filter((t) => !isOn(t, date))
    .map((t) => ({
      id: t.id,
      title: t.title,
      kind: t.kind,
      minutes: t.minutes,
      time: fmtTime(t.minutes),
      date: t.dates.length ? t.dates.find((d) => d > date) : [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(date, n)).find((d) => isOn(t, d)),
    }))
    .filter((t): t is typeof t & { date: string } => !!t.date && (t.kind === "own" || t.date <= addDays(date, 14)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes)
    .map(({ minutes: _minutes, ...t }) => t);
}

// ---------- Действия ребёнка: свои задания, чертежи, Город ----------

const KID_ACTIONS = ["own_task", "own_delete", "plan", "city_save", "city_back", "order_take", "order_drop", "base_time", "friend_invite", "parent_invite", "visit", "cheer"];
const OWN_LIMIT = 5;

async function kidAction(q: Q, tg: Tg, s: Settings, user: User, body: any, now: Date): Promise<{ error?: string; message?: string; invite?: string; visit?: unknown; built?: string; moved?: { who: string; gift: number } }> {
  const t = T(user.lang);
  switch (body.action) {
    case "own_task": {
      const title = String(body.title ?? "").trim();
      if (!title || title.length > 60) return { error: t.badTitle };
      const time = parseTime(String(body.time ?? ""));
      if (time === null) return { error: t.badTime };
      const today = localNow(now, s.timezone).date;
      const plan = schedule(body, today);
      if (!plan) return { error: t.badDays };
      if (!PRICES.includes(body.points)) return { error: t.badNumber };
      const [{ n }] = await q("select count(*)::int as n from bot.tasks where kid_id = $1 and kind = 'own' and not deleted and not " + ended("$2::date"), [s.kid, today]);
      if (n >= OWN_LIMIT) return { error: t.ownLimit(OWN_LIMIT) };
      await q(
        "insert into bot.tasks (title, minutes, days, points, kind, changed_at, kid_id, dates) values ($1, $2, $3::int[], $4, 'own', $5::timestamptz, $6, $7::text[]::date[])",
        [title, time, pgArray(plan.days), body.points, now.toISOString(), s.kid, `{${plan.dates.join(",")}}`],
      );
      for (const p of await byRole(q, s.kid, "parent")) await tg.send(p.id, T(p.lang).toldOwn(esc(user.name), esc(title), `${fmtTime(time)}${p.lang === "ru" || plan.dates.length ? `, ${when(plan, p.lang)}` : ""}, +${body.points} ⭐`), { silent: true });
      return { message: t.taskAdded };
    }
    case "own_delete":
      // Заработанное остаётся: удаляем только само задание.
      await q("update bot.tasks set deleted = true, active = false where id = $1 and kid_id = $2 and kind = 'own'", [idOf(body.id), s.kid]);
      return { message: t.deleted };
    case "base_time": {
      // Время базы назначает родитель; друг без родителя в боте выбирает сам.
      const time = parseTime(String(body.time ?? ""));
      if (!user.alone || time === null) return { error: t.badTime };
      const upd = await q(
        "update bot.tasks set minutes = $3, changed_at = $4::timestamptz where id = $1 and kid_id = $2 and kind in ('move', 'tidy', 'teeth') and not deleted returning id",
        [idOf(body.id), s.kid, time, now.toISOString()],
      );
      return upd.length ? { message: t.saved } : { error: t.noTask };
    }
    case "visit": {
      const visit = await visitMate(q, user.team, user.kid, s.timezone, body.id);
      return visit ? { visit: { ...visit, grid: gridOf(visit.grid) } } : { error: t.noMate };
    }
    case "cheer": {
      const r = await cheerMate(q, tg, user.team, user, s.timezone, localNow(now, s.timezone).date, body);
      return r === "ok" ? { message: t.cheerSent } : { error: r === "again" ? t.cheerOnce : t.noMate };
    }
    case "parent_invite":
      // Когда родитель уже есть, следующих зовёт он.
      return user.alone ? { invite: await inviteParent(q, s, user.family, now) } : { error: t.noParentInvite };
    case "friend_invite": {
      if (user.friend) return { error: t.noTask };
      if (await teamFull(q, user.team)) return { error: t.teamFull };
      const code = newCode();
      await q(
        `insert into bot.invites (kid_id, code, created_at) values ($1, $2, $3::timestamptz)
         on conflict (kid_id) do update set code = excluded.code, created_at = excluded.created_at`,
        [s.kid, code, now.toISOString()],
      );
      return { invite: startLink(s, code) ?? `/start ${code}` };
    }
    case "plan": {
      const plan = body.key == null ? null : PLANS.find((p) => p.key === body.key);
      if (plan === undefined || (plan && plan.level > levelOf(await totalXp(q, s.kid)).level)) return { error: t.planLocked };
      // Иначе одна постройка закрывала бы несколько чертежей сразу.
      if (user.plan_done) return plan ? { error: t.saveFirst } : {};
      user.plan = plan?.key ?? null;
      await q("update bot.users set plan = $2 where tg_id = $1::bigint", [user.id, user.plan]);
      await markPlan(q, user); // на участке уже может стоять почти готовая постройка
      return { built: user.plan_done ? await finishPlan(q, tg, s, user, user.plan!) : undefined };
    }
    case "order_take": {
      const o = offersFor(user, await cityOf(q, user.id), await totalXp(q, s.kid)).find((x) => x.who === body.who);
      if (user.wish) return { error: t.orderBusy };
      if (!o) return { error: t.orderGone };
      user.wish = o;
      await q("update bot.users set wish = $2::text::jsonb where tg_id = $1::bigint", [user.id, JSON.stringify(o)]);
      return {};
    }
    case "order_drop":
      user.wish = null;
      await q("update bot.users set wish = null where tg_id = $1::bigint", [user.id]);
      return {};
    case "city_save": {
      const order = user.wish && orderReady(user.wish, gridOf(user.build)) ? user.wish : null;
      const gift = order ? giftOf(user.kid, (await cityOf(q, user.id)).filter((c) => c.who).length) : 0;
      const key = user.plan_done ? user.plan : null;
      if (!key && usedIn(user.build) < CITY_MIN) return { error: t.smallBuild(CITY_MIN) };
      // Одним запросом: постройка не может ни пропасть, ни сохраниться дважды.
      const saved = await q(
        `with moved as (
           update bot.users set build = '', plan = null, plan_done = false, wish = case when $4::text is null then wish end where tg_id = $1::bigint and build = $2 returning tg_id
         ) insert into bot.city (tg_id, grid, plan, who, gift, lot)
           select tg_id, $2, $3, $4::text, $5::int, (select min(n) from generate_series(0, (select count(*)::int from bot.city where tg_id = $1::bigint)) n
                                   where n not in (select lot from bot.city where tg_id = $1::bigint)) from moved returning id`,
        [user.id, user.build, key, order?.who ?? null, gift],
      );
      const built = saved.length && key ? await finishPlan(q, tg, s, user, key) : undefined;
      Object.assign(user, await getUser(q, user.id));
      if (!saved.length || !order) return { message: t.inCity, built };
      for (const p of await byRole(q, s.kid, "parent")) await tg.send(p.id, `${esc(user.name)}: ${T(p.lang).movedIn(T(p.lang).who[order.who][0])}`, { silent: true });
      return { built, moved: { who: order.who, gift } };
    }
    default: {
      if (usedIn(user.build)) return { error: t.siteBusy };
      // Иначе один дом можно было бы сдавать по кругу и каждый раз получать подарок.
      if ((await cityOf(q, user.id)).some((c) => c.id === idOf(body.id) && c.who)) return { error: t.livedIn };
      await q(
        `with back as (delete from bot.city where id = $2 and tg_id = $1::bigint returning grid, plan)
         update bot.users u set build = back.grid, plan = back.plan, plan_done = back.plan is not null from back where u.tg_id = $1::bigint`,
        [user.id, idOf(body.id)],
      );
      Object.assign(user, await getUser(q, user.id));
      await markPlan(q, user);
      return {};
    }
  }
}

export async function handleApi(
  q: Q,
  tg: Tg,
  initData: string,
  body: any,
  now: Date,
  botToken: string,
): Promise<{ status: number; json: unknown }> {
  const uid = await verifyInitData(initData, botToken, Math.floor(now.getTime() / 1000));
  const user = uid ? await getUser(q, uid) : null;
  if (!user) return { status: 403, json: { error: "forbidden" } };
  if (user.waiting) return { status: 200, json: { waiting: true, lang: user.lang } };
  // Родитель действует на того ребёнка, который у него на экране, а не на выбранного с другого телефона.
  if (user.role === "parent" && typeof body?.action === "string" && body.action.startsWith("admin_") && body.kid !== undefined && body.kid !== user.kid) {
    if (!(await familyKids(q, user.kid)).some((k) => k.id === body.kid)) return { status: 400, json: { error: T(user.lang).noKid } };
    await q("update bot.users set kid_id = $2 where tg_id = $1::bigint and role = 'parent'", [user.id, body.kid]);
    Object.assign(user, await getUser(q, user.id));
  }
  let s = await getSettings(q, user.kid);
  const ln = localNow(now, s.timezone);
  let message: string | undefined;
  let invite: string | undefined;
  let built: string | undefined;
  let moved: unknown;
  let visit: unknown;

  if (body?.action === "done") {
    if (user.role !== "child") return { status: 403, json: { error: T(user.lang).childOnly } };
    const task = await getTask(q, s.kid, idOf(body.taskId));
    const slot = body.slot === 1 ? 1 : 0;
    if (!task || !task.active || !isOn(task, ln.date) || (slot === 1 && task.minutes2 === null)) return { status: 400, json: { error: T(user.lang).noTask } };
    const opens = opensAt(slot === 1 ? task.minutes2! : task.minutes);
    if (ln.minutes < opens) return { status: 400, json: { error: T(user.lang).tooEarly(fmtTime(opens)) } };
    message = (await markDone(q, tg, s, user, task, ln.date, slot, now)).message;
  } else if (body?.action === "undo") {
    if (user.role !== "child") return { status: 403, json: { error: T(user.lang).childOnly } };
    const task = await getTask(q, s.kid, idOf(body.taskId));
    if (!task || !(await undoDone(q, tg, s, user, task, ln.date, body.slot === 1 ? 1 : 0, now))) return { status: 400, json: { error: T(user.lang).undoLate(UNDO_MIN) } };
    message = T(user.lang).unmarked;
  } else if (body?.action === "skin" && SKINS.includes(body.skin)) {
    await q("update bot.users set skin = $2 where tg_id = $1::bigint", [user.id, body.skin]);
    user.skin = body.skin;
  } else if (body?.action === "lang" && (body.lang === "ru" || body.lang === "en")) {
    await q("update bot.users set lang = $2 where tg_id = $1::bigint", [user.id, body.lang]);
    user.lang = body.lang;
  } else if (body?.action === "build") {
    const xp = await totalXp(q, s.kid);
    const old = gridOf(user.build);
    const grid = String(body.grid ?? "");
    if (user.role !== "child" || (body.wipes ?? s.wipes) !== s.wipes || !validGrid(grid, old, xp, await budgetOf(q, s.kid, xp, await cityOf(q, user.id)), user.plans)) return { status: 400, json: { error: T(user.lang).noBlocks } };
    await q("update bot.users set build = $2 where tg_id = $1::bigint", [user.id, grid]);
    user.build = grid;
    await markPlan(q, user);
    if (user.plan_done) built = await finishPlan(q, tg, s, user, user.plan!);
  } else if (typeof body?.action === "string" && KID_ACTIONS.includes(body.action)) {
    if (user.role !== "child") return { status: 403, json: { error: T(user.lang).childOnly } };
    const r = await kidAction(q, tg, s, user, body, now);
    if (r.error) return { status: 400, json: { error: r.error } };
    message = r.message;
    invite = r.invite;
    visit = r.visit;
    built = r.built;
    moved = r.moved;
  } else if (typeof body?.action === "string" && body.action.startsWith("admin_")) {
    if (user.role !== "parent") return { status: 403, json: { error: "forbidden" } };
    // Ответ потерялся, и родитель нажал ещё раз: действие уже выполнено.
    const rid = typeof body.rid === "string" ? body.rid.slice(0, 80) : null;
    const again = rid && (await q("select 1 as x from bot.users where tg_id = $1::bigint and last_rid = $2", [user.id, rid])).length > 0;
    const r: Awaited<ReturnType<typeof adminAction>> = again ? { message: T(user.lang).saved } : await adminAction(q, tg, user, s, body, ln.date, now);
    if (r.error) return { status: 400, json: { error: r.error } };
    if (rid && !again) await q("update bot.users set last_rid = $2 where tg_id = $1::bigint", [user.id, rid]);
    if (body.action === "admin_task") await syncTeam(q, user.team, s.timezone, now);
    message = r.message;
    invite = r.invite;
    Object.assign(user, await getUser(q, user.id));
    s = await getSettings(q, user.kid);
  }

  const w = await weekStats(q, s, ln.date);
  const xp = await totalXp(q, s.kid);
  // Родитель видит стройку ребёнка.
  const [first] = await byRole(q, s.kid, "child");
  const child = first ? await getUser(q, first.id) : null;
  const kid = user.role === "child" ? user : (child ?? user);
  const city = await cityOf(q, kid.id);
  const left = await starsLeft(q, s.kid, ln.date);
  const st = await streakInfo(q, s.kid, ln.date);
  const today = (await todayRows(q, s.kid, ln.date, ln.dow)).map((r) => ({
    late: r.status !== "done" && r.status !== "missed" && isLate(s, now, r.minutes, r.changed), // ещё можно, но за половину
    id: r.id,
    slot: r.slot,
    title: r.title,
    sets: r.sets,
    reps: r.reps,
    unit: r.unit,
    exercise: r.exercise,
    video: r.video,
    time: fmtTime(r.minutes),
    kind: r.kind,
    points: r.status === "done" ? r.got : gain(r, left, isLate(s, now, r.minutes, r.changed)),
    status: r.status,
    opens: fmtTime(opensAt(r.minutes)),
    wait: Math.max(0, opensAt(r.minutes) - ln.minutes), // минут до открытия
    undo: r.status === "done" ? Math.max(0, Math.round(r.done_at + UNDO_MIN * 60 - now.getTime() / 1000)) : 0, // секунд, пока можно отменить
  }));
  return {
    status: 200,
    json: {
      message,
      invite,
      built,
      moved,
      visit,
      // Карта: родитель друга видит только своего ребёнка.
      map: body?.action === "map" ? (await mapData(q, user.team, s.kid, s.timezone, user.friend && user.role === "parent")).map((m) => ({ ...m, grid: gridOf(m.grid) })) : undefined,
      team: user.role === "child" ? await teamData(q, user.team, user.kid, s.timezone, ln.date) : undefined,
      role: user.role,
      test: user.role === "parent" && user.test,
      admin: user.role === "parent" ? await adminData(q, s, user, child, ln.date) : undefined,
      name: user.name,
      friend: user.alone,
      friends: user.role === "child" && !user.friend ? (await friendsOf(q, user.family)).map(({ name, waiting }) => ({ name, waiting })) : undefined,
      skin: user.skin,
      lang: user.lang,
      level: levelOf(xp),
      week: { total: w.total, goal: w.goal, reward: s.reward, bonus: s.bonus_reward, missed: w.missed, first: firstWeek(s, ln.date) },
      streak: st.cur,
      // Сколько набрано и сколько можно за сегодня; у своих заданий — дневной предел.
      stars: Object.fromEntries((Object.keys(CAP) as Group[]).map((g) => {
        const list = today.filter((r) => groupOf(r.kind) === g);
        const sum = (rows: typeof today) => rows.reduce((n, r) => n + r.points, 0);
        return [g, g === "own" ? { got: CAP.own - left.own, max: CAP.own } : { got: sum(list.filter((r) => r.status === "done")), max: sum(list) }];
      })),
      badges: await badges(q, s, ln.date, kid),
      // budget — блоки для этого участка: те, что стоят в Городе, уже вычтены.
      build: {
        grid: gridOf(kid.build),
        wipes: s.wipes,
        size: GRID.size,
        height: GRID.height,
        budget: await budgetOf(q, s.kid, xp, city),
        unlock: UNLOCK,
        plan: kid.plan,
        planDone: kid.plan_done,
        planEnough: PLAN_ENOUGH,
        plans: PLANS.map((p) => ({ ...p, done: kid.plans.includes(p.key) })),
        city,
        cityMin: CITY_MIN,
        order: kid.wish,
        offers: kid.wish || kid.role !== "child" ? [] : offersFor(kid, city, xp),
      },
      date: ln.date,
      today,
      soon: user.role === "child" ? await soonRows(q, s.kid, ln.date) : undefined,
    },
  };
}
