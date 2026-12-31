// Команда: доска недели, общий сундук, упражнение недели, гости. В зачёт идёт только база — она у всех одинаковая.
import { streakInfo, totalXp } from "./app.ts";
import type { Q, Tg } from "./app.ts";
import { levelOf } from "./game.ts";
import { loadText, T } from "./i18n.ts";
import { addDays, dowOf, localNow, weekStart } from "./time.ts";

const DAILY = 3; // базовых отметок в день
const SHARE = 0.6; // какая доля отметок команды открывает сундук
export const CHEST_BLOCKS = 10;
export const CHEERS = ["wow", "nice", "idea"];
const BASE = "kind in ('move', 'tidy', 'teeth') and not deleted";
const ALL_DAYS = "{1,2,3,4,5,6,7}";

// Упражнения без инвентаря, по одному на неделю.
const MOVES = [
  { exercise: "squat", sets: 2, reps: 12, unit: "reps", ru: "Приседания", en: "Squats" },
  { exercise: "plank", sets: 2, reps: 20, unit: "sec", ru: "Планка", en: "Plank" },
  { exercise: "jacks", sets: 2, reps: 20, unit: "reps", ru: "Прыжки ноги врозь", en: "Jumping jacks" },
  { exercise: "bridge", sets: 2, reps: 12, unit: "reps", ru: "Мостик", en: "Glute bridge" },
  { exercise: "pushup", sets: 2, reps: 8, unit: "reps", ru: "Отжимания", en: "Push-ups" },
  { exercise: "lunge", sets: 2, reps: 10, unit: "reps", ru: "Выпады", en: "Lunges" },
  { exercise: "stretch", sets: 2, reps: 20, unit: "sec", ru: "Растяжка", en: "Stretching" },
];
const moveOf = (week: string) => MOVES[Math.floor(Date.parse(week) / 604800000) % MOVES.length];
const nameOf = (m: (typeof MOVES)[number], lang: string) => (lang === "en" ? m.en : m.ru);

interface Member {
  id: number;
  tg: string;
  name: string;
  skin: string;
  lang: string;
  build: string;
  since: string | null; // день вступления; null — с самого начала
}

async function teamOf(q: Q, owner: number, tz: string): Promise<Member[]> {
  const rows = await q(
    `select k.id, u.tg_id::text as tg, u.name, u.skin, u.lang, u.build, extract(epoch from k.approved_at)::float8 as at, k.started::text as started
       from bot.kids k
       join lateral (select * from bot.users where kid_id = k.id and role = 'child' order by created_at limit 1) u on true
      where k.approved and (k.id = $1 or k.invited_by = $1) order by k.id`,
    [owner],
  );
  return rows.map(({ at, started, ...m }) => ({ ...m, since: started ? started : at === null ? null : localNow(new Date(at * 1000), tz).date }));
}

// Есть ли в команде кто-то кроме братьев и сестёр: только тогда база и упражнение недели общие для всех.
export const hasTeam = async (q: Q, owner: number): Promise<boolean> =>
  (await q("select 1 as x from bot.kids where invited_by = $1 and approved and sibling_of is null limit 1", [owner])).length > 0;

// Блоки за открытые сундуки.
export const teamBlocks = async (q: Q, kid: number): Promise<number> =>
  CHEST_BLOCKS * (await q("select count(*)::int as n from bot.team_weeks where kid_id = $1 and chest", [kid]))[0].n;

// В команде база ежедневная, а упражнение общее. Повторный вызов ничего не меняет.
export async function syncTeam(q: Q, owner: number, tz: string, now: Date): Promise<void> {
  const iso = now.toISOString();
  if (!(await hasTeam(q, owner))) {
    await q(
      `update bot.tasks t set days = x.days,
              changed_at = case when t.days = x.days then t.changed_at else $2::timestamptz end,
              title = case when t.kind = 'move' then x.title else t.title end,
              exercise = case when t.kind = 'move' then x.exercise else t.exercise end,
              sets = case when t.kind = 'move' then x.sets else t.sets end,
              reps = case when t.kind = 'move' then x.reps else t.reps end,
              unit = case when t.kind = 'move' then x.unit else t.unit end,
              video = case when t.kind = 'move' then x.video else t.video end
         from bot.kids k, jsonb_to_recordset(k.solo) as x(id int, title text, days int[], exercise text, sets int, reps int, unit text, video text)
         join bot.tasks was on was.id = x.id
        where k.id = $1 and (t.id = was.id or t.common = was.common) and t.kind in ('move', 'tidy', 'teeth')`,
      [owner, iso],
    );
    await q("update bot.kids set solo = null where id = $1 and solo is not null", [owner]);
    return;
  }
  await q(
    `update bot.kids set solo = (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title, 'days', days, 'exercise', exercise,
              'sets', sets, 'reps', reps, 'unit', unit, 'video', video)), '[]') from bot.tasks
                where kid_id in (select id from bot.kids where id = $1 or sibling_of = $1) and ${BASE})
      where id = $1 and solo is null`,
    [owner],
  );
  await q(
    `update bot.tasks set days = '${ALL_DAYS}', changed_at = $2::timestamptz
      where ${BASE} and days <> '${ALL_DAYS}' and kid_id in (select id from bot.kids where approved and (id = $1 or invited_by = $1))`,
    [owner, iso],
  );
  const m = moveOf(weekStart(localNow(now, tz).date));
  for (const k of await teamOf(q, owner, tz)) {
    await q(
      `update bot.tasks set title = $2, exercise = $3, sets = $4, reps = $5, unit = $6, video = null
        where kid_id = $1 and kind = 'move' and not deleted
          and (title, exercise, sets, reps, unit, video) is distinct from ($2::text, $3::text, $4::int, $5::int, $6::text, null::text)`,
      [k.id, nameOf(m, k.lang), m.exercise, m.sets, m.reps, m.unit],
    );
  }
}

