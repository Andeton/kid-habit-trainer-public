// Заказы жителей: кто просит дом и каким он должен быть. Без базы и сети.
// Проверка условий повторена в webapp/orders.js, совпадение сверяет тест.

export interface Need {
  t: "blocks" | "max" | "floors" | "roof" | "mat" | "colors" | "mirror";
  n: number;
  m?: string; // материал
}
export interface Order {
  who: string;
  needs: Need[];
}

// Сколько уже есть. Клетка = y * 64 + z * 8 + x.
export function have(need: Need, g: string): number {
  const at: number[] = [];
  for (let i = 0; i < g.length; i++) if (g[i] !== ".") at.push(i);
  switch (need.t) {
    case "blocks":
    case "max":
      return at.length;
    case "floors":
      return at.length ? (at[at.length - 1] >> 6) + 1 : 0;
    case "roof": // место под крышей: пустая клетка на земле, над которой есть блок
      return new Set(at.filter((i) => i >= 64 && g[i & 63] === ".").map((i) => i & 63)).size;
    case "mat":
      return at.filter((i) => g[i] === need.m).length;
    case "colors":
      return new Set(at.map((i) => g[i])).size;
    default: { // одинаковые половины: форма, а не цвет
      const same = (axis: (i: number) => number, flip: (i: number, v: number) => number) => {
        const v = at.map(axis), sum = Math.min(...v) + Math.max(...v);
        return at.every((i) => (g[flip(i, sum - axis(i))] ?? ".") !== ".");
      };
      const x = (i: number) => i % 8, z = (i: number) => (i >> 3) % 8;
      return at.length && (same(x, (i, v) => i - x(i) + v) || same(z, (i, v) => i + (v - z(i)) * 8)) ? 1 : 0;
    }
  }
}
export const met = (need: Need, g: string) => (need.t === "max" ? have(need, g) <= need.n : have(need, g) >= need.n);
export const orderReady = (o: Order, g: string) => o.needs.every((n) => met(n, g));

const blocks = (n: number): Need => ({ t: "blocks", n });
const floors = (n: number): Need => ({ t: "floors", n });
const roof = (n: number): Need => ({ t: "roof", n });
const mat = (m: string, n: number): Need => ({ t: "mat", m, n });

// t — ступень трудности 0…3, r — случайное число, mats и decor — что ребёнку уже открыто.
type Make = (t: number, r: number, mats: string[], decor: string[]) => Need[] | null;
const MAKE: Record<string, Make> = {
  fish: (t, r) => [blocks(16 + t + (r % 3)), floors(t > 1 ? 4 : 3)],
  garden: (t, r) => [blocks(15 + t + (r % 3)), mat("1", 6 + 2 * t)],
  music: (t, r) => [blocks(15 + t + (r % 3)), roof(4 + 2 * t)],
  star: (t) => [blocks(15), { t: "max", n: 24 - 2 * t }, floors(t > 1 ? 6 : 5)],
  post: (t, r) => [blocks(15 + t + (r % 3)), roof(3 + t), floors(3)],
  twins: (t, r) => [blocks(16 + t + (r % 3)), { t: "mirror", n: 1 }, ...(t ? [floors(3)] : [])],
  paint: (t, r, mats, decor) => (mats.length < 3 ? null : [blocks(15 + t + (r % 3)), { t: "colors", n: Math.min(mats.length + decor.length, 3 + t) }]),
  baker: (t, r, mats) => (mats.length < 3 ? null : [blocks(17 + t), mat(mats[2 + (r % (mats.length - 2))], 7 + t), roof(2 + t)]),
  guard: (t, r, _mats, decor) => (!decor.length ? null : [blocks(16 + t), mat(decor[r % decor.length], 1 + (t > 0 ? 1 : 0)), floors(3)]),
};
export const RESIDENTS = Object.keys(MAKE);

function hash(...a: number[]): number {
  let h = 2166136261;
  for (const v of a) {
    h = Math.imul(h ^ v, 16777619);
    h = Math.imul(h ^ (h >>> 13), 1540483477);
  }
  return (h ^ (h >>> 15)) >>> 0;
}

export const tierOf = (done: number) => Math.min(3, Math.floor(done / 4));

// Два заказа на выбор. moved — кто уже въехал, по порядку: от этого зависит и трудность, и кто придёт.
// Нигде не хранятся: при тех же данных получаются те же самые.
export function offers(kid: number, moved: string[], mats: string[], decor: string[]): Order[] {
  const n = moved.length, t = tierOf(n), recent = moved.slice(-3), out: Order[] = [];
  const queue = RESIDENTS.filter((w) => !recent.includes(w)).map((w, i) => ({ w, k: hash(kid, n, i) })).sort((a, b) => a.k - b.k);
  for (const { w, k } of queue) {
    const needs = MAKE[w](t, k >>> 4, mats, decor);
    if (needs) out.push({ who: w, needs });
    if (out.length === 2) break;
  }
  return out;
}

// Подарок — сюрприз: от 3 до 8 блоков.
export const giftOf = (kid: number, done: number) => 3 + (hash(kid, done, 77) % 6);
