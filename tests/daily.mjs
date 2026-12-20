import assert from "node:assert/strict";
import { today, answer, pool, countRightDay, giftDays, GIFT_DAYS } from "../src/dailyQuestion.ts";

const store = new Map();
const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
assert.equal(today(storage), null); // nothing studied yet
store.set("medquest.practice.v1", JSON.stringify([{ id: "Q-a", subject: "Cardio", topic: "Valves", stem: "S1?", choices: ["AV", "SL"], correct: 0, explanation: "" }]));
store.set("medquest.qbank.v5", JSON.stringify({ f1: { subject: "Pharm", chapters: [{ title: "Ch 1", questions: [
  { no: 1, stem: "Q1", choices: ["a", "b"], answer: 1, explanation: "x" },
  { no: 2, stem: "no key", choices: ["a", "b"], answer: null, explanation: "" }] }] } }));
assert.deepEqual(pool(storage).map(q => q.id), ["practice:Q-a", "qbook:f1:0:1"]);
const day = new Date(2026, 11, 20), t = today(storage, day);
assert.equal(t.choice, undefined);
// Same day, same question even after the bank grows.
store.set("medquest.practice.v1", JSON.stringify([...JSON.parse(store.get("medquest.practice.v1")), ...Array.from({ length: 9 }, (_, i) => ({ id: "Q-" + i, subject: "s", topic: "t", stem: "x", choices: ["a", "b"], correct: 0, explanation: "" }))]));
assert.equal(today(storage, day).q.id, t.q.id);
answer(storage, t.q, 1, day);
assert.equal(today(storage, day).choice, 1);
assert.equal(today(storage, new Date(2026, 11, 21)).choice, undefined); // a new day, a fresh question
// A free drink every 10 different right-answer days; the same day counts once.
const g = new Map(), gs = { getItem: (k) => g.get(k) ?? null, setItem: (k, v) => g.set(k, String(v)) };
const d0 = new Date(2026, 11, 1);
for (let i = 0; i < GIFT_DAYS - 1; i++) assert.equal(countRightDay(gs, new Date(2026, 11, 1 + i)), null);
assert.equal(countRightDay(gs, new Date(2026, 11, 9)), null); // same day again
assert.equal(giftDays(gs), GIFT_DAYS - 1);
assert.ok(countRightDay(gs, new Date(2026, 11, 20), () => 0)); // day ten: a drink
assert.equal(giftDays(gs), 0); // the count starts again
console.log("daily ok");
