// Команда и друзья на детском экране: доска недели, гости, приглашение и время базовых заданий друга. Общие помощники — в index.html, окно — в city.js.
const Friends = (() => {
  const W = {
    ru: {
      title: "Друзья", empty: "Позови друга: у него будут такие же базовые задания и своя стройка.", wait: "Ждёт взрослого", ok: "В команде",
      invite: "Позвать друга", send: "Отправить другу", newLink: "Новая ссылка", copy: "Скопировать ссылку", copied: "Скопировано", note: "Ссылка для одного друга, работает 7 дней. Потом его должен подтвердить твой родитель.",
      share: "Давай со мной: делаем задания и строим!", time: "Время", timeTitle: "Во сколько напоминать?", save: "Сохранить", cancel: "Отмена",
      prize: "Награду придумай вместе с родителями", waitTitle: "Осталось подождать", waitText: "Взрослый должен тебя подтвердить. Бот напишет, когда можно начинать.",
      team: "Команда", teamAria: (n, max) => "Отметок у команды: " + n + " из " + max, left: (n) => "До сундука ещё " + n + " " + pluralRu(n, ["отметка", "отметки", "отметок"]), full: "Сундук полон!",
      me: "ты", level: "Ур. ", of: " из ", streak: (n) => "серия " + n, titles: { most: "Больше всех на прошлой неделе", growth: "Лучший рост на прошлой неделе", steady: "Самый ровный на прошлой неделе" },
      look: "Посмотреть стройку", onMap: "Город на карте", site: "Участок", noBuild: "Здесь пока пусто.", turn: "Проведи пальцем вбок — повернёшь.", close: "Закрыть", cheer: "Поставить значок", cheered: "Сегодня значок уже стоит. Завтра можно снова.",
      cheers: { wow: "Круто", nice: "Красиво", idea: "Здорово придумано" }, got: "Значки за твою стройку: ",
      parents: "Родители", parentText: "Позови маму или папу: они смогут давать тебе задания и назначить награду.", parentAdd: "Позвать родителя", parentSend: "Отправить родителю", parentNote: "Открыть ссылку должен взрослый на своём телефоне. Она работает 7 дней. Время базовых заданий потом выбирает родитель.", parentShare: "Помоги мне с заданиями: открой ссылку и нажми «Запустить».",
      nameFirst: "Если ещё не писал боту своё имя, напиши его в чате.",
    },
    en: {
      title: "Friends", empty: "Invite a friend: they get the same core tasks and a build site of their own.", wait: "Waiting for a grown-up", ok: "On the team",
      invite: "Invite a friend", send: "Send to a friend", newLink: "New link", copy: "Copy the link", copied: "Copied", note: "The link is for one friend and works for 7 days. Then your parent has to approve them.",
      share: "Join me: we do tasks and build!", time: "Time", timeTitle: "When should I remind you?", save: "Save", cancel: "Cancel",
      prize: "Agree on a reward with your parents", waitTitle: "Almost there", waitText: "A grown-up has to approve you. The bot will write when you can start.",
      team: "Team", teamAria: (n, max) => "Team marks: " + n + " of " + max, left: (n) => n + " more " + pluralEn(n, ["mark", "marks"]) + " to fill the chest", full: "The chest is full!",
      me: "you", level: "Lv. ", of: " of ", streak: (n) => "streak " + n, titles: { most: "Most done last week", growth: "Best growth last week", steady: "Steadiest last week" },
      look: "See the build", onMap: "City on the map", site: "Site", noBuild: "Nothing here yet.", turn: "Swipe sideways to turn.", close: "Close", cheer: "Send a badge", cheered: "You already sent a badge today. Try again tomorrow.",
      cheers: { wow: "Awesome", nice: "Beautiful", idea: "Clever idea" }, got: "Badges for your build: ",
      parents: "Parents", parentText: "Invite your mom or dad: they can give you tasks and set a reward.", parentAdd: "Invite a parent", parentSend: "Send to a parent", parentNote: "An adult should open the link on their own phone. It works for 7 days. After that your parent picks the times of core tasks.", parentShare: "Help me with my tasks: open the link and tap Start.",
      nameFirst: "If you haven't told the bot your name yet, type it in the chat.",
    },
  };
  const MAX = 5; // без самого ребёнка
  const w = () => W[lang];
  let link = null, parentLink = null, known = "";
  // Ссылка одноразовая: её можно заменить, а когда друг пришёл по ней, она исчезает сама.
  const again = () => button(w().newLink, "skin-btn wide", () => { link = parentLink = null; render(); });
  const button = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };

  const bar = (n, max, cls) => { const b = el("div", "bar " + cls), i = el("i"); i.style.width = (max ? Math.min(100, (n / max) * 100) : 0) + "%"; b.append(i); return b; };

  // Доска недели: порядок и максимум считает сервер.
  function renderTeam() {
    const t = w(), team = state.team, body = $("team");
    $("team-panel").classList.toggle("none", !team);
    if (!team) return;
    const full = team.goal > 0 && team.marks >= team.goal, head = el("div", "row"), count = el("span", "dim num", team.marks + t.of + team.goal);
    $("team-title").textContent = t.team;
    count.setAttribute("aria-label", t.teamAria(team.marks, team.goal));
    head.append(el("b", "", full ? t.full : t.left(team.goal - team.marks)), count);
    body.replaceChildren(head, bar(team.marks, team.goal, "gold"));
    for (const m of team.members) {
      const row = el(m.me ? "div" : "button", "mate" + (m.me ? " me" : "")), text = el("div", "t"), known = m.marks !== null; // в проверке у родителя счёта остальных детей нет
      const score = el("span", "num", known ? m.marks + t.of + m.possible : "");
      const face = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#face-" + (m.skin === "toy" ? "toy" : "blocks")); face.setAttribute("aria-hidden", "true"); face.append(use);
      text.append(el("b", "", m.name + (m.me ? " (" + t.me + ")" : "")), el("span", "dim num", t.level + m.level + (m.streak ? " · " + t.streak(m.streak) : "")));
      if (m.title) text.append(el("span", "won", t.titles[m.title]));
      if (!m.me) { row.type = "button"; text.append(el("span", "look", t.look)); row.onclick = () => visit(m, row); }
      row.append(face, text, score, ...(known ? [bar(m.marks, m.possible, "thin")] : []));
      body.append(row);
    }
    const got = Object.keys(t.cheers).filter((k) => team.cheers[k]).map((k) => t.cheers[k] + " × " + team.cheers[k]);
    if (got.length) body.append(el("p", "dim", t.got + got.join(", ")));
  }

  async function visit(m, row) {
    row.disabled = true;
    const s = await load({ action: "visit", id: m.id });
    row.disabled = false;
    if (!s || !s.visit) return;
    const t = w(), v = s.visit, filled = (g) => /[^.]/.test(g);
    const all = [...(filled(v.grid) ? [{ grid: v.grid, name: t.site }] : []), ...[...v.city].reverse().map((c) => ({ grid: c.grid, name: c.plan ? City.w().names[c.plan] : City.w().free }))];
    const table = City.turntable(all.length ? all[0].grid : v.grid, v.name), parts = [table.cv, el("p", "dim", all.length ? t.turn : t.noBuild)];
    if (all.length > 1) {
      const lots = el("div", "city");
      for (const c of all) { const b = button("", "lot", () => { table.show(c.grid); haptic("tick"); }); b.append(City.thumb(c.grid, "", 104, 6), el("span", "", c.name)); lots.append(b); }
      parts.push(lots);
    }
    const cheer = el("div", "cheers"), now = s.team.members.find((x) => x.id === m.id);
    const thanks = () => cheer.replaceChildren(el("p", "dim", t.cheered));
    if (now && now.cheered) thanks();
    else if (all.length) {
      cheer.append(el("b", "", t.cheer));
      for (const k of Object.keys(t.cheers)) cheer.append(button(t.cheers[k], "skin-btn", async () => {
        cheer.querySelectorAll("button").forEach((b) => { b.disabled = true; });
        const r = await load({ action: "cheer", id: m.id, kind: k });
        if (r) { haptic("success"); if (r.message) toast(r.message); thanks(); shut.focus(); } else cheer.querySelectorAll("button").forEach((b) => { b.disabled = false; });
      }));
    }
    const shut = button(t.close, "go", () => d.close());
    const onMap = button(t.onMap, "skin-btn", () => { d.close(); showTab("city", { id: m.id }); scrollTo(0, 0); });
    const d = City.dialog(v.name, ...parts, cheer, onMap, shut);
    table.show(); shut.focus();
  }

  function render() {
    renderTeam();
    const t = w(), list = state.friends, body = $("friends");
    $("friends-panel").classList.toggle("none", !list && !state.friend);
    if (!list) return state.friend ? renderParent(body) : undefined;
    $("friends-title").textContent = t.title; $("friends-text").textContent = list.length || "";
    body.replaceChildren();
    const now = list.map((f) => f.name + !!f.waiting).join();
    if (now !== known) { link = null; known = now; }
    if (!list.length) body.append(el("p", "dim", t.empty));
    for (const f of list) {
      const row = el("div", "friend");
      row.append(el("b", "", f.name), el("span", "dim", f.waiting ? t.wait : t.ok));
      body.append(row);
    }
    if (link) {
      body.append(...shareButtons(link, t.send, t.share), el("p", "dim", t.note), again());
    } else if (list.length < MAX) {
      body.append(button(t.invite, list.length ? "skin-btn wide" : "go wide", async (e) => {
        const b = e.currentTarget; b.disabled = true;
        const s = await load({ action: "friend_invite" });
        if (s && s.invite) { link = s.invite; haptic("success"); render(); } else b.disabled = false;
      }));
    }
  }

  function shareButtons(link, label, text) {
    const t = w(), url = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text);
    return [
      button(label, "go wide", () => { haptic("light"); if (tg && tg.initData && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank", "noopener"); }),
      button(t.copy, "skin-btn wide", async () => { try { await navigator.clipboard.writeText(link); toast(t.copied); } catch (e) { toast(link); } }),
    ];
  }

  // У друга на месте списка друзей — приглашение для его родителя.
  function renderParent(body) {
    const t = w();
    $("friends-title").textContent = t.parents; $("friends-text").textContent = "";
    body.replaceChildren(el("p", "dim", t.parentText));
    if (parentLink) return body.append(...shareButtons(parentLink, t.parentSend, t.parentShare), el("p", "dim", t.parentNote), again());
    body.append(button(t.parentAdd, "go wide", async (e) => {
      const b = e.currentTarget; b.disabled = true;
      const s = await load({ action: "parent_invite" });
      if (s && s.invite) { parentLink = s.invite; haptic("success"); render(); } else b.disabled = false;
    }));
  }

  // Друг сам выбирает, во сколько напоминать о базе: родителя в боте у него нет.
  function timeLink(k) {
    const t = w(), b = button(t.time, "how", () => {
      const time = el("input", "f-in");
      time.type = "time"; time.value = k.time; time.setAttribute("aria-label", t.timeTitle);
      const save = button(t.save, "go", async () => {
        if (!time.value) return time.focus();
        save.disabled = true;
        const s = await load({ action: "base_time", id: k.id, time: time.value });
        save.disabled = false;
        if (s) { haptic("success"); if (s.message) toast(s.message); d.close(); }
      });
      const d = City.dialog(k.title, el("p", "dim", t.timeTitle), time, save, button(t.cancel, "skin-btn", () => d.close()));
      time.focus();
    });
    b.setAttribute("aria-label", t.time + ": " + k.title);
    return b;
  }
  return { w, render, timeLink };
})();