interface Score extends Member {
  marks: number;
  possible: number;
  days: number; // дней хотя бы с одной отметкой
}

// Сколько отметок возможно у ребёнка за неделю, начиная с дня from. С друзьями база ежедневная,
// а в одной семье дни задаёт родитель.
async function possibleOf(q: Q, owner: number): Promise<(kid: number, from: string, end: string) => number> {
  const days: { kid_id: number; days: number[] }[] | null = (await hasTeam(q, owner))
    ? null
    : await q(`select kid_id, days from bot.tasks where ${BASE} and active and kid_id in (select id from bot.kids where id = $1 or invited_by = $1)`, [owner]);
  return (kid, from, end) => {
    let n = 0;
    for (let d = from; d <= end; d = addDays(d, 1)) n += days ? days.filter((t) => t.kid_id === kid && t.days.includes(dowOf(d))).length : DAILY;
    return n;
  };
}

// Отметки базы за неделю. Утро и вечер одного задания — одна отметка, иначе максимум был бы разным.
async function scores(q: Q, owner: number, team: Member[], week: string): Promise<Score[]> {
  const end = addDays(week, 6);
  const rows = await q(
    `select t.kid_id, e.date::text as date, count(distinct t.kind)::int as n from bot.entries e join bot.tasks t on t.id = e.task_id
      where t.kid_id = any($1::int[]) and t.kind in ('move', 'tidy', 'teeth') and e.status = 'done' and e.date between $2::date and $3::date
      group by t.kid_id, e.date`,
    [`{${team.map((m) => m.id).join(",")}}`, week, end],
  );
  const possible = await possibleOf(q, owner);
  return team.map((m) => {
    const mine = rows.filter((r) => r.kid_id === m.id);
    const from = m.since && m.since > week ? m.since : week;
    const marks = mine.reduce((n, r) => n + r.n, 0);
    return { ...m, marks, possible: Math.max(marks, possible(m.id, from, end)), days: mine.length };
  });
}
const sum = (list: Score[]) => {
  const possible = list.reduce((n, m) => n + m.possible, 0);
  return { marks: list.reduce((n, m) => n + m.marks, 0), possible, goal: Math.ceil(possible * SHARE) };
};

