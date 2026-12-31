// Таймер: ведёт по подходам в упражнениях на секунды и отсчитывает отдых в упражнениях на разы.
const Timer = (() => {
  const READY = 5, REST = 30; // секунд
  const TEXT = {
    ru: { start: "Старт", ready: "Приготовься", set: (n, all) => (all > 1 ? "Подход " + n + " из " + all : "Держи!"), rest: "Отдых", finish: "Готово!", pause: "Пауза", go: "Дальше", next: "Пропустить", close: "Закрыть", left: "Отдых ", sound: "Звук", stop: "Заболело — остановись и скажи взрослым." },
    en: { start: "Start", ready: "Get ready", set: (n, all) => (all > 1 ? "Set " + n + " of " + all : "Hold it!"), rest: "Rest", finish: "All done!", pause: "Pause", go: "Continue", next: "Skip", close: "Close", left: "Rest ", sound: "Sound", stop: "If it hurts, stop and tell an adult." },
  };
  const w = () => TEXT[lang];
  const keyOf = (k) => k.id + "-" + k.slot;
  const clock = (s, total) => (total < 60 ? String(s) : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"));

  // Телефон лежит на полу, на экран не смотрят, поэтому нужен звук. iPhone разрешает его только после нажатия.
  let audio = null, sound = true;
  try { sound = localStorage.getItem("sound") !== "off"; } catch (e) {}
  function wake() {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== "running") audio.resume().catch(() => {}); } catch (e) { audio = null; }
  }
  function beep(high) {
    if (!sound || !audio || audio.state !== "running") return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime, len = high ? 0.35 : 0.12;
    o.frequency.value = high ? 1040 : 660; o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.start(t); o.stop(t + len);
  }

  // Чтобы экран не погас посреди планки. Не везде поддерживается — тогда просто работаем дальше.
  let lock = null;
  async function keepAwake() {
    try { const l = await navigator.wakeLock.request("screen"); if (run) lock = l; else l.release(); } catch (e) {}
  }
  function letSleep() { if (lock) lock.release().catch(() => {}); lock = null; }

  // run: phase — ready, work, rest, done; end — когда закончится этап; left — остаток на паузе.
  let run = null, timer = 0;
  const length = (p) => (p === "ready" ? READY : p === "rest" ? REST : run.k.reps);

  function open(k) {
    close(); stopRest(); wake();
    const t = w(), key = keyOf(k), box = el("div", "card ex-card tm"), title = el("h1", "", k.title);
    title.id = "tm-title";
    const phase = el("p", "tm-phase"), num = el("div", "big num"), bar = el("div", "bar gold"), fill = el("i"), pips = el("div", "pips");
    phase.setAttribute("role", "status"); num.setAttribute("role", "timer"); bar.setAttribute("aria-hidden", "true"); pips.setAttribute("aria-hidden", "true");
    bar.append(fill);
    const main = el("button", "go"), next = el("button", "skin-btn", t.next), quiet = el("button", "skin-btn"), out = el("button", "skin-btn", t.close);
    for (const b of [main, next, quiet, out]) b.type = "button";
    const row = el("div", "tm-row"); row.append(next, quiet, out);
    const view = Exercises.keys.includes(k.exercise) ? Exercises.view(k.exercise) : null;
    box.append(title, phase, num, bar, pips); if (view) box.append(view); box.append(el("p", "dim", t.stop), main, row);
    const card = el("div", "overlay ex-over");
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "tm-title");
    card.append(box);
    run = { k, key, made: Math.min(setsDone[key] || 0, k.sets - 1), card, phase, num, fill, pips, main, next, view, left: null, shown: null };
    main.onclick = () => {
      wake(); haptic("light");
      if (run.phase0 === "done") { const { k } = run; close(); return done(k, buttonOf(key)); }
      if (run.left === null) { run.left = Math.max(0, run.end - Date.now()); clearInterval(timer); } else { run.end = Date.now() + run.left; run.left = null; tick(); timer = setInterval(tick, 200); }
      main.textContent = run.left === null ? w().pause : w().go;
    };
    next.onclick = () => { wake(); haptic("light"); advance(); };
    const label = () => { quiet.textContent = t.sound; quiet.setAttribute("aria-pressed", sound); quiet.classList.toggle("off", !sound); };
    quiet.onclick = () => { sound = !sound; try { localStorage.setItem("sound", sound ? "on" : "off"); } catch (e) {} label(); wake(); beep(false); };
    label();
    out.onclick = close;
    card.onkeydown = (e) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const all = [...card.querySelectorAll("button:not([hidden])")], i = all.indexOf(document.activeElement);
      e.preventDefault(); all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
    };
    document.body.append(card); document.body.style.overflow = "hidden"; main.focus({ preventScroll: true });
    if (tg && tg.BackButton) { if (sandbox) tg.BackButton.offClick(leaveSandbox); tg.BackButton.show(); tg.BackButton.onClick(close); }
    keepAwake(); haptic("light"); enter("ready");
  }

  function enter(p) {
    const r = run, t = w();
    r.phase0 = p; r.shown = null; r.left = null; clearInterval(timer);
    r.phase.textContent = p === "ready" ? t.ready : p === "work" ? t.set(r.made + 1, r.k.sets) : p === "rest" ? t.rest : t.finish;
    r.card.firstChild.dataset.phase = p;
    r.pips.replaceChildren(...Array.from({ length: r.k.sets }, (_, i) => el("i", i < r.made ? "on" : "")));
    r.main.textContent = p === "done" ? tr().go : t.pause;
    if (p === "done") {
      r.next.hidden = true; r.num.replaceChildren(ico("check")); r.fill.style.width = "100%";
      letSleep(); confetti(r.num, 24); r.main.focus({ preventScroll: true });
      return;
    }
    r.end = Date.now() + length(p) * 1000;
    tick(); timer = setInterval(tick, 200);
  }

  // Следующий этап. Подход засчитан и сразу запомнен: закрыл таймер — продолжит с этого места.
  function advance() {
    const r = run;
    if (r.phase0 !== "work") enter("work");
    else {
      r.made++; setsDone[r.key] = r.made; saveSets(); render();
      enter(r.made >= r.k.sets ? "done" : "rest");
    }
    beep(true); haptic(r.phase0 === "done" ? "success" : "medium");
  }

  // Время по часам, а не по числу тиков: пока экран погашен, таймеры не идут. Этап при этом кончается только один.
  function tick() {
    const r = run, total = length(r.phase0), ms = r.end - Date.now(), s = Math.ceil(ms / 1000);
    if (ms <= 0) return advance();
    r.fill.style.width = (100 * (total - ms / 1000)) / total + "%";
    if (s === r.shown) return;
    r.num.textContent = clock(s, total);
    if (r.shown !== null && s <= 3) { beep(false); haptic("tick"); }
    r.shown = s;
  }

  const buttonOf = (key) => document.querySelector('.go[data-key="' + key + '"]');
  function close() {
    if (!run) return;
    const { card, key } = run;
    clearInterval(timer); letSleep(); run = null;
    card.remove(); document.body.style.overflow = "";
    if (tg && tg.BackButton) { tg.BackButton.offClick(close); if (sandbox) tg.BackButton.onClick(leaveSandbox); else tg.BackButton.hide(); }
    const b = buttonOf(key); if (b) b.focus({ preventScroll: true });
  }

  // Отдых после подхода «на разы»: подсказка в строке задания, следующий подход можно начать и раньше.
  let rest = null, restTimer = 0;
  function stopRest() { clearInterval(restTimer); rest = null; }
  function startRest(k) {
    stopRest(); wake();
    rest = { key: keyOf(k), end: Date.now() + REST * 1000 };
    restTimer = setInterval(() => {
      const s = Math.ceil((rest.end - Date.now()) / 1000), chip = document.querySelector(".rest");
      if (s > 0) { if (chip) chip.textContent = w().left + s; return; }
      stopRest(); if (chip) chip.remove();
      beep(true); haptic("medium");
    }, 250);
  }
  const restChip = (k) => (rest && rest.key === keyOf(k) ? el("span", "rest num", w().left + Math.max(1, Math.ceil((rest.end - Date.now()) / 1000))) : null);

  document.addEventListener("visibilitychange", () => { if (!document.hidden && run && run.phase0 !== "done") keepAwake(); });
  return { words: w, open, close, startRest, stopRest, restChip };
})();
