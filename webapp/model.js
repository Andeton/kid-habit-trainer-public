// Движок построек: из блоков, которые поставил ребёнок, собирает детальное здание.
// Готовых моделей нет: стены, окна, крыши, арки и вода выводятся из самих блоков, поэтому пропуск или лишний блок меняет результат.
// Здесь только геометрия (массивы вершин), рисует её town.js.
const Model = (() => {
  const N = 8, H = 6;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const rgbs = {};
  // Цвет вершин — в линейном пространстве, этого ждёт three.js.
  const rgb = (hex) => rgbs[hex] || (rgbs[hex] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }));
  const tone = (hex, f) => "#" + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
  // Постоянная «случайность»: одна и та же постройка всегда выглядит одинаково.
  const hash = (...a) => { let h = 2166136261; for (const v of a) { h = Math.imul(h ^ (v + 101), 16777619); h ^= h >>> 13; } return ((h >>> 0) % 10007) / 10007; };

  // Приёмник граней: solid — обычные, glass — окна, lamp — огни. at сдвигает и поворачивает всё, что рисуется дальше.
  function sink() {
    const s = { solid: { p: [], n: [], c: [] }, glass: { p: [], n: [], c: [] }, lamp: { p: [], n: [], c: [] } };
    let X = 0, Y = 0, Z = 0, C = 1, S = 0, K = 1, out = s.solid;
    s.at = (x, y, z, r = 0, k = 1) => { X = x; Y = y; Z = z; C = Math.cos(r); S = Math.sin(r); K = k; };
    s.to = (name) => { out = s[name]; };
    s.point = (x, y, z) => [X + (x * C + z * S) * K, Y + y * K, Z + (z * C - x * S) * K];
    // Многоугольник; hint — куда он должен смотреть.
    s.face = (pts, hint, col) => {
      const [a, b, c] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n);
      if (l < 1e-9) return;
      const flip = n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0, k = (flip ? -1 : 1) / l;
      n = [n[0] * k, n[1] * k, n[2] * k];
      const nn = [n[0] * C + n[2] * S, n[1], n[2] * C - n[0] * S], list = flip ? [...pts].reverse() : pts, col3 = rgb(col), P = list.map((q) => s.point(...q));
      for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { out.p.push(...q); out.n.push(...nn); out.c.push(...col3); }
    };
    s.box = (x, y, z, w, h, d, col, bottom) => {
      const a = x + w, b = y + h, c = z + d;
      s.face([[a, y, z], [a, b, z], [a, b, c], [a, y, c]], [1, 0, 0], col);
      s.face([[x, y, z], [x, b, z], [x, b, c], [x, y, c]], [-1, 0, 0], col);
      s.face([[x, y, c], [a, y, c], [a, b, c], [x, b, c]], [0, 0, 1], col);
      s.face([[x, y, z], [a, y, z], [a, b, z], [x, b, z]], [0, 0, -1], col);
      s.face([[x, b, z], [a, b, z], [a, b, c], [x, b, c]], [0, 1, 0], col);
      if (bottom) s.face([[x, y, z], [a, y, z], [a, y, c], [x, y, c]], [0, -1, 0], col);
    };
    // Усечённый конус на n граней: шпили, вёдра, стволы, кроны.
    s.cone = (x, y, z, r0, r1, h, col, n = 8, cap = true) => {
      const pt = (i, r, yy) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; };
      for (let i = 0; i < n; i++) {
        const a = ((i + 1) / n) * Math.PI * 2, c = i % 2 && r1 < 0.05 ? tone(col, 0.92) : col;
        s.face(r1 > 0.01 ? [pt(i, r0, y), pt(i + 1, r0, y), pt(i + 1, r1, y + h), pt(i, r1, y + h)] : [pt(i, r0, y), pt(i + 1, r0, y), [x, y + h, z]], [Math.cos(a), 0.01, Math.sin(a)], c);
      }
      if (cap && r1 > 0.01) s.face(Array.from({ length: n }, (_, i) => pt(i, r1, y + h)), [0, 1, 0], col);
    };
    return s;
  }

  const TRIM = "#f4ead2", STONE = "#a7a59d", WOOD = "#7a5130", LEAF = "#4fa04a", IRON = "#4b4f58", GOLD = "#f2c230", CLOTH = "#f6f1e4";
  const FLOWERS = ["#ff5d73", "#ffd02b", "#ffffff", "#ff8ad1", "#8f7bff"];

  function flag(m, x, y, z, col) { m.flags.push({ x, y: y + 0.95, z, col }); m.g.box(x - 0.04, y, z - 0.04, 0.08, 1.4, 0.08, IRON); }
  function flowers(m, x, y, z, w, d, k, seed) {
    for (let i = 0; i < k; i++) { const a = x + hash(seed, i, 1) * (w - 0.12), b = z + hash(seed, i, 2) * (d - 0.12); m.g.box(a + 0.03, y, b + 0.03, 0.05, 0.14, 0.05, LEAF); m.g.box(a, y + 0.14, b, 0.12, 0.1, 0.12, FLOWERS[Math.floor(hash(seed, i, 3) * 5)]); }
  }
  function lantern(m, x, y, z) {
    m.g.box(x - 0.17, y, z - 0.17, 0.34, 0.06, 0.34, IRON); m.g.to("lamp"); m.g.box(x - 0.12, y + 0.06, z - 0.12, 0.24, 0.26, 0.24, "#ffffff"); m.g.to("solid"); m.g.cone(x, y + 0.32, z, 0.24, 0, 0.2, IRON, 4);
  }

  // colorOf(m) → [верх, бок]. plan — ключ чертежа, если постройка сдана по нему: он задаёт характер, форму задают блоки.
  function build(grid, plan, colorOf, toy) {
    const g = sink(), m = { g, flags: [], smoke: [], top: 0 };
    const at = (x, y, z) => (x >= 0 && z >= 0 && y >= 0 && x < N && z < N && y < H ? grid[y * N * N + z * N + x] : ".");
    const solid = (x, y, z) => at(x, y, z) !== ".";
    const seed = [...grid].reduce((s, c, i) => (c === "." ? s : (Math.imul(s, 31) + i) | 0), 7);
    const side = (c) => { const k = colorOf(c); return k[1] || k[0]; }, topCol = (c) => colorOf(c)[0];
    const tops = Array.from({ length: N }, (_, x) => Array.from({ length: N }, (_, z) => { let t = -1; for (let y = 0; y < H; y++) if (solid(x, y, z)) t = y; return t; }));
    const max = Math.max(0, ...tops.flat());
    m.top = max + 1;
    const ship = plan === "ship", bridge = plan === "bridge", pyramid = plan === "pyramid", castle = plan === "castle", tower = plan === "tower", well = plan === "well", gate = plan === "gate";
    // Мачта корабля — самый высокий столб; остальное наверху — паруса.
    let mast = null;
    if (ship) for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (solid(x, 2, z) && solid(x, 1, z) && (!mast || tops[x][z] > tops[mast[0]][mast[1]])) mast = [x, z];
    const sail = (x, y, z) => ship && y >= 2 && solid(x, y, z) && !(mast && mast[0] === x && mast[1] === z);
    // Отдельно стоящий столб становится тонкой опорой, а не толстым кубом.
    const alone = (x, y, z) => DIRS.every(([a, b]) => !solid(x + a, y, z + b));
    const post = (x, y, z) => solid(x, y, z) && !sail(x, y, z) && ((ship && y >= 2) || (!castle && !tower && !pyramid && y + 1 > 0 && alone(x, y, z) && (solid(x, y + 1, z) || solid(x, y - 1, z))));
    const full = (x, y, z) => solid(x, y, z) && !post(x, y, z) && !sail(x, y, z);

    // Прямоугольник на стене: u, v — от 0 до 1 вдоль клетки, out — насколько выступает.
    const plate = (dir, x, y, z, u, v, w, h, out, col, back = 0) => {
      const a = [x + 1 + back, x - out, x + u, x + u][dir], b = [z + u, z + u, z + 1 + back, z - out][dir];
      if (dir < 2) g.box(a, y + v, b, out - back, h, w, col, true); else g.box(a, y + v, b, w, h, out - back, col, true);
    };
    const tile = (dir, x, y, z, u, v, w, h, out, col) => {
      const p = (s, t) => (dir === 0 ? [x + 1 + out, y + t, z + s] : dir === 1 ? [x - out, y + t, z + s] : dir === 2 ? [x + s, y + t, z + 1 + out] : [x + s, y + t, z - out]);
      const [a, b] = DIRS[dir];
      g.face([p(u, v), p(u + w, v), p(u + w, v + h), p(u, v + h)], [a, 0, b], col);
    };
    const along = (dir, k) => (dir < 2 ? [0, k] : [k, 0]);
    const open = (dir, x, y, z) => full(x, y, z) && !full(x + DIRS[dir][0], y, z + DIRS[dir][1]);

    // Кладка: рисунок зависит от материала блока.
    function masonry(dir, x, y, z, c) {
      const col = tone(side(c), 0.94 + 0.1 * hash(seed, x, y, z)), r = (i) => 0.86 + 0.24 * hash(x * 3 + dir, y, z, i);
      tile(dir, x, y, z, 0, 0, 1, 1, 0, c === "4" ? tone(side(c), 0.7) : c === "2" ? tone(col, 0.78) : col);
      if (c === "4") for (let i = 0; i < 4; i++) { const o = i % 2 ? 0.25 : 0; for (let k = 0; k < 3; k++) { const a = Math.max(0, k * 0.5 - o), b = Math.min(1, k * 0.5 - o + 0.46); if (b > a) tile(dir, x, y, z, a, i * 0.25 + 0.03, b - a, 0.2, 0.012, tone(col, r(i * 3 + k))); } }
      else if (c === "2") for (const [i, u, v, w, h] of [[0, 0.02, 0.03, 0.56, 0.44], [1, 0.62, 0.03, 0.36, 0.44], [2, 0.02, 0.52, 0.34, 0.45], [3, 0.4, 0.52, 0.58, 0.45]]) tile(dir, x, y, z, u, v, w, h, 0.014, tone(col, r(i)));
      else if (c === "3") for (let i = 0; i < 4; i++) tile(dir, x, y, z, 0, i * 0.25 + 0.02, 1, 0.21, 0.012, tone(col, r(i)));
      else if (c === "0") { plate(dir, x, y, z, 0, 0.92, 1, 0.08, 0.04, WOOD); plate(dir, x, y, z, 0, 0, 0.08, 1, 0.04, WOOD); tile(dir, x, y, z, 0.3, 0.4, 0.2, 0.08, 0.01, tone(col, 0.88)); }
      else if (c === "1") for (let i = 0; i < 6; i++) plate(dir, x, y, z, hash(x, y, z, dir, i) * 0.8, 0.62 - i * 0.06 + hash(z, x, i) * 0.2, 0.22, 0.2, 0.04, tone(topCol(c), r(i)));
      else if (c === "5") { g.to("glass"); tile(dir, x, y, z, 0.06, 0.06, 0.88, 0.88, 0.02, "#ffffff"); g.to("solid"); for (const k of [0, 0.47, 0.94]) { plate(dir, x, y, z, k, 0, 0.06, 1, 0.045, tone(col, 0.72)); plate(dir, x, y, z, 0, k, 1, 0.06, 0.045, tone(col, 0.72)); } }
      else if (c === "6") { tile(dir, x, y, z, 0.1, 0.1, 0.8, 0.8, 0.012, tone(col, 1.12)); for (const [u, v] of [[0.04, 0.04], [0.88, 0.04], [0.04, 0.88], [0.88, 0.88]]) plate(dir, x, y, z, u, v, 0.08, 0.08, 0.04, tone(col, 0.75)); }
      else if (c === "7") for (const [i, u, v] of [[0, 0, 0], [1, 0.5, 0], [2, 0, 0.5], [3, 0.5, 0.5]]) tile(dir, x, y, z, u + 0.02, v + 0.02, 0.46, 0.46, 0.012, tone(col, 0.84 + ((i * 7 + x + y) % 4) * 0.08));
      else special(dir, x, y, z, c);
    }
    // Особые блоки — призы за чертежи.
    function special(dir, x, y, z, c) {
      const lit = (u, v, w, h) => { g.to("lamp"); tile(dir, x, y, z, u, v, w, h, 0.05, "#ffffff"); g.to("solid"); };
      if (c === "a") { plate(dir, x, y, z, 0.18, 0.14, 0.64, 0.72, 0.03, IRON); lit(0.26, 0.22, 0.48, 0.56); }
      else if (c === "b") { for (const v of [0.12, 0.56]) { plate(dir, x, y, z, 0.08, v, 0.84, 0.12, 0.2, WOOD); for (let i = 0; i < 5; i++) plate(dir, x, y, z, 0.12 + i * 0.16, v + 0.12, 0.13, 0.15, 0.18, FLOWERS[(i + x + (v > 0.3 ? 2 : 0)) % 5]); } }
      else if (c === "c") windowAt(dir, x, y, z, true);
      else if (c === "d") ["#e5463a", "#ff8a2b", "#ffd02b", "#25c160", "#2b8ef0", "#9b5de5"].forEach((k, i) => tile(dir, x, y, z, 0, 0.88 - i * 0.16, 1, 0.13, 0.02, k));
      else if (c === "e") clock(dir, x + 0.5, y + 0.5, z + 0.5, 0.42);
      else if (c === "f") { disc(dir, x + 0.5, y + 0.5, z + 0.5, 0.44, 0.03, "#ffb52b"); disc(dir, x + 0.5, y + 0.5, z + 0.5, 0.28, 0.05, "#ffe27a"); }
      else if (c === "g") { disc(dir, x + 0.5, y + 0.5, z + 0.5, 0.4, 0.03, "#c9a155"); g.to("glass"); disc(dir, x + 0.5, y + 0.5, z + 0.5, 0.29, 0.05, "#ffffff"); g.to("solid"); }
      else if (c === "h") { plate(dir, x, y, z, 0, 0.62, 1, 0.14, 0.05, GOLD); for (const u of [0.1, 0.42, 0.74]) plate(dir, x, y, z, u, 0.76, 0.16, 0.18, 0.05, GOLD); plate(dir, x, y, z, 0.42, 0.24, 0.16, 0.16, 0.05, "#e5463a"); }
    }
    // Круг на стене; центр — середина клетки.
    function disc(dir, x, y, z, r, out, col) {
      const [a, b] = DIRS[dir], pts = Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2, u = Math.cos(t) * r; return [x + a * (0.5 + out) + (b ? u : 0), y + Math.sin(t) * r, z + b * (0.5 + out) + (a ? u : 0)]; });
      g.face(pts, [a, 0, b], col);
    }
    function clock(dir, x, y, z, r) {
      disc(dir, x, y, z, r, 0.05, IRON); g.to("lamp"); disc(dir, x, y, z, r * 0.84, 0.07, "#ffffff"); g.to("solid");
      const [a, b] = DIRS[dir], hand = (w, h, u, v) => g.box(x + a * 0.58 - (a ? 0.01 : 0) + (b ? u : 0) , y + v, z + b * 0.58 - (b ? 0.01 : 0) + (a ? u : 0), b ? w : 0.02, h, a ? w : 0.02, "#2a2a30");
      hand(r * 0.12, r * 0.62, -r * 0.06, 0); hand(r * 0.46, r * 0.12, 0, -r * 0.06);
    }

    function windowAt(dir, x, y, z, big) {
      const u = big ? 0.12 : 0.24, w = 1 - u * 2, v = big ? 0.12 : 0.24, h = big ? 0.76 : 0.58, frame = toy ? "#ffffff" : TRIM;
      plate(dir, x, y, z, u - 0.07, v - 0.06, w + 0.14, h + 0.12, 0.055, frame);
      g.to("glass"); tile(dir, x, y, z, u, v, w, h, 0.062, "#ffffff"); g.to("solid");
      plate(dir, x, y, z, 0.475, v, 0.05, h, 0.075, frame); plate(dir, x, y, z, u, v + h * 0.55, w, 0.05, 0.075, frame);
      plate(dir, x, y, z, u - 0.12, v - 0.11, w + 0.24, 0.07, 0.15, frame);
      const k = hash(seed, x, y, z, dir);
      if (k < 0.4) { plate(dir, x, y, z, u - 0.04, v - 0.04, w + 0.08, 0.13, 0.2, WOOD); for (let i = 0; i < 4; i++) plate(dir, x, y, z, u + (i * w) / 4, v + 0.09, w / 4 - 0.02, 0.1, 0.18, FLOWERS[(i + Math.floor(k * 20)) % 5]); }
      else if (k < 0.75) for (const s of [u - 0.21, u + w + 0.08]) plate(dir, x, y, z, s, v - 0.03, 0.13, h + 0.06, 0.05, mix(side(at(x, y, z)), k < 0.58 ? "#2f6d8f" : "#4d7a3a", 0.75));
    }
    function slit(dir, x, y, z) { plate(dir, x, y, z, 0.34, 0.2, 0.32, 0.64, 0.03, tone(STONE, 0.8)); g.to("glass"); tile(dir, x, y, z, 0.42, 0.27, 0.16, 0.5, 0.036, "#ffffff"); g.to("solid"); }
    function banner(dir, x, y, z) { const c = FLOWERS[Math.floor(hash(seed, 5) * 2) * 4]; plate(dir, x, y, z, 0.24, 0.9, 0.52, 0.06, 0.1, GOLD); plate(dir, x, y, z, 0.3, 0.16, 0.4, 0.74, 0.07, tone(c, 0.85)); plate(dir, x, y, z, 0.43, 0.44, 0.14, 0.2, 0.09, GOLD); }

    // Дверь: сначала ищем проём, который ребёнок оставил сам, иначе ставим её на стену.
    let door = null;
    const doorway = [];
    if (!well && !bridge && !ship && max >= 1) {
      for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (!solid(x, 0, z) && solid(x, 1, z)) {
        const byX = full(x - 1, 0, z) && full(x + 1, 0, z), byZ = full(x, 0, z - 1) && full(x, 0, z + 1);
        if (byX !== byZ) doorway.push([x, z, byX ? (full(x, 0, z - 1) || !full(x, 0, z + 1) ? 2 : 3) : (full(x - 1, 0, z) || !full(x + 1, 0, z) ? 0 : 1)]);
      }
      if (!doorway.length && !gate) for (const dir of [2, 0, 3, 1]) {
        if (door) break;
        let best = -1;
        for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (open(dir, x, 0, z) && full(x, 1, z)) {
          const [a, b] = along(dir, 1), k = (open(dir, x + a, 0, z + b) ? 2 : 0) + (open(dir, x - a, 0, z - b) ? 2 : 0) + hash(seed, x, z);
          if (k > best) { best = k; door = [x, z, dir]; }
        }
      }
    }
    const doorCol = ["#2f6d8f", "#a83e32", "#3f7a45", "#7a5130"][Math.floor(hash(seed, 9) * 4)];
    function doorAt(x, z, dir, inset) {
      const [a, b] = DIRS[dir], o = inset ? -0.35 : 0;
      plate(dir, x, 0, z, 0.1, 0, 0.8, 0.96, 0.07 + o, pyramid ? tone(STONE, 0.7) : TRIM, o - (inset ? 0.05 : 0));
      plate(dir, x, 0, z, 0.19, 0, 0.62, 0.86, 0.1 + o, pyramid ? "#2b2320" : doorCol, o);
      if (!pyramid) { for (const u of [0.27, 0.54]) for (const v of [0.14, 0.5]) plate(dir, x, 0, z, u, v, 0.19, 0.26, 0.12 + o, tone(doorCol, 1.25), o); plate(dir, x, 0, z, 0.72, 0.42, 0.06, 0.08, 0.17 + o, GOLD, o); }
      plate(dir, x, 0, z, 0.02, 0, 0.96, 0.1, 0.34, STONE); plate(dir, x, 0, z, -0.1, 0, 1.2, 0.05, 0.62, tone(STONE, 0.9));
      if (!inset && !pyramid) { plate(dir, x, 0, z, 0, 1.0, 1, 0.07, 0.5, tone(doorCol, 0.8)); plate(dir, x, 0, z, 0.06, 1.07, 0.88, 0.06, 0.36, doorCol); }
      const [s, t] = along(dir, 0.62); lantern(m, x + 0.5 + a * 0.72 + s, 0.05, z + 0.5 + b * 0.72 + t);
    }

    // Стены.
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) for (let y = 0; y < H; y++) if (full(x, y, z)) for (let dir = 0; dir < 4; dir++) {
      if (!open(dir, x, y, z)) continue;
      const c = at(x, y, z), [a, b] = along(dir, 1), L = open(dir, x - a, y, z - b), R = open(dir, x + a, y, z + b), roofed = tops[x][z] === y;
      masonry(dir, x, y, z, c);
      const quoin = castle || c === "2" ? tone(STONE, 1.08) : c === "0" || c === "3" ? WOOD : tone(side(c), 0.72);
      // Угловые камни или брус — там, где стена заканчивается.
      const [p, q] = DIRS[dir];
      if (!L && !full(x - a + p, y, z - b + q)) plate(dir, x, y, z, 0, 0, 0.13, 1, 0.05, quoin);
      if (!R && !full(x + a + p, y, z + b + q)) plate(dir, x, y, z, 0.87, 0, 0.13, 1, 0.05, quoin);
      if (y === 0 && !ship) plate(dir, x, y, z, 0, 0, 1, 0.13, 0.07, tone(STONE, 0.88));
      if (roofed && !ship) plate(dir, x, y, z, 0, 0.9, 1, 0.1, 0.08, toy ? "#ffffff" : tone(TRIM, 0.93));
      else if (y > 0 && !ship && !pyramid && !full(x, y - 1, z)) plate(dir, x, y, z, 0, 0, 1, 0.08, 0.05, WOOD);
      if (ship) { if (y === 1) { plate(dir, x, y, z, 0, 0.84, 1, 0.16, 0.08, GOLD); if ((x + z) % 2) { disc(dir, x + 0.5, y + 0.4, z + 0.5, 0.2, 0.03, GOLD); g.to("glass"); disc(dir, x + 0.5, y + 0.4, z + 0.5, 0.13, 0.05, "#ffffff"); g.to("solid"); } } continue; }
      if (door && door[0] === x && door[1] === z && door[2] === dir && y === 0) { doorAt(x, z, dir, false); continue; }
      if (door && door[0] === x && door[1] === z && door[2] === dir && y === 1 && pyramid) continue;
      if (!"01234 67".includes(c) || well || bridge || pyramid || (max === 0)) continue;
      const k = hash(x, y * 5, z, dir, seed);
      if (castle || gate) { if (y >= 1 && k > 0.72 && (L || R)) banner(dir, x, y, z); else if (k > 0.35) slit(dir, x, y, z); }
      else if (tower && y === Math.min(3, max) && dir % 2 === 0 && L) { if (!full(x - 2 * a, y, z - 2 * b) || !open(dir, x - 2 * a, y, z - 2 * b)) clock(dir, x + 0.5 - a * 0.0 + a * 0.5 * (R ? 1 : 0), y + 0.45, z + 0.5 + b * 0.5 * (R ? 1 : 0), 0.62); }
      else if (y > 0 || solid(x, 1, z)) { if (L && R ? k > 0.12 : (L || R) && k > 0.45) (tower && y < 2 ? slit : windowAt)(dir, x, y, z); else if (!L && !R && y % 2) slit(dir, x, y, z); }
    }
    for (const [x, z, dir] of doorway) doorAt(x, z, dir, true);
    if (gate) for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (!solid(x, 0, z) && !solid(x, 1, z) && [2, 3, 4].some((y) => solid(x, y, z)) && !solid(x, 0, z + 1) && full(x - 1, 0, z) !== full(x + 1, 0, z)) {
      // Распахнутая створка ворот у каждой опоры.
      const s = full(x - 1, 0, z) ? 0 : 0.9;
      g.box(x + s, 0, z + 0.9, 0.1, 1.9, 1, WOOD); for (const y of [0.3, 1.4]) g.box(x + s - 0.02, y, z + 0.9, 0.14, 0.12, 1, IRON);
    }

    // Под нависшими блоками — низ и подкосы: пролёт превращается в арку.
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) for (let y = 1; y < H; y++) if (full(x, y, z) && !solid(x, y - 1, z)) {
      const col = tone(side(at(x, y, z)), 0.7);
      g.face([[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]], [0, -1, 0], col);
      for (let dir = 0; dir < 4; dir++) {
        const [a, b] = DIRS[dir];
        if (!full(x + a, y - 1, z + b)) continue;
        const e = (k, h, s) => (a ? [x + (a > 0 ? 1 - k : k), h, z + s] : [x + s, h, z + (b > 0 ? 1 - k : k)]), arc = [[0, 0.55], [0.09, 0.26], [0.26, 0.09], [0.55, 0]].map(([k, d]) => [k, y - d]);
        for (let i = 0; i < 3; i++) g.face([e(...arc[i], 0.06), e(...arc[i], 0.94), e(...arc[i + 1], 0.94), e(...arc[i + 1], 0.06)], [-a, -1, -b], tone(col, 1.25));
        for (const s of [0.06, 0.94]) g.face([e(0, y, s), ...arc.map((t) => e(...t, s))], a ? [0, 0, s - 0.5] : [s - 0.5, 0, 0], tone(col, 1.35));
      }
    }

    // Опоры.
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) for (let y = 0; y < H; y++) if (post(x, y, z)) {
      const c = at(x, y, z), col = tone(side(c), 0.95), w = ship ? 0.3 : c === "2" ? 0.5 : 0.36, o = (1 - w) / 2;
      if (c === "a") { lantern(m, x + 0.5, y + 0.3, z + 0.5); g.box(x + 0.44, y, z + 0.44, 0.12, 0.3, 0.12, IRON); if (solid(x, y + 1, z)) g.box(x + 0.44, y + 0.8, z + 0.44, 0.12, 0.2, 0.12, IRON); }
      else g.box(x + o, y, z + o, w, 1, w, col);
      if (!post(x, y - 1, z)) g.box(x + o - 0.08, y, z + o - 0.08, w + 0.16, 0.14, w + 0.16, tone(col, 0.75));
      if (solid(x, y + 1, z)) { if (!post(x, y + 1, z)) g.box(x + o - 0.08, y + 0.86, z + o - 0.08, w + 0.16, 0.14, w + 0.16, tone(col, 0.75)); }
      else if (ship) { flag(m, x + 0.5, y + 1, z + 0.5, "#e5463a"); g.box(x + 0.22, y + 0.72, z + 0.22, 0.56, 0.2, 0.56, WOOD); }
      else if (y > 0) { g.box(x + o - 0.06, y + 1, z + o - 0.06, w + 0.12, 0.08, w + 0.12, tone(col, 0.75)); lantern(m, x + 0.5, y + 1.08, z + 0.5); }
    }
    // Паруса.
    if (ship) for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) for (let y = 2; y < H; y++) if (sail(x, y, z)) {
      const t = mix(CLOTH, topCol(at(x, y, z)), 0.3);
      for (let i = 0; i < 3; i++) { const bulge = 0.1 + 0.16 * Math.sin(((y - 2 + (i + 0.5) / 3) / 4) * Math.PI); g.box(x, y + i / 3, z + 0.42 + bulge, 1, 1 / 3, 0.07, i % 2 ? t : CLOTH, true); }
      if (!sail(x, y + 1, z)) g.box(x - 0.05, y + 0.95, z + 0.42, 1.1, 0.1, 0.1, WOOD, true);
    }

    // Вода: ямка, окружённая хотя бы с трёх сторон. Если ребёнок оставил разрыв, она вытекает наружу.
    if (!pyramid && !bridge && !ship) for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      if (solid(x, 0, z) || solid(x, 1, z)) continue;
      const walls = DIRS.map(([a, b]) => full(x + a, 0, z + b)), k = walls.filter(Boolean).length;
      if (k < 3) continue;
      const lid = [2, 3, 4, 5].find((y) => solid(x, y, z));
      if (lid && !well && (lid === 2 || max > 3)) continue;
      const W1 = "#3f9fd8", W2 = "#7cc6ee", lv = k === 4 ? 0.72 : 0.5;
      g.face([[x, lv, z], [x + 1, lv, z], [x + 1, lv, z + 1], [x, lv, z + 1]], [0, 1, 0], W1);
      g.face([[x + 0.2, lv + 0.01, z + 0.25], [x + 0.6, lv + 0.01, z + 0.25], [x + 0.6, lv + 0.01, z + 0.35], [x + 0.2, lv + 0.01, z + 0.35]], [0, 1, 0], W2);
      if (k === 3) {
        const dir = walls.indexOf(false), [a, b] = DIRS[dir], cx = x + 0.5 + a * 1.25, cz = z + 0.5 + b * 1.25;
        g.face(b ? [[x + 0.1, lv, z + 0.5 + b * 0.5], [x + 0.9, lv, z + 0.5 + b * 0.5], [x + 0.9, 0.05, z + 0.5 + b * 0.9], [x + 0.1, 0.05, z + 0.5 + b * 0.9]] : [[x + 0.5 + a * 0.5, lv, z + 0.1], [x + 0.5 + a * 0.5, lv, z + 0.9], [x + 0.5 + a * 0.9, 0.05, z + 0.9], [x + 0.5 + a * 0.9, 0.05, z + 0.1]], [a, 0.5, b], W2);
        g.cone(cx, 0, cz, 0.95, 0.85, 0.06, W1, 9);
      }
      if (lid) {
        // Верёвка и ведро под перекладиной.
        g.box(x + 0.47, 1.35, z + 0.47, 0.06, lid - 1.35, 0.06, "#cbb68c"); g.cone(x + 0.5, 1, z + 0.5, 0.17, 0.23, 0.36, WOOD, 8); g.cone(x + 0.5, 1.3, z + 0.5, 0.25, 0.25, 0.06, IRON, 8);
        g.cone(x + 0.5, lid - 0.22, z + 0.5, 0.14, 0.14, 0.2, WOOD, 8);
      }
    }

    // Крыши: верхние клетки одного уровня, стоящие рядом, собираются в одну крышу.
    const taken = Array.from({ length: N }, () => Array(N).fill(false));
    for (let y = max; y >= 0; y--) {
      // Дыра внутри крыши — световое окно; большая — двор.
      const hole = Array.from({ length: N }, () => Array(N).fill(false));
      if (y > 0 && !ship && !bridge) {
        const out = Array.from({ length: N + 2 }, () => Array(N + 2).fill(false)), stack = [[-1, -1]];
        while (stack.length) { const [x, z] = stack.pop(); if (x < -1 || z < -1 || x > N || z > N || out[x + 1][z + 1] || full(x, y, z)) continue; out[x + 1][z + 1] = true; for (const [a, b] of DIRS) stack.push([x + a, z + b]); }
        let n = 0;
        for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (!out[x + 1][z + 1] && tops[x][z] < y) { hole[x][z] = true; n++; }
        if (n > 9) { if (castle && y === Math.min(1, max)) court(hole); hole.forEach((r) => r.fill(false)); }
      }
      const cell = (x, z) => x >= 0 && z >= 0 && x < N && z < N && !taken[x][z] && (hole[x][z] || (tops[x][z] === y && full(x, y, z)));
      for (let x0 = 0; x0 < N; x0++) for (let z0 = 0; z0 < N; z0++) if (cell(x0, z0) && !hole[x0][z0]) {
        const list = [], stack = [[x0, z0]];
        while (stack.length) { const [x, z] = stack.pop(); if (!cell(x, z)) continue; taken[x][z] = true; list.push([x, z, hole[x][z]]); for (const [a, b] of DIRS) stack.push([x + a, z + b]); }
        roof(list, y);
      }
      // Верх блока, над которым есть просвет и снова блок.
      for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (full(x, y, z) && !full(x, y + 1, z) && tops[x][z] > y) slab(x, y, z, at(x, y, z));
    }

    function slab(x, y, z, c) {
      const col = topCol(c), k = 0.94 + 0.12 * hash(x, z, y);
      g.face([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], [0, 1, 0], tone(col, k * 0.9));
      if (c === "3") for (let i = 0; i < 4; i++) g.box(x, y + 1, z + i * 0.25 + 0.015, 1, 0.03, 0.22, tone(col, 0.88 + 0.2 * hash(x, z, i)));
      else g.box(x + 0.05, y + 1, z + 0.05, 0.9, 0.03, 0.9, tone(col, k));
    }
    function roof(list, y) {
      const key = new Set(list.map(([x, z]) => x * N + z)), inside = (x, z) => x >= 0 && z >= 0 && x < N && z < N && key.has(x * N + z), area = list.length;
      const count = {};
      for (const [x, z, h] of list) if (!h) { const c = at(x, y, z); count[c] = (count[c] || 0) + 1; }
      const main = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      const edges = [];
      for (const [x, z] of list) DIRS.forEach(([a, b], dir) => { if (!inside(x + a, z + b)) edges.push([x, z, dir, full(x + a, y + 1, z + b)]); });
      const beside = edges.filter((e) => e[3]).length, Y = y + 1;
      const rail = (x, z, dir, col, h = 0.42) => { for (const k of [0.06, 0.48, 0.88]) plate(dir, x, Y, z, k, 0, 0.07, h, -0.04, col, -0.12); plate(dir, x, Y, z, 0, h - 0.06, 1, 0.07, -0.02, col, -0.14); };
      const floor = () => { for (const [x, z, h] of list) if (h) skylight(x, z, Y); else slab(x, y, z, at(x, y, z)); };
      const crenel = () => { for (const [x, z, dir] of edges) for (const k of [0.04, 0.56]) plate(dir, x, Y, z, k, 0, 0.36, 0.42, 0.08, tone(side(at(x, y, z) === "." ? main : at(x, y, z)), 0.98), -0.18); };
      const cx = list.reduce((s, c) => s + c[0] + 0.5, 0) / area, cz = list.reduce((s, c) => s + c[1] + 0.5, 0) / area;

      if (y === 0) {
        floor();
        if (main === "1") for (const [x, z, h] of list) if (!h && hash(x, z, seed) > 0.35) flowers(m, x + 0.1, 1, z + 0.1, 0.8, 0.8, 4, x * 9 + z);
        if (!well && !bridge && !ship) for (const [x, z, h] of list) { const k = hash(z, x, seed, 4); if (!h && k > 0.86) { g.cone(x + 0.5, 1, z + 0.5, 0.2, 0.26, 0.3, "#b5653a", 8); g.cone(x + 0.5, 1.3, z + 0.5, 0.34, 0.12, 0.42, LEAF, 7); } else if (!h && k < 0.1 && area > 2) { g.cone(x + 0.5, 1, z + 0.5, 0.25, 0.25, 0.5, WOOD, 8); g.cone(x + 0.5, 1.18, z + 0.5, 0.265, 0.265, 0.07, IRON, 8, false); } }
        return;
      }
      if (ship || bridge) {
        floor();
        for (const [x, z, dir, up] of edges) if (!up && !(bridge && dir < 2 && (x === 0 || x === N - 1))) rail(x, z, dir, ship ? WOOD : tone(side(main), 0.72), 0.36);
        return;
      }
      if (pyramid) {
        floor();
        for (const [x, z, dir] of edges) plate(dir, x, y, z, 0, 0.86, 1, 0.2, 0.1, tone(topCol(at(x, y, z) === "." ? main : at(x, y, z)), 1.06));
        if (y === max) { const r = Math.sqrt(area) / 2; g.cone(cx, Y, cz, r * 1.35, 0, r * 1.7, GOLD, 4); m.top = Y + r * 1.7; }
        return;
      }
      if (area === 1) {
        const [x, z] = list[0];
        if (main === "1") { slab(x, y, z, main); g.cone(x + 0.5, Y, z + 0.5, 0.42, 0.3, 0.5, LEAF, 7); g.cone(x + 0.5, Y + 0.4, z + 0.5, 0.32, 0, 0.5, tone(LEAF, 1.15), 7); return; }
        const col = roofCol(main), h = y >= 3 || castle ? 1.7 : 1.05;
        g.box(x - 0.12, Y - 0.02, z - 0.12, 1.24, 0.1, 1.24, tone(col, 0.7)); g.cone(x + 0.5, Y + 0.08, z + 0.5, toy ? 0.66 : 0.8, 0, h, col, toy ? 8 : 4);
        if (y === max && (castle || y >= 3)) flag(m, x + 0.5, Y + h - 0.1, z + 0.5, FLOWERS[Math.floor(hash(seed, x, z) * 2)]); else g.box(x + 0.44, Y + h - 0.02, z + 0.44, 0.12, 0.2, 0.12, GOLD);
        m.top = Math.max(m.top, Y + h);
        return;
      }
      if (castle || main === "2") { floor(); crenel(); if (area > 5 && y === max) flag(m, cx, Y, cz, FLOWERS[4]); return; }
      if (main === "1") {
        floor();
        for (const [x, z, h] of list) if (!h) flowers(m, x + 0.1, Y, z + 0.1, 0.8, 0.8, 3, x * 7 + z);
        for (const [x, z, dir, up] of edges) if (!up) rail(x, z, dir, toy ? "#ffffff" : WOOD);
        if (area >= 4) { const [x, z] = list.reduce((a, b) => (Math.hypot(a[0] + 0.5 - cx, a[1] + 0.5 - cz) <= Math.hypot(b[0] + 0.5 - cx, b[1] + 0.5 - cz) ? a : b)); g.cone(x + 0.5, Y, z + 0.5, 0.12, 0.1, 0.7, WOOD, 6); g.cone(x + 0.5, Y + 0.6, z + 0.5, 0.65, 0.35, 0.6, LEAF, 7); g.cone(x + 0.5, Y + 1.1, z + 0.5, 0.5, 0, 0.7, tone(LEAF, 1.15), 7); }
        return;
      }
      if (beside && area <= 4) {
        // Терраса у более высокой стены.
        floor();
        for (const [x, z, dir, up] of edges) if (!up) rail(x, z, dir, toy ? "#ffffff" : WOOD);
        const [x, z] = list[0]; g.cone(x + 0.5, Y, z + 0.5, 0.16, 0.22, 0.28, "#b5653a", 8); g.cone(x + 0.5, Y + 0.28, z + 0.5, 0.3, 0.05, 0.5, LEAF, 7);
        return;
      }
      pitched(list, inside, edges, Y, main, tower ? 1.15 : main === "7" ? 1.3 : main === "6" ? 1 : 0.8);
      const deep = area >= 6;
      if (deep && main !== "5" && !tower) {
        const spots = list.filter(([x, z, h]) => !h && dist(inside, x + 0.5, z + 0.5) < 0.8);
        const [x, z] = spots[Math.floor(hash(seed, y, 3) * spots.length)] || list[0];
        g.box(x + 0.3, Y, z + 0.3, 0.4, 1.35, 0.4, "#a4513b"); g.box(x + 0.24, Y + 1.35, z + 0.24, 0.52, 0.12, 0.52, STONE); m.smoke.push({ x: x + 0.5, y: Y + 1.5, z: z + 0.5 });
        // Слуховое окно на другой стороне.
        const e = edges.filter(([a, b, dir]) => dir % 2 === 0 && inside(a - DIRS[dir][0], b - DIRS[dir][1]) && inside(a + along(dir, 1)[0], b + along(dir, 1)[1]) && inside(a - along(dir, 1)[0], b - along(dir, 1)[1]) && !(a === x && b === z))[0];
        if (e) { const [a, b, dir] = e; plate(dir, a, Y, b, 0.2, 0, 0.6, 0.62, -0.16, tone(TRIM, 0.95), -0.9); g.to("glass"); tile(dir, a, Y, b, 0.3, 0.14, 0.4, 0.38, -0.15, "#ffffff"); g.to("solid"); plate(dir, a, Y, b, 0.1, 0.62, 0.8, 0.09, -0.04, tone(roofCol(main), 0.75), -0.95); plate(dir, a, Y, b, 0.25, 0.71, 0.5, 0.08, -0.08, tone(roofCol(main), 0.9), -0.95); }
      }
      if (y >= 3 && y === max) flag(m, cx, m.peak, cz, FLOWERS[Math.floor(hash(seed, 2) * 2)]);
    }
    // Крыша насыщеннее стен, чтобы не сливалась с ними.
    function roofCol(c) { const t = topCol(c); return c === "3" ? (toy ? t : "#a65a3a") : c === "0" ? (toy ? t : "#6d4a35") : c === "4" ? (toy ? t : "#8f3a2a") : t; }
    function dist(inside, px, pz) {
      let d = 9;
      for (let x = -1; x <= N; x++) for (let z = -1; z <= N; z++) if (!inside(x, z)) d = Math.min(d, Math.max(x - px, px - x - 1, z - pz, pz - z - 1, 0));
      return d;
    }
    function pitched(list, inside, edges, Y, main, slope) {
      const S = 4, rmax = Math.max(...list.map(([x, z]) => dist(inside, x + 0.5, z + 0.5))) + 0.001, round = main === "6";
      const lift = (px, pz) => { const d = dist(inside, px, pz); return round ? Math.sqrt(1 - (1 - Math.min(1, d / (rmax + 0.5))) ** 2) * (rmax + 0.5) * 1.1 : d * slope; };
      let peak = 0;
      for (const [x, z, h] of list) {
        const c = h ? main : at(x, Y - 1, z), col = roofCol(/[a-h]/.test(c) ? main : c), glass = h || c === "5", P = [];
        for (let i = 0; i <= S; i++) for (let j = 0; j <= S; j++) P.push([x + i / S, Y + 0.06 + lift(x + i / S, z + j / S), z + j / S]);
        for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
          const a = P[i * (S + 1) + j], b = P[(i + 1) * (S + 1) + j], e = P[(i + 1) * (S + 1) + j + 1], d = P[i * (S + 1) + j + 1], low = Math.min(a[1], b[1], e[1], d[1]) - Y;
          peak = Math.max(peak, a[1], b[1], e[1], d[1]);
          // Ряды черепицы: оттенок меняется с высотой.
          const row = Math.round(low * S / slope), k = glass ? 1 : (row % 2 ? 0.86 : 1.04) * (0.95 + 0.1 * hash(x * S + i, z * S + j, row));
          if (glass && i % 2 && j % 2) g.to("glass");
          const paint = glass ? (i % 2 && j % 2 ? "#ffffff" : tone(h ? TRIM : topCol("5"), 0.92)) : tone(col, k);
          if (Math.abs(a[1] - e[1]) > Math.abs(b[1] - d[1])) { g.face([a, b, e], [0, 1, 0], paint); g.face([a, e, d], [0, 1, 0], paint); } else { g.face([a, b, d], [0, 1, 0], paint); g.face([b, e, d], [0, 1, 0], paint); }
          g.to("solid");
        }
      }
      // Свес по краю.
      const trim = tone(roofCol(main), 0.68);
      for (const [x, z, dir, up] of edges) if (!up) { plate(dir, x, Y, z, -0.1, -0.06, 1.2, 0.14, 0.2, trim); }
      m.peak = peak; m.top = Math.max(m.top, peak);
    }
    function skylight(x, z, Y) { g.box(x, Y - 0.05, z, 1, 0.1, 1, TRIM); g.to("glass"); g.box(x + 0.1, Y + 0.05, z + 0.1, 0.8, 0.05, 0.8, "#ffffff"); g.to("solid"); }
    // Двор замка: дерево, шатёр и фонтан вместо пустоты.
    function court(hole) {
      const free = []; hole.forEach((r, x) => r.forEach((h, z) => { if (h && !solid(x, 0, z)) free.push([x, z]); }));
      for (const [x, z] of free) if ((x + z) % 2) g.box(x + 0.05, 0.03, z + 0.05, 0.9, 0.03, 0.9, "#c9c2b0");
      const ok = (x, z) => free.some(([a, b]) => a === x && b === z);
      if (ok(2, 2)) { g.cone(2.6, 0, 2.6, 0.9, 0.85, 0.9, CLOTH, 8); g.cone(2.6, 0.9, 2.6, 1.05, 0, 0.9, "#d8443c", 8); }
      if (ok(5, 2)) { g.cone(5.5, 0, 2.5, 0.16, 0.13, 0.9, WOOD, 6); g.cone(5.5, 0.7, 2.5, 0.85, 0.5, 0.7, LEAF, 7); g.cone(5.5, 1.3, 2.5, 0.65, 0, 0.8, tone(LEAF, 1.15), 7); }
      if (ok(4, 5)) { g.cone(4.2, 0, 4.9, 0.8, 0.8, 0.3, STONE, 10); g.cone(4.2, 0.24, 4.9, 0.66, 0.66, 0.08, "#4aa8df", 10); g.cone(4.2, 0.3, 4.9, 0.14, 0.1, 0.6, STONE, 6); g.cone(4.2, 0.9, 4.9, 0.32, 0.2, 0.1, "#8fd0f2", 8); }
    }
    return m;
  }

  // Те же блоки без превращения: так выглядит стройка, пока постройку не сдали.
  function raw(grid, colorOf, scaffold) {
    const g = sink(), m = { g, flags: [], smoke: [], top: 1 };
    let used = 0;
    for (let i = 0; i < grid.length; i++) if (grid[i] !== ".") {
      const y = i >> 6, z = (i >> 3) & 7, x = i & 7, c = colorOf(grid[i]);
      used++; m.top = Math.max(m.top, y + 1);
      g.box(x + 0.02, y, z + 0.02, 0.96, 0.96, 0.96, tone(c[1] || c[0], 0.95 + 0.08 * hash(x, y, z))); g.box(x + 0.02, y + 0.96, z + 0.02, 0.96, 0.03, 0.96, c[0]);
    }
    if (scaffold) {
      const h = Math.min(6.4, m.top + 1.2), W = "#c9a15d";
      for (const [x, z] of [[-0.4, -0.4], [8.3, -0.4], [-0.4, 8.3]]) g.box(x, 0, z, 0.14, h, 0.14, W);
      for (let y = 1.6; y < h; y += 1.8) { g.box(-0.4, y, -0.5, 8.8, 0.1, 0.4, W); g.box(-0.5, y, -0.4, 0.4, 0.1, 8.8, W); }
      // Кран.
      const K = "#f0b429"; g.box(-1.1, 0, -1.1, 0.4, 8, 0.4, K); g.box(-2.6, 7.6, -1.05, 8.6, 0.3, 0.3, K); g.box(-2.8, 6.9, -1.3, 0.9, 0.8, 0.8, "#6b6f78"); g.box(4.6, 5.4, -0.95, 0.06, 2.2, 0.06, IRON); g.box(4.2, 4.8, -1.35, 0.9, 0.6, 0.9, used ? "#b8452f" : W);
      for (let i = 0; i < 5; i++) g.box(8.4, i * 0.16, 1 + (i % 2) * 0.1 , 0.7, 0.14, 2, tone("#c9a15d", 0.9 + 0.05 * i));
    }
    return m;
  }
  return { build, raw, sink, tone, mix, hash, flowers, lantern, FLOWERS };
})();