// Звания: больше всех, лучший рост, самый ровный. У ребёнка одно звание, чтобы хватило не только лидеру.
function titles(list: Score[], before: Map<number, number>): Map<number, string> {
  const out = new Map<number, string>();
  const give = (title: string, value: (m: Score) => number, min: number) => {
    const rest = list.filter((m) => !out.has(m.id));
    const best = Math.max(...rest.map(value));
    if (best >= min) for (const m of rest) if (value(m) === best) out.set(m.id, title);
  };
  give("most", (m) => m.marks, 1);
  give("growth", (m) => (before.has(m.id) ? m.marks - before.get(m.id)! : 0), 1);
  give("steady", (m) => m.days, 4);
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Итог прошлой недели — в понедельник с 08:00, один раз.
export async function settleTeam(q: Q, tg: Tg, owner: number, tz: string, now: Date): Promise<void> {
  const ln = localNow(now, tz);
  if (ln.dow !== 1 || ln.minutes < 8 * 60) return;
  const week = addDays(ln.date, -7);
  if ((await q("select 1 as x from bot.team_weeks where kid_id = $1 and week_start = $2::date", [owner, week])).length) return;
  const list = (await scores(q, owner, await teamOf(q, owner, tz), week)).filter((m) => m.possible > 0);
  if (list.length < 2) return;
  const total = sum(list);
  const chest = total.marks >= total.goal;
  const before = await q("select kid_id, marks from bot.team_weeks where week_start = $1::date", [addDays(week, -7)]);
  const won = titles(list, new Map(before.map((r) => [r.kid_id, r.marks])));
  // Одной вставкой: сундук не может ни потеряться, ни открыться дважды.
  const saved = await q(
    `insert into bot.team_weeks (kid_id, week_start, marks, possible, title, chest)
     select kid_id, $2::date, marks, possible, title, $3::boolean from jsonb_to_recordset($1::text::jsonb) as x(kid_id int, marks int, possible int, title text)
     on conflict do nothing returning kid_id`,
    [JSON.stringify(list.map((m) => ({ kid_id: m.id, marks: m.marks, possible: m.possible, title: won.get(m.id) ?? null }))), week, chest],
  );
  if (!total.marks) return;
  const next = (await hasTeam(q, owner)) ? moveOf(ln.date) : null;
  for (const m of list.filter((x) => saved.some((r) => r.kid_id === x.id))) {
    const t = T(m.lang);
    const lines = ["most", "growth", "steady"]
      .map((k) => [k, list.filter((x) => won.get(x.id) === k).map((x) => esc(x.name)).join(", ")])
      .filter(([, names]) => names)
      .map(([k, names]) => `${t.titles[k]}: <b>${names}</b>`);
    await tg.send(m.tg, [
      `<b>${t.teamSum}</b>`,
      t.teamScore(total.marks, total.possible),
      chest ? t.teamOpen(CHEST_BLOCKS) : t.teamClosed(total.goal),
      ...lines,
      ...(next ? [t.teamMove(`${nameOf(next, m.lang)} — ${loadText(m.lang, next.sets, next.reps, next.unit)}`)] : []),
    ].join("\n"));
  }
}

// Доска для мини-приложения. Личные задания, звёзды и награды друзей сюда не попадают.
export async function teamData(q: Q, owner: number, me: number, tz: string, date: string) {
  const team = await teamOf(q, owner, tz);
  if (team.length < 2) return undefined;
  const week = weekStart(date);
  const list = await scores(q, owner, team, week);
  const last = await q("select kid_id, title from bot.team_weeks where week_start = $1::date and title is not null", [addDays(week, -7)]);
  const sent = await q("select to_kid from bot.cheers where from_kid = $1 and date = $2::date", [me, date]);
  const got = await q("select kind, count(*)::int as n from bot.cheers where to_kid = $1 group by kind", [me]);
  const members = [];
  for (const m of list) {
    members.push({
      id: m.id,
      name: m.name,
      skin: m.skin,
      me: m.id === me,
      level: levelOf(await totalXp(q, m.id)).level,
      streak: (await streakInfo(q, m.id, date)).cur,
      marks: m.marks,
      possible: m.possible,
      title: last.find((r) => r.kid_id === m.id)?.title ?? null,
      cheered: sent.some((r) => r.to_kid === m.id),
    });
  }
  members.sort((a, b) => b.marks - a.marks || a.id - b.id);
  return { ...sum(list), blocks: CHEST_BLOCKS, members, cheers: Object.fromEntries(got.map((r) => [r.kind, r.n])) };
}

const mateOf = async (q: Q, owner: number, me: number, tz: string, id: unknown) =>
  (await teamOf(q, owner, tz)).find((m) => m.id === id && m.id !== me);

// Постройки друга: участок и Город.
export async function visitMate(q: Q, owner: number, me: number, tz: string, id: unknown) {
  const m = await mateOf(q, owner, me, tz, id);
  return m && { id: m.id, name: m.name, grid: m.build, city: await q("select grid, plan, who from bot.city where tg_id = $1::bigint order by id", [m.tg]) };
}

// Общая карта: Город каждого в команде. Порядок у всех одинаковый, поэтому острова стоят на своих местах.
export async function mapData(q: Q, owner: number, me: number, tz: string, onlyMe: boolean) {
  const team = (await teamOf(q, owner, tz)).filter((m) => m.id === me || !onlyMe);
  const city = await q("select tg_id::text as tg, id, grid, plan, lot, who from bot.city where tg_id = any($1::text[]::bigint[]) order by id", [`{${team.map((m) => m.tg).join(",")}}`]);
  const out = [];
  for (const m of team) {
    out.push({
      id: m.id,
      name: m.name,
      me: m.id === me,
      level: levelOf(await totalXp(q, m.id)).level,
      grid: m.build,
      city: city.filter((c) => c.tg === m.tg).map(({ tg: _tg, ...c }) => c),
    });
  }
  return out;
}

export async function cheerMate(q: Q, tg: Tg, owner: number, me: { kid: number; name: string }, tz: string, date: string, body: any): Promise<"ok" | "again" | "none"> {
  const m = await mateOf(q, owner, me.kid, tz, body.id);
  if (!m || !CHEERS.includes(body.kind)) return "none";
  const saved = await q(
    "insert into bot.cheers (from_kid, to_kid, date, kind) values ($1, $2, $3::date, $4) on conflict do nothing returning kind",
    [me.kid, m.id, date, body.kind],
  );
  if (!saved.length) return "again";
  const t = T(m.lang);
  await tg.send(m.tg, t.cheerGot(esc(me.name), t.cheers[body.kind]), { silent: true });
  return "ok";
}
