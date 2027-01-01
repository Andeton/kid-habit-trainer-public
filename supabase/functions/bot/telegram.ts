import type { Btn, Tg } from "./app.ts";

export type TgCall = (method: string, body: Record<string, unknown>) => Promise<any>;

export function makeCall(token: string): TgCall {
  return async (method, body) => {
    try {
      const once = async () =>
        await (await fetch(`https://api.telegram.org/bot${token}/${method}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10000), // зависший запрос не должен держать остальные
        })).json();
      let json = await once();
      // Слишком много сообщений сразу: Telegram сам говорит, сколько подождать.
      const wait = json.error_code === 429 ? json.parameters?.retry_after : 0;
      if (wait > 0 && wait <= 5) {
        await new Promise((r) => setTimeout(r, wait * 1000));
        json = await once();
      }
      if (!json.ok) console.error(`telegram ${method} failed:`, json.description);
      return json;
    } catch (e) {
      // Саму ошибку не пишем: в её тексте адрес запроса, а в нём токен бота.
      console.error(`telegram ${method} error:`, e instanceof Error ? e.name : "unknown");
      return { ok: false };
    }
  };
}

const markup = (buttons?: Btn[][]) =>
  buttons
    ? { inline_keyboard: buttons.map((row) => row.map((b) => (b.app ? { text: b.text, web_app: { url: b.app } } : { text: b.text, callback_data: b.data }))) }
    : undefined;

export function makeTg(call: TgCall): Tg {
  return {
    async send(chat, text, opts = {}) {
      const r = await call("sendMessage", {
        chat_id: chat,
        text,
        parse_mode: "HTML",
        disable_notification: opts.silent ?? false,
        reply_markup: markup(opts.buttons),
      });
      return r.ok ? r.result.message_id : null;
    },
    async edit(chat, messageId, text, buttons) {
      await call("editMessageText", {
        chat_id: chat,
        message_id: messageId,
        text,
        parse_mode: "HTML",
        reply_markup: markup(buttons) ?? { inline_keyboard: [] },
      });
    },
    async answer(callbackId, text) {
      await call("answerCallbackQuery", { callback_query_id: callbackId, text });
    },
  };
}
