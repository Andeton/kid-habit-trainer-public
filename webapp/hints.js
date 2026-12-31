// Подсказки: кнопка «?» у заголовка или поля раскрывает короткий текст тут же. Общие помощники (el, haptic, state, lang) — в index.html.
const Hints = (() => {
  const W = {
    ru: {
      help: "Подсказка:",
      // Детский экран
      k_me: "Уровень растёт от каждой звезды, и в понедельник он не обнуляется. С новым уровнем открываются блоки и чертежи. Серия — сколько дней подряд ты всё делаешь; один пропуск в неделю её не ломает.",
      k_today: "Сделал — жми кнопку, получишь звёзды. Кнопка открывается за час до времени задания. Опоздал больше чем на 2 часа — ещё можно до конца дня, но за половину звёзд. Нажал случайно? 10 минут есть кнопка «Отменить».",
      k_chest: "Здесь все звёзды за неделю. Наберёшь норму — сундук откроется. Неделя без единого пропуска делает его золотым. В понедельник счёт начинается заново, а уровень и блоки остаются.",
      k_team: () => "Считаются только базовые задания: они у всех одинаковые. Если общий сундук наполнится, в понедельник каждый получит блоков: " + state.team.blocks + ". Нажми на друга, чтобы посмотреть его стройку и поставить значок.",
      k_build: "Выбери блок внизу и нажми на землю или на другой блок. «Ломать» убирает блок, он вернётся к тебе. Проведи пальцем вбок — поле повернётся, стрелка влево отменит последний блок. 15 блоков дарят на старте, потом 1 за каждые 5 звёзд.",
      k_plans: "Жителю нужен дом с условиями: выполнишь — он въедет и подарит блоки. Чертёж сам покажет, куда ставить, и за новый дают особый блок. Или придумай дом сам. Передумать можно в любой момент, поставленные блоки останутся.",
      k_map: "Каждая готовая постройка становится здесь настоящим домом. Чем больше домов, тем больше жителей. Острова друзей видно на той же карте: выбери имя сверху.",
      k_city: "Нажми на постройку, чтобы найти её на карте. Оттуда её можно вернуть на участок и перестроить, если участок пустой. Дома, построенные по заказу, остаются на месте: там живут.",
      k_friends: () => state.friend ? "Взрослый сможет давать тебе задания и назначить награду за неделю. Ссылку он открывает на своём телефоне." : "Пришли другу ссылку. Взрослый подтвердит, и вы станете командой с общим сундуком. Друзья видят твоё имя, прогресс и постройки, а твои личные задания — нет.",
      k_trophies: "Трофеи приходят сами, когда выполнишь то, что под ними написано. Отдельно нажимать ничего не нужно.",
      k_look: "Вид меняет только картинки и цвета. Звёзды, блоки и постройки остаются.",
      k_title: "Напиши коротко и понятно: это же название придёт в напоминании.",
      k_hard: "Чем труднее, тем больше звёзд. За все свои задания — до 15 звёзд в день. Пропуск своего задания серию не ломает.",
      k_when: "В это время бот пришлёт напоминание. Отметить можно за час до него.",
      k_days: "«По дням недели» — задание повторяется каждую неделю. «По календарю» — только в те дни, которые отметишь в календаре.",
      // Экран родителя
      p_map: "Каждая готовая постройка ребёнка становится здесь домом. С новыми домами приходят жители. Острова друзей — на той же карте, имена сверху.",
      p_build: "Участок, где ребёнок строит сейчас. Проведите пальцем вбок, чтобы повернуть. Готовый дом он ставит в Город, и участок освобождается. Если взят заказ жителя, условия видны сверху; за выполненный житель дарит от 3 до 8 блоков.",
      p_city: "Всё, что ребёнок уже поставил в Город. Нажмите на постройку, чтобы найти её на карте.",
      a_today: "Что ребёнок сделал сегодня и как идёт неделя. Задания меняются на вкладке «Задания», награда и норма — в «Настройках».",
      a_tasks: "Переключатель включает и выключает напоминания: выключенное задание не считается пропуском. Нажмите на название, чтобы изменить или удалить задание. ★ — баллы за выполнение, у ребёнка они называются звёздами.",
      a_build: "Город и участок ребёнка. Строит он сам, вы только смотрите. Блоки: 15 на старте, потом 1 за каждые 5 баллов.",
      a_more: "Сверху то, что касается ребёнка: награда, баллы, имя. Ниже — кто ещё подключён и само приложение. Под каждой строкой видно, что стоит сейчас.",
      a_list: "«Ждёт» — напоминание ушло, отметки ещё нет. Через 2 часа после времени задание стоит половину баллов, после полуночи это пропуск. Нажмите на сделанное, чтобы снять ошибочную отметку.",
      a_week: "Полоса — баллы с понедельника к норме. Ниже по дням: сделано из назначенного; красная рамка — был пропуск. Серия — дни подряд, один пропуск в неделю прощается.",
      a_reward: "Награду ребёнок видит у сундука. Выдаёте её вы сами: приложение только сообщит, что норма набрана.",
      a_bonus: "Прибавляется к награде, если за неделю набрана норма и нет ни одного пропуска. Можно оставить пустым.",
      a_goal: "Сколько баллов набрать с понедельника по воскресенье, чтобы сундук открылся. Около 70% от возможного оставляет запас на плохой день.",
      a_child: "Так ребёнка называет бот. Ребёнок сам вводит имя при подключении, здесь его можно исправить.",
      a_name: "Это название придёт ребёнку в напоминании. Лучше одно конкретное действие: «Убрать стол», а не «Порядок».",
      a_kind: "«Спорт» добавляет подходы, повторения, анимацию и таймер. «Обычное» — просто отметка о выполнении.",
      a_anim: "Ребёнок увидит, как делать упражнение. Анимация подбирается по названию, можно выбрать другую.",
      a_days: "Дни недели повторяются каждую неделю. Даты — для разовых дел на любой день вперёд; база на отдельные даты не ставится.",
    },
    en: {
      help: "Help:",
      k_me: "Every star raises your level, and it doesn't reset on Monday. New levels unlock blocks and blueprints. Your streak counts the days in a row you did everything; one miss a week doesn't break it.",
      k_today: "Done? Tap the button to get stars. It opens an hour before the task time. More than 2 hours late? You can still do it today for half the stars. Tapped by mistake? You have 10 minutes to undo.",
      k_chest: "These are your stars for the week. Reach the goal and the chest opens. A week with no misses makes it golden. The count starts over on Monday, but your level and blocks stay.",
      k_team: () => "Only core tasks count: they are the same for everyone. If you fill the team chest, everyone gets " + state.team.blocks + " blocks on Monday. Tap a friend to see their build and send a badge.",
      k_build: "Pick a block below, then tap the ground or another block. Break removes a block and gives it back to you. Swipe sideways to turn the site; the left arrow undoes the last block. You start with 15 blocks, then get 1 for every 5 stars.",
      k_plans: "A resident wants a house with conditions: meet them and they move in and give you blocks. A blueprint shows where to build, and each new one gives a special block. Or make up your own. You can change your mind any time and keep the blocks you placed.",
      k_map: "Every finished build becomes a real house here. More houses bring more residents. Your friends' islands are on the same map: pick a name at the top.",
      k_city: "Tap a build to find it on the map. From there you can move it back to the site and rebuild it, if the site is empty. Houses built to order stay put: someone lives there.",
      k_friends: () => state.friend ? "A grown-up can give you tasks and set a weekly reward. They open the link on their own phone." : "Send a friend the link. A grown-up approves them, and you become a team with a shared chest. Friends see your name, progress and builds, but not your personal tasks.",
      k_trophies: "Trophies arrive on their own once you do what is written under them. There is nothing to tap.",
      k_look: "The look changes only pictures and colors. Your stars, blocks and builds stay.",
      k_title: "Keep it short and clear: you'll see this name in the reminder.",
      k_hard: "Harder tasks give more stars. All your own tasks together give up to 15 stars a day. Missing one doesn't break your streak.",
      k_when: "The bot will remind you at this time. You can mark the task from an hour before.",
      k_days: "“Days of the week” repeats every week. “Calendar” means only the dates you mark.",
      p_map: "Every build your child finishes becomes a house here. New houses bring residents. Friends' islands are on the same map, names at the top.",
      p_build: "The site your child is building on now. Swipe sideways to turn it. Finished houses go to the City and clear the site. If your child took an order, its conditions are at the top; a finished one brings 3 to 8 gift blocks.",
      p_city: "Everything your child has put in the City. Tap a build to find it on the map.",
      a_today: "What your child did today and how the week is going. Change tasks on the Tasks tab, the reward and goal in Settings.",
      a_tasks: "The switch turns reminders on and off: a task that is off is never a miss. Tap the name to edit or delete it. ★ means points; your child calls them stars.",
      a_build: "Your child's city and build site. Only your child builds; you can look. Blocks: 15 at the start, then 1 for every 5 points.",
      a_more: "At the top is what belongs to your child: reward, points, name. Below are the people connected and the app itself. Each row shows its current value.",
      a_list: "“Waiting” means the reminder was sent and there is no mark yet. 2 hours after its time a task is worth half the points; after midnight it is a miss. Tap a done task to remove a wrong mark.",
      a_week: "The bar shows points since Monday against the goal. Below, by day: done out of assigned; a red frame means a miss. The streak counts days in a row, and one miss a week is forgiven.",
      a_reward: "Your child sees the reward next to the chest. You give it yourself: the app only tells you the goal was reached.",
      a_bonus: "Added to the reward when the goal is reached and the week has no misses. You can leave it empty.",
      a_goal: "Points to collect from Monday to Sunday to open the chest. About 70% of the maximum leaves room for a bad day.",
      a_child: "The name the bot uses for your child. They type it when they join, and you can correct it here.",
      a_name: "Your child sees this name in the reminder. One clear action works best: “Clear the desk”, not “Tidiness”.",
      a_kind: "“Exercise” adds sets, reps, an animation and a timer. “Regular” is just a done mark.",
      a_anim: "Your child sees how to do the exercise. The animation is picked by the name; you can choose another one.",
      a_days: "Weekdays repeat every week. Dates are for one-time tasks on any day ahead; core tasks can't be set for single dates.",
    },
  };
  // Раскрытые подсказки помним: экран перерисовывается после каждого действия.
  const opened = new Set(), placed = [];
  let n = 0;
  // title — заголовок рядом: из него складывается имя кнопки, даже если текст появится позже.
  function make(key, title) {
    const b = el("button", "q", "?"), p = el("p", "hint");
    p.id = "hint-" + ++n; b.id = "q-" + n; title.id = title.id || "hint-for-" + n;
    b.setAttribute("aria-labelledby", b.id + " " + title.id); b.type = "button"; b.setAttribute("aria-controls", p.id);
    const draw = () => { const on = opened.has(key); p.hidden = !on; b.setAttribute("aria-expanded", on); b.classList.toggle("on", on); };
    b.onclick = (e) => { e.preventDefault(); if (!opened.delete(key)) opened.add(key); haptic("tick"); draw(); };
    draw();
    const say = (text) => { p.textContent = text; b.setAttribute("aria-label", W[lang].help); };
    return { b, p, say };
  }
  const words = (key) => { const x = (state.role === "parent" && W[lang][key.replace("k_", "p_")]) || W[lang][key]; return typeof x === "function" ? x() : x; };
  // Заголовок с «?»: возвращает строку и текст под ней. text нужен, если пояснение хранится у самого экрана.
  function head(title, key, text) {
    const h = make(key, title), row = el("div", "hd");
    h.say(text || words(key));
    row.append(title, h.b);
    return [row, h.p];
  }
  // Постоянные заголовки детского экрана: «?» ставим один раз, слова обновляем при каждой отрисовке.
  function place(id, key) {
    const title = $(id), h = make(key, title), row = el("div", "hd");
    title.style.margin = 0; title.replaceWith(row); row.append(title, h.b);
    (row.parentElement.classList.contains("row") ? row.parentElement : row).after(h.p);
    placed.push(() => { if (key !== "k_team" || state.team) h.say(words(key)); });
  }
  function init() {
    const h = make("k_me", $("name")), top = document.querySelector("#screen .top");
    top.append(h.b); top.after(h.p);
    placed.push(() => h.say(words("k_me")));
    for (const k of ["today", "chest", "team", "build", "plans", "map", "city", "friends"]) place(k + "-title", "k_" + k);
    place("tr-title", "k_trophies"); place("look-title", "k_look");
  }
  return { head, init, render: () => placed.forEach((f) => f()) };
})();
