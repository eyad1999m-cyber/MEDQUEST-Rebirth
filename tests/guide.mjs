import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { says } from "../src/guide/ar.ts";
import { news, sections } from "../src/guide/tips.ts";
import { place, readTour, saveTour, steps } from "../src/guide/tour.ts";

const nav = readFileSync(new URL("../src/navigation.ts", import.meta.url), "utf8");
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("every guide text has Arabic, and one English text never has two translations", () => {
  const seen = new Map();
  for (const [en, ar] of says) {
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
