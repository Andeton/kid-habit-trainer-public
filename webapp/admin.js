// Родительский экран. Общие помощники ($, el, ico, call, toast, state, lang) — в index.html.
const Admin = (() => {
  const W = {
    ru: {
      tabs: { today: "Сегодня", tasks: "Задания", build: "Стройка", more: "Настройки" },
      firstWeek: (g) => "Первая неделя неполная: норма меньше, пропуски и опоздания ничего не отнимают. С понедельника — обычная норма " + g + " ★.", list: "Задания на сегодня", none: "На сегодня заданий нет", allOff: "Все задания выключены, поэтому напоминаний нет.", toTasks: "Открыть задания", switchHint: "Включить можно переключателем справа.", planned: (max, goal) => "За неделю можно набрать " + max + " ★, норма — " + goal + " ★.", toggle: (n) => "Напоминать: " + n, st: { done: "Сделано", missed: "Пропуск", pending: "Ждёт", none: "Впереди" },
      week: "Неделя", points: (a, b) => a + " из " + b + " ★", last: "Последние 7 дней", dow: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], dayAria: (d, m) => "сделано " + d + ", пропущено " + m,
      friends: "Друзья", friendsNote: "Друга зовёт ребёнок: вкладка «Трофеи», кнопка «Позвать друга». Дети в команде видят имена, прогресс и постройки друг друга. Личные задания друга не видны никому.", teamNote: "Пока есть команда, база у всех каждый день, а упражнение недели общее: оно меняется по понедельникам. Вы задаёте только время.", asks: "Просится в команду", askNote: "Принимайте, только если знаете этого ребёнка и его родители не против: дети видят имена, прогресс и постройки друг друга.", inTeam: "В команде", noFriends: "Пока никого", accept: "Принять", refuse: "Отказать", drop: "Убрать", dropAsk: (n) => "Убрать " + n + " из команды? Отметки, задания и постройки этого ребёнка сотрутся навсегда.", dropYes: "Да, убрать",
      parents: "Родители", you: "вы", mainRole: "Главный", helper: "Помогает", parentAdd: "Пригласить второго родителя", parentSend: "Отправить", parentNote: "Второй родитель может всё то же, что и вы: задания, баллы, награда. Приглашать и убирать других можете только вы.", parentNoteOther: "Приглашать и убирать других может тот, кто подключился первым.", parentOnce: "Ссылка на одного человека, работает 7 дней. Открывать её должен взрослый на своём телефоне.", parentShare: "Помоги с заданиями для ребёнка: открой ссылку и нажми «Запустить».", parentAsk: (n) => "Убрать " + n + "? Задания останутся, но управлять ими этот человек больше не сможет.",
      newLink: "Новая ссылка", noCity: "Город появится, когда ребёнок подключится.", gone: "Доступ закрыт", goneText: "Вас больше нет среди родителей. Если это ошибка, попросите главного родителя прислать новую ссылку.",
      noChild: "Ребёнок ещё не подключён", noChildText: "Отправьте ему ссылку: он откроет бота, напишет своё имя и начнёт получать напоминания.", invite: "Получить ссылку", copy: "Скопировать", copied: "Скопировано", once: "Ссылка одноразовая: новая отменяет прежнюю.",
      eyes: "Глазами ребёнка", eyesText: "Детский экран с вашими заданиями, ничего не сохраняется", leave: "Выйти", sandbox: "Проверка, ничего не сохраняется",
      unmark: "Снять отметку", unmarkAsk: (n) => "Снять отметку «" + n + "»? Баллы за неё тоже уберутся.",
      kids: "Дети", kidPick: "Чьи данные показать", kidAdd: "Добавить ребёнка", kidSend: "Отправить", kidOnce: "Ссылку открывают на телефоне ребёнка. Она работает один раз, 7 дней.", kidShare: "Открой ссылку, нажми «Запустить» и напиши своё имя.", kidsNote: "У каждого свои звёзды, стройка, норма и награда. База у нового ребёнка будет общая с первым. Любое задание можно дать всем или только одному.", kidsFull: "В команде уже шесть детей, больше нельзя.", kidDrop: (n) => "Убрать профиль: " + n + "? Отметки, задания и стройка этого ребёнка сотрутся навсегда.", kidFirst: "Первый профиль", noName: "Без имени",
      who: "Для кого", forAll: "Для всех детей", forOne: (n) => "Только " + n, allTag: "для всех", allNote: "Задание появится у каждого ребёнка. Отмечают отдельно, а изменения действуют для всех.", splitNote: "Изменения будут только здесь. У остальных задание останется как есть.", delEach: "Это общее задание: оно удалится у всех детей. ",
      add: "Добавить задание", noTasks: "Заданий пока нет", off: "Выключено", past: "Прошло", at: " и ", pt: (n) => n + " " + pluralRu(n, ["балл", "балла", "баллов"]),
      newTask: "Новое задание", editTask: "Изменить задание", name: "Название", nameHint: "Например, почистить зубы", quick: "Быстрый выбор", kind: "Вид", plain: "Обычное", sport: "Спорт",
      sets: "Подходов", reps: "Повторений", secs: "Секунд", unit: "Считать", byReps: "Разы", bySec: "Секунды", advice: "Ребёнку обычно хватает 1–3 подходов по 8–15 повторений без веса, 2–3 раза в неделю. Для секунд у ребёнка включится таймер с отдыхом между подходами.",
      cat: "Категория", kinds: { move: "База: зарядка", tidy: "База: порядок", teeth: "База: зубы", parent: "Дополнительное", own: "Своё задание ребёнка" }, catNote: "База — три задания, одинаковые для всех детей: обычно по 10 баллов и +5 за все вместе.",
      price: "Баллы за выполнение", levels: ["Лёгкое: 5", "Среднее: 10", "Трудное: 15"], priceNote: "Можно поставить любое число до 100. Новая цена действует со следующей отметки.", goalHint: (max, n) => "За все эти задания за неделю выходит " + max + " баллов. Обычная норма — около 70%: " + n + ".", goalHigh: (max) => "Такую норму не набрать: за все эти задания выходит " + max + " баллов в неделю.", goalSet: (n) => "Поставить " + n,
      when: "Когда напомнить", morning: "Утром", evening: "Вечером", twice: "Утро и вечер отмечаются отдельно, баллы — за каждое. Отметить можно не раньше чем за час.", days: "Дни", groups: { base: ["База", "Три главных задания, одинаковые для всех детей"], parent: ["Дополнительные", "Всё, что вы добавили сверх базы"], own: ["Свои задания ребёнка", "Ребёнок добавил сам"] }, how: "Как делать: анимация и видео", save: "Сохранить", cancel: "Отмена",
      anim: "Анимация для ребёнка", video: "Видео на YouTube", videoHint: "Вставьте ссылку", find: "Найти", videoNote: "Посмотрите ролик сами до того, как давать ребёнку. «Найти» откроет поиск YouTube.",
      needTime: "Включите утро или вечер", needName: "Напишите название", needDays: "Выберите хотя бы один день", order: "Вечер должен быть позже утра",
      tryIt: "Прислать мне пробное напоминание", del: "Удалить задание", delKeep: "Удалить, баллы оставить", delAll: "Удалить без следа", delAsk: "Без следа — значит вместе со всеми отметками и баллами за это задание. Вернуть нельзя.",
      goal: "Норма недели, баллов", reward: "Награда за норму", bonus: "Добавка за неделю без пропусков", child: "Имя ребёнка", settings: "Награда и норма", adjust: "Начислить или снять баллы", why: "Причина (по желанию)", whyHint: "Например, помог с ужином", minus: (n) => "Снять " + n + " ★", plus: (n) => "Начислить " + n + " ★",
      nowWeek: (a, b) => "На этой неделе: " + a + " из " + b + " ★", tells: (n) => "Кому: " + n + ". Сообщение с баллами и причиной придёт в чат сразу после нажатия.", tellsNone: "Ребёнок ещё не подключён: баллы изменятся, но сообщение никому не придёт.", added: (n, k) => n + ": " + (k > 0 ? "начислено " : "снято ") + Math.abs(k) + " ★",
      goalRow: (g) => g + " ★ в неделю", noReward: "награда не указана", unsaved: "Есть несохранённые изменения", weekRow: (a) => "На этой неделе " + a + " ★", profile: "Имя и телефон", linked: "подключён", notLinked: "не подключён", phone: "Телефон ребёнка", phoneOk: "Подключён. Новая ссылка нужна, только если у ребёнка другой аккаунт Telegram. Баллы и постройки переедут, прежний телефон отключится.", family: "Семья и друзья", app: "Приложение", back: "Настройки", asksRow: (n) => "Просится: " + n, rewardRow: (r) => "Награда за норму: " + r,
      copyOn: "Присылать напоминания ребёнка и мне", copyHint: "Кнопка «Сделал» под ними начисляет настоящие баллы.", wipe: "Обнулить прогресс", wipeRow: "Стереть отметки, баллы и стройку", wipeText: "Для чистого старта после проверок.", wipeAsk: "Сотрутся все отметки, баллы, трофеи и стройка. Задания и настройки останутся. Вернуть нельзя.", wipeYes: "Да, обнулить", lang: "Switch to English", relink: "Получить новую ссылку",
      quickList: [["Эспандер", 2, 15], ["Приседания", 2, 10], ["Отжимания", 2, 8], ["Планка", 2, 20, "sec"], ["Прыжки", 2, 15], ["Растяжка", 1, 30, "sec"], ["Выпады", 2, 8], ["Мостик", 2, 10], ["Почистить зубы"], ["Убрать комнату"], ["Почитать"]],
    },
    en: {
      tabs: { today: "Today", tasks: "Tasks", build: "Build", more: "Settings" },
      firstWeek: (g) => "Short first week: a smaller goal, and misses or late marks cost nothing. From Monday the usual goal is " + g + " ★.", list: "Today's tasks", none: "No tasks today", allOff: "All tasks are turned off, so there are no reminders.", toTasks: "Open tasks", switchHint: "Use the switches on the right to turn them on.", planned: (max, goal) => "A week can bring up to " + max + " ★; the goal is " + goal + " ★.", toggle: (n) => "Remind: " + n, st: { done: "Done", missed: "Missed", pending: "Waiting", none: "Later" },
      week: "This week", points: (a, b) => a + " of " + b + " ★", last: "Last 7 days", dow: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], dayAria: (d, m) => d + " done, " + m + " missed",
      friends: "Friends", friendsNote: "Your child invites friends: Trophies tab, “Invite a friend”. Kids on the team see each other's names, progress and builds. A friend's own tasks stay private.", teamNote: "While there is a team, core tasks are daily for everyone and the exercise is shared: it changes on Mondays. You only set the time.", asks: "Wants to join", askNote: "Accept only if you know this child and their parents agree: kids see each other's names, progress and builds.", inTeam: "On the team", noFriends: "No one yet", accept: "Accept", refuse: "Decline", drop: "Remove", dropAsk: (n) => "Remove " + n + " from the team? All their marks, tasks and builds will be erased for good.", dropYes: "Yes, remove",
      parents: "Parents", you: "you", mainRole: "Main", helper: "Helps", parentAdd: "Invite another parent", parentSend: "Send", parentNote: "Another parent can do everything you can: tasks, points, reward. Only you can invite or remove others.", parentNoteOther: "Only the parent who joined first can invite or remove others.", parentOnce: "The link is for one person and works for 7 days. An adult should open it on their own phone.", parentShare: "Help me with our child's tasks: open the link and tap Start.", parentAsk: (n) => "Remove " + n + "? The tasks stay, but this person can no longer manage them.",
      newLink: "New link", noCity: "The city appears once your child connects.", gone: "Access closed", goneText: "You are no longer one of the parents. If this is a mistake, ask the main parent for a new link.",
      noChild: "Your child is not connected yet", noChildText: "Send them the link: they open the bot, type their name and start getting reminders.", invite: "Get the link", copy: "Copy", copied: "Copied", once: "The link works once; a new one replaces it.",
      eyes: "See it as your child", eyesText: "Their screen with your tasks, nothing is saved", leave: "Exit", sandbox: "Preview, nothing is saved",
      unmark: "Remove mark", unmarkAsk: (n) => "Remove the mark on “" + n + "”? Its points go too.",
      kids: "Children", kidPick: "Whose data to show", kidAdd: "Add a child", kidSend: "Send", kidOnce: "Open the link on the child's phone. It works once, for 7 days.", kidShare: "Open the link, tap Start and type your name.", kidsNote: "Each child has their own stars, build, goal and reward. A new child shares core tasks with the first one. You can give any task to everyone or to one child.", kidsFull: "The team already has six kids, no more can join.", kidDrop: (n) => "Remove " + n + "'s profile? Their marks, tasks and builds will be erased for good.", kidFirst: "First profile", noName: "No name",
      who: "Who is it for", forAll: "All children", forOne: (n) => "Only " + n, allTag: "for all", allNote: "Every child gets this task. Each one marks it separately; your changes apply to all.", splitNote: "Changes will apply only here. The other children keep the task as it is.", delEach: "This is a shared task: it will be deleted for all children. ",
      add: "Add a task", noTasks: "No tasks yet", off: "Off", past: "Past", at: " and ", pt: (n) => n + " " + pluralEn(n, ["point", "points"]),
      newTask: "New task", editTask: "Edit task", name: "Name", nameHint: "For example, brush teeth", quick: "Quick pick", kind: "Type", plain: "Regular", sport: "Exercise",
      sets: "Sets", reps: "Reps", secs: "Seconds", unit: "Count by", byReps: "Reps", bySec: "Seconds", advice: "For a child, 1–3 sets of 8–15 reps without weight, 2–3 times a week, is usually enough. If you count by seconds, your child gets a timer with rests between sets.",
      cat: "Category", kinds: { move: "Core: exercise", tidy: "Core: tidy up", teeth: "Core: teeth", parent: "Extra", own: "Child's own task" }, catNote: "Core means three tasks that are the same for every kid: usually 10 points each and +5 for all of them.",
      price: "Points for this task", levels: ["Easy: 5", "Medium: 10", "Hard: 15"], priceNote: "Any number up to 100. A new price applies from the next mark.", goalHint: (max, n) => "All these tasks give " + max + " points a week. A usual goal is about 70%: " + n + ".", goalHigh: (max) => "This goal is out of reach: all these tasks give " + max + " points a week.", goalSet: (n) => "Set " + n,
      when: "When to remind", morning: "Morning", evening: "Evening", twice: "Morning and evening are marked separately; each earns points. Marking opens an hour before.", days: "Days", groups: { base: ["Core", "Three main tasks, the same for every child"], parent: ["Extra", "Everything you added on top"], own: ["Child's own tasks", "Added by your child"] }, how: "How to do it: animation and video", save: "Save", cancel: "Cancel",
      anim: "Animation for your child", video: "YouTube video", videoHint: "Paste the link", find: "Search", videoNote: "Watch it yourself before sharing it with your child. “Search” opens YouTube search.",
      needTime: "Turn on morning or evening", needName: "Type a name", needDays: "Pick at least one day", order: "Evening must be later than morning",
      tryIt: "Send me a test reminder", del: "Delete task", delKeep: "Delete, keep points", delAll: "Delete without a trace", delAsk: "Without a trace means every mark and point for this task goes too. This can't be undone.",
      goal: "Weekly goal, points", reward: "Reward for the goal", bonus: "Extra for a week with no misses", child: "Child's name", settings: "Reward and goal", adjust: "Add or take away points", why: "Reason (optional)", whyHint: "For example, helped with dinner", minus: (n) => "Take " + n + " ★", plus: (n) => "Add " + n + " ★",
      nowWeek: (a, b) => "This week: " + a + " of " + b + " ★", tells: (n) => "For: " + n + ". A chat message with the points and the reason goes out as soon as you tap.", tellsNone: "Your child is not connected yet: the points will change, but no message is sent.", added: (n, k) => n + ": " + (k > 0 ? "added " : "took ") + Math.abs(k) + " ★",
      goalRow: (g) => g + " ★ a week", noReward: "no reward yet", unsaved: "You have unsaved changes", weekRow: (a) => a + " ★ this week", profile: "Name and phone", linked: "connected", notLinked: "not connected", phone: "Child's phone", phoneOk: "Connected. You need a new link only if your child has a different Telegram account. Points and builds move over, and the old phone is disconnected.", family: "Family and friends", app: "App", back: "Settings", asksRow: (n) => "Wants to join: " + n, rewardRow: (r) => "Reward for the goal: " + r,
      copyOn: "Send my child's reminders to me too", copyHint: "The Done button under them adds real points.", wipe: "Erase progress", wipeRow: "Clear marks, points and the build", wipeText: "For a clean start after testing.", wipeAsk: "All marks, points, trophies and the build will be erased. Tasks and settings stay. This can't be undone.", wipeYes: "Yes, erase", lang: "Переключить на русский", relink: "Get a new link",
      quickList: [["Hand grip", 2, 15], ["Squats", 2, 10], ["Push-ups", 2, 8], ["Plank", 2, 20, "sec"], ["Jumping jacks", 2, 15], ["Stretching", 1, 30, "sec"], ["Lunges", 2, 8], ["Bridge", 2, 10], ["Brush teeth"], ["Tidy the room"], ["Read"]],
    },
  };
  const ICONS = { today: "sun", tasks: "check", build: "block", more: "star" };
  let pane = "today", sheet = null, link = null, parentLink = null;
  const w = () => W[lang];

  const btn = (text, cls, fn) => { const b = el("button", "a-btn" + (cls ? " " + cls : ""), text); b.type = "button"; b.onclick = fn; return b; };
  // title: строка или [строка, ключ подсказки, свой текст подсказки].
  const headed = (tag, title) => (Array.isArray(title) ? Hints.head(el(tag, "", title[0]), title[1], title[2]) : [el(tag, "", title)]);
  const panel = (title, ...kids) => { const p = el("section", "panel"); if (title) p.append(...headed("h2", title)); p.append(...kids); return p; };
  const box = (cls, ...kids) => { const d = el("div", cls); d.append(...kids); return d; };
  const input = (value, attrs) => { const i = el("input", "a-in"); Object.assign(i, { type: "text", value }, attrs); return i; };
  // Кнопка «?» не должна оказаться внутри label: иначе нажатие на подпись откроет её, а не поле.
  let fields = 0;
  const field = (title, i, ...kids) => { const f = box("a-field"), parts = headed("label", title), l = parts[0].tagName === "LABEL" ? parts[0] : parts[0].firstChild; l.htmlFor = i.id = "a-in-" + ++fields; f.append(...parts, i, ...kids); return f; };
  const group = (title, ...kids) => { const f = box("a-field"); f.setAttribute("role", "group"); f.setAttribute("aria-label", [].concat(title)[0]); f.append(...headed("b", title), ...kids); return f; };

  // Любое действие возвращает свежее состояние; ошибка сервера показывается как есть.
  // kid — чей экран открыт: пока он был открыт, с другого телефона могли выбрать другого ребёнка.
  async function act(body, from) {
    if (from) from.disabled = true;
    const shown = kidsList().find((x) => x.on);
    try {
      const s = await call(body.action === "admin_child" || !shown ? body : { ...body, kid: shown.id });
      state = s;
      haptic("success");
      if (s.message) toast(s.message);
      return s;
    } catch (e) {
      haptic("error");
      if (e.status === 403 && staleLogin()) problem(tr().staleTitle, tr().staleText, false);
      else if (e.status === 403) problem(w().gone, w().goneText, false);
      else toast(failText(e));
      return null;
    } finally { if (from) from.disabled = false; }
  }

  // Метка запроса: если ответ потерялся и нажали ещё раз, сервер не выполнит то же самое дважды.
  const nonce = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const rid = (n, body) => { let h = 0; for (const c of JSON.stringify(body)) h = (h * 31 + c.codePointAt(0)) | 0; return n + "." + h; };

  // Подтверждение прямо на месте кнопки: без всплывающих окон.
  function ask(host, text, answers) {
    const row = box("a-btns");
    for (const [label, cls, fn] of answers) row.append(btn(label, cls, (e) => fn(e.currentTarget)));
    row.append(btn(w().cancel, "", () => render()));
    host.replaceChildren(el("p", "dim", text), row);
    host.style.display = "grid"; host.style.gap = "10px";
    row.firstChild.focus();
  }

  function paneToday() {
    const s = state, a = s.admin, t = w(), out = [];
    if (!a.child.connected) out.push(invitePanel());
    const asking = a.friends.filter((f) => f.waiting);
    if (asking.length) out.push(panel(t.friends, ...asking.map(friendRow), el("p", "dim", t.askNote)));
    const list = el("div");
    if (!s.today.length) list.append(el("p", "empty", allOff() ? t.allOff : t.none));
    if (allOff()) { const b = btn(t.toTasks, "", () => openPane("tasks")); b.style.width = "100%"; list.append(b); }
    for (const k of s.today) {
      const done = k.status === "done", row = el(done ? "button" : "div", "a-item");
      const text = box("t", el("b", "", k.title), el("span", "dim num", [k.time, load2(k), t.pt(k.points)].filter(Boolean).join(" · ")));
      row.append(text, el("span", "st " + k.status, t.st[k.status]));
      if (done) {
        row.type = "button";
        row.onclick = () => { const host = el("div", "a-item"); row.replaceWith(host); ask(host, t.unmarkAsk(k.title), [[t.unmark, "bad", async (b) => { if (await act({ action: "admin_unmark", id: k.id, slot: k.slot, date: state.date }, b)) render(); }]]); };
      }
      list.append(row);
    }
    out.push(panel([t.list, "a_list"], list));
    const bar = box("bar", el("i"));
    bar.firstChild.style.width = Math.min(100, (s.week.total / s.week.goal) * 100) + "%";
    const days = el("div", "a-days");
    for (const d of a.days) {
      const c = el("div", "", t.dow[d.dow - 1]), i = el("i", d.missed ? "missed" : d.done ? "done" : "", d.done + d.missed ? d.done + "/" + (d.done + d.missed) : "–");
      i.setAttribute("aria-label", t.dayAria(d.done, d.missed));
      c.append(i); days.append(c);
    }
    const toAdjust = btn(t.adjust, "", () => openPane("more", "adjust"));
    toAdjust.style.cssText = "width:100%;margin-top:14px";
    const head = box("row", el("b", "num", t.points(s.week.total, s.week.goal)));
    if (s.streak) head.append(el("span", "dim", tr().streakDays(s.streak)));
    out.push(panel([t.week, "a_week"], head, bar, ...(s.week.first ? [Object.assign(el("p", "dim", t.firstWeek(a.settings.goal)), { style: "margin-top:10px" })] : []), Object.assign(el("p", "dim", t.last), { style: "margin:16px 0 6px" }), days, ...(a.settings.reward ? [Object.assign(el("p", "dim", t.rewardRow(a.settings.reward)), { style: "margin-top:14px" })] : []), toAdjust));
    out.push(eyesPanel());
    return out;
  }
  const load2 = (k) => (k.sets ? k.sets + " × " + k.reps + (k.unit === "sec" ? tr().sec : "") : "");
  const eyesPanel = () => panel("", link2(w().eyes, w().eyesText, enterSandbox));
  const allOff = () => state.admin.tasks.length > 0 && state.admin.tasks.every((k) => !k.active);
  // Строка, которая ведёт дальше: название, текущее значение и стрелка.
  function link2(title, value, fn, cls = "") {
    const b = el("button", "a-item a-link" + (cls ? " " + cls : ""));
    b.type = "button"; b.onclick = fn;
    b.append(box("t", el("b", "", title), ...(value ? [el("span", "dim", value)] : [])), el("i", "a-go"));
    return b;
  }
  function toggle(on, label, fn) {
    const b = el("button", "a-sw");
    b.type = "button"; b.setAttribute("role", "switch"); b.setAttribute("aria-checked", !!on); b.setAttribute("aria-label", label);
    b.onclick = fn;
    return b;
  }
  function invitePanel() {
    const t = w(), p = panel(t.noChild, el("p", "dim", t.noChildText)), row = box("a-btns");
    row.style.marginTop = "12px";
    if (link) {
      const i = input(link, { readOnly: true });
      i.onclick = () => i.select();
      row.append(i, btn(t.copy, "main", async () => { try { await navigator.clipboard.writeText(link); toast(t.copied); } catch (e) { i.select(); } }), el("p", "dim", t.once), again());
    } else row.append(btn(t.invite, "main", async (e) => { const s = await act({ action: "admin_invite" }, e.currentTarget); if (s) { link = s.invite; render(); } }));
    p.append(row);
    return p;
  }

  // Заявки — на первом экране, вся команда — в настройках.
  function friendRow(f) {
    const t = w(), host = el("div", "a-item");
    if (f.waiting) {
      host.style.display = "grid"; host.style.gap = "10px";
      host.append(box("t", el("b", "", f.name), el("span", "dim", t.asks)), box("a-btns two",
        btn(t.accept, "main", async (e) => { if (await act({ action: "admin_friend_ok", id: f.id }, e.currentTarget)) render(); }),
        btn(t.refuse, "", async (e) => { if (await act({ action: "admin_friend_drop", id: f.id }, e.currentTarget)) render(); })));
    } else host.append(box("t", el("b", "", f.name), el("span", "dim", t.inTeam)), btn(t.drop, "", () => ask(host, t.dropAsk(f.name), [[t.dropYes, "bad", async (b) => { if (await act({ action: "admin_friend_drop", id: f.id }, b)) render(); }]])));
    return host;
  }

  function taskRow(k) {
    const t = w(), over = Days.over(k), host = el("div", "a-item a-task" + (k.active && !over ? "" : " off")), b = el("button", "t");
    b.type = "button"; b.onclick = () => form(k);
    b.append(el("b", "", k.title), el("span", "dim num", ["+" + k.points + " ★", k.time + (k.time2 ? t.at + k.time2 : ""), Days.text(k), load2(k), k.all && many() ? t.allTag : ""].filter(Boolean).join(" · ")));
    host.append(b, over ? el("span", "st", t.past) : toggle(k.active, t.toggle(k.title), async (e) => { if (await act({ action: "admin_toggle", id: k.id, on: !k.active }, e.currentTarget)) render(); }));
    return host;
  }
  function paneTasks() {
    const t = w(), all = state.admin.tasks, v = state.admin.settings, out = [btn(t.add, "main", () => form(null))];
    if (!all.length) return [...out, panel("", el("p", "empty", t.noTasks))];
    out.push(el("p", "dim a-note", allOff() ? t.allOff + " " + t.switchHint : v.max ? t.planned(v.max, v.goal) : ""));
    for (const [id, has] of [["base", (k) => k.kind !== "parent" && k.kind !== "own"], ["parent", (k) => k.kind === "parent"], ["own", (k) => k.kind === "own"]]) {
      const rows = all.filter(has);
      if (rows.length) out.push(panel(t.groups[id][0], el("p", "dim", t.groups[id][1]), ...rows.map(taskRow)));
    }
    return out;
  }

  // Семья: переключатель вверху экрана и список детей в настройках.
  const kidsList = () => state.admin.kids || [], many = () => kidsList().length > 1;
  const kidName = () => (kidsList().find((x) => x.on) || {}).name || state.admin.child.name || w().noName;
  const drafts = {};
  let kidLink = null;
  function kidsBar() {
    const t = w(), row = el("div", "a-chips a-kids");
    row.setAttribute("role", "group"); row.setAttribute("aria-label", t.kidPick);
    for (const x of kidsList()) {
      const b = el("button", "a-chip" + (x.on ? " on" : ""), x.name || t.noName);
      b.type = "button"; b.setAttribute("aria-pressed", x.on);
      b.onclick = async () => {
        if (x.on) return;
        const from = kidsList().find((y) => y.on).id;
        // Правка стройки ребёнка родителю недоступна, но картинку прежнего ребёнка надо забыть.
        if (await act({ action: "admin_child", id: x.id }, b)) { drafts[from] = draft; keep(drafts[x.id] || null); link = null; family = ""; dirty = false; render(); }
      };
      row.append(b);
    }
    return row;
  }
  function kidsPanel() {
    const t = w(), main = (state.admin.parents || []).some((p) => p.me && p.main), p = panel("", el("p", "dim", t.kidsNote));
    for (const x of kidsList()) {
      const host = el("div", "a-item");
      host.append(box("t", el("b", "", x.name || t.noName), ...(x.main && many() ? [el("span", "dim", t.kidFirst)] : [])));
      if (main && !x.main) host.append(btn(t.drop, "", () => ask(host, t.kidDrop(x.name || t.noName), [[t.dropYes, "bad", async (b) => { if (await act({ action: "admin_child_drop", id: x.id }, b)) { delete drafts[x.id]; if (x.on) keep(null); render(); } }]])));
      p.append(host);
    }
    const row = box("a-btns");
    row.style.marginTop = "12px";
    if (kidLink) row.append(...share(kidLink, t.kidSend, t.kidShare), el("p", "dim", t.kidOnce), again());
    else if (!state.admin.kidsFull) row.append(btn(t.kidAdd, "", async (e) => { const s = await act({ action: "admin_child_invite" }, e.currentTarget); if (s) { kidLink = s.invite; render(); } }));
    p.append(row, ...(state.admin.kidsFull ? [el("p", "dim", t.kidsFull)] : []));
    return p;
  }
  // Ссылка одноразовая: использованную можно заменить, а когда кто-то подключился, она исчезает сама.
  const again = () => btn(w().newLink, "", () => { link = kidLink = parentLink = null; render(); });
  let family = "";
  function dropUsed() {
    const now = JSON.stringify([kidsList().map((x) => x.id), (state.admin.parents || []).map((x) => x.id), kidsList().some((x) => x.on) && state.admin.child.connected]);
    if (family && now !== family) link = kidLink = parentLink = null;
    family = now;
  }
  function share(link, label, text) {
    const t = w(), url = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text);
    return [btn(label, "main", () => { if (tg && tg.initData && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank", "noopener"); }),
      btn(t.copy, "", async () => { try { await navigator.clipboard.writeText(link); toast(t.copied); } catch (e) { toast(link); } })];
  }

  function parentsPanel() {
    const t = w(), all = state.admin.parents || [], main = all.some((p) => p.me && p.main), p = panel("", el("p", "dim", main ? t.parentNote : t.parentNoteOther));
    for (const x of all) {
      const host = el("div", "a-item");
      host.append(box("t", el("b", "", x.name + (x.me ? " (" + t.you + ")" : "")), el("span", "dim", x.main ? t.mainRole : t.helper)));
      if (main && !x.main) host.append(btn(t.drop, "", () => ask(host, t.parentAsk(x.name), [[t.dropYes, "bad", async (b) => { if (await act({ action: "admin_parent_drop", id: x.id }, b)) render(); }]])));
      p.append(host);
    }
    const row = box("a-btns");
    row.style.marginTop = "12px";
    if (main && parentLink) row.append(...share(parentLink, t.parentSend, t.parentShare), el("p", "dim", t.parentOnce), again());
    else if (main && all.length < state.admin.parentsMax) row.append(btn(t.parentAdd, "", async (e) => { const s = await act({ action: "admin_parent_invite" }, e.currentTarget); if (s) { parentLink = s.invite; render(); } }));
    p.append(row);
    return p;
  }

  // Несохранённые настройки: переживают перерисовку, а при закрытии приложения Telegram переспросит.
  let draft = null;
  function keep(v) {
    draft = v;
    const f = tg && (v ? tg.enableClosingConfirmation : tg.disableClosingConfirmation);
    if (f) try { f.call(tg); } catch (e) {}
  }

  // Настройки — короткий список; каждая строка открывает свою страницу. sub — открытая страница.
  let sub = null;
  const PAGES = { reward: pageReward, adjust: pageAdjust, profile: pageProfile, wipe: pageWipe, kids: () => [kidsPanel()], parents: () => [parentsPanel()], friends: () => [friendsPanel()] };
  // Страницы одного ребёнка: там всегда видно его имя.
  const OF_KID = ["reward", "adjust", "profile", "wipe"];
  const pageTitle = () => { const t = w(); return { reward: t.settings, adjust: t.adjust, profile: t.profile, wipe: t.wipe, kids: t.kids, parents: t.parents, friends: t.friends }[sub]; };
  function openPane(id, page = null) { if (pane !== id) townFor = null; pane = id; sub = page; haptic("tick"); render(); scrollTo(0, 0); }
  const goBack = () => openPane("more");
  let backOn = false;
  function syncBack() {
    const want = !!sub && !sheet, b = tg && tg.BackButton;
    if (!b || want === backOn) return;
    backOn = want;
    if (want) { b.show(); b.onClick(goBack); } else { b.offClick(goBack); b.hide(); }
  }

  function paneMore() {
    if (sub) return PAGES[sub]();
    const t = w(), a = state.admin, v = a.settings, waiting = a.friends.filter((f) => f.waiting), names = (list) => list.map((x) => x.name || t.noName).join(", ");
    const open = (id) => () => openPane("more", id);
    const copy = box("a-item", box("t", el("b", "", t.copyOn), el("span", "dim", t.copyHint)), toggle(state.test, t.copyOn, async (e) => { if (await act({ action: "admin_copy", on: !state.test }, e.currentTarget)) render(); }));
    return [
      panel(kidName(),
        link2(t.settings, draft && ("goal" in draft || "reward" in draft || "bonus" in draft) ? t.unsaved : t.goalRow(v.goal) + " · " + (v.reward || t.noReward), open("reward")),
        link2(t.adjust, t.weekRow(state.week.total), open("adjust")),
        link2(t.profile, draft && "childName" in draft ? t.unsaved : a.child.connected ? t.linked : t.notLinked, open("profile")),
        link2(t.wipe, t.wipeRow, open("wipe"), "bad")),
      panel(t.family,
        ...(a.friend ? [] : [link2(t.kids, names(kidsList()) || t.notLinked, open("kids"))]),
        link2(t.parents, (a.parents || []).map((p) => p.name + (p.me ? " (" + t.you + ")" : "")).join(", "), open("parents")),
        ...(a.friend ? [] : [link2(t.friends, waiting.length ? t.asksRow(names(waiting)) : names(a.friends) || t.noFriends, open("friends"))])),
      panel(t.app, link2(t.eyes, t.eyesText, enterSandbox), copy, link2(t.lang, "", () => $("lang").onclick())),
    ];
  }
  // Правки двух страниц лежат в одном черновике; сохраняем только поля открытой.
  function saver(inputs, after) {
    for (const [key, i] of Object.entries(inputs)) i.oninput = () => { keep({ ...draft, [key]: i.value }); if (after) after(); };
    return btn(w().save, "main", async (e) => {
      const mine = Object.fromEntries(Object.entries(draft || {}).filter(([key]) => key in inputs)), rest = Object.fromEntries(Object.entries(draft || {}).filter(([key]) => !(key in inputs)));
      if ("goal" in mine) mine.goal = Number(mine.goal);
      if (await act({ action: "admin_settings", ...mine }, e.currentTarget)) { keep(Object.keys(rest).length ? rest : null); openPane("more"); }
    });
  }
  function pageReward() {
    const t = w(), v = { ...state.admin.settings, ...draft };
    const goal = input(v.goal, { inputMode: "numeric" }), reward = input(v.reward, { maxLength: 200 }), bonus = input(v.bonus, { maxLength: 200 });
    const usual = Math.max(1, Math.round(v.max * 0.14) * 5), hint = el("p", "dim"), advise = () => { hint.textContent = Number(goal.value) > v.max ? t.goalHigh(v.max) : t.goalHint(v.max, usual); };
    const setGoal = btn(t.goalSet(usual), "", () => { goal.value = usual; goal.oninput(); });
    advise();
    return [panel("", box("a-form", field([t.goal, "a_goal"], goal), ...(v.max ? [hint, setGoal] : []), field([t.reward, "a_reward"], reward), field([t.bonus, "a_bonus"], bonus), saver({ goal, reward, bonus }, advise)))];
  }
  function pageAdjust() {
    const t = w(), who = kidName(), minus = btn("", ""), plus = btn("", "main"), why = input("", { maxLength: 200, placeholder: t.whyHint });
    const label = (v) => { minus.textContent = t.minus(v); plus.textContent = t.plus(v); };
    const quick = choice([5, 10, 20].map((x) => [x, x + " ★"]), 5, (v) => { n.set(v); label(v); });
    const n = stepper(5, 1, 1000, 1, (v) => { quick.mark(v); label(v); });
    label(5);
    const once = nonce();
    const send = (sign) => async (e) => {
      const v = sign * n.get(), body = { action: "admin_adjust", points: v, note: why.value }, s = await act({ ...body, rid: rid(once, body) }, e.currentTarget);
      if (s) { render(); toast(t.added(who, parseInt(s.message) || v)); } // снять можно не больше, чем есть
    };
    minus.onclick = send(-1); plus.onclick = send(1);
    return [panel("", box("a-form", el("p", "a-now num", t.nowWeek(state.week.total, state.week.goal)), box("a-field", box("a-line", el("span", "", tr().pointsWord), n.node), quick.node), field(t.why, why), el("p", "dim", state.admin.child.connected ? t.tells(who) : t.tellsNone), box("a-btns two", minus, plus)))];
  }
  function pageProfile() {
    const t = w(), a = state.admin, v = { ...a.settings, ...draft }, name = input(v.childName, { maxLength: 40 }), out = [panel("", box("a-form", field([t.child, "a_child"], name), saver({ childName: name })))];
    if (a.friend) return out;
    if (!a.child.connected) return [invitePanel(), ...out];
    const host = box("a-btns");
    host.style.marginTop = "12px";
    if (link) host.append(...share(link, t.kidSend, t.kidShare), el("p", "dim", t.once), again());
    else host.append(btn(t.relink, "", async (e) => { const s = await act({ action: "admin_invite" }, e.currentTarget); if (s) { link = s.invite; render(); } }));
    out.push(panel(t.phone, el("p", "dim", t.phoneOk), host));
    return out;
  }
  function pageWipe() {
    const t = w(), host = el("div"), b = btn(t.wipe, "bad", () => ask(host, kidName() + ". " + t.wipeAsk, [[t.wipeYes, "bad", async (x) => { if (await act({ action: "admin_reset" }, x)) goBack(); }]]));
    b.style.cssText = "width:100%;margin-top:12px"; host.append(b);
    return [panel("", el("p", "dim", t.wipeText + " " + t.wipeAsk), host)];
  }
  function friendsPanel() {
    const t = w(), all = state.admin.friends;
    return panel("", el("p", "dim", t.friendsNote), ...all.map(friendRow), ...(all.length ? [] : [el("p", "empty", t.noFriends)]));
  }

  function stepper(value, min, max, step = 1, onChange = () => {}) {
    const i = el("input"), clamp = (v) => Math.max(min, Math.min(max, Math.round(v) || min));
    i.type = "text"; i.inputMode = "numeric"; i.value = value;
    i.onchange = () => { i.value = clamp(Number(i.value)); onChange(Number(i.value)); };
    const b = (sign, d) => { const x = el("button", "", sign); x.type = "button"; x.setAttribute("aria-label", sign); x.onclick = () => { i.value = clamp(Number(i.value) + d); haptic("tick"); onChange(Number(i.value)); }; return x; };
    return { node: box("a-step", b("−", -step), i, b("+", step)), get: () => clamp(Number(i.value)), set: (v) => { i.value = clamp(v); } };
  }
  // Группа кнопок «одно из».
  function choice(items, value, onChange) {
    const row = el("div", "a-chips");
    const draw = () => row.querySelectorAll("button").forEach((b, i) => { const on = items[i][0] === value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    for (const [id, label] of items) { const b = el("button", "a-chip", label); b.type = "button"; b.onclick = () => { value = id; draw(); haptic("tick"); onChange(id); }; row.append(b); }
    draw();
    return { node: row, get: () => value, set: (v) => { value = v; draw(); onChange(v); }, mark: (v) => { value = v; draw(); } };
  }

  function form(k) {
    const t = w(), late = (x) => x >= "12:00";
    // Одно время кладём в «утро» или «вечер» по часам.
    const m = k ? (k.time2 || !late(k.time) ? k.time : null) : null, e = k ? k.time2 || (late(k.time) ? k.time : null) : "18:00";
    const title = input(k ? k.title : "", { maxLength: 60, placeholder: t.nameHint });
    const sets = stepper(k && k.sets ? k.sets : 2, 1, 20), reps = stepper(k && k.reps ? k.reps : 10, 1, 1000);
    // Базовый вид занят другим заданием — не предлагаем его.
    const taken = state.admin.tasks.filter((x) => !k || x.id !== k.id).map((x) => x.kind), priceBox = box("a-field");
    // Кнопки — готовые цены, число рядом — любая другая.
    const own = !!k && k.kind === "own", pts = stepper(k ? k.points : 10, 1, own ? 15 : 100, 1, (v) => { if (levels.get() !== v) levels.set(v); });
    const levels = choice([5, 10, 15].map((p, i) => [p, t.levels[i]]), k ? k.points : 10, (v) => pts.set(v));
    const cat = choice((k && k.kind === "own" ? ["own"] : ["move", "tidy", "teeth", "parent"].filter((x) => !taken.includes(x) || x === "parent")).map((x) => [x, t.kinds[x]]), k ? k.kind : "parent", (v) => shared(v));
    const priceHead = own ? [el("b", "", t.price)] : headed("b", [t.price, "a_price", t.priceNote]);
    priceBox.append(box("a-line", priceHead[0], pts.node), ...priceHead.slice(1), levels.node); priceBox.setAttribute("role", "group"); priceBox.setAttribute("aria-label", t.price);
    // Общее задание или личное. Своё задание ребёнка всегда личное.
    const whoNote = el("p", "dim"), whoRow = el("div");
    const who = choice([["all", t.forAll], ["one", t.forOne(kidName())]], k && k.all ? "all" : "one", (v) => { drawWho(v); });
    const drawWho = (v) => { whoNote.textContent = v === "all" ? t.allNote : k && k.all ? t.splitNote : ""; };
    whoNote.style.marginTop = "8px"; drawWho(who.get());
    whoRow.append(group(t.who, who.node, whoNote)); whoRow.hidden = !many() || !!(k && k.kind === "own");
    const repsLabel = el("span"), sportBox = box("a-field");
    const unit = choice([["reps", t.byReps], ["sec", t.bySec]], k ? k.unit : "reps", (v) => { repsLabel.textContent = v === "sec" ? t.secs : t.reps; });
    repsLabel.textContent = unit.get() === "sec" ? t.secs : t.reps;
    const setsHint = headed("span", [t.sets, "a_sets", t.advice]), setsHead = [box("a-line", setsHint[0], sets.node), setsHint[1]];
    sportBox.append(...setsHead, box("a-line", el("span", "", t.unit), unit.node), box("a-line", repsLabel, reps.node));
    // Анимация подбирается по названию, пока родитель не выбрал сам.
    const ex = Exercises.words(), show = el("div"), shown = choice([["", ex.none], ...Exercises.keys.map((x) => [x, ex.names[x]])], k ? k.exercise || "" : "", (v) => { show.replaceChildren(...(v ? [Exercises.view(v)] : [])); });
    let picked = !!k;
    shown.node.addEventListener("click", () => { picked = true; });
    const suggest = () => { if (!picked) { const g = Exercises.guess(title.value) || ""; if (g !== shown.get()) shown.set(g); } };
    title.addEventListener("input", suggest);
    if (shown.get()) shown.set(shown.get());
    show.style.marginTop = "10px";
    const animBox = group([t.anim, "a_anim"], shown.node, show);
    const video = input(k ? k.video || "" : "", { maxLength: 300, placeholder: t.videoHint, inputMode: "url", autocapitalize: "off", autocomplete: "off" });
    video.setAttribute("aria-label", t.video);
    const find = btn(t.find, "", () => Exercises.openVideo("https://www.youtube.com/results?search_query=" + encodeURIComponent((title.value.trim() || t.sport) + (lang === "ru" ? " техника для детей" : " proper form for kids"))));
    const videoRow = el("div");
    videoRow.style.cssText = "display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:8px";
    videoRow.append(video, find);
    const kind = choice([["sport", t.sport], ["plain", t.plain]], k && k.sets ? "sport" : "plain", (v) => { sportBox.hidden = animBox.hidden = v !== "sport"; });
    sportBox.hidden = animBox.hidden = kind.get() !== "sport";

    const slot = (label, value, dflt) => {
      const time = input(value || dflt, { type: "time", className: "a-in a-time" }), b = el("button", "a-chip" + (value ? " on" : ""), label);
      time.setAttribute("aria-label", label);
      b.type = "button"; b.setAttribute("aria-pressed", !!value); time.style.visibility = value ? "" : "hidden";
      b.onclick = () => { const on = b.classList.toggle("on"); b.setAttribute("aria-pressed", on); time.style.visibility = on ? "" : "hidden"; haptic("tick"); };
      return { node: box("a-line", b, time), get: () => (b.classList.contains("on") ? time.value : null) };
    };
    const am = slot(t.morning, m, "07:30"), pm = slot(t.evening, e, "19:00");

    // В команде дни базы и упражнение недели общие: эти поля прячем.
    const nameRow = field([t.name, "a_name"], title), kindRow = group([t.kind, "a_kind"], kind.node), daysRow = el("div"), when = Days.picker(k, "a-chip"), videoGroup = el("details", "a-more"), teamNote = el("p", "dim", t.teamNote);
    videoGroup.append(el("summary", "", t.how), animBox, group(t.video, videoRow, el("p", "dim", t.videoNote)));
    videoGroup.open = !!(k && k.video);
    function shared(v) {
      const base = !!state.admin.team && v !== "parent" && v !== "own", move = base && v === "move";
      daysRow.hidden = base; teamNote.hidden = !base; when.onlyWeek(v !== "parent" && v !== "own");
      nameRow.hidden = kindRow.hidden = videoGroup.hidden = move;
      sportBox.hidden = move || kind.get() !== "sport";
      if (move && !title.value.trim()) title.value = t.sport;
    }

    const f = el("div", "a-form"), once = nonce();
    f.append(el("h1", "", k ? t.editTask : t.newTask));
    if (!k) {
      const chips = el("div", "a-chips");
      for (const [n, st, rp, un] of t.quickList) {
        const b = el("button", "a-chip", n);
        b.type = "button";
        b.onclick = () => { title.value = n; suggest(); kind.set(st ? "sport" : "plain"); if (st) { sets.set(st); reps.set(rp); unit.set(un || "reps"); } chips.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); haptic("tick"); };
        chips.append(b);
      }
      f.append(group(t.quick, chips));
    }
    daysRow.append(group([t.days, "a_days"], when.node));
    f.append(nameRow, whoRow, group([t.cat, "a_cat", t.catNote], cat.node), teamNote, priceBox, kindRow, sportBox, group([t.when, "a_when", t.twice], am.node, pm.node), daysRow, videoGroup);
    shared(cat.get());

    if (k) {
      const del = el("div");
      const db = btn(t.del, "bad", () => {
        ask(del, (k.all && many() ? t.delEach : "") + t.delAsk, [
          [t.delAll, "bad", async (b) => { if (await act({ action: "admin_purge", id: k.id }, b)) close(); }],
          [t.delKeep, "", async (b) => { if (await act({ action: "admin_delete", id: k.id }, b)) close(); }],
        ]);
        del.querySelector(".a-btns").lastChild.onclick = () => { del.replaceChildren(db); };
      });
      db.style.width = "100%";
      del.append(db);
      f.append(box("a-btns", btn(t.tryIt, "", (ev) => act({ action: "admin_try", id: k.id }, ev.currentTarget)), del));
    }

    const save = btn(t.save, "main", async (ev) => {
      const a = am.get(), p = pm.get(), sport = kind.get() === "sport";
      const bad = !title.value.trim() ? t.needName : (!a && !p) || a === "" || p === "" ? t.needTime : a && p && p <= a ? t.order : !when.get() ? t.needDays : "";
      if (bad) { haptic("error"); toast(bad); if (!title.value.trim()) title.focus(); return; }
      const task = { id: k ? k.id : undefined, title: title.value, time: a || p, time2: a && p ? p : null, ...when.get(), all: who.get() === "all", kind: cat.get(), points: pts.get(), sets: sport ? sets.get() : null, reps: sport ? reps.get() : null, unit: unit.get(), exercise: sport ? shown.get() || null : null, video: video.value.trim() };
      if (await act({ action: "admin_task", task, rid: rid(once, task) }, ev.currentTarget)) close();
    });
    sheet = box("a-sheet", f, box("a-save", box("", btn(t.cancel, "", close), save)));
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", k ? t.editTask : t.newTask);
    sheet.onkeydown = (ev) => { if (ev.key === "Escape") close(); };
    document.body.append(sheet);
    document.body.style.overflow = "hidden";
    syncBack();
    if (tg && tg.BackButton) { tg.BackButton.show(); tg.BackButton.onClick(close); }
  }
  function close() {
    if (!sheet) return;
    sheet.remove(); sheet = null;
    document.body.style.overflow = "";
    if (tg && tg.BackButton) { tg.BackButton.offClick(close); tg.BackButton.hide(); }
    render();
  }

  function render() {
    parkBuild(); dropUsed();
    const t = w(), host = $("admin"), dark = tg && tg.initData ? tg.colorScheme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.lang = lang;
    document.documentElement.dataset.skin = "admin";
    document.documentElement.toggleAttribute("data-dark", dark);
    if (tg && tg.setHeaderColor) { const g = dark ? "#121815" : "#f1f4f2"; try { tg.setHeaderColor(g); tg.setBackgroundColor(g); } catch (e) {} }
    $("loading").hidden = $("problem").hidden = $("screen").hidden = true;
    host.hidden = false;
    const body = el("div", "a-pane");
    const top = headed("h1", sub ? pageTitle() : [t.tabs[pane], "a_" + pane]), ofKid = !sub || OF_KID.includes(sub);
    if (sub) { const b = btn("‹ " + t.back, "a-back", goBack); host.replaceChildren(b, ...top); }
    else { top[0].classList.add("a-top"); host.replaceChildren(...top); }
    // Чьи это данные, видно всегда: переключатель или просто имя.
    if (ofKid && many()) host.append(kidsBar()); else if (ofKid && (sub || pane !== "more")) host.append(el("p", "a-who", kidName()));
    host.append(body);
    syncBack();
    if (pane === "build" && !state.admin.child.connected) body.append(panel("", el("p", "empty", t.noCity)));
    else if (pane === "build") {
      const b = $("build-panel");
      b.hidden = false;
      if (!dirty) grid = state.build.grid;
      body.append(b);
      $("build-title").textContent = tr().tabs.build;
      renderBuild();
      const c = $("city-panel"), mp = $("map-panel"), who = JSON.stringify((state.admin.kids || []).find((k) => k.on) || "");
      mp.hidden = false; body.prepend(mp);
      if (townFor === who) Town.sync(); else { Town.reset(); townFor = who; setTimeout(() => Town.open()); }
      if (state.build.city.length) { c.hidden = false; body.append(c); City.render(); }
      Hints.render();
    } else body.append(...(pane === "today" ? paneToday() : pane === "tasks" ? paneTasks() : paneMore()));
    const nav = $("admin-tabs");
    nav.hidden = false; $("tabs").hidden = true;
    nav.replaceChildren(...Object.keys(ICONS).map((id) => {
      const b = el("button", id === pane ? "on" : "");
      b.type = "button"; b.append(ico(ICONS[id]), el("b", "", t.tabs[id]));
      if (id === pane) b.setAttribute("aria-current", "page");
      b.onclick = () => openPane(id);
      return b;
    }));
  }
  // Канвас один на оба экрана: перед перерисовкой его надо вернуть на место.
  let townFor = null;
  function parkBuild() { $("screen").insertBefore($("build-panel"), $("plans-panel")); $("plans-panel").after($("map-panel"), $("city-panel")); }

  // Песочница: детский экран на настоящих заданиях, но все нажатия остаются в памяти страницы.
  // Соседи по карте тоже настоящие: вместо выдуманного друга — брат, сестра и друзья с их городами.
  let entering = false;
  async function enterSandbox() {
    if (entering) return;
    entering = true;
    let all;
    try { all = (await call({ action: "map" })).map; } catch (e) { return toast(failText(e)); } finally { entering = false; }
    if (sandbox) return;
    const real = state, mates = all.filter((m) => !m.me), name = real.admin.child.name || real.name, possible = 21 * (mates.length + 1), ex = demoCity([["house", "24433", 0], ["well", "2433", 6], ["tower", "224433", 0]]);
    townFor = null;
    parkBuild();
    startSandbox({
      role: "child", name, lang, mates: all, skin: "blocks",
      level: { level: 14, xp: 4020, cur: 380, need: 560 },
      stars: { base: { got: 0, max: 30 }, parent: { got: 0, max: 30 }, own: { got: 0, max: 15 } },
      week: { total: Math.max(0, real.week.goal - 15), goal: real.week.goal, reward: real.week.reward, bonus: real.week.bonus, missed: 0 },
      streak: 2, badges: ["first"], build: { ...real.build, grid: ".".repeat(real.build.grid.length), budget: 200, planEnough: 0.4, plan: null, planDone: false, city: ex, order: null, offers: [], plans: real.build.plans.map((p) => ({ ...p, done: ex.some((c) => c.plan === p.key) })) },
      friends: [], team: mates.length ? { marks: 3, possible, goal: Math.ceil(possible * 0.6), blocks: 10, cheers: {}, members: [{ id: 0, name, skin: "blocks", me: true, level: 14, streak: 2, marks: 3, possible: 21, title: null }, ...mates.map((m) => ({ id: m.id, name: m.name, skin: "blocks", level: m.level, streak: 0, marks: null, title: null, cheered: false }))] } : undefined,
      soon: real.admin.tasks.filter((k) => k.active && k.dates && k.dates.length && !k.dates.includes(Days.now())).map((k) => ({ ...k, date: k.dates.find((d) => d > Days.now()) })).filter((k) => k.date),
      today: real.admin.tasks.filter((k) => k.active && (!k.dates || !k.dates.length || k.dates.includes(Days.now()))).flatMap((k) => [k.time, k.time2].filter(Boolean).map((time, slot) => ({ ...k, slot, time, status: "none" }))).sort((a, b) => (a.time < b.time ? -1 : 1)),
    });
  }
  return { render: () => { if (!sheet) render(); }, busy: () => !!sheet || !!draft || /^INPUT$/.test((document.activeElement || {}).tagName || ""), hide: () => {
    if (sheet) { sheet.remove(); sheet = null; document.body.style.overflow = ""; if (tg && tg.BackButton) { tg.BackButton.offClick(close); tg.BackButton.hide(); } }
    sub = null; syncBack(); parkBuild(); $("admin").hidden = $("admin-tabs").hidden = true; document.documentElement.removeAttribute("data-dark"); }, words: w };
})();
