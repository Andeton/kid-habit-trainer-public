// Упражнения: собственные анимации, короткая техника и карточка «Как делать».
// Фигура — скелет из костей постоянной длины: задаём точки опоры, колени и локти вычисляются.
const Exercises = (() => {
  const LEG = 22, ARM = 15, TORSO = 30;
  const mix = (a, b, k) => a + (b - a) * k, rad = (d) => (d * Math.PI) / 180;
  const at = (p, len, deg) => [p[0] + len * Math.cos(rad(deg)), p[1] + len * Math.sin(rad(deg))];

  // Каждая поза: k = 0 — начало, 1 — конец движения. Ось y вверх, пол — y = 0. side: 1 — вид сбоку, лицом вправо.
  const MOVES = {
    squat: { t: [1100, 350, 900, 400], x: 6, pose: (k) => {
      const hip = [mix(0, -19, k), mix(46.8, 25, k)], sh = at(hip, TORSO, mix(90, 56, k));
      return { hip, sh, hands: [at(sh, 29.4, mix(-86, 0, k))], feet: [[0, 3]], toe: [8, -1] };
    } },
    lunge: { t: [1100, 350, 900, 400], x: -18, pose: (k) => {
      const hip = [mix(0, 18, k), mix(46.8, 25, k)], sh = at(hip, TORSO, 90);
      return { hip, sh, hands: [at(sh, 29.4, mix(-86, -76, k))], feet: [[mix(0, 38, k), 3 + 5 * Math.sin(Math.PI * k)], [0, mix(3, 7, k)]], toe: [8, -1], toe2: [mix(8, 7, k), mix(-1, -5, k)] };
    } },
    pushup: { t: [1100, 250, 900, 350], x: -36, pose: (k) => {
      const foot = [0, 6], a = mix(19.5, 5.5, k), hip = at(foot, 43.9, a), sh = at(foot, 43.9 + TORSO, a);
      return { hip, sh, hands: [[70, 2]], feet: [foot], toe: [3, -5], flat: true };
    } },
    plank: { t: [1800, 100, 1800, 100], x: -40, pose: (k) => {
      const foot = [0, 6], a = mix(8.4, 9.2, k), hip = at(foot, 43.9, a), sh = at(foot, 43.9 + TORSO, a);
      return { hip, sh, hands: [[sh[0] + 14, 2.5]], feet: [foot], toe: [3, -5], flat: true };
    } },
    bridge: { t: [1000, 700, 1000, 400], x: 2, pose: (k) => {
      const sh = [-32, 6], hip = at(sh, TORSO, mix(1, 18, k));
      return { hip, sh, hands: [[-4, 2.5]], feet: [[21, 3]], toe: [8, -1], armBend: 1, head: [-45, 8, Math.PI / 2] };
    } },
    stretch: { t: [1700, 1600, 1300, 500], x: -6, pose: (k) => {
      const hip = [mix(0, -8, k), mix(46.8, 46, k)], sh = at(hip, TORSO, mix(90, -34, k));
      return { hip, sh, hands: [at(sh, mix(29, 25, k), mix(72, -100, k))], feet: [[0, 3]], toe: [8, -1] };
    } },
    jacks: { t: [420, 60, 420, 60], x: 0, front: true, pose: (k) => {
      const lift = 6 * Math.sin(Math.PI * k), hip = [0, mix(46.5, 44.5, k) + lift], sh = [0, hip[1] + 28], a = mix(-80, 68, k), f = mix(4, 17, k);
      return { hip, sh, hands: [at([9, sh[1]], 29, a), at([-9, sh[1]], 29, 180 - a)], feet: [[f, 3 + lift], [-f, 3 + lift]] };
    } },
    grip: { t: [800, 700, 1100, 400] },
  };

  const TEXT = {
    ru: {
      how: "Как делать", video: "Видео на YouTube", close: "Понятно", pause: "Пауза", play: "Показать движение", stop: "Заболело — остановись и скажи взрослым.", none: "Без анимации",
      names: { grip: "Эспандер", squat: "Приседания", pushup: "Отжимания", plank: "Планка", jacks: "Прыжки", stretch: "Наклон к носкам", lunge: "Выпады", bridge: "Мостик" },
      tips: {
        grip: ["Одну ручку прижми к ладони, другую обхвати пальцами.", "Сожми до конца и чуть задержи.", "Разжимай медленно. Потом смени руку."],
        squat: ["Отведи таз назад, как будто садишься на стул.", "Пятки не отрывай от пола.", "Колени смотрят туда же, куда носки."],
        pushup: ["Ладони под плечами, тело ровное от головы до пяток.", "Опускайся медленно, локти держи ближе к телу.", "Таз не провисает. Тяжело — делай с колен."],
        plank: ["Локти точно под плечами.", "Тело ровное: таз не провисает и не торчит вверх.", "Живот напряжён, дыши спокойно."],
        jacks: ["Прыжком ноги в стороны, руки вверх.", "Прыжком обратно: ноги вместе, руки вниз.", "Приземляйся мягко, на чуть согнутые ноги."],
        stretch: ["Встань прямо и потянись вверх.", "Медленно наклонись и тянись к носкам.", "Не дёргайся: замри и дыши. Не достал — ничего."],
        lunge: ["Сделай широкий шаг вперёд.", "Опустись: согни оба колена, спина прямая.", "Оттолкнись передней пяткой и вернись. Потом другая нога."],
        bridge: ["Ляг на спину, согни колени, стопы на полу.", "Упрись пятками и подними таз.", "Плечи, таз и колени — одна линия. Медленно вниз."],
      },
    },
    en: {
      how: "How to do it", video: "Video on YouTube", close: "Got it", pause: "Pause", play: "Show the move", stop: "If it hurts, stop and tell an adult.", none: "No animation",
      names: { grip: "Hand grip", squat: "Squats", pushup: "Push-ups", plank: "Plank", jacks: "Jumping jacks", stretch: "Toe touch stretch", lunge: "Lunges", bridge: "Bridge" },
      tips: {
        grip: ["Press one handle into your palm, wrap your fingers around the other.", "Squeeze all the way and hold for a moment.", "Open slowly. Then switch hands."],
        squat: ["Push your hips back like you're sitting on a chair.", "Keep your heels on the floor.", "Knees point the same way as your toes."],
        pushup: ["Hands under your shoulders, body straight from head to heels.", "Go down slowly, elbows close to your body.", "Don't let your hips drop. Too hard? Do it from your knees."],
        plank: ["Elbows right under your shoulders.", "Body straight: hips not sagging, not sticking up.", "Tight belly, breathe calmly."],
        jacks: ["Jump: feet apart, arms up.", "Jump back: feet together, arms down.", "Land softly with your knees a little bent."],
        stretch: ["Stand tall and reach up.", "Bend down slowly and reach for your toes.", "Don't bounce: hold still and breathe. Can't reach? That's OK."],
        lunge: ["Take a big step forward.", "Go down: bend both knees, back straight.", "Push off your front heel to come back. Then the other leg."],
        bridge: ["Lie on your back, knees bent, feet on the floor.", "Press through your heels and lift your hips.", "Shoulders, hips and knees make one line. Lower slowly."],
      },
    },
  };
  const GUESS = [["grip", /эспандер|grip/i], ["squat", /присед|squat/i], ["pushup", /отжим|push-?\s?up/i], ["plank", /планк|plank/i], ["jacks", /прыж|jumping|jacks/i], ["stretch", /растяж|наклон|stretch/i], ["lunge", /выпад|lunge/i], ["bridge", /мостик|bridge/i]];
  const guess = (title) => (GUESS.find((g) => g[1].test(title)) || [null])[0];
  const w = () => TEXT[lang];

  // Сустав между двумя точками; bend выбирает, в какую сторону он сгибается.
  function joint(a, b, len, bend) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.min(Math.hypot(dx, dy), len * 2)), h = Math.sqrt(Math.max(0, len * len - (d * d) / 4)) * bend;
    return [(a[0] + b[0]) / 2 - (dy / d) * h, (a[1] + b[1]) / 2 + (dx / d) * h];
  }

  const LOOK = {
    blocks: { line: "#1a1613", skin: "#e2b07a", skin2: "#b98855", shirt: "#d9622b", shirt2: "#9c4219", legs: "#5a7a3a", legs2: "#3f5728", shoe: "#2f2a25", floor: "#6a6055", metal: "#c9c4b8", grip: "#e5463a", cap: "square", join: "miter" },
    toy: { line: "#14213d", skin: "#ffd02b", skin2: "#e0ab00", shirt: "#ff4757", shirt2: "#c81e35", legs: "#2b8ef0", legs2: "#1a63b5", shoe: "#ffffff", floor: "#14213d", metal: "#c9d6e6", grip: "#25c160", cap: "round", join: "round" },
  };

  function limb(c, L, pts, color, width) {
    c.lineCap = L.cap === "round" ? "round" : "butt"; c.lineJoin = L.join;
    const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
    c.strokeStyle = L.line; c.lineWidth = width + 2.6; path();
    c.strokeStyle = color; c.lineWidth = width; path();
  }

  function head(c, L, p, angle, front, blocks) {
    c.save(); c.translate(p[0], p[1]); c.rotate(angle); c.scale(1, -1);
    c.lineWidth = 1.5; c.strokeStyle = L.line; c.fillStyle = L.skin;
    if (blocks) {
      c.fillRect(-8, -8, 16, 16); c.fillStyle = "#f2c230"; c.fillRect(-8, -8, 16, 6); c.fillStyle = "#b98a12"; c.fillRect(-8, -3, front ? 16 : 18, 1.8);
      c.strokeRect(-8, -8, 16, 16); c.fillStyle = L.line;
      for (const x of front ? [-5, 3] : [3.5]) c.fillRect(x, 0.5, 2.2, 2.2);
      c.fillStyle = "#8a3b2a"; c.fillRect(front ? -3 : 3, 4.6, front ? 6 : 5, 1.6);
    } else {
      c.beginPath(); c.arc(0, 0, 8.5, 0, 7); c.fill(); c.stroke(); c.fillStyle = L.line;
      for (const x of front ? [-3, 3] : [4]) { c.beginPath(); c.arc(x, -1.5, 1.3, 0, 7); c.fill(); }
      c.beginPath(); c.lineCap = "round"; if (front) c.arc(0, 1, 4, 0.5, 2.6); else c.arc(4, 0.5, 3.4, 0.7, 2.3); c.stroke();
    }
    c.restore();
  }

  function figure(c, L, move, k, blocks) {
    const p = move.pose(k), bend = p.armBend || -1;
    const arm = (sh, hand, b, far) => { const e = joint(sh, hand, ARM, b); limb(c, L, [sh, e, hand], far ? L.skin2 : L.skin, 5.5); limb(c, L, [sh, [mix(sh[0], e[0], 0.6), mix(sh[1], e[1], 0.6)]], far ? L.shirt2 : L.shirt, 6.5); };
    const leg = (hip, foot, b, toe, far) => { const n = joint(hip, foot, LEG, b); if (toe) limb(c, L, [foot, [foot[0] + toe[0], foot[1] + toe[1]]], L.shoe, 4.5); limb(c, L, [hip, n, foot], far ? L.legs2 : L.legs, 7.5); };
    // В мостике голова лежит на полу и не поворачивается вместе с телом.
    const dir = Math.atan2(p.sh[1] - p.hip[1], p.sh[0] - p.hip[0]), neck = [p.sh[0] + 13 * Math.cos(dir), p.sh[1] + 13 * Math.sin(dir)];
    if (move.front) {
      for (const i of [0, 1]) { const s = i ? -1 : 1; leg([s * 4, p.hip[1]], p.feet[i], s * 0.35, [s * 3, -1], false); }
      limb(c, L, [p.sh, p.hip], L.shirt, 17);
      head(c, L, neck, 0, true, blocks);
      for (const i of [0, 1]) arm([(i ? -1 : 1) * 9, p.sh[1] - 1], p.hands[i], (i ? 1 : -1) * 0.2, false);
      return;
    }
    const off = (q) => [q[0] + (p.flat ? -3 : 3), q[1] + (p.flat ? 0.8 : 0.5)];
    arm(p.sh, off(p.hands[0]), bend, true);
    leg(p.hip, p.feet[1] || off(p.feet[0]), 1, p.toe2 || p.toe, true);
    leg(p.hip, p.feet[0], 1, p.toe, false);
    limb(c, L, [p.hip, p.sh], L.shirt, 12);
    if (p.head) head(c, L, p.head, p.head[2], false, blocks); else head(c, L, neck, dir - Math.PI / 2, false, blocks);
    arm(p.sh, p.hands[0], bend, false);
  }

  // Эспандер крупным планом: в полный рост движения кисти не видно.
  function hand(c, L, k) {
    const right = (y) => mix(160, mix(203, 154, k), (y - 34) / 130) + 0, left = (y) => mix(160, 132, (y - 34) / 130);
    const line = (pts, color, width) => limb(c, L, pts, color, width);
    line([[96, 240], [98, 150]], L.skin, 46);
    line([[104, 158], [104, 88]], L.skin, 58);
    c.lineWidth = 9; c.strokeStyle = L.line; c.beginPath(); c.arc(160, 30, 13, 0, 7); c.stroke();
    c.lineWidth = 5; c.strokeStyle = L.metal; c.beginPath(); c.arc(160, 30, 13, 0, 7); c.stroke();
    for (const f of [left, right]) { line([[f(40), 40], [f(74), 74]], L.metal, 5); line([[f(74), 74], [f(172), 172]], L.grip, 15); }
    for (const y of [88, 108, 128, 147]) line([[118, y], [right(y) + 7, y]], L.skin, y === 147 ? 13 : 16);
    line([[92, 98], [112, 72], [136, 66]], L.skin, 17);
  }

  // Полотно с движением. Нажатие — пауза; при «уменьшить движение» сначала стоит на месте.
  function view(key) {
    const move = MOVES[key], b = el("button", "ex-view"), cv = document.createElement("canvas"), W = 320, H = 210, dpr = Math.min(3, devicePixelRatio || 1);
    b.type = "button"; cv.width = W * dpr; cv.height = H * dpr; b.append(cv);
    const c = cv.getContext("2d"), total = move.t.reduce((a, x) => a + x, 0), ease = (x) => x * x * (3 - 2 * x);
    let time = 0, last = 0, on = !calm();
    const phase = () => { let m = time % total; const [a, h, d] = move.t; if (m < a) return ease(m / a); m -= a; if (m < h) return 1; m -= h; return m < d ? 1 - ease(m / d) : 0; };
    const draw = (k) => {
      const blocks = document.documentElement.dataset.skin === "blocks", L = blocks ? LOOK.blocks : LOOK.toy;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      if (key === "grip") return hand(c, L, k);
      c.fillStyle = L.floor; c.fillRect(16, 188, W - 32, 3);
      const S = key === "pushup" || key === "plank" || key === "bridge" ? 2.3 : 1.72;
      c.translate(W / 2 + move.x * S, 188); c.scale(S, -S);
      figure(c, L, move, k, blocks);
    };
    const label = () => { b.setAttribute("aria-label", w().names[key] + ". " + (on ? w().pause : w().play)); b.classList.toggle("paused", !on); };
    const loop = (now) => { if (!on || !b.isConnected) return; time += Math.min(50, now - last); last = now; draw(phase()); requestAnimationFrame(loop); };
    const start = () => { last = performance.now(); requestAnimationFrame(loop); };
    b.onclick = () => { on = !on; label(); haptic("tick"); if (on) start(); };
    label(); draw(on ? 0 : key === "stretch" ? 1 : 0.8);
    if (on) requestAnimationFrame(start);
    b.show = (k) => { on = false; label(); draw(k); };
    return b;
  }

  function openVideo(url) { haptic("light"); if (tg && tg.initData && tg.openLink) tg.openLink(url); else window.open(url, "_blank", "noopener"); }

  // Карточка: движение, техника в трёх строках и видео, которое выбрал родитель.
  let card = null, back = null;
  function close() {
    if (!card) return;
    card.remove(); card = null; document.body.style.overflow = "";
    if (tg && tg.BackButton) { tg.BackButton.offClick(close); if (sandbox) tg.BackButton.onClick(leaveSandbox); else tg.BackButton.hide(); }
    if (back && back.isConnected) back.focus();
  }
  function open(k, load) {
    close(); back = document.activeElement;
    const t = w(), box = el("div", "card ex-card"), title = el("h1", "", k.title);
    title.id = "ex-title"; box.append(title);
    if (load) box.append(el("p", "dim num", load));
    if (MOVES[k.exercise]) {
      const ol = el("ol", "ex-tips");
      for (const x of t.tips[k.exercise]) ol.append(el("li", "", x));
      box.append(view(k.exercise), ol, el("p", "dim", t.stop));
    }
    if (k.video) { const v = el("button", "skin-btn ex-video", t.video); v.type = "button"; v.prepend(ico("play")); v.onclick = () => openVideo(k.video); box.append(v); }
    const ok = el("button", "go", t.close); ok.type = "button"; ok.onclick = close; box.append(ok);
    card = el("div", "overlay ex-over");
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "ex-title");
    card.append(box);
    card.onclick = (e) => { if (e.target === card) close(); };
    card.onkeydown = (e) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const all = [...card.querySelectorAll("button")], i = all.indexOf(document.activeElement);
      e.preventDefault(); all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
    };
    document.body.append(card); document.body.style.overflow = "hidden"; haptic("light"); ok.focus({ preventScroll: true });
    if (tg && tg.BackButton) { if (sandbox) tg.BackButton.offClick(leaveSandbox); tg.BackButton.show(); tg.BackButton.onClick(close); }
  }
  return { keys: Object.keys(MOVES), words: w, guess, view, open, close, openVideo, has: (k) => !!(MOVES[k.exercise] || k.video) };
})();
