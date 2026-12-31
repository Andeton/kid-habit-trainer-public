// Вкладка «Стройка» по шагам: выбрать, что строить → строить с подсказкой → поставить в Город.
// Цель одна: заказ жителя, чертёж или свой дом. Общие помощники ($, el, ico, state, lang, grid) — в index.html.
const Goal = (() => {
  const b = (n) => n + " " + pluralRu(n, ["блок", "блока", "блоков"]), be = (n) => n + " " + pluralEn(n, ["block", "blocks"]);
  const W = {
    ru: {
      pick: "Что построим?", intro: "Выбери одно и начинай. Готовый дом поставишь в Город.", orders: "Просят жители", ordersNote: "Кто въедет в дом, подарит тебе от 3 до 8 блоков.", plans: "По чертежу", plansNote: "Места для блоков подсветятся сами.", more: "Другие чертежи", free: "Придумаю сам", freeNote: (n) => "Любой дом, от " + b(n), go: "Начать", on: "Продолжить",
      own: "Свой дом", drop: "Отказаться", stop: "Другое", have: (n) => "Есть " + b(n), floors: "Этажи", blocks: "Блоки",
      first: "Нажми на жёлтую клетку — встанет первый блок.", firstPlan: "Нажимай на жёлтые места: блоки встанут сами.", del: "Нажми на блок, который хочешь убрать.", out: "Блоки кончились. За каждые 5 звёзд дают ещё один.", tasks: "К заданиям",
      plan: (a, n) => "Нажимай на жёлтые места и дойди до верха: " + a + " из " + n + " " + pluralRu(n, ["этажа", "этажей", "этажей"]) + ".", few: (n) => "Верх есть! Поставь на жёлтые места ещё " + b(n) + ".",
      need: {
        max: (n) => "Слишком много блоков. Нажми «Ломать» и убери лишние: " + n + ".", roof: () => "Подними крышу над пустыми клетками, как на картинке.", floors: (n) => "Строй вверх: нажимай на верх блока. Нужно ещё " + n + " " + pluralRu(n, ["этаж", "этажа", "этажей"]) + ".",
        mat: (n, m) => "Выбери внизу «" + m + "» и поставь ещё " + b(n) + ".", colors: (n) => "Добавь другие блоки из набора внизу. Нужно ещё видов: " + n + ".", mirror: () => "Сделай половины одинаковыми, как на картинке. Цвет не важен.", blocks: (n) => "Осталось поставить ещё " + b(n) + ", куда хочешь.",
      },
      freeStep: (n) => "Строй что хочешь. Ещё " + b(n) + " — и дом можно ставить в Город.",
      ready: "Готово! Жми жёлтую кнопку под полем или строй дальше.", give: (dat) => "Отдать дом " + dat, put: "Поставить в Город", asIs: "Поставить как есть", noOrder: "Поставить без заказа",
      after: "Дом появится на карте Города, а здесь освободится место.", afterGive: (n) => "Дом появится в Городе, " + n + " и подарит блоки.", moves: "новый житель въедет", movesMany: "новые жители въедут",
    },
    en: {
      pick: "What to build?", intro: "Pick one and start. You'll put the finished house in the City.", orders: "Residents ask", ordersNote: "Whoever moves in gives you 3 to 8 blocks.", plans: "From a blueprint", plansNote: "The spots for blocks light up for you.", more: "Other blueprints", free: "My own idea", freeNote: (n) => "Any house, " + be(n) + " or more", go: "Start", on: "Continue",
      own: "My house", drop: "Drop it", stop: "Something else", have: (n) => be(n), floors: "Floors", blocks: "Blocks",
      first: "Tap the yellow square to place your first block.", firstPlan: "Tap the yellow spots and blocks will drop in.", del: "Tap a block you want to remove.", out: "You're out of blocks. Every 5 stars give you one more.", tasks: "Go to tasks",
      plan: (a, n) => "Tap the yellow spots and reach the top: " + a + " of " + n + " floors.", few: (n) => "You reached the top! Put " + n + " more " + pluralEn(n, ["block", "blocks"]) + " on the yellow spots.",
      need: {
        max: (n) => "Too many blocks. Tap Break and remove " + n + ".", roof: () => "Raise a roof over empty squares, like in the picture.", floors: (n) => "Build up: tap the top of a block. " + n + " more " + pluralEn(n, ["floor", "floors"]) + " to go.",
        mat: (n, m) => "Pick " + m + " below and place " + n + " more.", colors: (n) => "Add other blocks from the set below. Kinds still needed: " + n + ".", mirror: () => "Make both halves match, like in the picture. Any colors.", blocks: (n) => "Place " + n + " more " + pluralEn(n, ["block", "blocks"]) + " anywhere you like.",
      },
      freeStep: (n) => "Build anything. " + n + " more " + pluralEn(n, ["block", "blocks"]) + " and it can go to the City.",
      ready: "Done! Tap the yellow button under the site or keep building.", give: (dat) => "Give the house to " + dat, put: "Put it in the City", asIs: "Put it in as it is", noOrder: "Put it in without the order",
      after: "The house appears on the City map and this site clears.", afterGive: (n) => "The house appears in the City, " + n + " and you get a gift.", moves: "a new resident moves in", movesMany: "new residents move in",
    },
  };
  const w = () => W[lang], count = (g) => g.replace(/\./g, "").length, child = () => state.role === "child";
  const button = (text, cls, fn) => { const x = el("button", cls, text); x.type = "button"; x.onclick = fn; return x; };
  // free — ребёнок выбрал «придумаю сам»; choosing — открыл выбор, хотя блоки уже стоят.
  let free = false, choosing = false;
  const kind = () => (Orders.order() ? "order" : City.active() ? "plan" : count(grid) || free ? "free" : "");
  const picking = () => child() && (!kind() || (choosing && kind() === "free"));

  // Картинки к двум условиям, которые трудно объяснить словами.
  const PIC = { roof: (y, x, z) => (y === 3 && x > 0 && x < 6 && z > 0 && z < 6) || (y < 3 && (x === 1 || x === 5) && (z === 1 || z === 5)), mirror: (y, x, z) => z === 3 && x > 0 && x < 7 && y <= Math.min(x - 1, 6 - x) };
  const pics = {};
  function pic(t) {
    if (!pics[t]) pics[t] = Array.from({ length: 384 }, (_, i) => (PIC[t](i >> 6, i % 8, (i >> 3) % 8) ? "3" : ".")).join("");
    return City.thumb(pics[t], "", 104, 4);
  }

  // Что осталось: короткие метки под названием цели.
  function chips() {
    const k = kind();
    if (k === "order") return Orders.order().needs.map((n) => Orders.chip(n, grid));
    const chip = (text, v, n) => ({ text: text + " " + Math.min(v, n) + "/" + n, ok: v >= n });
    if (k === "free") return [chip(w().blocks, count(grid), state.build.cityMin)];
    const q = City.progress(City.active(), grid);
    return [chip(w().floors, q.floor, q.floors), chip(w().blocks, q.min - q.need, q.min)];
  }
  const isReady = () => { const k = kind(); return k === "order" ? Orders.ready(Orders.order(), grid) : k === "plan" ? City.progress(City.active(), grid).ready : count(grid) >= state.build.cityMin; };
  // Одно действие, которое нужно сделать сейчас.
  function step() {
    const t = w(), k = kind(), n = count(grid);
    if (mode === "del" && n) return { text: t.del };
    if (isReady()) return { text: t.ready, ok: true };
    const o = k === "order" && Orders.order(), extra = o && o.needs.find((x) => x.t === "max" && n > x.n);
    if (extra) return { text: t.need.max(n - extra.n) };
    if (state.build.budget - n <= 0) return { text: t.out, tasks: true };
    if (k === "plan") { const q = City.progress(City.active(), grid); return { text: !n ? t.firstPlan : q.floor < q.floors ? t.plan(q.floor, q.floors) : t.few(q.need) }; }
    if (!n) return { text: t.first };
    if (k === "free") return { text: t.freeStep(state.build.cityMin - n) };
    // Сначала форма, потом «добей до числа».
    const next = ["roof", "floors", "mat", "colors", "mirror", "blocks"].map((x) => o.needs.find((y) => y.t === x)).find((x) => x && !Orders.met(x, grid));
    return { text: t.need[next.t](next.n - Orders.have(next, grid), next.m && Orders.matName(next.m)), pic: PIC[next.t] && next.t };
  }

  // Обновляется после каждого блока.
  let shown = "";
  function line() {
    const t = w(), k = kind(), box = $("goal-needs"), hint = $("step"), save = $("city-save"), note = $("build-next"), n = count(grid);
    if (!k && !child()) { hint.hidden = save.hidden = true; note.textContent = tr().viewOnly; return; }
    // Цель ещё не выбрана — карточки с условиями нет, обновлять нечего.
    if (box) box.replaceChildren(...(k ? chips() : []).map((c) => {
      const li = el("li", c.ok ? "ok" : "");
      if (c.sw) { const s = el("i", "sw b m" + c.sw); if (City.COLORS[c.sw]) s.style.background = City.swatch(c.sw); li.append(s); }
      li.append(c.text); if (c.ok) li.append(ico("check"));
      return li;
    }));
    hint.hidden = !child();
    if (!child()) { save.hidden = true; note.textContent = tr().viewOnly; return; }
    const s = step(), done = isReady(), key = JSON.stringify([s, lang, state.skin]);
    if (key !== shown) {
      shown = key;
      const text = el("p", "", s.text);
      hint.className = "step" + (s.ok ? " ok" : ""); hint.replaceChildren(text);
      if (s.pic) hint.append(pic(s.pic));
      if (s.tasks) hint.append(button(t.tasks, "skin-btn", () => { showTab("tasks"); scrollTo(0, 0); }));
    }
    // Готово — кнопка сразу под полем, на виду; иначе она в самом низу.
    const under = $("world").nextElementSibling === save;
    if (done !== under) (done ? $("world") : $("palette")).after(save, note);
    save.hidden = !done && n < state.build.cityMin;
    save.className = done ? "go wide" : "skin-btn wide";
    save.textContent = !done ? (k === "order" ? t.noOrder : t.asIs) : k === "order" ? t.give(Orders.dat(Orders.order().who)) : t.put;
    note.textContent = save.hidden ? "" : done && k === "order" ? t.afterGive(Orders.order().who === "twins" ? t.movesMany : t.moves) : t.after;
  }

  const toSite = () => { mode = "add"; choosing = false; renderBuild(); scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); };
  async function takePlan(p, btn) {
    const r = await City.send({ action: "plan", key: p.key }, btn);
    if (!r) return;
    toSite();
    if (r.built) City.party(r.built);
  }
  function card() {
    const t = w(), k = kind(), box = $("goal"), o = Orders.order(), p = City.active();
    box.hidden = !k;
    if (!k) return;
    const name = k === "order" ? Orders.homeOf(o.who) : k === "plan" ? City.w().names[p.key] : t.own;
    const text = el("div", "t"), needs = el("ul", "chips"); needs.id = "goal-needs";
    text.append(el("b", "", name), needs);
    box.replaceChildren(k === "order" ? Orders.face(o.who) : ico(k === "plan" ? "block" : "home", "g-ico"), text);
    // Собранный чертёж уже не отменить: его ставят в Город.
    if (!child() || (k === "plan" && state.build.planDone)) return;
    box.append(button(k === "order" ? t.drop : t.stop, "how", async (e) => {
      if (k === "free") { free = false; choosing = true; renderBuild(); scrollTo(0, 0); return; }
      choosing = true;
      if (await City.send(k === "order" ? { action: "order_drop" } : { action: "plan", key: null }, e.currentTarget)) scrollTo(0, 0);
    }));
  }
  function group(title, note) { const g = el("div", "pick-g"); g.append(el("b", "", title), el("span", "dim", note)); return g; }
  function chooser() {
    const t = w(), s = state.build, list = $("plans"), offers = Orders.offers(), n = count(grid), kids = [el("p", "dim", t.intro)];
    if (n) kids.push(ownRow());
    if (offers.length) kids.push(group(t.orders, t.ordersNote), ...offers.map((x) => Orders.card(x, async (e) => { if (await City.send({ action: "order_take", who: x.who }, e.currentTarget)) toSite(); })));
    const open = s.plans.filter((p) => !p.done && p.level <= state.level.level), next = s.plans.find((p) => !p.done && p.level > state.level.level), done = s.plans.filter((p) => p.done);
    const rows = [...open.map((p) => City.planRow(p, takePlan)), ...(next ? [City.planRow(next)] : [])], rest = [...rows.slice(1), ...done.map((p) => City.planRow(p, takePlan))];
    if (rows.length || rest.length) kids.push(group(t.plans, t.plansNote), ...rows.slice(0, 1));
    if (!n) rest.length && rows.length ? kids.push(more(rest), ownRow()) : kids.push(...(rest.length ? [more(rest)] : []), ownRow());
    else if (rest.length) kids.push(more(rest));
    list.replaceChildren(...kids);
  }
  let open = false;
  function more(rows) {
    const d = el("details"), sum = el("summary", "", w().more + ": " + rows.length);
    d.open = open; d.ontoggle = () => { open = d.open; };
    d.append(sum, ...rows);
    return d;
  }
  function ownRow() {
    const t = w(), row = el("div", "plan own"), text = el("div", "t"), n = count(grid);
    text.append(el("b", "", n ? t.own : t.free), el("span", "dim", n ? t.blocks + ": " + n : t.freeNote(state.build.cityMin)));
    row.append(ico("home", "g-ico"), text, button(n ? t.on : t.go, "go", () => { free = true; toSite(); }));
    return row;
  }
  function render() {
    const on = picking();
    if (!on) choosing = false;
    $("plans-panel").classList.toggle("off", !on); $("build-panel").classList.toggle("off", on);
    $("plans-title").textContent = w().pick; $("plans-text").textContent = w().have(Math.max(0, state.build.budget - count(grid)));
    shown = "";
    if (on) chooser(); else card();
  }
  return { w, render, line, picking, kind, step, reset: () => { free = choosing = false; } };
})();
