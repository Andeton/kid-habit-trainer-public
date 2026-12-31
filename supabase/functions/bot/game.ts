// Игровые правила и проверка подписи мини-приложения. Без зависимостей.

export interface Level {
  level: number;
  xp: number;
  cur: number; // опыт внутри текущего уровня
  need: number; // сколько нужно на весь уровень
}

// Уровень n → n+1 стоит 40·n звёзд. Пороги: 40, 120, 240, 400, 600…
export function levelOf(xp: number): Level {
  let level = 1;
  while (20 * level * (level + 1) <= xp) level++;
  const base = 20 * (level - 1) * level;
  return { level, xp, cur: xp - base, need: 20 * level * (level + 1) - base };
}

// ---------- Звёзды ----------

export type Kind = "move" | "tidy" | "teeth" | "parent" | "own";
export type Group = "base" | "parent" | "own";
export const BASE_KINDS = ["move", "tidy", "teeth"];
export const groupOf = (kind: string): Group => (kind === "parent" || kind === "own" ? kind : "base");
export const BASE_PRICE = 10;
export const PRICES = [5, 10, 15]; // лёгкое, среднее, трудное: из них ребёнок выбирает цену своих заданий
export const MAX_PRICE = 100;
// Предел звёзд в день есть только у своих заданий: иначе выгоднее завести десяток мелких.
// Цену остальных ставит родитель, срезать её нельзя.
export const CAP: Record<Group, number> = { base: Infinity, parent: Infinity, own: 15 };
// Опоздал, но сделал в тот же день — половина звёзд.
export const latePrice = (points: number) => Math.ceil(points / 2);
export const maxPrice = (kind: string) => Math.min(MAX_PRICE, CAP[groupOf(kind)]);

// Серия по дням от старых к новым. Один пропуск в неделю её не рвёт.
export function streaks(days: { week: string; done: boolean; missed: number }[]): { cur: number; best: number; spared: string[] } {
  let cur = 0;
  let best = 0;
  const spared: string[] = [];
  for (const d of days) {
    if (d.missed) {
      if (!cur || d.missed > 1 || spared.includes(d.week)) {
        cur = 0;
        continue;
      }
      spared.push(d.week);
    }
    if (d.done) best = Math.max(best, ++cur);
  }
  return { cur, best, spared };
}

const enc = new TextEncoder();

async function hmac(key: BufferSource, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return await crypto.subtle.sign("HMAC", k, enc.encode(data));
}

// Проверяет initData из Telegram WebApp. Возвращает id пользователя или null.
export async function verifyInitData(initData: string, botToken: string, nowSec: number): Promise<string | null> {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const check = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  const sig = [...new Uint8Array(await hmac(secret, check))].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (sig.length !== hash.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff !== 0) return null;
  const authDate = Number(params.get("auth_date"));
  if (!authDate || nowSec - authDate > 86400) return null;
  try {
    const id = JSON.parse(params.get("user") ?? "{}").id;
    return id ? String(id) : null;
  } catch {
    return null;
  }
}
