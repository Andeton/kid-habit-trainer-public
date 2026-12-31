import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, dowOf, fmtDays, fmtTime, localNow, parseDays, parseTime, weekStart } from "../supabase/functions/bot/time.ts";

test("localNow учитывает часовой пояс и переход на летнее время", () => {
  assert.deepEqual(localNow(new Date("2026-01-05T23:00:00Z"), "America/New_York"), {
    date: "2026-01-05",
    minutes: 18 * 60,
    dow: 1,
  });
  // Летом Нью-Йорк = UTC−4; 03:30 UTC — ещё предыдущий день.
  assert.deepEqual(localNow(new Date("2026-07-01T03:30:00Z"), "America/New_York"), {
    date: "2026-06-30",
    minutes: 23 * 60 + 30,
    dow: 2,
  });
});

test("недели и дни", () => {
  assert.equal(dowOf("2026-01-04"), 7);
  assert.equal(weekStart("2026-01-04"), "2025-12-29");
  assert.equal(weekStart("2026-01-05"), "2026-01-05");
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
});

test("разбор времени", () => {
  assert.equal(parseTime("18:30"), 1110);
  assert.equal(parseTime("7.05"), 425);
  assert.equal(parseTime("24:00"), null);
  assert.equal(parseTime("вечером"), null);
  assert.equal(fmtTime(425), "07:05");
});

test("разбор дней", () => {
  assert.deepEqual(parseDays("пн-пт"), [1, 2, 3, 4, 5]);
  assert.deepEqual(parseDays("Пн, ср пт"), [1, 3, 5]);
  assert.deepEqual(parseDays("все"), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(parseDays("пт-пн"), null);
  assert.equal(parseDays("завтра"), null);
  assert.equal(fmtDays([1, 2, 3, 4, 5]), "пн–пт");
  assert.equal(fmtDays([1, 3]), "пн, ср");
});
