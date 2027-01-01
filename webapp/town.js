// Карта Города: острова всей команды на одном море, постройки из model.js, жители и камера.
// Общие помощники ($, el, ico, call, state, lang, calm, haptic, toast, colorOf, confetti) — в index.html. three.js грузится, только когда открывают карту.
const Town = (() => {
  const W = {
    ru: {
      title: "Город", pop: (n) => n + " " + pluralRu(n, ["житель", "жителя", "жителей"]), all: "Вся карта", mine: "Мой город", me: "я",
      left: "Повернуть влево", right: "Повернуть вправо", near: "Ближе", far: "Дальше", home: "Мой город",
      help: "Один палец двигает карту, два — приближают и поворачивают. Нажми на дом или жителя.", loading: "Открываю карту…", noGl: "Этот телефон не показывает карту в 3D. Постройки — в списке ниже.",
      free: "Постройка", site: "Стройка", by: (n) => "Построил игрок " + n, blocks: (n) => n + " " + pluralRu(n, ["блок", "блока", "блоков"]),
      exact: "точно по чертежу", own: "своя версия чертежа", siteNote: "Ещё строится. Достроишь — станет зданием.",
      cubes: "Из чего собрано", house: "Готовое здание", back: "Вернуть на участок", busy: "Чтобы вернуть, сначала освободи участок.", close: "Закрыть",
      coming: (n, who) => "Ещё " + n + " " + pluralRu(n, ["постройка", "постройки", "построек"]) + " — и в городе появится " + who + ".", full: "В городе уже есть все. Дальше — больше домов и жителей.",
      who: { garden: "житель с лейкой", dog: "собака", fish: "житель с удочкой", music: "танцор", ball: "детская площадка с мячом", boat: "лодка", balloon: "воздушный шар" },
      say: {
        walk: ["Привет! Хороший город.", "Иду в гости на соседний остров.", "Что построишь дальше?", "Люблю тут гулять."], build: ["Ещё пара блоков — и готово!", "Стучу с самого утра."], garden: ["Цветы любят воду каждый день.", "Скоро всё зацветёт."],
        dog: ["Гав!", "Гав-гав!"], fish: ["Тише, клюёт…", "Вчера поймал вот такую!"], music: ["Эта песня про твой город.", "Потанцуем?"], ball: ["Лови!", "Давай с нами!"], boat: ["Полный вперёд!"], balloon: ["Отсюда видно все острова!"],
      },
    },
    en: {
      title: "City", pop: (n) => n + " " + pluralEn(n, ["resident", "residents"]), all: "Whole map", mine: "My city", me: "me",
      left: "Turn left", right: "Turn right", near: "Closer", far: "Farther", home: "My city",
      help: "One finger moves the map, two zoom and turn it. Tap a house or a resident.", loading: "Opening the map…", noGl: "This phone can't show the 3D map. Your builds are in the list below.",
      free: "Build", site: "Building site", by: (n) => "Built by " + n, blocks: (n) => n + " " + pluralEn(n, ["block", "blocks"]),
      exact: "exactly to the blueprint", own: "your own take on the blueprint", siteNote: "Still under construction. Finish it and it becomes a building.",
      cubes: "Show the blocks", house: "Show the building", back: "Move back to the site", busy: "Clear the site first to move it back.", close: "Close",
      coming: (n, who) => n + " more " + pluralEn(n, ["build", "builds"]) + " and " + who + " will move in.", full: "Everyone has moved in. More builds bring more residents.",
      who: { garden: "someone to water the flowers", dog: "a dog", fish: "someone with a fishing rod", music: "a dancer", ball: "kids with a ball", boat: "a boat", balloon: "a hot-air balloon" },
      say: {
        walk: ["Hi! Nice city.", "Off to visit the next island.", "What will you build next?", "I love walking here."], build: ["A few more blocks and it's done!", "Hammering since morning."], garden: ["Flowers need water every day.", "Everything will bloom soon."],
        dog: ["Woof!", "Woof woof!"], fish: ["Shh, it's biting…", "Yesterday's was this big!"], music: ["This song is about your city.", "Shall we dance?"], ball: ["Catch!", "Come and play!"], boat: ["Full speed ahead!"], balloon: ["I can see every island from here!"],
      },
    },
  };
  // Кто приезжает и сколько построек для этого нужно.
  const COMING = [[1, "garden"], [2, "dog"], [3, "fish"], [4, "music"], [5, "ball"], [6, "boat"], [8, "balloon"]];
  const PITCH = 13, ROAD = 6.5, SEA = -1.25, HUB = 15;
  const LAND = {
    blocks: { grass: "#74b04c", lawn: "#86c158", cliff: "#8a5f3c", rock: "#857b70", sand: "#dcc48a", road: "#bcb19a", sea: "#3a86bd", foam: "#8cc6e4", leaf: "#4f9440", trunk: "#6b4a2e" },
    toy: { grass: "#6bd478", lawn: "#86e08a", cliff: "#f0b46a", rock: "#e39a55", sand: "#ffe3a3", road: "#f6e8cd", sea: "#2f9fea", foam: "#a5dcff", leaf: "#2fb457", trunk: "#a86b3a" },
  };
  const LIGHT = {
    day: { sky: "#a9dcf7", up: "#e8f5ff", down: "#8d9d74", amb: 1.9, sun: "#fff0d2", sunK: 2.5, glass: ["#8fcfee", "#7dbfe4", "#a5dbf3"], lamp: "#ffe39a" },
    dusk: { sky: "#f3b793", up: "#ffd9c4", down: "#7a7a78", amb: 1.55, sun: "#ffc99a", sunK: 2.1, glass: ["#ffd57a", "#ffe09a", "#6f86a8"], lamp: "#fff0b8" },
    night: { sky: "#22335f", up: "#8fa6e6", down: "#46507a", amb: 1.5, sun: "#a9bcff", sunK: 1.15, glass: ["#ffd26b", "#ffdf94", "#2d3f66"], lamp: "#fff3c4" },
  };
  const TEAM = ["#e5463a", "#2b8ef0", "#ffb01f", "#25a65b", "#9b5de5", "#ff7ab8"];
  const w = () => W[lang], H = Model.hash, tone = Model.tone, count = (g) => g.replace(/\./g, "").length;
  const phase = () => { const h = new Date().getHours(); return h >= 21 || h < 6 ? "night" : h >= 18 || h < 7 ? "dusk" : "day"; };

  let T = null, ui = null, gl = null, scene = null, cam = null, mats = null, crowd = null, sun = null, hemi = null, failed = false;
  let map = null, isles = [], lots = [], movers = [], fx = [], sig = "", extent = 60, picked = null, raf = 0, last = 0, clock = 0, busyUntil = 0, reveal = null, pop = null;
  const now = { x: 0, z: 0, d: 80, a: 0.6, e: 0.75 }, goal = { ...now };
  let spin = false;

  // Порядок мест: от площади наружу, кругами.
  const spots = (() => {
    const list = [];
    for (let r = 1; r <= 9; r++) { const ring = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) ring.push([i, j]); ring.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])); list.push(...ring); }
    return list;
  })();
  const ringOf = (lot) => { const [i, j] = spots[Math.min(lot, spots.length - 1)]; return Math.max(Math.abs(i), Math.abs(j)); };
  const people = (m) => Math.min(26, 2 + 2 * m.city.length + Math.floor(m.city.reduce((s, c) => s + count(c.grid), 0) / 40));

  // ---------- Геометрия ----------
  function mesh(a, mat, shadow) {
    const g = new T.BufferGeometry(), n = new Int8Array(a.n.length), c = new Uint8Array(a.c.length);
    for (let i = 0; i < n.length; i++) { n[i] = Math.round(a.n[i] * 127); c[i] = Math.round(a.c[i] * 255); }
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(a.p), 3));
    g.setAttribute("normal", new T.BufferAttribute(n, 3, true));
    g.setAttribute("color", new T.BufferAttribute(c, 3, true));
    const m = new T.Mesh(g, mat);
    m.castShadow = m.receiveShadow = !!shadow;
    return m;
  }
  // Окна и огни: цвет зависит от времени суток, ночью часть окон тёмная.
  function lit(s) {
    const L = LIGHT[phase()], a = s.glass, col = L.glass.map((c) => new T.Color(c)), lamp = new T.Color(L.lamp);
    for (let i = 0; i < a.c.length; i += 9) { const c = col[Math.floor(H(Math.round(a.p[i] * 20), Math.round(a.p[i + 1] * 20), Math.round(a.p[i + 2] * 20)) * 3)]; for (let k = 0; k < 3; k++) { a.c[i + k * 3] = c.r; a.c[i + k * 3 + 1] = c.g; a.c[i + k * 3 + 2] = c.b; } }
    const b = s.lamp; for (let i = 0; i < b.c.length; i += 3) { b.c[i] = lamp.r; b.c[i + 1] = lamp.g; b.c[i + 2] = lamp.b; }
    return { p: a.p.concat(b.p), n: a.n.concat(b.n), c: a.c.concat(b.c) };
  }
  function solid(s, shadow = true) {
    const g = new T.Group();
    if (s.solid.p.length) g.add(mesh(s.solid, mats.solid, shadow));
    const l = lit(s);
    if (l.p.length) g.add(mesh(l, mats.glow, false));
    return g;
  }
  const toy = () => state.skin === "toy";

  function tree(g, x, z, s, seed) {
    const P = LAND[toy() ? "toy" : "blocks"], leaf = tone(P.leaf, 0.88 + 0.3 * H(seed, 1));
    g.at(x, 0, z, toy() ? H(seed, 2) * 6 : 0, s);
    if (toy()) { g.cone(0, 0, 0, 0.2, 0.15, 1, P.trunk, 6); if (H(seed, 3) > 0.45) { g.cone(0, 0.8, 0, 0.75, 1.05, 0.7, leaf, 8); g.cone(0, 1.5, 0, 1.05, 0.55, 0.9, leaf, 8); } else { g.cone(0, 0.7, 0, 1, 0.3, 1.1, leaf, 7); g.cone(0, 1.5, 0, 0.75, 0, 1.3, tone(leaf, 1.12), 7); } }
    else if (H(seed, 3) > 0.35) { g.box(-0.17, 0, -0.17, 0.34, 1.2, 0.34, P.trunk); g.box(-0.9, 1, -0.9, 1.8, 0.8, 1.8, leaf, true); g.box(-0.65, 1.8, -0.65, 1.3, 0.6, 1.3, tone(leaf, 1.1)); g.box(0.4, 1.3, 0.5, 0.65, 0.5, 0.6, tone(leaf, 0.92), true); }
    else { g.box(-0.15, 0, -0.15, 0.3, 0.8, 0.3, P.trunk); for (let i = 0; i < 4; i++) { const r = 0.95 - i * 0.24; g.box(-r, 0.6 + i * 0.6, -r, r * 2, 0.5, r * 2, tone(leaf, 0.85 + i * 0.09), true); } }
    g.at(0, 0, 0);
  }
  const rock = (g, x, z, s, seed) => { const c = tone("#9a9a94", 0.85 + 0.25 * H(seed, 8)); g.at(x, 0, z, H(seed, 5) * 3, s); g.box(-0.5, 0, -0.4, 1, 0.55, 0.8, c); g.box(-0.1, 0, 0.1, 0.8, 0.35, 0.7, tone(c, 0.88)); g.at(0, 0, 0); };
  const disc = (g, x, y, z, r, col, n = 14, k = 1) => g.face(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, q = r * (1 + (i % 2 ? 0.04 : -0.03)); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q * k]; }), [0, 1, 0], col);
  const quad = (g, x, y, z, a, b, col) => g.face([[x, y, z], [x + a, y, z], [x + a, y, z + b], [x, y, z + b]], [0, 1, 0], col);

  // Остров: берег, обрыв, трава. radius(угол) задаёт очертание.
  function ground(g, radius, P) {
    const n = 44, ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = radius(a) + k; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    const top = ring(0, 0), mid = ring(0.25, -0.55), low = ring(0.9, -0.95), wet = ring(2.4, SEA - 0.1), foam = ring(3.4, SEA + 0.03), inner = ring(1.4, SEA + 0.03);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = ((i + 0.5) / n) * Math.PI * 2, out = [Math.cos(a), 0.2, Math.sin(a)], k = 0.92 + 0.14 * H(i, n);
      g.face([[0, 0, 0], top[i], top[j]], [0, 1, 0], P.grass);
      g.face([top[i], top[j], mid[j], mid[i]], out, tone(P.cliff, k));
      g.face([mid[i], mid[j], low[j], low[i]], out, tone(P.rock, k));
      g.face([low[i], low[j], wet[j], wet[i]], [0, 1, 0], P.sand);
      g.face([inner[i], inner[j], foam[j], foam[i]], [0, 1, 0], P.foam);
    }
  }
  function plaza(g, col, P, r = 5.1) {
    disc(g, 0, 0.05, 0, r, tone(P.road, 0.92), 20); disc(g, 0, 0.07, 0, r * 0.82, tone(P.road, 1.06), 20); disc(g, 0, 0.09, 0, r * 0.6, Model.mix(col, P.road, 0.35), 20); disc(g, 0, 0.11, 0, r * 0.5, P.road, 20);
  }
  function fountain(g) {
    const S = "#b9b6ad", B = "#5cb7e6";
    g.cone(0, 0.1, 0, 1.75, 1.7, 0.5, S, 12); g.cone(0, 0.56, 0, 1.45, 1.45, 0.08, B, 12); g.cone(0, 0.6, 0, 0.26, 0.2, 1, S, 8); g.cone(0, 1.5, 0, 0.35, 0.85, 0.22, S, 10); g.cone(0, 1.7, 0, 0.72, 0.72, 0.06, B, 10); g.cone(0, 1.74, 0, 0.14, 0.1, 0.5, S, 6);
  }
  function bench(g, x, z, r) { g.at(x, 0.1, z, r); g.box(-0.8, 0.32, -0.22, 1.6, 0.1, 0.5, "#a5713f", true); g.box(-0.8, 0.55, -0.26, 1.6, 0.34, 0.08, "#a5713f", true); for (const k of [-0.65, 0.55]) g.box(k, 0, -0.2, 0.1, 0.34, 0.44, "#4b4f58"); g.at(0, 0, 0); }
  function lampPost(g, x, z) { g.box(x - 0.05, 0.05, z - 0.05, 0.1, 1.7, 0.1, "#3f434c"); Model.lantern({ g }, x, 1.7, z); }

  // Свободные места заняты природой, чтобы остров не был пустым; со стройками она отступает.
  function wild(g, x, z, seed, P) {
    const k = H(seed, 40);
    if (k < 0.34) for (let i = 0; i < 7; i++) tree(g, x - 3.8 + H(seed, i, 1) * 7.6, z - 3.8 + H(seed, i, 2) * 7.6, 0.9 + H(seed, i, 3) * 0.7, seed * 9 + i);
    else if (k < 0.58) { disc(g, x, 0.03, z, 3.9, P.sand, 16, 0.8); disc(g, x, 0.06, z, 3.3, "#4aa8df", 16, 0.78); disc(g, x - 0.8, 0.08, z + 0.4, 0.5, "#5bb25a", 7); disc(g, x + 1.2, 0.08, z - 0.6, 0.38, "#5bb25a", 7); tree(g, x + 4, z + 3.4, 1.1, seed); tree(g, x - 3.9, z - 3.2, 1.3, seed + 1); rock(g, x + 3.6, z - 2, 1, seed); }
    else if (k < 0.8) { Model.flowers({ g }, x - 3.6, 0, z - 3.6, 7.2, 7.2, 26, seed); rock(g, x + 1.5, z + 1, 1.5, seed); tree(g, x - 2.8, z + 2.6, 1.4, seed + 2); }
    else { quad(g, x - 1.4, 0.05, z - 0.8, 2.8, 2.2, "#e8606a"); quad(g, x - 0.5, 0.06, z - 0.8, 0.9, 2.2, "#ffffff"); g.box(x - 0.2, 0.06, z, 0.6, 0.35, 0.4, "#b07a45"); for (let i = 0; i < 4; i++) tree(g, x + [-3.4, 3.3, -3, 3.5][i], z + [-3, -3.4, 3.2, 2.8][i], 1.1 + H(seed, i) * 0.4, seed + i); }
  }

  function buildIsle(m, i, n, D) {
    const P = LAND[toy() ? "toy" : "blocks"], ring = Math.max(1, ...m.city.map((c) => ringOf(c.lot))), ext = ROAD + PITCH * ring, R = ext + 5.5;
    const taken = new Set(m.city.map((c) => c.lot)); let free = 0; while (taken.has(free)) free++;
    const A = n > 1 ? (i / n) * Math.PI * 2 + 0.5 : 0, x = n > 1 ? Math.cos(A) * D : 0, z = n > 1 ? Math.sin(A) * D : 0, r = n > 1 ? Math.atan2(-Math.cos(A), -Math.sin(A)) : 0;
    const g = Model.sink(), isle = { m, x, z, r, R, ext, ring, n: m.city.length, col: TEAM[i % 6], group: new T.Group(), lines: [] };
    const radius = (a) => R * (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** -0.2 * (0.985 + 0.04 * H(Math.round(a * 7), m.id));
    ground(g, radius, P);
    for (let k = -ring - 1; k <= ring; k++) isle.lines.push(ROAD + PITCH * k);
    // Дороги плиткой.
    const seen = new Set();
    for (const l of isle.lines) for (let t = -Math.round(ext / 1.3) - 1; t <= Math.round(ext / 1.3); t++) for (const o of [-1, 0]) for (const v of [0, 1]) {
      const a = Math.round(l / 1.3) + o, px = (v ? t : a), pz = (v ? a : t), key = px + "," + pz;
      if (seen.has(key)) continue; seen.add(key);
      quad(g, px * 1.3, 0.04, pz * 1.3, 1.3, 1.3, tone(P.road, 0.93 + 0.12 * H(px, pz, 3)));
    }
    plaza(g, isle.col, P); fountain(g); bench(g, -4.1, 0, Math.PI / 2); bench(g, 4.1, 0, -Math.PI / 2); for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { lampPost(g, a, b); Model.flowers({ g }, a * 0.86 - 0.5, 0.05, b * 0.86 - 0.5, 1, 1, 5, a + b * 3 + i); }
    // Опушка за крайней дорогой; у моста оставляем проход.
    for (let k = 0; k < 26 + ring * 12; k++) { const a = H(k, m.id, 7) * Math.PI * 2, d = radius(a) - 1 - H(k, 4) * 2, tx = Math.cos(a) * d, tz = Math.sin(a) * d; if (Math.max(Math.abs(tx), Math.abs(tz)) < ext + 1.9 || (tz > 0 && Math.abs(tx - ROAD) < 3)) continue; if (H(k, 5) > 0.2) tree(g, tx, tz, 0.8 + H(k, 6) * 0.6, k + m.id * 50); else rock(g, tx, tz, 0.9, k); }

    const cells = (2 * ring + 1) ** 2 - 1;
    for (let lot = 0; lot < cells; lot++) {
      const [a, b] = spots[lot], cx = a * PITCH, cz = b * PITCH, c = m.city.find((q) => q.lot === lot), site = lot === free && /[^.]/.test(m.grid);
      if (!c && lot !== free) { wild(g, cx, cz, lot * 17 + m.id * 31, P); continue; }
      const k = lot + m.id;
      if (c && c.plan === "ship") { disc(g, cx, 0.05, cz, 5.1, P.sand, 18); disc(g, cx, 0.07, cz, 4.8, "#4aa8df", 18); }
      else {
        quad(g, cx - 4.8, 0.03, cz - 4.8, 9.6, 9.6, c ? P.lawn : tone(P.sand, 0.96));
        if (c && c.plan === "bridge") { quad(g, cx - 2.7, 0.05, cz - 4.8, 5.4, 9.6, P.sand); quad(g, cx - 2.2, 0.07, cz - 4.8, 4.4, 9.6, "#4aa8df"); }
      }
      if (c) {
        for (const [u, v] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) if (H(k, u, v) > 0.35) g.cone(cx + u, 0.03, cz + v, 0.42, 0.25, 0.55, tone(P.leaf, 1.08), 7);
        addLot(isle, c, cx, cz, false);
      } else {
        for (const [u, v] of [[-4.6, -4.6], [4.5, -4.6], [-4.6, 4.5], [4.5, 4.5]]) g.box(cx + u, 0, cz + v, 0.12, 0.7, 0.12, "#a5713f");
        for (const v of [-4.55, 4.55]) { g.box(cx - 4.5, 0.5, cz + v, 9, 0.05, 0.05, "#fff6df"); g.box(cx + v, 0.5, cz - 4.5, 0.05, 0.05, 9, "#fff6df"); }
        if (site) { isle.site = [cx, cz]; addLot(isle, { id: "site" + m.id, grid: m.grid, plan: null, lot }, cx, cz, true); }
        else { g.box(cx - 0.08, 0, cz - 0.08, 0.16, 1.5, 0.16, "#8a5a34"); g.box(cx - 0.95, 1.1, cz + 0.08, 1.9, 1.1, 0.12, "#e0b36c", true); g.box(cx - 0.1, 1.3, cz + 0.2, 0.2, 0.7, 0.04, "#7a5130", true); g.box(cx - 0.35, 1.55, cz + 0.2, 0.7, 0.2, 0.04, "#7a5130", true); }
      }
    }
    isle.group.add(solid(g));
    isle.group.position.set(x, 0, z); isle.group.rotation.y = r;
    isle.group.updateMatrixWorld(true);
    scene.add(isle.group);
    return isle;
  }

  function shape(c, raw) { return raw ? Model.raw(c.grid, colorOf, String(c.id).startsWith("site")) : Model.build(c.grid, c.plan, colorOf, toy()); }
  function addLot(isle, c, cx, cz, site) {
    const L = { isle, c, cx, cz, site, raw: site, group: new T.Group() };
    L.group.position.set(cx, 0.05, cz);
    isle.group.add(L.group); lots.push(L); dress(L);
  }
  // Ставит на место здание или его исходные блоки.
  function dress(L) {
    drop(L.group); L.group.clear();
    const m = shape(L.c, L.raw), g = solid(m.g);
    g.position.set(-4, 0, -4); L.group.add(g); L.model = m; L.top = m.top;
    fx = fx.filter((f) => f.L !== L);
    for (const f of m.flags) fx.push({ L, kind: "flag", ...f }); for (const f of m.smoke) fx.push({ L, kind: "smoke", ...f });
    if (sun) sun.shadow.needsUpdate = true;
  }
  function drop(g) { g.traverse((o) => { if (o.geometry && o.geometry !== crowd.geometry) o.geometry.dispose(); }); }

  // Точка острова → точка мира.
  const out = (I, x, z) => { const c = Math.cos(I.r), s = Math.sin(I.r); return [I.x + x * c + z * s, I.z + z * c - x * s]; };

  // Мосты: дуга от острова до общей площади.
  function bridge(g, I, D) {
    const z0 = I.R - 1.2, z1 = D - Math.sqrt(HUB * HUB - ROAD * ROAD) + 1.4, n = Math.round((z1 - z0) / 0.8);
    I.span = [z0, z1];
    const [ox, oz] = out(I, 0, 0);
    g.at(ox, 0, oz, I.r);
    for (let k = 0; k < n; k++) {
      const z = z0 + ((z1 - z0) * k) / n, y = arch((k + 0.5) / n), W0 = tone("#b5824c", 0.9 + 0.2 * H(k, 1));
      g.box(ROAD - 1.4, y - 0.1, z + 0.04, 2.8, 0.16, 0.72, W0, true);
      for (const s of [-1.4, 1.28]) { g.box(ROAD + s, y + 0.62, z, 0.12, 0.12, 0.84, "#8a5a34", true); if (k % 3 === 0) g.box(ROAD + s, y, z + 0.3, 0.14, 0.7, 0.14, "#6b4527"); }
      if (k % 6 === 3) for (const s of [-1.1, 0.8]) g.box(ROAD + s, -2.5, z, 0.35, 2.5 + y, 0.35, "#6b4527");
    }
    for (const z of [z0, z1]) for (const s of [-1.55, 1.55]) { const q = [ROAD + s, z]; g.box(q[0] - 0.16, 0, q[1] - 0.16, 0.32, 1.35, 0.32, "#6b4527"); Model.lantern({ g }, q[0], 1.35, q[1]); }
    g.at(0, 0, 0);
  }
  const arch = (t) => 0.12 + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 1.5;

  function buildHub(members) {
    const g = Model.sink(), P = LAND[toy() ? "toy" : "blocks"];
    ground(g, (a) => HUB * (0.98 + 0.04 * H(Math.round(a * 6), 3)), P);
    plaza(g, "#ffb01f", P, 11);
    // Сундук команды на возвышении и флажки цветов каждого игрока.
    g.cone(0, 0.1, 0, 3.4, 3.2, 0.4, "#b9b6ad", 12); g.cone(0, 0.5, 0, 2.5, 2.4, 0.4, "#cfccc2", 12);
    g.box(-1.3, 0.9, -0.85, 2.6, 1.1, 1.7, "#8a5a34"); g.box(-1.4, 2, -0.95, 2.8, 0.6, 1.9, "#a5713f", true); g.box(-1.45, 1.86, -1, 2.9, 0.18, 2, "#f2c230", true); for (const x of [-1, 0.8]) g.box(x, 0.9, -1, 0.22, 1.72, 2, "#f2c230"); g.box(-0.26, 1.6, 0.8, 0.52, 0.6, 0.3, "#fff2b0", true);
    members.forEach((m, i) => { const a = (i / members.length) * Math.PI * 2 + 0.5, x = Math.cos(a) * 6, z = Math.sin(a) * 6; g.box(x - 0.07, 0, z - 0.07, 0.14, 4.4, 0.14, "#4b4f58"); fx.push({ kind: "flag", wx: x, wz: z, x: 0, y: 4, z: 0, col: TEAM[i % 6], big: 1.5 }); });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 1.3; bench(g, Math.cos(a) * 8.4, Math.sin(a) * 8.4, Math.PI / 2 - a + Math.PI); }
    for (let k = 0; k < 16; k++) { const a = H(k, 77) * Math.PI * 2; if (members.some((_, i) => { const b = (i / members.length) * Math.PI * 2 + 0.5 - Math.asin(ROAD / HUB); return Math.cos(a - b) > 0.95; })) continue; tree(g, Math.cos(a) * 12.9, Math.sin(a) * 12.9, 1 + H(k, 78) * 0.4, k + 900); }
    return g;
  }

  // ---------- Сцена ----------
  function rebuild() {
    const key = JSON.stringify([map, state.skin, phase()]);
    if (key === sig) return;
    sig = key;
    for (const o of [...scene.children]) if (o.isGroup) { drop(o); scene.remove(o); }
    isles = []; lots = []; movers = []; fx = [];
    const L = LIGHT[phase()], P = LAND[toy() ? "toy" : "blocks"], n = map.length;
    const ring = Math.max(1, ...map.flatMap((m) => m.city.map((c) => ringOf(c.lot)))), R = ROAD + PITCH * ring + 5.5;
    const D = n > 1 ? Math.max(R + HUB + 13, (R * 1.16 + 5) / Math.sin(Math.PI / n)) : 0;
    scene.background.set(L.sky); scene.fog.color.set(L.sky);
    hemi.color.set(L.up); hemi.groundColor.set(L.down); hemi.intensity = L.amb; sun.color.set(L.sun); sun.intensity = L.sunK;
    map.forEach((m, i) => isles.push(buildIsle(m, i, n, D)));
    extent = n > 1 ? D + R * 1.1 : R * 1.15;
    const g = n > 1 ? buildHub(map) : Model.sink();
    if (n > 1) for (const I of isles) bridge(g, I, D);
    // Камни в море вокруг.
    for (let k = 0; k < 14; k++) { const a = H(k, 21) * Math.PI * 2, d = extent + 10 + H(k, 22) * 50; g.at(Math.cos(a) * d, SEA - 0.5, Math.sin(a) * d, a, 1 + H(k, 23) * 2); g.box(-1, 0, -0.8, 2, 1.2, 1.6, P.rock); g.box(-0.4, 1.2, -0.5, 1, 0.6, 1, tone(P.rock, 1.15)); g.at(0, 0, 0); }
    scene.add(solid(g));
    sea.material.color.set(P.sea).multiplyScalar(phase() === "night" ? 0.45 : phase() === "dusk" ? 0.8 : 1);
    const s = extent * 1.05, c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = s * 5; c.updateProjectionMatrix();
    sun.position.set(s * 0.9, s * 1.7, s * 0.7); sun.shadow.needsUpdate = true;
    isles.forEach(settle);
    if (picked) picked = lots.find((l) => l.c.id === picked.c.id) || null;
    drawUi();
  }
  let sea = null;

  async function setup() {
    T = await import("./vendor/three.js");
    try { gl = new T.WebGLRenderer({ canvas: ui.cv, antialias: true, powerPreference: "low-power" }); } catch (e) { failed = true; throw e; }
    gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
    scene = new T.Scene(); scene.background = new T.Color("#a9dcf7"); scene.fog = new T.Fog("#a9dcf7", 200, 900);
    cam = new T.PerspectiveCamera(34, 1, 2, 1600);
    hemi = new T.HemisphereLight("#fff", "#888", 1.9); sun = new T.DirectionalLight("#fff", 2.5);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.autoUpdate = false;
    sea = new T.Mesh(new T.CircleGeometry(1500, 40), new T.MeshLambertMaterial({ color: "#3a86bd" })); sea.rotation.x = -Math.PI / 2; sea.position.y = SEA;
    mats = { solid: new T.MeshLambertMaterial({ vertexColors: true }), glow: new T.MeshBasicMaterial({ vertexColors: true }) };
    crowd = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), 5000); crowd.frustumCulled = false;
    crowd.setColorAt(0, new T.Color("#fff")); crowd.count = 0;
    scene.add(hemi, sun, sun.target, sea, crowd);
  }

  // ---------- Жители ----------
  const SKINS = ["#f3c9a0", "#e2ab7a", "#b97a4c", "#8a5534", "#f7d8b8"], HAIR = ["#3a2a1c", "#7a4a22", "#d9a441", "#a8432a", "#22222a", "#b8b8bd"], SHIRT = ["#e5463a", "#2b8ef0", "#ffb01f", "#25a65b", "#9b5de5", "#ff7ab8", "#f4f1e8", "#38b6b0"], PANTS = ["#33415c", "#5a4632", "#4b4f58", "#2f5d50"];
  function settle(I) {
    const n = I.n, id = I.m.id, total = people(I.m);
    let k = 0;
    const add = (act, o) => { const s = id * 100 + k++; const p = { I, act, s, skin: SKINS[Math.floor(H(s, 1) * 5)], hair: HAIR[Math.floor(H(s, 2) * 6)], shirt: SHIRT[Math.floor(H(s, 3) * 8)], pants: PANTS[Math.floor(H(s, 4) * 4)], ph: H(s, 5) * 9, x: 0, z: 0, y: 0.05, ry: 0, k: 1, ...o }; movers.push(p); return p; };
    const node = () => I.lines[Math.floor(Math.random() * I.lines.length)];
    const walker = (o) => { const x = node(), z = node(); return add("walk", { x, z, fx: x, fz: z, tx: x, tz: z, t: 1, wait: 0, v: 1 + H(k, id) * 0.5, off: H(k, 9) > 0.5 ? 0.7 : -0.7, ...o }); };
    const first = walker(), second = walker();
    if (isles.length > 1) second.trip = true;
    if (I.site) { add("build", { x: I.site[0] + 4.9, z: I.site[1] + 1, ry: -Math.PI / 2, hat: "#ffb01f" }); if (n > 2) add("build", { x: I.site[0] - 1.5, z: I.site[1] + 5, ry: Math.PI, hat: "#ffb01f" }); }
    const has = (r) => n >= COMING.find((c) => c[1] === r)[0];
    if (has("garden")) { const [a, b] = spots[I.m.city[0].lot]; add("garden", { x: a * PITCH + 4.6, z: b * PITCH + 4.9, bx: a * PITCH, bz: b * PITCH + 4.95, ry: Math.PI, hat: "#e0c27a" }); }
    if (has("dog")) add("dog", { lead: first });
    if (has("fish")) { const z = -(I.R + 0.1); add("fish", { x: -ROAD - 2, z, y: -0.05, ry: Math.PI, hat: "#5a8f5a" }); }
    if (has("music")) { add("music", { x: -1.9, z: 3.3, ry: 0.2, y: 0.1 }); add("dance", { x: 1.2, z: 3.9, ry: -1.2, y: 0.1 }); }
    if (has("ball")) { const a = add("ball", { x: -3, z: -3.2, ry: Math.PI / 2, k: 0.78, y: 0.1 }); add("ball", { x: 3, z: -3.2, ry: -Math.PI / 2, k: 0.78, y: 0.1, mate: a }); }
    if (has("boat")) add("boat", {});
    if (has("balloon")) add("balloon", {});
    while (movers.filter((p) => p.I === I && p.act !== "dog").length < total) walker();
  }

  let used = 0, el16 = null, colors = null, tint = {};
  const lin = (hex) => tint[hex] || (tint[hex] = new T.Color(hex));
  // Кубик тела: сустав (jx,jy,jz) в координатах жителя, наклон rx вокруг сустава, центр кубика (cx,cy,cz) и размер.
  let bx = 0, by = 0, bz = 0, bs = 0, bc = 1, bk = 1;
  const stand = (x, y, z, ry, k = 1) => { bx = x; by = y; bz = z; bs = Math.sin(ry); bc = Math.cos(ry); bk = k; };
  function part(jx, jy, jz, cx, cy, cz, sx, sy, sz, col, rx = 0) {
    if (used >= 5000) return;
    const c = Math.cos(rx), s = Math.sin(rx), y1 = cy * c - cz * s + jy, z1 = cy * s + cz * c + jz, x1 = cx + jx, o = used * 16, e = el16, q = lin(col);
    e[o] = bc * sx * bk; e[o + 1] = 0; e[o + 2] = -bs * sx * bk; e[o + 3] = 0;
    e[o + 4] = bs * s * sy * bk; e[o + 5] = c * sy * bk; e[o + 6] = bc * s * sy * bk; e[o + 7] = 0;
    e[o + 8] = bs * c * sz * bk; e[o + 9] = -s * sz * bk; e[o + 10] = bc * c * sz * bk; e[o + 11] = 0;
    e[o + 12] = bx + (x1 * bc + z1 * bs) * bk; e[o + 13] = by + y1 * bk; e[o + 14] = bz + (z1 * bc - x1 * bs) * bk; e[o + 15] = 1;
    colors[used * 3] = q.r; colors[used * 3 + 1] = q.g; colors[used * 3 + 2] = q.b;
    used++;
  }
  function body(p, leg, armL, armR, nod = 0) {
    part(-0.13, 0.44, 0, 0, -0.22, 0, 0.21, 0.44, 0.24, p.pants, leg); part(0.13, 0.44, 0, 0, -0.22, 0, 0.21, 0.44, 0.24, p.pants, -leg);
    part(0, 0.7, 0, 0, 0, 0, 0.5, 0.54, 0.3, p.shirt);
    part(-0.33, 0.92, 0, 0, -0.2, 0, 0.16, 0.5, 0.18, p.shirt, armL); part(0.33, 0.92, 0, 0, -0.2, 0, 0.16, 0.5, 0.18, p.shirt, armR);
    part(0, 0.97, 0, 0, 0.23, 0, 0.44, 0.44, 0.42, p.skin, nod);
    part(0, 0.97, 0, 0, 0.45, -0.02, 0.48, 0.14, 0.48, p.hat || p.hair, nod); if (p.hat) part(0, 0.97, 0, 0, 0.4, 0.04, 0.64, 0.05, 0.62, p.hat, nod); else part(0, 0.97, 0, 0, 0.3, -0.2, 0.48, 0.3, 0.1, p.hair, nod);
    for (const x of [-0.1, 0.1]) part(0, 0.97, 0, x, 0.24, 0.215, 0.06, 0.09, 0.02, "#1f2430", nod);
  }
  // Следующий поворот на перекрёстке: назад без нужды не идёт.
  function step(p) {
    const L = p.I.lines, i = L.indexOf(p.tx), j = L.indexOf(p.tz), ways = [];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (L[i + a] !== undefined && L[j + b] !== undefined && !(L[i + a] === p.fx && L[j + b] === p.fz)) ways.push([L[i + a], L[j + b]]);
    const [x, z] = ways[Math.floor(Math.random() * ways.length)];
    p.fx = p.tx; p.fz = p.tz; p.tx = x; p.tz = z; p.t = 0;
  }
  const turn = (p, to, dt) => { let d = to - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); p.ry += d * Math.min(1, dt * 8); };
  // Поход в гости: свой остров → мост → площадь команды → чужой мост → чужой остров и обратно.
  function route(p) {
    const A = p.I, others = isles.filter((x) => x !== A), B = others[Math.floor(Math.random() * others.length)];
    const leg = (I) => { const [z0, z1] = I.span, pts = [[...out(I, ROAD + 0.6, I.lines[I.lines.length - 1]), 0.05]]; for (let k = 0; k <= 8; k++) pts.push([...out(I, ROAD + 0.6, z0 + ((z1 - z0) * k) / 8), arch(k / 8)]); return pts; };
    const a = leg(A), b = leg(B).reverse(), e = a[a.length - 1], s = b[0], u = Math.atan2(e[1], e[0]); let v = Math.atan2(s[1], s[0]);
    while (v < u) v += Math.PI * 2; if (v - u > Math.PI) v -= Math.PI * 2;
    const mid = []; for (let k = 1; k < 6; k++) { const q = u + ((v - u) * k) / 6; mid.push([Math.cos(q) * 7.4, Math.sin(q) * 7.4, 0.1]); }
    const go = [...a, ...mid, ...b]; return [...go, ...[...go].reverse().slice(1)];
  }
  function live(p, dt) {
    const I = p.I, t = clock + p.ph;
    if (p.act === "walk" && p.path) {
      const a = p.path[p.i], b = p.path[p.i + 1];
      if (!b) { p.path = null; p.t = 1; p.tx = p.fx = ROAD; p.tz = p.fz = I.lines[I.lines.length - 1]; p.rest = clock + 25; }
      else {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01; p.t += (dt * p.v * 1.2) / d; const k = Math.min(1, p.t);
        turn(p, Math.atan2(b[0] - a[0], b[1] - a[1]), dt); p.w = [a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k, a[1] + (b[1] - a[1]) * k];
        stand(p.w[0], p.w[1], p.w[2], p.ry, p.k); const q = Math.sin(t * 7) * 0.65; body(p, q, -q, q); if (p.t >= 1) { p.i++; p.t = 0; }
        return;
      }
    }
    if (p.act === "walk") {
      if (p.wait > 0) p.wait -= dt;
      else { const d = Math.hypot(p.tx - p.fx, p.tz - p.fz) || 1; p.t += (dt * p.v) / d; if (p.t >= 1) { if (p.trip && clock > (p.rest || 4) && p.tx === ROAD && p.tz === I.lines[I.lines.length - 1]) { p.path = route(p); p.i = 0; p.t = 0; p.ry += I.r; return live(p, 0); } step(p); if (Math.random() < 0.18) p.wait = 1.5 + Math.random() * 2; } }
      const k = Math.max(0, Math.min(1, p.t)), dx = p.tx - p.fx, dz = p.tz - p.fz, l = Math.hypot(dx, dz) || 1;
      const gx = p.fx + dx * k - (dz / l) * p.off, gz = p.fz + dz * k + (dx / l) * p.off, s = Math.min(1, dt * 6);
      p.x += (gx - p.x) * s; p.z += (gz - p.z) * s; if (dt > 0.4) { p.x = gx; p.z = gz; }
      if (p.wait <= 0) turn(p, Math.atan2(dx, dz), dt);
    } else if (p.act === "garden") p.x = p.bx + Math.sin(t * 0.25) * 4;
    else if (p.act === "dog") {
      const q = p.lead, a = q.path ? 0 : q.ry; if (q.path) return; const gx = q.x - Math.sin(a) * 1.3 + 0.4, gz = q.z - Math.cos(a) * 1.3, s = Math.min(1, dt * 3), d = Math.hypot(gx - p.x, gz - p.z);
      if (d > 0.15) turn(p, Math.atan2(gx - p.x, gz - p.z), dt); p.x += (gx - p.x) * (d > 8 ? 1 : s); p.z += (gz - p.z) * (d > 8 ? 1 : s); p.run = d;
    } else if (p.act === "boat") { const a = -Math.PI / 2 + Math.sin(clock * 0.05 + p.ph) * 1.15, r = I.R * 1.2 + 7; p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; p.y = SEA + Math.sin(t * 1.4) * 0.08; turn(p, Math.cos(clock * 0.05 + p.ph) > 0 ? -a : -a + Math.PI, dt * 0.4); }
    else if (p.act === "balloon") { const a = clock * 0.06 + p.ph; p.x = Math.cos(a) * I.R * 0.62; p.z = Math.sin(a) * I.R * 0.62; p.y = 15 + Math.sin(t * 0.5) * 0.8; }

    const [wx, wz] = out(I, p.x, p.z), hop = p.hop > clock ? Math.abs(Math.sin((p.hop - clock) * 9)) * 0.5 : 0;
    p.w = [wx, p.y + hop, wz];
    stand(wx, p.y + hop, wz, p.ry + I.r, p.k);
    const wave = p.hop > clock ? -2.7 + Math.sin(t * 14) * 0.3 : null;
    if (p.act === "walk") { const q = p.wait > 0 ? 0 : Math.sin(t * 7 * p.v) * 0.65; body(p, q, -q, wave === null ? q : wave); }
    else if (p.act === "build") { const q = -1.5 + Math.abs(Math.sin(t * 4)) * 1.1; body(p, 0, -0.4, q, 0.1); part(0.33, 0.92, 0, 0, -0.5, 0.18, 0.07, 0.07, 0.5, "#8a5a34", q); part(0.33, 0.92, 0, 0, -0.5, 0.42, 0.16, 0.26, 0.16, "#5b6068", q); }
    else if (p.act === "garden") { body(p, 0, -0.2, -1.05, 0.2); part(0.33, 0.62, 0.42, 0, 0, 0, 0.26, 0.26, 0.34, "#3f8fd0"); for (let i = 0; i < 3; i++) { const f = (t * 1.6 + i / 3) % 1; part(0.33, 0.6 - f * 0.55, 0.7 + f * 0.18, 0, 0, 0, 0.05, 0.08, 0.05, "#8fd6ff"); } }
    else if (p.act === "fish") { const bite = Math.sin(t * 0.7) > 0.93 ? Math.sin(t * 20) * 0.12 : 0; body(p, 0, -1, -1.15); part(0.2, 0.75, 0.3, 0, 0, 0.9, 0.05, 0.05, 1.8, "#8a5a34", -0.45); part(0.2, 0.2 + bite, 2.05, 0, 0, 0, 0.02, 2.5, 0.02, "#eeeeee"); part(0.2, SEA + 0.12 + bite, 2.05, 0, 0, 0, 0.16, 0.2, 0.16, "#e5463a"); part(-0.6, 0.15, 0.1, 0, 0, 0, 0.34, 0.34, 0.34, "#7a8792"); }
    else if (p.act === "music") { body(p, 0, -0.9, -0.85 + Math.sin(t * 9) * 0.25, Math.sin(t * 4) * 0.08); part(0.05, 0.62, 0.24, 0, 0, 0, 0.46, 0.36, 0.13, "#c8752f"); part(-0.4, 0.74, 0.24, 0, 0, 0, 0.55, 0.09, 0.08, "#6b4527"); for (let i = 0; i < 2; i++) { const f = (t * 0.5 + i / 2) % 1, s = 0.17 * (1 - f); part(0.4 + Math.sin(f * 7) * 0.2, 1.5 + f * 1.4, 0, 0, 0, 0, s, s, s, i ? "#ffd02b" : "#ff7ab8"); } }
    else if (p.act === "dance") { p.ry = -1.2 + Math.sin(t * 1.5); by += Math.abs(Math.sin(t * 4.5)) * 0.18; body(p, Math.sin(t * 4.5) * 0.4, -2.2 + Math.sin(t * 9) * 0.5, -2.2 - Math.sin(t * 9) * 0.5); }
    else if (p.act === "ball") { const f = (clock * 0.55) % 2, mine = p.mate ? f > 0.8 && f < 1.25 : f < 0.25 || f > 1.8; body(p, 0, mine ? -1.7 : -0.6, mine ? -1.7 : -0.6); if (!p.mate) { const q = f < 1 ? f : 2 - f, [x, z] = out(I, -2.6 + q * 5.2, -3.2); stand(x, 0.8 + Math.sin(q * Math.PI) * 2, z, clock * 3, 1); part(0, 0, 0, 0, 0, 0, 0.36, 0.36, 0.36, "#e5463a"); part(0, 0, 0, 0, 0, 0, 0.38, 0.12, 0.38, "#ffffff"); } }
    else if (p.act === "dog") { const q = p.run > 0.3 ? Math.sin(t * 12) * 0.7 : 0, C = "#c98b4a"; part(0, 0.36, 0, 0, 0, 0, 0.26, 0.26, 0.58, C); part(0, 0.56, 0.34, 0, 0, 0, 0.28, 0.27, 0.28, C); part(0, 0.5, 0.52, 0, 0, 0, 0.13, 0.12, 0.13, "#5a3a22"); for (const x of [-0.12, 0.12]) { part(x, 0.73, 0.3, 0, 0, 0, 0.08, 0.12, 0.08, "#7a4a22"); part(x * 0.8, 0.26, 0.2, 0, -0.13, 0, 0.09, 0.26, 0.09, C, q); part(x * 0.8, 0.26, -0.2, 0, -0.13, 0, 0.09, 0.26, 0.09, C, -q); part(x * 0.6, 0.6, 0.485, 0, 0, 0, 0.05, 0.05, 0.01, "#1f2430"); } part(0, 0.46, -0.28, 0, 0.13, 0, 0.07, 0.26, 0.07, C, -0.5 + Math.sin(t * 14) * 0.35); }
    else if (p.act === "boat") { for (const [y, l, c] of [[0.15, 2.6, "#7a4a2a"], [0.45, 3.2, "#8f5a34"], [0.7, 3.4, "#f4ead2"]]) part(0, y, 0, 0, 0, 0, 1.3, y === 0.7 ? 0.14 : 0.34, l, c); part(0, 2.2, 0.2, 0, 0, 0, 0.12, 3.2, 0.12, "#6b4527"); for (let i = 0; i < 4; i++) part(0, 1.35 + i * 0.6, 0.2 - (1.7 - i * 0.42) / 2, 0, 0, 0, 0.07, 0.56, 1.7 - i * 0.42, i % 2 ? I.col : "#fffaf0"); stand(bx, by + 0.6, bz, p.ry + I.r, 1); part(0, 0, 0.9, 0, 0, 0, 0, 0, 0, "#ffffff"); const q = { ...p }; bz += Math.cos(p.ry + I.r) * 1; bx += Math.sin(p.ry + I.r) * 1; body(q, 0, -0.9, -0.9); }
    else if (p.act === "balloon") { for (const [y, r, c] of [[3.2, 1.1, 1], [4, 1.9, 0], [5, 2.4, 1], [6, 2.4, 0], [6.9, 1.9, 1], [7.6, 1.1, 0]]) { const col = c ? I.col : "#fffaf0"; part(0, y, 0, 0, 0, 0, r * 2, 1, r * 1.35, col); part(0, y, 0, 0, 0, 0, r * 1.35, 1, r * 2, col); } for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) part(x, 1.9, z, 0, 0, 0, 0.05, 2.2, 0.05, "#6b4527"); part(0, 0.5, 0, 0, 0, 0, 1.4, 0.8, 1.4, "#a5713f"); part(0, 0.92, 0, 0, 0, 0, 1.55, 0.12, 1.55, "#7a4a2a"); by += 0.35; body(p, 0, -0.3, -2.6 + Math.sin(t * 5) * 0.4); }
  }
  function effects() {
    for (const f of fx) {
      if (f.L && (f.L === (reveal && reveal.L) || (pop && pop.L === f.L))) continue;
      const I = f.L && f.L.isle, [x, z] = I ? out(I, f.L.cx - 4 + f.x, f.L.cz - 4 + f.z) : [f.wx, f.wz], y = f.y + 0.05, r = I ? I.r : 0;
      if (f.kind === "flag") { const k = f.big || 1; for (let i = 0; i < 4; i++) { stand(x, y, z, r, k); part(0.13 + i * 0.2, 0.18, Math.sin(clock * 4 - i * 0.9 + x) * 0.04 * (i + 1), 0, 0, 0, 0.21, 0.42 - i * 0.05, 0.04, f.col); } }
      else for (let i = 0; i < 4; i++) { const q = (clock * 0.22 + i / 4 + H(Math.round(x))) % 1, s = (0.14 + q * 0.26) * (q > 0.8 ? (1 - q) * 5 : 1); stand(x + q * 0.9, y + q * 2.4, z + q * 0.4, q * 2 + i, 1); part(0, 0, 0, 0, 0, 0, s, s, s, "#eceff2"); }
    }
    // Облака и вода в фонтанах. Рядом с камерой облако тает, иначе оно закрывает город.
    for (let i = 0; i < 9; i++) { const d = extent + 30, x = ((H(i, 61) * 2 * d + clock * (0.5 + H(i, 62))) % (2 * d)) - d, z = (H(i, 63) * 2 - 1) * d, y = 30 + H(i, 64) * 12, far = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z), k = (1 + H(i, 65)) * Math.min(1, (far - 70) / 30); if (k <= 0) continue; stand(x, y, z, 0, k); const c = phase() === "night" ? "#7d8ab8" : "#ffffff"; part(0, 0, 0, 0, 0, 0, 6, 1, 3.2, c); part(0.8, 0.8, 0.3, 0, 0, 0, 3.4, 1, 2.2, c); part(-2, 0.45, -0.5, 0, 0, 0, 2.4, 0.9, 1.9, c); }
    for (const I of isles) for (let i = 0; i < 6; i++) { const q = (clock * 0.7 + i / 6) % 1, a = (i * Math.PI) / 3, [x, z] = out(I, Math.cos(a) * q * 0.75, Math.sin(a) * q * 0.75); stand(x, 2.2 + Math.sin(q * 2.6) * 0.8 - q * 0.5, z, a, 1); part(0, 0, 0, 0, 0, 0, 0.13, 0.2, 0.13, "#d6f1ff"); }
    // Отметка над выбранной постройкой.
    if (picked && !spin) { const [x, z] = out(picked.isle, picked.cx, picked.cz); stand(x, picked.top + 2.4 + Math.sin(clock * 3) * 0.25, z, clock * 1.5, 1); part(0, 0, 0, 0, 0, 0, 0.7, 0.7, 0.7, "#ffd02b"); }
  }

  // ---------- Кадр ----------
  const running = () => map && ui && ui.box.offsetParent !== null && !document.hidden && !failed;
  function frame(ms) {
    raf = 0;
    if (!running()) return;
    const active = ms < busyUntil || reveal || pop;
    // Без движения пальцев хватает 30 кадров: телефон не греется.
    if (!active && ms - last < 30) return tick();
    const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms; draw(dt); tick();
  }
  function tick() { if (!raf && running()) raf = requestAnimationFrame(frame); }
  function draw(dt) {
    const still = calm();
    if (!still) clock += dt;
    if (spin && !still) goal.a += dt * 0.35;
    const k = still ? 1 : Math.min(1, dt * 9);
    for (const q of ["x", "z", "d", "a", "e"]) now[q] += (goal[q] - now[q]) * k;
    if (reveal && ((reveal.t -= dt) <= 0)) { const { L, done } = reveal; reveal = null; L.raw = false; dress(L); pop = { L, t: 0, done }; confetti(ui.cv, 28); haptic("success"); }
    if (pop) { pop.t += dt / (still ? 0.01 : 0.7); const q = Math.min(1, pop.t), s = q === 1 ? 1 : 1 + 1.7 * (q - 1) ** 3 + 0.7 * (q - 1) ** 2; pop.L.group.scale.set(0.9 + 0.1 * s, Math.max(0.05, s), 0.9 + 0.1 * s); gl.shadowMap.needsUpdate = sun.shadow.needsUpdate = true; if (q === 1) { const f = pop.done; pop = null; if (f) setTimeout(f, 1300); } }
    const h = Math.sin(now.e) * now.d, f = Math.cos(now.e) * now.d;
    cam.position.set(now.x + Math.sin(now.a) * f, h, now.z + Math.cos(now.a) * f); cam.lookAt(now.x, picked && spin ? -1.5 : 0, now.z);
    scene.fog.near = now.d + 160; scene.fog.far = now.d + 800;
    el16 = crowd.instanceMatrix.array; colors = crowd.instanceColor.array; used = 0;
    for (const p of movers) live(p, still ? 0 : dt);
    effects();
    crowd.count = used; crowd.instanceMatrix.needsUpdate = crowd.instanceColor.needsUpdate = true;
    if (sun.shadow.needsUpdate) gl.shadowMap.needsUpdate = true;
    gl.render(scene, cam);
    labels();
  }
  const toScreen = (x, y, z) => { const v = new T.Vector3(x, y, z).project(cam); return [((v.x + 1) / 2) * ui.cv.clientWidth, ((1 - v.y) / 2) * ui.cv.clientHeight, v.z]; };
  function labels() {
    const W0 = ui.cv.clientWidth, H0 = ui.cv.clientHeight;
    isles.forEach((I) => { const [x, y, z] = toScreen(I.x, 9, I.z), show = now.d > 95 && isles.length > 1 && z < 1 && x > 0 && x < W0 && y > 50 && y < H0; I.tag.hidden = !show; if (show) I.tag.style.transform = "translate(" + Math.round(Math.max(I.tag.offsetWidth / 2 + 4, Math.min(W0 - I.tag.offsetWidth / 2 - 58, x))) + "px," + Math.round(y) + "px) translate(-50%,-100%)"; });
    if (ui.talk) { if (clock > ui.talk.until && !calm() || !ui.talk.p.w) { ui.say.hidden = true; ui.talk = null; } else { const q = ui.talk.p.w, [x, y] = toScreen(q[0], q[1] + 1.7, q[2]), b = ui.say.offsetWidth / 2 + 6; ui.say.style.transform = "translate(" + Math.round(Math.max(b, Math.min(W0 - b, x))) + "px," + Math.round(Math.max(60, y)) + "px) translate(-50%,-100%)"; } }
  }

  // ---------- Управление ----------
  const clampGoal = () => { goal.d = Math.max(14, Math.min(farthest(), goal.d)); goal.e = Math.max(0.3, Math.min(1.35, goal.e)); const r = Math.hypot(goal.x, goal.z), m = extent + 4; if (r > m) { goal.x *= m / r; goal.z *= m / r; } };
  const touch = () => { busyUntil = performance.now() + 1500; tick(); };
  const wide = () => Math.tan((17 * Math.PI) / 180) * Math.min(1, ui.cv.clientWidth / Math.max(1, ui.cv.clientHeight));
  // Вся карта: подбираем поворот, при котором острова крупнее всего помещаются в экран.
  function fit() {
    const tv = Math.tan((17 * Math.PI) / 180), th = tv * (ui.cv.clientWidth / Math.max(1, ui.cv.clientHeight)), e = 0.95; let best = null;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = isles.map((I) => [I.x * c - I.z * s, I.x * s + I.z * c, I.R * 1.12]);
      const x0 = Math.min(...u.map((q) => q[0] - q[2])), x1 = Math.max(...u.map((q) => q[0] + q[2])), y0 = Math.min(...u.map((q) => q[1] - q[2])), y1 = Math.max(...u.map((q) => q[1] + q[2]));
      const d = Math.max((x1 - x0) / 2 / th, ((y1 - y0) / 2) * Math.sin(e) * 1.2 / tv) + (y1 - y0) * 0.22, x = (x0 + x1) / 2, y = (y0 + y1) / 2;
      if (!best || d < best.d - 0.5) best = { d, a, x: x * c + y * s, z: y * c - x * s, e };
    }
    return best;
  }
  const farthest = () => fit().d * 1.2;
  function fly(o) { Object.assign(goal, o); if (o.a !== undefined) { const d = goal.a - now.a; now.a += Math.round(d / (Math.PI * 2)) * Math.PI * 2; } clampGoal(); if (calm()) Object.assign(now, goal); touch(); }
  function city(I, instant) { unpick(); fly({ x: I.x, z: I.z, d: Math.max(66, (I.ext * 0.86) / wide()), a: I.r + 0.6, e: 0.72 }); if (instant) Object.assign(now, goal); mark(I.m.id); }
  function whole() { unpick(); fly(fit()); mark("all"); }
  const mark = (id) => { for (const b of ui.chips.children) { const on = b.dataset.id === String(id); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); } };
  function pan(dx, dy) { const k = (2 * Math.tan((17 * Math.PI) / 180) * now.d) / ui.cv.clientHeight, c = Math.cos(now.a), s = Math.sin(now.a), v = dy / Math.max(0.45, Math.sin(now.e)); goal.x -= (dx * c + v * s) * k; goal.z -= (v * c - dx * s) * k; now.x += (goal.x - now.x) * 0.6; now.z += (goal.z - now.z) * 0.6; }
  function controls(cv) {
    const f = new Map(); let moved = 0, two = null;
    const pair = () => { const [a, b] = [...f.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), y: (a.y + b.y) / 2 }; };
    cv.onpointerdown = (e) => { f.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (err) {} if (f.size === 1) moved = 0; if (f.size === 2) { two = pair(); moved = 99; } touch(); };
    cv.onpointermove = (e) => {
      const p = f.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (f.size === 1) { moved += Math.hypot(dx, dy); if (moved < 8) return; if (spin) goal.a -= dx * 0.01, goal.e += dy * 0.006; else if (e.buttons === 2 || e.shiftKey) { goal.a -= dx * 0.008; goal.e += dy * 0.006; } else pan(dx, dy); }
      p.x = e.clientX; p.y = e.clientY;
      if (f.size === 2 && two) { const q = pair(); let da = q.a - two.a; da = Math.atan2(Math.sin(da), Math.cos(da)); goal.d *= two.d / Math.max(20, q.d); goal.a += da; goal.e += (q.y - two.y) * 0.005; two = q; }
      clampGoal(); touch();
    };
    const up = (e) => { const had = f.delete(e.pointerId); two = null; if (had && !f.size && moved < 8 && e.type === "pointerup") tap(e); };
    cv.onpointerup = up; cv.onpointercancel = up;
    cv.oncontextmenu = (e) => e.preventDefault();
    cv.addEventListener("wheel", (e) => { e.preventDefault(); goal.d *= Math.exp(e.deltaY * 0.0015); clampGoal(); touch(); }, { passive: false });
    cv.onkeydown = (e) => { const s = now.d * 0.06 * (cv.clientHeight / 100), K = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key]; if (K) pan(K[0] * 5, K[1] * 5); else if (e.key === "+" || e.key === "=") goal.d *= 0.8; else if (e.key === "-") goal.d *= 1.25; else if (e.key === "Escape") return unpick(); else return; e.preventDefault(); clampGoal(); touch(); };
  }
  function tap(e) {
    const r = ui.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = now.d < 95 ? 24 : 0;
    for (const p of movers) if (p.w) { const h = p.act === "balloon" ? 5 : 0.8, [a, b, c] = toScreen(p.w[0], p.w[1] + h, p.w[2]), d = Math.hypot(a - x, b - y); if (c < 1 && d < bd) { bd = d; best = p; } }
    if (best) return talk(best);
    const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((x / r.width) * 2 - 1, 1 - (y / r.height) * 2), cam);
    let hit = null, near = 1e9;
    for (const L of lots) { const q = ray.ray.clone().applyMatrix4(L.isle.group.matrixWorld.clone().invert()), v = q.intersectBox(new T.Box3(new T.Vector3(L.cx - 4.6, 0, L.cz - 4.6), new T.Vector3(L.cx + 4.6, L.top, L.cz + 4.6)), new T.Vector3()); if (v) { const d = v.distanceTo(q.origin); if (d < near) { near = d; hit = L; } } }
    if (hit) return pick(hit);
    // Издалека нажатие по острову приближает его.
    if (now.d > 120) { const o = ray.ray.origin, v = ray.ray.direction, u = v.y < 0 ? -o.y / v.y : 0, q = { x: o.x + v.x * u, z: o.z + v.z * u }, I = u && isles.find((i) => Math.hypot(i.x - q.x, i.z - q.z) < i.R * 1.15); if (I) { haptic("tick"); return city(I); } }
    unpick();
  }
  function talk(p) {
    const list = w().say[p.act === "dance" ? "music" : p.act]; ui.say.textContent = list[Math.floor(Math.random() * list.length)]; ui.say.hidden = false;
    p.hop = clock + 1.2; ui.talk = { p, until: clock + 3.2 }; haptic("light"); touch();
  }
  function pick(L, quiet) {
    picked = L; spin = true; const [x, z] = out(L.isle, L.cx, L.cz);
    fly({ x, z, d: 25 / Math.min(1, (ui.cv.clientWidth / ui.cv.clientHeight) * 1.25), e: 0.52 }); if (!quiet) haptic("tick"); mark(L.isle.m.id); drawCard();
  }
  function unpick() { if (picked) { picked = null; spin = false; goal.d = Math.max(goal.d, 48); goal.e = 0.72; } drawCard(); }

  // ---------- Обвязка ----------
  const button = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };
  function shell() {
    const box = $("town"), cv = el("canvas"), chips = el("div", "t-chips"), pad = el("div", "t-pad"), tags = el("div", "t-tags"), say = el("div", "t-say"), card = el("div", "t-card"), wait = el("p", "t-wait");
    say.hidden = card.hidden = true; say.setAttribute("role", "status"); cv.tabIndex = 0; cv.setAttribute("role", "img");
    box.replaceChildren(cv, tags, say, chips, pad, card, wait);
    ui = { box, cv, chips, pad, tags, say, card, wait };
    controls(cv);
    new ResizeObserver(() => { if (gl && size()) draw(0); }).observe(box);
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); sig = ""; });
    cv.addEventListener("webglcontextrestored", () => { rebuild(); tick(); });
  }
  function size() { const a = ui.box.clientWidth, b = ui.box.clientHeight; if (!a || !b || !map || !isles.length) return false; gl.setSize(a, b, false); cam.aspect = a / b; cam.updateProjectionMatrix(); return true; }
  function drawUi() {
    const t = w(), mine = map.find((m) => m.me) || map[0], n = mine.city.length, next = COMING.find((c) => c[0] > n);
    $("map-title").textContent = t.title; $("map-text").textContent = t.pop(people(mine));
    $("map-next").textContent = next ? t.coming(next[0] - n, t.who[next[1]]) : t.full; $("map-help").textContent = t.help;
    ui.cv.setAttribute("aria-label", map.map((m) => m.name + ": " + t.blocks(m.city.reduce((s, c) => s + count(c.grid), 0)) + ", " + t.pop(people(m))).join(". "));
    ui.pad.replaceChildren(...[["tl", "left", () => { goal.a -= Math.PI / 4; }], ["tr", "right", () => { goal.a += Math.PI / 4; }], ["plus", "near", () => { goal.d *= 0.7; }], ["minus", "far", () => { goal.d *= 1.4; }], ["home", "home", () => city(isles.find((i) => i.m.me) || isles[0])]].map(([id, key, fn]) => { const b = button("", "t-btn", () => { haptic("light"); fn(); clampGoal(); touch(); }); b.setAttribute("aria-label", t[key]); b.append(ico(id)); return b; }));
    ui.chips.replaceChildren(); ui.tags.replaceChildren(); ui.chips.hidden = isles.length < 2;
    const chip = (id, text, col, fn) => { const b = button(text, "t-chip", () => { haptic("tick"); fn(); }); b.dataset.id = id; if (col) { const d = el("i"); d.style.background = col; b.prepend(d); } ui.chips.append(b); };
    chip("all", t.all, "", whole);
    for (const I of [...isles].sort((a, b) => b.m.me - a.m.me)) { chip(I.m.id, I.m.me && state.role === "child" ? t.mine : I.m.name, I.col, () => city(I)); I.tag = el("div", "t-tag"); const d = el("i"); d.style.background = I.col; I.tag.append(d, el("b", "", I.m.name + (I.m.me && state.role === "child" ? " (" + t.me + ")" : "")), el("span", "num", t.pop(people(I.m)))); I.tag.hidden = true; ui.tags.append(I.tag); }
    drawCard();
  }
  const nameOf = (L) => (L.site ? w().site : L.c.who ? Orders.homeOf(L.c.who) : L.c.plan ? City.w().names[L.c.plan] : w().free);
  function drawCard() {
    const L = picked, c = ui.card; c.hidden = !L; ui.pad.hidden = !!L; ui.chips.hidden = !!L || isles.length < 2;
    if (!L) return;
    const t = w(), g = L.c.grid, plan = L.c.plan && state.build.plans.find((p) => p.key === L.c.plan), bits = [t.blocks(count(g))], mine = L.isle.m.me && state.role === "child";
    if (plan) { const a = plan.cells.filter((i) => g[i] !== ".").length, e = count(g) - a; if (a === plan.cells.length && !e) bits.push(t.exact); else bits.push(t.own); }
    const x = button("", "t-btn", unpick); x.setAttribute("aria-label", t.close); x.append(ico("x"));
    const head = el("div", "row"), text = el("div", "t"); text.append(el("b", "", nameOf(L)), el("span", "dim num", bits.join(" · ")), el("span", "dim", L.site ? t.siteNote : L.c.who ? Orders.lives(L.c.who) : isles.length > 1 && !(L.isle.m.me && state.role === "child") ? t.by(L.isle.m.name) : "")); if (L.c.who) head.append(Orders.face(L.c.who)); head.append(text, x);
    c.replaceChildren(head);
    const acts = el("div", "t-acts");
    if (!L.site) acts.append(button(L.raw ? t.house : t.cubes, "skin-btn", () => { L.raw = !L.raw; dress(L); pop = { L, t: 0 }; haptic("light"); touch(); drawCard(); }));
    if (!L.site && mine && !L.c.who) { const b = button(t.back, "skin-btn", async (e) => { const btn = e.currentTarget; btn.disabled = true; if (count(grid)) { toast(t.busy); btn.disabled = false; return; } if (await City.send({ action: "city_back", id: L.c.id }, btn)) { unpick(); showTab("build"); scrollTo(0, 0); } }); acts.append(b); }
    if (acts.children.length) c.append(acts);
  }

  // Открывает карту. to: { lot } — показать новую постройку, { id } — город игрока.
  let opening = null;
  async function open(to = {}) {
    if (!ui) shell();
    const t = w(); $("map-title").textContent = t.title;
    if (failed) { fail(); if (to.done) to.done(); return; }
    if (!map) { ui.wait.textContent = t.loading; ui.wait.hidden = false; }
    const mine = (opening = {});
    try {
      if (dirty) await saveBuild();
      const [r] = await Promise.all([call({ action: "map" }), gl ? null : setup()]);
      if (mine !== opening) return;
      const first = !map; map = r.map; ui.wait.hidden = true;
      rebuild(); size();
      const me = isles.find((i) => i.m.me) || isles[0];
      if (first) { city(me, true); }
      if (to.lot !== undefined) { const L = lots.find((q) => q.isle === me && !q.site && q.c.lot === to.lot); if (L) { if (to.fresh) { L.raw = true; dress(L); L.raw = false; reveal = { L, t: calm() ? 0.01 : 1.5, done: to.done }; } pick(L, true); } }
      else if (to.id !== undefined) { const I = isles.find((i) => i.m.id === to.id); if (I) city(I); }
      if (to.done && !reveal) to.done();
      draw(0); tick();
    } catch (e) {
      // Телефон не умеет 3D — говорим об этом; сеть подвела — в следующий раз карта попробует снова.
      if (failed) fail();
      else { ui.wait.hidden = !!map; if (!map) ui.wait.textContent = failText(e); else toast(failText(e)); }
      if (to.done) to.done();
    }
  }
  function fail() { ui.wait.textContent = w().noGl; ui.wait.hidden = false; ui.box.classList.add("off"); $("map-next").textContent = $("map-help").textContent = ""; }
  // После смены языка или скина.
  function sync() { if (!map || !gl || !isles.length) return; if (map && ui.box.offsetParent !== null) { rebuild(); drawUi(); size(); draw(0); tick(); } }
  // Показать постройку из списка под картой.
  function show(id) { const L = map && !failed && lots.find((q) => q.isle.m.me && q.c.id === id); if (L) pick(L); return !!L; }
  function reset() { map = null; sig = ""; picked = null; spin = false; opening = null; }
  document.addEventListener("visibilitychange", tick);
  return { open, sync, show, reset, tick, get ok() { return !failed; }, get debug() { return { lots, movers, isles, now, goal, gl, at: (q) => toScreen(q[0], q[1] + 0.8, q[2]), live: (dt) => { el16 = crowd.instanceMatrix.array; colors = crowd.instanceColor.array; used = 0; for (const p of movers) live(p, dt); effects(); } }; } };
})();
