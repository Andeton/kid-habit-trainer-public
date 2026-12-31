// Выбор дней задания: по дням недели или по датам в календаре. Общий для ребёнка и родителя.
const Days = (() => {
  const W = {
    ru: { weekly: "По дням недели", dated: "По календарю", quick: ["Каждый день", "Будни", "Выходные"], dow: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], every: "каждый день", wd: "по будням", we: "по выходным", prev: "Прошлый месяц", next: "Следующий месяц", none: "Нажми на нужные дни. Можно выбрать несколько.", picked: "Выбрано: ", more: (n) => " и ещё " + n, today: "сегодня", tomorrow: "завтра" },
    en: { weekly: "Days of the week", dated: "Calendar", quick: ["Every day", "Weekdays", "Weekends"], dow: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], every: "every day", wd: "weekdays", we: "weekends", prev: "Previous month", next: "Next month", none: "Tap the days you need. You can pick several.", picked: "Picked: ", more: (n) => " and " + n + " more", today: "today", tomorrow: "tomorrow" },
  };
  const QUICK = [[1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5], [6, 7]], MONTHS = 12, MAX = 60;
  const w = () => W[lang];
  // Даты — строки ГГГГ-ММ-ДД; считаем в UTC, чтобы часовой пояс телефона их не сдвигал.
  const utc = (d) => new Date(d + "T00:00:00Z"), iso = (d) => d.toISOString().slice(0, 10);
  const add = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  const fmt = (d, opts) => utc(d).toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", { timeZone: "UTC", ...opts });
  const now = () => (state && state.date) || new Date().toLocaleDateString("en-CA");
  const short = (d) => fmt(d, { day: "numeric", month: "short" });
  const near = (d) => (d === now() ? w().today : d === add(now(), 1) ? w().tomorrow : fmt(d, { weekday: "short", day: "numeric", month: "short" }));

  // Подпись к заданию: дни недели или ближайшие даты.
  function text(k) {
    const t = w(), key = k.days.join("");
    if (!k.dates || !k.dates.length) return key === "1234567" ? t.every : key === "12345" ? t.wd : key === "67" ? t.we : k.days.map((x) => t.dow[x - 1]).join(", ");
    const ahead = k.dates.filter((d) => d >= now()), list = ahead.length ? ahead : k.dates.slice(-1);
    return list.slice(0, 3).map(short).join(", ") + (list.length > 3 ? t.more(list.length - 3) : "");
  }
  const over = (k) => !!(k.dates && k.dates.length) && k.dates[k.dates.length - 1] < now();

  // cls — класс кнопок экрана, где стоит выбор. onlyWeek прячет календарь: база бывает только по дням недели.
  function picker(k, cls) {
    const t = w(), node = el("div", "when"), today = now(), first = today.slice(0, 7);
    let days = k && k.days.length ? [...k.days] : [1, 2, 3, 4, 5, 6, 7], dates = k && k.dates ? [...k.dates] : [], dated = dates.length > 0, locked = false;
    const near1 = dates.find((d) => d >= today) || today;
    let month = near1.slice(0, 7);
    const make = (label, fn, extra) => { const b = el("button", cls + (extra ? " " + extra : ""), label); b.type = "button"; b.onclick = () => { fn(); draw(); haptic("tick"); }; return b; };
    const mark = (b, on) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); };
    const modes = el("div", "when-modes"), weekly = el("div", "when-part"), cal = el("div", "when-part");
    const mWeek = make(t.weekly, () => { dated = false; }), mCal = make(t.dated, () => { dated = true; });
    modes.append(mWeek, mCal);

    const quick = el("div", "when-quick"), week = el("div", "when-week");
    QUICK.forEach((q, i) => quick.append(make(t.quick[i], () => { days = [...q]; })));
    // Из «каждый день» нажатие оставляет один день: иначе остальные шесть пришлось бы снимать.
    t.dow.forEach((n, i) => { const b = make(n, () => { days = days.length === 7 ? [i + 1] : days.includes(i + 1) ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort(); }); b.setAttribute("aria-label", fmt(add("2024-01-01", i), { weekday: "long" })); week.append(b); });
    weekly.append(quick, week);

    const last = (() => { const d = utc(first + "-01"); d.setUTCMonth(d.getUTCMonth() + MONTHS); return iso(d).slice(0, 7); })();
    const move = (n) => { const d = utc(month + "-01"); d.setUTCMonth(d.getUTCMonth() + n); month = iso(d).slice(0, 7); };
    const head = el("div", "when-head"), title = el("b"), prev = make("‹", () => move(-1)), next = make("›", () => move(1)), names = el("div", "when-week when-names"), gridBox = el("div", "when-week"), sum = el("p", "dim");
    prev.setAttribute("aria-label", t.prev); next.setAttribute("aria-label", t.next); title.setAttribute("aria-live", "polite");
    head.append(prev, title, next);
    t.dow.forEach((n) => names.append(el("span", "dim", n)));
    names.setAttribute("aria-hidden", "true");
    cal.append(head, names, gridBox, sum);

    let shown = "";
    function drawMonth() {
      if (shown === month) return;
      shown = month;
      title.textContent = fmt(month + "-01", { month: "long", year: "numeric" });
      gridBox.replaceChildren();
      for (let d = month + "-01"; d.slice(0, 7) === month; d = add(d, 1)) {
        const day = d, b = make(String(Number(d.slice(8))), () => { if (dates.includes(day)) dates = dates.filter((x) => x !== day); else if (dates.length < MAX) dates = [...dates, day].sort(); }, day === today ? "now" : "");
        b.dataset.d = day; b.disabled = day < today; b.setAttribute("aria-label", fmt(day, { weekday: "long", day: "numeric", month: "long" }));
        if (day.endsWith("-01")) b.style.gridColumnStart = utc(day).getUTCDay() || 7;
        gridBox.append(b);
      }
    }
    function draw() {
      const byDate = dated && !locked;
      mark(mWeek, !byDate); mark(mCal, byDate);
      modes.hidden = locked; weekly.hidden = byDate; cal.hidden = !byDate;
      [...quick.children].forEach((b, i) => mark(b, days.join() === QUICK[i].join()));
      [...week.children].forEach((b, i) => mark(b, days.includes(i + 1)));
      if (!byDate) return;
      drawMonth();
      prev.disabled = month <= first; next.disabled = month >= last;
      for (const b of gridBox.children) mark(b, dates.includes(b.dataset.d));
      const ahead = dates.filter((d) => d >= today);
      sum.textContent = ahead.length ? t.picked + ahead.slice(0, 4).map(short).join(", ") + (ahead.length > 4 ? t.more(ahead.length - 4) : "") : t.none;
    }
    node.append(modes, weekly, cal);
    draw();
    // Пустой ответ — ничего не выбрано.
    return { node, get: () => (dated && !locked ? (dates.length ? { days: [], dates } : null) : days.length ? { days, dates: [] } : null), onlyWeek: (v) => { locked = v; draw(); } };
  }
  return { picker, text, over, near, add, now };
})();
