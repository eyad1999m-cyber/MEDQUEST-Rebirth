import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { says } from "../src/guide/ar.ts";
import { lessons } from "../src/guide/lessons.ts";
import { news, sections } from "../src/guide/tips.ts";
import { goalFor, modes, penaltySeconds, questionSeconds } from "../src/defuse/bomb.ts";
import { monsters } from "../src/battle/fight.ts";
import { rewards as stars } from "../src/achievements/engine.ts";
import { timers } from "../src/cloud/roomTimers.ts";
import { departments } from "../src/hospital/departments.ts";
import { SKIES } from "../src/hospital/sky.ts";
import { bonus, rewards } from "../src/missions/missions.ts";
import { schedule } from "../src/practice/cards.ts";
import { shardCount } from "../src/revenge/revenge.ts";
import { helperPrices } from "../src/shop/helpers.ts";
import { coinsPerQuestion, drinks, prices, xpPerQuestion } from "../src/wallet.ts";
import { place, readTour, saveTour, steps } from "../src/guide/tour.ts";

const nav = readFileSync(new URL("../src/navigation.ts", import.meta.url), "utf8");
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("every guide text has Arabic, and one English text never has two translations", () => {
  const seen = new Map();
  for (const [en, ar] of [...says, ...Object.values(lessons).flat().flatMap((l) => [l.title, l.body])]) {
    assert.match(ar, /[\u0600-\u06ff]/, en);
    assert.equal(seen.get(en) ?? ar, ar, en);
    seen.set(en, ar);
  }
});
test("every section in the menu has tips, and every page named exists", () => {
  const menu = nav.slice(nav.indexOf("groups:"), nav.indexOf("// Pages reached")).replace(/: Record<.*> =/g, "");
  // Page entries look like `Name: Icon`, `"Two words": Icon` or the shorthand `Library,`; groups are followed by a brace.
  const pages = [...menu.matchAll(/[{,]\s*(?:"([^"]+)"|([A-Z]\w+))(?=\s*[,}]|:\s*[A-Z])/g)].map((m) => m[1] ?? m[2]);
  assert.ok(pages.length > 15);
  for (const s of [...sections, ...news, ...steps.filter((s) => s.page)]) assert.ok(pages.includes(s.page), s.page);
  const tipped = sections.map((s) => s.page);
  assert.deepEqual(pages.filter((p) => !tipped.includes(p) && p !== "Guide"), []);
});
test("every section is explained from zero, on pages that exist", () => {
  assert.deepEqual(Object.keys(lessons).sort(), sections.map((s) => s.page).sort());
  for (const [page, list] of Object.entries(lessons)) for (const l of list) {
    assert.ok(nav.includes(l.page), l.page);
    assert.equal(l.body[0].split("\n").length, l.body[1].split("\n").length, page + ": " + l.title[0]);
  }
});
test("the numbers in the lessons are the numbers in the code", () => {
  const text = (page) => lessons[page].map((l) => l.body[0]).join("\n"), has = (page, ...parts) => { for (const p of parts) assert.ok(text(page).includes(p), page + ": " + p); };
  const ask = (c, g) => ({ ...c, ...schedule(c, g, c.due, null), reps: c.reps + 1 }), day = 1440;
  const fresh = { id: "g", reps: 0, interval: 0, due: new Date(2026, 0, 1, 12).getTime() };
  assert.deepEqual(["again", "hard", "good", "easy"].map((g) => ask(fresh, g).interval), [1, 5.5, 10, 4 * day]);
  let card = ask(ask(fresh, "good"), "good");
  const days = [card.interval / day];
  for (let i = 0; i < 3; i++) { card = ask(card, "good"); days.push(card.interval / day); }
  assert.deepEqual(days, [1, 3, 8, 20]);
  assert.deepEqual([ask(card, "again").interval, ask(ask(card, "again"), "good").interval], [10, day]);
  has("Practice", "Again 1 minute, Hard about 6 minutes, Good 10 minutes, Easy 4 days", "it comes back tomorrow", "1 day, 3 days, about a week, about 3 weeks", "after 10 minutes, then tomorrow");
  let from = 1;
  for (const m of monsters) { has("Game Arena", `${from} to ${m.upTo}${from === 1 ? " questions" : ""}: ${m.name}`); from = m.upTo + 1; }
  for (const m of modes) has("Game Arena", `${m} minutes: ${goalFor(m)} right answers`);
  has("Game Arena", `pays ${xpPerQuestion} XP and ${coinsPerQuestion} coins`, `has ${questionSeconds} seconds`, `takes ${penaltySeconds} seconds`, `${shardCount} right answers put`);
  has("My Hospital", ...departments.filter((d) => !["reception", "room"].includes(d.id)).map((d) => `${{ er: "Emergency" }[d.id] ?? d.name} ${d.base}`), ...SKIES.filter((s) => s.price).map((s) => `${s.name.toLowerCase()} ${s.id === "sunset" ? "300 coins" : s.price}`));
  has("Missions", `${rewards.daily.xp} XP and ${rewards.daily.coins} coins`, `${rewards.weekly.xp} XP and ${rewards.weekly.coins} coins`, `${bonus.daily.coins} coins more`, `${bonus.weekly.xp} XP and ${bonus.weekly.coins} coins more`);
  for (const r of stars) has("Achievements", `${r.xp} XP, ${r.coins} coins`);
  for (const [id, n] of Object.entries(prices)) has("Shop", `${drinks[id].name.replace(" 3in1", "")}, ${n} pills: ${drinks[id].xp === 2 ? "double" : Math.max(drinks[id].xp, drinks[id].coins) + " times"}`);
  has("Shop", `Hint ${helperPrices.hint} coins`, `Remove two ${helperPrices.fifty}`, `Shield ${helperPrices.shield}`, `Extra heart ${helperPrices.heart}`);
  for (const t of Object.values(timers)) has("Study Room", `${t.name}: ${t.goal} minutes`);
});
test("a tour resumes for its own student only, and ends after the last step", () => {
  const s = store();
  assert.equal(readTour(s, 7), null);
  saveTour(s, 7, 3);
  assert.equal(readTour(s, 7), 3);
  assert.equal(readTour(s, 8), null);
  saveTour(s, 7, steps.length);
  assert.equal(readTour(s, 7), null);
});
test("the card never leaves the screen or covers a target that leaves room", () => {
  const card = { w: 340, h: 240 };
  for (const view of [{ w: 390, h: 700 }, { w: 1280, h: 800 }])
    for (const hole of [null, { x: 4, y: 4, w: 40, h: 40 }, { x: 4, y: 640, w: 200, h: 40 }, { x: 4, y: 4, w: view.w - 8, h: view.h - 8 }]) {
      const p = place(hole, card, view);
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + card.w <= view.w && p.y + card.h <= view.h, JSON.stringify([view, hole, p]));
      if (hole && hole.h === 40) assert.ok(p.y >= hole.y + hole.h || p.y + card.h <= hole.y);
    }
});
