// Чертежи, Город, особые блоки и свои задания. Общие помощники ($, el, ico, load, state, lang, paint) — в index.html.
const City = (() => {
  const W = {
    ru: {
      names: { well: "Колодец", gate: "Ворота", house: "Домик", bridge: "Мост", tower: "Башня", pyramid: "Пирамида", ship: "Корабль", castle: "Замок" },
      decor: { a: "Фонарь", b: "Цветы", c: "Окно", d: "Радуга", e: "Часы", f: "Солнце", g: "Иллюминатор", h: "Корона" },
      gift: "Приз: блок «", blocks: (n) => n + " " + pluralRu(n, ["блок", "блока", "блоков"]), start: "Начать", ready: "Собран", level: (n) => "Уровень " + n,
      again: "Ещё раз",
      built: "Чертёж собран!", newDecor: "Особый блок: ", newPlan: "Новый чертёж: ", giftBlocks: "Подарок: 20 блоков",
      city: "Твои постройки", builds: "Постройки", empty: "Пока пусто. Построй дом на вкладке «Стройка» и поставь его сюда — он станет настоящим зданием.",
      free: "Постройка", back: "Вернуть на участок", busy: "Чтобы вернуть, сначала освободи участок.", close: "Закрыть", turn: "Проведи пальцем вбок — повернёшь.",
      groups: { base: "База", parent: "От родителя", own: "Свои" }, stars: (a, b) => a + " из " + b, starsAria: (a, b) => "Звёзд сегодня: " + a + " из " + b,
      add: "Добавить своё", ownNew: "Своё задание", title: "Что сделаешь?", hint: "Например, почитать", hard: "Насколько трудно?", levels: [["Лёгкое", "до 5 минут"], ["Среднее", "5–15 минут"], ["Трудное", "дольше 15"]],
      when: "Во сколько?", days: "Когда?", soon: "Скоро", needDays: "Выбери хотя бы один день", ok: "Добавить", cancel: "Отмена", del: "Убрать", sure: "Точно убрать?", needName: "Напиши название",
    },
    en: {
      names: { well: "Well", gate: "Gate", house: "House", bridge: "Bridge", tower: "Tower", pyramid: "Pyramid", ship: "Ship", castle: "Castle" },
      decor: { a: "Lantern", b: "Flowers", c: "Window", d: "Rainbow", e: "Clock", f: "Sun", g: "Porthole", h: "Crown" },
      gift: "Prize: “", blocks: (n) => n + " " + pluralEn(n, ["block", "blocks"]), start: "Start", ready: "Built", level: (n) => "Level " + n,
      again: "Again",
      built: "Blueprint complete!", newDecor: "Special block: ", newPlan: "New blueprint: ", giftBlocks: "Gift: 20 blocks",
      city: "Your builds", builds: "Builds", empty: "Nothing yet. Build a house on the Build tab and put it here: it turns into a real building.",
      free: "Build", back: "Move back to the site", busy: "Clear the site first to move it back.", close: "Close", turn: "Swipe sideways to turn.",
      groups: { base: "Core", parent: "From parents", own: "My own" }, stars: (a, b) => a + " of " + b, starsAria: (a, b) => "Stars today: " + a + " of " + b,
      add: "Add my own", ownNew: "My own task", title: "What will you do?", hint: "For example, read a book", hard: "How hard is it?", levels: [["Easy", "up to 5 min"], ["Medium", "5–15 min"], ["Hard", "over 15 min"]],
      when: "What time?", days: "When?", soon: "Coming up", needDays: "Pick at least one day", ok: "Add", cancel: "Cancel", del: "Remove", sure: "Really remove?", needName: "Type a name",
    },
  };
  const w = () => W[lang], DECOR = "abcdefgh";
  // Цвет особого блока; рисунок поверх — в decorate.
  const COLORS = { a: "#ffc94a", b: "#4fae5a", c: "#8a5a34", d: "#fdfdfd", e: "#f4ead2", f: "#3f8fe0", g: "#5d6b7a", h: "#7a3fb0" };
  const used = (g) => g.replace(/\./g, "").length;

  function decorate(c, m) {
    const r = (col, x, y, a, b) => { c.fillStyle = col; c.fillRect(x, y, a, b); }, o = (col, x, y, rad) => { c.beginPath(); c.arc(x, y, rad, 0, 7); c.fillStyle = col; c.fill(); };
    if (m === "a") { r("#5a3d12", 0, 0, 1, 0.12); r("#5a3d12", 0, 0.88, 1, 0.12); r("#5a3d12", 0, 0, 0.12, 1); r("#5a3d12", 0.88, 0, 0.12, 1); r("#fff6cf", 0.32, 0.28, 0.36, 0.44); }
    else if (m === "b") for (const [x, y, k] of [[0.27, 0.28, "#ff5d73"], [0.72, 0.34, "#ffd02b"], [0.36, 0.72, "#ffffff"], [0.76, 0.76, "#ff8ad1"]]) { o(k, x, y, 0.14); o("#7a4a10", x, y, 0.05); }
    else if (m === "c") { r("#aee3ff", 0.14, 0.14, 0.32, 0.32); r("#aee3ff", 0.54, 0.14, 0.32, 0.32); r("#aee3ff", 0.14, 0.54, 0.32, 0.32); r("#aee3ff", 0.54, 0.54, 0.32, 0.32); r("#ffffff", 0.18, 0.18, 0.1, 0.1); r("#ffffff", 0.58, 0.18, 0.1, 0.1); }
    else if (m === "d") ["#e5463a", "#ff8a2b", "#ffd02b", "#25c160", "#2b8ef0", "#9b5de5"].forEach((k, i) => r(k, 0, 0.08 + i * 0.14, 1, 0.14));
    else if (m === "e") { o("#3a2a16", 0.5, 0.5, 0.4); o("#ffffff", 0.5, 0.5, 0.32); r("#3a2a16", 0.46, 0.26, 0.08, 0.28); r("#3a2a16", 0.46, 0.46, 0.24, 0.08); }
    else if (m === "f") { for (let i = 0; i < 8; i++) o("#ffd02b", 0.5 + 0.36 * Math.cos(i * Math.PI / 4), 0.5 + 0.36 * Math.sin(i * Math.PI / 4), 0.07); o("#ffd02b", 0.5, 0.5, 0.23); }
    else if (m === "g") { o("#c9a155", 0.5, 0.5, 0.38); o("#8fd6ff", 0.5, 0.5, 0.27); o("#ffffff", 0.41, 0.4, 0.07); }
    else if (m === "h") { r("#ffd02b", 0.2, 0.55, 0.6, 0.25); for (const x of [0.2, 0.43, 0.66]) r("#ffd02b", x, 0.25, 0.14, 0.32); r("#e5463a", 0.44, 0.61, 0.12, 0.12); }
  }
  const pics = {};
  function swatch(m) {
    if (!pics[m]) {
      const cv = document.createElement("canvas"), c = cv.getContext("2d");
      cv.width = cv.height = 96; c.scale(96, 96); c.fillStyle = COLORS[m]; c.fillRect(0, 0, 1, 1); decorate(c, m);
      pics[m] = COLORS[m] + " url(" + cv.toDataURL() + ") center / auto 100% no-repeat";
    }
    return pics[m];
  }

  const planOf = (key) => state.build.plans.find((p) => p.key === key);
  const active = () => (state.build.plan && !state.build.order ? planOf(state.build.plan) : null);
  const decorOf = (key) => DECOR[state.build.plans.findIndex((p) => p.key === key)];
  // Как на сервере: чертёж собран, когда постройка дошла до верха и стоит хотя бы часть клеток.
  function progress(p, g) {
    const got = p.cells.filter((i) => g[i] !== "."), top = Math.max(...p.cells) >> 6, floor = got.length ? (Math.max(...got) >> 6) + 1 : 0;
    const need = Math.max(0, Math.ceil(p.cells.length * state.build.planEnough) - got.length);
    return { floor, floors: top + 1, need, min: Math.ceil(p.cells.length * state.build.planEnough), ready: floor > top && !need };
  }
  // Подсветка чертежа: now — клетки, куда блок встанет прямо сейчас (на землю, на блок или вплотную к нему), на любом этаже. Остальное — контуром.
  function ghost(g) {
    const p = active();
    if (state.role !== "child") return null;
    // Пустой участок без чертежа: показываем, куда нажать первый раз.
    if (!p) { const at = new Set([36]); return used(g) ? null : { left: at, now: at, ready: false }; }
    const left = new Set(p.cells.filter((i) => g[i] === ".")), now = new Set(), has = (i) => g[i] !== ".";
    for (const i of left) {
      const x = i % 8, z = (i >> 3) % 8;
      if (i < 64 || has(i - 64) || (x > 0 && has(i - 1)) || (x < 7 && has(i + 1)) || (z > 0 && has(i - 8)) || (z < 7 && has(i + 8))) now.add(i);
    }
    return left.size ? { left, now, ready: progress(p, g).ready } : null;
  }
  function thumb(g, label, width, height) {
    const cv = el("canvas", "mini");
    cv.setAttribute("role", "img"); cv.setAttribute("aria-label", label);
    paint(cv, g, Math.PI / 4, { width, h: height });
    return cv;
  }
  const button = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };
  // Перед сменой участка сохраняем то, что ребёнок только что поставил.
  async function send(body, b) {
    if (b) b.disabled = true;
    if (dirty) { clearTimeout(saveTimer); await saveBuild(); }
    const s = dirty ? null : await load(body);
    // Кнопка «В Город» одна на все постройки: после ответа она снова нужна.
    if (b) b.disabled = false;
    if (s) { haptic("success"); if (s.message) toast(s.message); } else if (dirty) toast(tr().saveLater);
    if (s && tab === "city") Town.open();
    return s;
  }

  const party = (key) => { const m = decorOf(key); celebrate(w().built, "✓", w().newDecor + w().decor[m], m); };
  // Строка чертежа в выборе. Без take — ещё закрыт.
  function planRow(p, take) {
    const t = w(), row = el("div", "plan" + (take ? "" : " locked")), text = el("div", "t");
    const g = Array.from({ length: state.build.grid.length }, (_, i) => (p.cells.includes(i) ? "3" : ".")).join("");
    text.append(el("b", "", t.names[p.key]), el("span", "dim num", t.blocks(p.cells.length)), el("span", "dim", p.done ? t.ready : t.gift + t.decor[decorOf(p.key)] + (lang === "ru" ? "»" : "”")));
    row.append(thumb(g, t.names[p.key], 96, (Math.max(...p.cells) >> 6) + 1), text, take ? button(p.done ? t.again : t.start, p.done ? "skin-btn" : "go", (e) => take(p, e.currentTarget)) : el("span", "mark dim", t.level(p.level)));
    return row;
  }

  function render() {
    const t = w(), s = state;
    const city = $("city");
    $("city-title").textContent = s.role === "child" ? t.city : t.builds; $("city-text").textContent = s.build.city.length || "";
    $("city-empty").textContent = t.empty; $("city-empty").hidden = s.build.city.length > 0;
    city.replaceChildren();
    for (const c of [...s.build.city].reverse()) {
      const name = c.who ? Orders.homeOf(c.who) : c.plan ? t.names[c.plan] : t.free, b = button("", "lot", () => { if (Town.show(c.id)) $("map-panel").scrollIntoView({ behavior: calm() ? "auto" : "smooth" }); else visit(c, name); });
      b.setAttribute("aria-label", name + ", " + t.blocks(used(c.grid)));
      b.append(thumb(c.grid, "", 104, 6), el("span", "", name));
      city.append(b);
    }
  }
  document.getElementById("city-save").onclick = async (e) => {
    const s = await send({ action: "city_save" }, e.currentTarget);
    if (!s) return;
    // Новая постройка — последняя: карта подлетает к ней, и блоки превращаются в здание.
    const c = s.build.city.reduce((a, b) => (a.id > b.id ? a : b));
    Goal.reset();
    showTab("city", { lot: c.lot, fresh: true, done: s.moved ? () => Orders.party(s.moved) : s.built && (() => party(s.built)) }); scrollTo(0, 0);
  };

  // Окно поверх экрана: фокус внутри, Escape и нажатие мимо закрывают.
  function dialog(label, ...kids) {
    const from = document.activeElement, over = el("div", "overlay ex-over"), card = el("div", "card ex-card");
    const close = () => { over.remove(); document.body.style.overflow = ""; if (from && from.isConnected) from.focus(); };
    over.setAttribute("role", "dialog"); over.setAttribute("aria-modal", "true"); over.setAttribute("aria-label", label);
    card.append(el("h1", "", label), ...kids); over.append(card);
    over.onclick = (e) => { if (e.target === over) close(); };
    over.onkeydown = (e) => {
      if (e.key === "Escape") close();
      if (e.key !== "Tab") return;
      const f = [...over.querySelectorAll("button:not([disabled]), input")], i = f.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    };
    document.body.append(over); document.body.style.overflow = "hidden";
    return { close, card };
  }

  // Постройка, которую можно крутить пальцем. show рисует, когда холст уже на экране.
  function turntable(g, name) {
    const cv = el("canvas", "world");
    let a = Math.PI / 4, x = null;
    const show = (next) => { if (next) { g = next; a = Math.PI / 4; } cv.setAttribute("aria-label", name + ", " + w().blocks(used(g))); paint(cv, g, a, {}); };
    cv.setAttribute("role", "img");
    cv.onpointerdown = (e) => { x = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (x === null) return; a -= (e.clientX - x) * 0.012; x = e.clientX; paint(cv, g, a, {}); };
    cv.onpointerup = cv.onpointercancel = () => { x = null; };
    return { cv, show };
  }

  function visit(c, name) {
    const t = w(), { cv, show } = turntable(c.grid, name), busy = used(grid) > 0;
    const back = button(t.back, "skin-btn", async (e) => { if (await send({ action: "city_back", id: c.id }, e.currentTarget)) d.close(); });
    back.disabled = busy; back.hidden = state.role !== "child" || !!c.who;
    const shut = button(t.close, "go", () => d.close());
    const d = dialog(name, cv, el("p", "dim", c.who ? Orders.lives(c.who) : busy && state.role === "child" ? t.busy : t.turn), shut, back);
    show();
    shut.focus();
  }

  function pick(items, value) {
    const row = el("div", "picks");
    const draw = () => [...row.children].forEach((b, i) => { b.classList.toggle("on", i === value); b.setAttribute("aria-pressed", i === value); });
    items.forEach((x, i) => { const b = button("", "skin-btn", () => { value = i; draw(); haptic("tick"); }); b.append(...[].concat(x)); row.append(b); });
    draw();
    return { node: row, get: () => value };
  }
  function ownForm() {
    const t = w(), title = el("input", "f-in"), time = el("input", "f-in"), P = [5, 10, 15], days = Days.picker(null, "skin-btn");
    title.type = "text"; title.maxLength = 60; title.placeholder = t.hint;
    time.type = "time"; time.value = "17:00";
    const hard = pick(t.levels.map(([n, d], i) => [el("b", "", n), el("span", "", d), el("span", "num", "+" + P[i])]), 1);
    hard.node.classList.add("tall");
    const field = (key, label, node, input) => {
      const f = el("div", "f"), b = el(input ? "label" : "b", "strong", label);
      if (input) b.htmlFor = node.id = "own-" + key; else { f.setAttribute("role", "group"); f.setAttribute("aria-label", label); }
      f.append(...Hints.head(b, "k_" + key), node);
      return f;
    };
    const ok = button(t.ok, "go", async (e) => {
      if (!title.value.trim()) { haptic("error"); toast(t.needName); return title.focus(); }
      const plan = days.get();
      if (!plan) { haptic("error"); return toast(t.needDays); }
      const b = e.currentTarget; b.disabled = true;
      const s = await load({ action: "own_task", title: title.value, time: time.value, points: P[hard.get()], ...plan });
      b.disabled = false;
      if (s) { haptic("success"); if (s.message) toast(s.message); d.close(); }
    });
    const d = dialog(t.ownNew, field("title", t.title, title, true), field("hard", t.hard, hard.node), field("when", t.when, time, true), field("days", t.days, days.node), ok, button(t.cancel, "skin-btn", () => d.close()));
    title.focus();
  }
  // Удаление в два нажатия на одном месте.
  function removeLink(k) {
    const t = w(), b = button(t.del, "how", async () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = t.sure; setTimeout(() => { delete b.dataset.sure; b.textContent = t.del; }, 3000); return; }
      const s = await load({ action: "own_delete", id: k.id });
      if (s && s.message) toast(s.message);
    });
    b.setAttribute("aria-label", t.del + ": " + k.title);
    return b;
  }
  return { w, render, send, dialog, turntable, thumb, planRow, party, active, ghost, decorate, swatch, COLORS, DECOR, decorOf, progress, ownForm, removeLink };
})();
