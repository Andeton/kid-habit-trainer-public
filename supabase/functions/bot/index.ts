// Точка входа Edge Function. Принимает три вида запросов:
//  - webhook от Telegram (заголовок x-telegram-bot-api-secret-token);
//  - ежеминутный вызов от pg_cron (заголовок x-cron-secret);
//  - запросы мини-приложения (заголовок x-tg-init-data, подпись Telegram).
import postgres from "npm:postgres@3.4.5";
import { handleApi, handleUpdate, tick } from "./app.ts";
import type { Q, Tg } from "./app.ts";
import { verifyInitData } from "./game.ts";
import { atomic } from "./atomic.ts";
import { makeCall, makeTg } from "./telegram.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const q: Q = (text, params = []) => sql.unsafe(text, params as never[]) as unknown as Promise<any[]>;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-tg-init-data",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return new Response("ok");
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const initData = req.headers.get("x-tg-init-data");

  if (initData !== null) {
    try {
      if (!token) return Response.json({ error: "not configured" }, { status: 503, headers: CORS });
      // Подпись — до базы: чужой запрос не должен занимать очередь.
      if (!(await verifyInitData(initData, token, Math.floor(Date.now() / 1000)))) return Response.json({ error: "forbidden" }, { status: 403, headers: CORS });
      const body = await req.json().catch(() => ({}));
      const tg = makeTg(makeCall(token));
      const run = (q: Q, tg: Tg) => handleApi(q, tg, initData, body, new Date(), token);
      // Просто открыть экран или карту можно без очереди.
      const r = !body?.action || body.action === "map" ? await run(q, tg) : await atomic(sql, tg, run);
      return Response.json(r.json, { status: r.status, headers: CORS });
    } catch (e) {
      console.error("api error:", e);
      return Response.json({ error: "server error" }, { status: 500, headers: CORS });
    }
  }

  if (!req.headers.has("x-cron-secret") && !req.headers.has("x-telegram-bot-api-secret-token")) return new Response("forbidden", { status: 403 });
  try {
    const [cfg] = await q(
      "select cron_secret, webhook_secret, webhook_set, app_url, menu_url from bot.settings where id = 1",
    );
    const isCron = req.headers.get("x-cron-secret") === cfg.cron_secret;
    const isTelegram = req.headers.get("x-telegram-bot-api-secret-token") === cfg.webhook_secret;
    if (!isCron && !isTelegram) return new Response("forbidden", { status: 403 });
    if (!token) return Response.json({ ok: false, reason: "TELEGRAM_BOT_TOKEN is not set" });

    const call = makeCall(token);
    const tg = makeTg(call);

    if (isCron) {
      if (!cfg.webhook_set) {
        const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/bot`;
        const set = await call("setWebhook", {
          url,
          secret_token: cfg.webhook_secret,
          allowed_updates: ["message", "callback_query"],
        });
        const me = await call("getMe", {});
        await call("setMyCommands", {
          commands: [
            { command: "today", description: "Задания на сегодня" },
            { command: "week", description: "Прогресс недели" },
            { command: "help", description: "Что умеет бот" },
          ],
        });
        if (set.ok && me.ok) {
          await q("update bot.settings set webhook_set = true, bot_username = $1 where id = 1", [me.result.username]);
        }
      }
      // Кнопка меню открывает мини-приложение; обновляем, когда меняется адрес.
      if (cfg.app_url && cfg.app_url !== cfg.menu_url) {
        const r = await call("setChatMenuButton", {
          menu_button: { type: "web_app", text: "Игра", web_app: { url: cfg.app_url } },
        });
        if (r.ok) await q("update bot.settings set menu_url = app_url where id = 1");
      }
      await tick(q, tg, new Date());
    } else {
      const update = await req.json();
      const run = () => atomic(sql, tg, (q, tg) => handleUpdate(q, tg, update, new Date()));
      // При ошибке в базе не осталось ничего, поэтому пробуем ещё раз: иначе нажатие «Сделал» пропало бы молча.
      await run().catch(async (e) => {
        console.error("retry:", e);
        await new Promise((r) => setTimeout(r, 1000));
        await run();
      });
    }
  } catch (e) {
    // Telegram повторяет доставку при ошибке, поэтому всегда отвечаем 200.
    console.error("bot error:", e);
  }
  return Response.json({ ok: true });
});
