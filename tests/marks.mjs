// Marks taken on one device hold on the others, and two devices always settle on the same value.
import assert from "node:assert/strict";
import { joinMark, MARKS, markToSend } from "../src/cloud/marks.ts";
import { celebrated, LEVEL_SEEN, startXP } from "../src/levels.ts";
import { claimGift, readGift } from "../src/dailyGift.ts";
import { answeredToday, today } from "../src/dailyQuestion.ts";
import { OTHERS } from "../src/others.ts";
import { allLog, readLog } from "../src/stats.ts";

const now = new Date(2026, 11, 29, 21), join = (k, a, b) => {
  const one = joinMark(k, a && JSON.stringify(a), JSON.stringify(b), now);
  if (a) assert.equal(one, joinMark(k, JSON.stringify(b), JSON.stringify(a), now), "same result whichever device joins");
  assert.equal(joinMark(k, one, JSON.stringify(b), now), one, "joining again changes nothing");
  return JSON.parse(one);
};
const M = "medquest.missions.v1", H = "medquest.notices.hidden.v1", G = "medquest.gift.v1", Q = "medquest.daily.v1", D = "medquest.daily.days.v1";
assert.deepEqual(join(M, ["daily:2026-12-29:b"], ["daily:2026-12-29:a", "daily:2026-11-01:old", 5]), ["daily:2026-12-29:a", "daily:2026-12-29:b"]);
assert.deepEqual(join(H, ["r:7"], ["day:2026-12-29:pX", "day:2026-12-28:pX"]), ["day:2026-12-29:pX", "r:7"]);
assert.equal(join(G, { day: "2026-12-29", secs: 40, claimed: false }, { day: "2026-12-29", secs: 300, claimed: true }).claimed, true);
assert.equal(join(G, { day: "2026-12-10", secs: 40, claimed: false }, { day: "2026-12-9", secs: 300, claimed: true }).day, "2026-12-10", "days compare as numbers");
assert.equal(join(Q, { day: "2026-12-29", id: "x" }, { day: "2026-12-29", id: "y", choice: 0 }).choice, 0);
assert.deepEqual(join(D, { days: 1, last: "2026-12-29" }, { days: 5, last: "2026-12-28" }), { days: 5, last: "2026-12-29" });
assert.deepEqual(join(D, { days: 0, last: "2026-12-29" }, { days: 9, last: "2026-12-28" }), { days: 0, last: "2026-12-29" });
for (const k of Object.keys(MARKS)) { assert.equal(joinMark(k, "{bad", "{bad", now), null); assert.equal(markToSend(k, "{bad"), null); }
assert.equal(markToSend(G, JSON.stringify({ day: "2026-12-29", secs: 40, claimed: false })), null, "a running gift clock is not sent");

const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
m.set(G, joinMark(G, null, JSON.stringify({ day: "2026-12-29", secs: 300, claimed: true }), now));
assert.equal(readGift(s, now).claimed, true); assert.equal(claimGift(s, now), 0, "no second gift the same day");
m.set("medquest.practice.v1", JSON.stringify([]));
m.set(Q, JSON.stringify({ day: "2026-12-29", id: "qbook:elsewhere", choice: 2 }));
assert.equal(today(s, now), null); assert.equal(answeredToday(s, now), true);
celebrated(s, startXP(9)); assert.equal(m.get(LEVEL_SEEN), "9");
celebrated(s, startXP(4)); assert.equal(m.get(LEVEL_SEEN), "9");
const day = { answers: 3, correct: 2, wins: 0, defused: 0, restored: 0 };
m.set("medquest.activity.v1", JSON.stringify({ "2026-12-29": day }));
m.set(OTHERS, JSON.stringify({ d: { xp: 1, days: { "2026-12-29": { answers: 4, correct: "x" } } }, old: { xp: 1 } }));
assert.equal(allLog(s)["2026-12-29"].answers, 7); assert.equal(allLog(s)["2026-12-29"].correct, 2);
assert.equal(readLog(s)["2026-12-29"].answers, 3, "another device's answers are never written into this one's");
console.log("marks ok");
