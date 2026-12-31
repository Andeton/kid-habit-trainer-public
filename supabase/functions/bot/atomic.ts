// Одно действие — одна транзакция, и выполняются они по очереди: иначе два запроса разом
// начисляют бонус дважды или затирают постройку. Сообщения уходят после записи в базу.
import type { Q, Tg } from "./app.ts";

interface Sql {
  begin(work: (tx: { unsafe(text: string, params?: never[]): PromiseLike<unknown> }) => Promise<unknown>): Promise<unknown>;
}

export async function atomic<R>(sql: Sql, tg: Tg, work: (q: Q, tg: Tg) => Promise<R>): Promise<R> {
  const later: (() => Promise<unknown>)[] = [];
  const outbox: Tg = {
    send: async (...a) => (later.push(() => tg.send(...a)), null),
    edit: async (...a) => void later.push(() => tg.edit(...a)),
    answer: async (...a) => void later.push(() => tg.answer(...a)),
  };
  let result!: R;
  await sql.begin(async (tx) => {
    const q: Q = (text, params = []) => tx.unsafe(text, params as never[]) as Promise<any[]>;
    await q("select pg_advisory_xact_lock(1)");
    result = await work(q, outbox);
  });
  for (const go of later) await go();
  return result;
}
