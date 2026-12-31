// Заказы жителей: кому построить дом и каким он должен быть. Общие помощники ($, el, ico, state, lang, grid) — в index.html.
const Orders = (() => {
  // home — чей дом, dat — кому, say — просьба от первого лица.
  const W = {
    ru: {
      take: "Построю", ready: "Дом готов! Осталось отдать его.", moved: "Новый житель!", gift: (who, n) => who + " дарит: " + n + " " + pluralRu(n, ["блок", "блока", "блоков"]), lives: (n) => "Здесь живёт " + n, liveMany: (n) => "Здесь живут " + n,
      lack: (dat, n) => "Чтобы достроить дом " + dat + ", не хватает блоков: " + n, enough: "Блоков хватает, чтобы достроить", waiting: "Жители просят дом", choose: "Выбрать", home: (g) => "Дом " + g,
      need: { blocks: (n) => n + " " + pluralRu(n, ["блок", "блока", "блоков"]) + " или больше", max: (n) => "но не больше " + n, floors: (n) => n + " " + pluralRu(n, ["этаж", "этажа", "этажей"]), roof: (n) => "навес, под ним " + n + " " + pluralRu(n, ["пустая клетка", "пустые клетки", "пустых клеток"]), mat: (n, m) => m + ": " + n + " " + pluralRu(n, ["блок", "блока", "блоков"]), colors: (n) => n + " " + pluralRu(n, ["вид", "вида", "видов"]) + " блоков", mirror: () => "две одинаковые половины" },
      chip: { blocks: "Блоки", max: "Не больше ", floors: "Этажи", roof: "Под навесом", colors: "Разные блоки", mirror: "Половины одинаковые" },
      who: {
        fish: ["Рыбак", "рыбака", "рыбаку", "Хочу дом повыше: буду смотреть, где клюёт."], garden: ["Садовник", "садовника", "садовнику", "Пусть в доме будет много зелёного."], music: ["Музыкант", "музыканта", "музыканту", "Нужен навес: буду играть даже в дождь."],
        star: ["Астроном", "астронома", "астроному", "Построй тонкую башню, поближе к звёздам."], post: ["Почтальон", "почтальона", "почтальону", "Внизу крыльцо под крышей, а сам дом повыше."], twins: ["Близнецы", "близнецов", "близнецам", "Нам поровну! Чтобы половины были одинаковые."],
        paint: ["Художник", "художника", "художнику", "Чем больше разных блоков, тем веселее."], baker: ["Пекарь", "пекаря", "пекарю", "Дом из моего любимого блока и место для печи."], guard: ["Сторож", "сторожа", "сторожу", "Мне нужен особый блок, чтобы дом узнавали."],
      },
    },
    en: {
      take: "I\'ll build it", ready: "The house is ready. Hand it over!", moved: "New neighbor!", gift: (who, n) => "Gift from " + who + ": " + n + " " + pluralEn(n, ["block", "blocks"]), lives: (n) => "Home to " + n, liveMany: (n) => "Home to " + n,
      lack: (dat, n) => "The house for " + dat + " needs " + n + " more " + pluralEn(n, ["block", "blocks"]), enough: "You have enough blocks to finish it", waiting: "Residents need a house", choose: "Choose", home: (g) => g + " house",
      need: { blocks: (n) => n + " blocks or more", max: (n) => "but no more than " + n, floors: (n) => n + " floors", roof: (n) => "a roof over " + n + " empty squares", mat: (n, m) => m + ": " + n + " " + pluralEn(n, ["block", "blocks"]), colors: (n) => n + " kinds of blocks", mirror: () => "two matching halves" },
      chip: { blocks: "Blocks", max: "No more than ", floors: "Floors", roof: "Under the roof", colors: "Kinds of blocks", mirror: "Halves match" },
      who: {
        fish: ["Fisher", "Fisher's", "the fisher", "I want a tall house to see where the fish bite."], garden: ["Gardener", "Gardener's", "the gardener", "Put lots of green in my house."], music: ["Musician", "Musician's", "the musician", "I need a roof so I can play in the rain."],
        star: ["Astronomer", "Astronomer's", "the astronomer", "Build a thin tower, close to the stars."], post: ["Mail carrier", "Mail carrier's", "the mail carrier", "A covered porch below and a tall house above."], twins: ["Twins", "Twins'", "the twins", "Fair shares! Make both halves the same."],
        paint: ["Painter", "Painter's", "the painter", "The more kinds of blocks, the more fun."], baker: ["Baker", "Baker's", "the baker", "Use my favorite block and leave room for the oven."], guard: ["Night guard", "Night guard's", "the night guard", "I need a special block so people know my house."],
      },
    },
  };
  const w = () => W[lang];
  const who = (k) => w().who[k];
  const homeOf = (k) => w().home(who(k)[1]);
  const lives = (k) => (k === "twins" ? w().liveMany : w().lives)(lang === "ru" ? who(k)[0].toLowerCase() : who(k)[2]);

  // Портреты 8×8: k волосы, s кожа, e глаза, c одежда, h шляпа, g предмет, m усы или рот.
  const FACE = {
    fish: ["..hhhh..", ".hhhhhh.", "hhhhhhhh", ".sessse.", ".ssssss.", ".kkmmkk.", "..kkkk..", ".cccccc."],
    garden: ["...gg...", ".hhhhhh.", "hhhhhhhh", ".kesssek", ".kssssk.", ".kssmsk.", "..ssss..", ".cchhcc."],
    music: [".kkkkkk.", "kkkkkkkk", "gkssskkg", "gsessseg", "gssssssg", ".ssmmss.", "..ssss..", ".cccccc."],
    star: ["...hg...", "..hhhh..", ".hhghhh.", "hhhhhhhh", ".gegsgeg", ".ssssss.", ".ssmmss.", ".cccccc."],
    post: ["..hhhh..", ".hhgghh.", ".hhhhhh.", "kkkkkkkk", ".sessse.", ".ssssss.", ".ssmmss.", ".ccggcc."],
    twins: [".kk..hh.", "kkkkhhhh", "ksskhssh", "keekheeh", "ksskhssh", "ksmkhsmh", ".cc..gg.", "ccccgggg"],
    paint: [".hhhh...", "hhhhhhg.", "hhhhhhh.", "ksessek.", "kssssss.", ".ssmmss.", "..ssss..", ".cgcgcg."],
    baker: [".hhhhhh.", "hhhhhhhh", "hhhhhhhh", ".hhhhhh.", ".sessse.", ".ssssss.", ".kkmmkk.", ".cccccc."],
    guard: [".hhhhhh.", ".hhhhhh.", "hhhggghh", ".kkkkkk.", ".sessse.", ".ssssss.", ".kkkkkk.", ".ccggcc."],
  };
  const TINT = {
    fish: ["#8a5a34", "#f0b98d", "#2f7fc1", "#e8b530", "#ffffff"], garden: ["#7a3f1d", "#e8a878", "#3f9447", "#e3c06a", "#ff6b81"], music: ["#2d2433", "#a86f4a", "#8b4fc0", "#444444", "#ff7a2b"],
    star: ["#dddddd", "#f3c6a0", "#2b3f8c", "#2b3f8c", "#ffd02b"], post: ["#4a2f1d", "#c98d62", "#2f6fc1", "#2f6fc1", "#ffd02b"], twins: ["#c8642b", "#f3c6a0", "#25a65b", "#c8642b", "#e5463a"],
    paint: ["#3d2a1a", "#f0b98d", "#f4f4f4", "#d0393f", "#2b8ef0"], baker: ["#6b4a2e", "#f3c6a0", "#d86a4a", "#ffffff", "#ffd02b"], guard: ["#3a3a3a", "#8d5a3a", "#33475b", "#33475b", "#ffd02b"],
  };
  function face(k) {
    const cv = el("canvas", "face"), c = cv.getContext("2d"), [hair, skin, cloth, hat, item] = TINT[k];
    cv.width = cv.height = 64; cv.setAttribute("aria-hidden", "true");
    const col = { k: hair, s: skin, c: cloth, h: hat, g: item, e: "#22201c", m: "#8e3b32" };
    FACE[k].forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) { c.fillStyle = col[ch]; c.fillRect(x * 8, y * 8, 8, 8); } }));
    return cv;
  }

  // Та же проверка, что в supabase/functions/bot/orders.ts; совпадение сверяет тест.
  function have(need, g) {
    const at = [];
    for (let i = 0; i < g.length; i++) if (g[i] !== ".") at.push(i);
    if (need.t === "blocks" || need.t === "max") return at.length;
    if (need.t === "floors") return at.length ? (at[at.length - 1] >> 6) + 1 : 0;
    if (need.t === "roof") return new Set(at.filter((i) => i >= 64 && g[i & 63] === ".").map((i) => i & 63)).size;
    if (need.t === "mat") return at.filter((i) => g[i] === need.m).length;
    if (need.t === "colors") return new Set(at.map((i) => g[i])).size;
    const same = (axis, flip) => { const v = at.map(axis), sum = Math.min(...v) + Math.max(...v); return at.every((i) => (g[flip(i, sum - axis(i))] || ".") !== "."); };
    const x = (i) => i % 8, z = (i) => (i >> 3) % 8;
    return at.length && (same(x, (i, v) => i - x(i) + v) || same(z, (i, v) => i + (v - z(i)) * 8)) ? 1 : 0;
  }
  const met = (need, g) => (need.t === "max" ? have(need, g) <= need.n : have(need, g) >= need.n);
  const ready = (o, g) => !!o && o.needs.every((n) => met(n, g));

  const matName = (m) => City.w().decor[m] || (tr().skins[state.skin] || tr().skins.blocks).mats[m];
  const order = () => state.build.order || null, offers = () => state.build.offers || [];
  // Короткая метка условия с числом: её видно во время стройки.
  function chip(n, g) {
    const v = have(n, g), any = /[^.]/.test(g), text = w().chip[n.t] || matName(n.m);
    return { ok: any && met(n, g), sw: n.t === "mat" && n.m, text: n.t === "mirror" ? text : n.t === "max" ? text + n.n : text + " " + Math.min(v, n.n) + "/" + n.n };
  }
  // Карточка заказа в выборе: кто, что просит и условия словами.
  function card(o, take) {
    const box = el("div", "order"), head = el("div", "o-head"), t = el("div", "t"), list = el("ul", "chips");
    t.append(el("b", "", who(o.who)[0]), el("span", "dim", lang === "ru" ? "«" + who(o.who)[3] + "»" : "“" + who(o.who)[3] + "”"));
    for (const n of o.needs) {
      const li = el("li");
      if (n.t === "mat") { const s = el("i", "sw b m" + n.m); if (City.COLORS[n.m]) s.style.background = City.swatch(n.m); li.append(s); }
      li.append((n.t === "mat" ? "" : "• ") + w().need[n.t](n.n, n.m && matName(n.m))); list.append(li);
    }
    const b = el("button", "go wide", w().take);
    b.type = "button"; b.onclick = take; b.setAttribute("aria-label", w().take + ": " + homeOf(o.who));
    head.append(face(o.who), t); box.append(head, list, b);
    return box;
  }
  // Что сказать на главной: заказ и сколько блоков до него.
  function next(spare) {
    const o = order();
    if (!o) return offers().length ? { title: w().waiting, text: offers().map((x) => who(x.who)[0]).join(", "), go: w().choose } : null;
    const lack = o.needs.find((n) => n.t === "blocks").n - grid.replace(/\./g, "").length - spare;
    return { title: homeOf(o.who), text: ready(o, grid) ? w().ready : lack > 0 ? w().lack(who(o.who)[2], lack) : w().enough };
  }
  const party = (m) => celebrate(w().moved, "+" + m.gift, w().gift(lang === "ru" ? who(m.who)[0] : who(m.who)[2], m.gift).replace("Близнецы дарит", "Близнецы дарят"), undefined, face(m.who));
  // Заказы для показа без сервера.
  const DEMO = [
    { who: "fish", needs: [{ t: "blocks", n: 16 }, { t: "floors", n: 3 }] }, { who: "music", needs: [{ t: "blocks", n: 15 }, { t: "roof", n: 4 }] }, { who: "garden", needs: [{ t: "blocks", n: 16 }, { t: "mat", m: "1", n: 6 }] },
    { who: "star", needs: [{ t: "blocks", n: 15 }, { t: "max", n: 24 }, { t: "floors", n: 5 }] }, { who: "twins", needs: [{ t: "blocks", n: 17 }, { t: "mirror", n: 1 }] }, { who: "post", needs: [{ t: "blocks", n: 16 }, { t: "roof", n: 3 }, { t: "floors", n: 3 }] },
  ];
  const demo = (n) => [DEMO[(2 * n) % 6], DEMO[(2 * n + 1) % 6]];
  return { next, have, met, ready, order, offers, chip, card, matName, dat: (k) => who(k)[2], homeOf, lives, face, party, demo };
})();
