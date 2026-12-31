// Чистые функции для дат и времени. Даты — строки YYYY-MM-DD в часовом поясе семьи.

export interface LocalNow {
  date: string;
  minutes: number; // минут от полуночи
  dow: number; // 1 = пн … 7 = вс
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function localNow(now: Date, tz: string): LocalNow {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, minutes: Number(get("hour")) * 60 + Number(get("minute")), dow: dowOf(date) };
}

function toUtc(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date: string, n: number): string {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dowOf(date: string): number {
  return toUtc(date).getUTCDay() || 7;
}

export function weekStart(date: string): string {
  return addDays(date, 1 - dowOf(date));
}

export function parseTime(s: string): number | null {
  const m = /^\s*(\d{1,2})[:.\s](\d{2})\s*$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function fmtTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const DAY_NAMES = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];
const FULL_DAYS = [["пон", "mon"], ["вто", "tue"], ["сре", "сред", "wed"], ["чет", "thu"], ["пят", "fri"], ["суб", "sat"], ["вос", "sun"]];

export function parseDays(input: string): number[] | null {
  const s = input.toLowerCase().trim();
  if (!s) return null;
  if (/^(все|каждый день|ежедневно|every day|daily)$/.test(s)) return [1, 2, 3, 4, 5, 6, 7];
  if (/^через день/.test(s)) return [1, 3, 5, 7];
  if (/^(будни|по будням)$/.test(s)) return [1, 2, 3, 4, 5];
  if (/^(выходные|по выходным)$/.test(s)) return [6, 7];
  const idx = (t: string) => {
    // Полные названия и английские сокращения: «понедельник», «среда», «mon».
    const full = FULL_DAYS.findIndex((names) => names.some((n) => t.startsWith(n)));
    if (full >= 0) return full + 1;
    const i = DAY_NAMES.indexOf(t);
    if (i >= 0) return i + 1;
    return /^[1-7]$/.test(t) ? Number(t) : 0;
  };
  const out = new Set<number>();
  for (const token of s.split(/[\s,;]+/).filter(Boolean)) {
    const range = token.split(/[-–—]/);
    if (range.length === 2) {
      const a = idx(range[0]);
      const b = idx(range[1]);
      if (!a || !b || a > b) return null;
      for (let i = a; i <= b; i++) out.add(i);
    } else {
      const a = idx(token);
      if (!a) return null;
      out.add(a);
    }
  }
  return out.size ? [...out].sort((a, b) => a - b) : null;
}

// Проверяет строку ГГГГ-ММ-ДД: такой день должен существовать.
export const isDate = (v: unknown): v is string => typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(toUtc(v).getTime()) && addDays(v, 0) === v;

// «5 янв., 12 янв. и ещё 3».
export function fmtDates(dates: string[], lang = "ru"): string {
  const one = (d: string) => toUtc(d).toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", { timeZone: "UTC", day: "numeric", month: "short" });
  const rest = dates.length - 3;
  return dates.slice(0, 3).map(one).join(", ") + (rest > 0 ? (lang === "ru" ? ` и ещё ${rest}` : ` and ${rest} more`) : "");
}

export function fmtDays(days: number[]): string {
  const d = [...days].sort((a, b) => a - b);
  if (d.length === 7) return "каждый день";
  if (d.join() === "1,2,3,4,5") return "пн–пт";
  if (d.join() === "6,7") return "сб–вс";
  return d.map((i) => DAY_NAMES[i - 1]).join(", ");
}
