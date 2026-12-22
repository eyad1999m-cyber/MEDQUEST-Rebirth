import assert from "node:assert/strict";
import { levelOf, startXP, level, rankAt, MAX_LEVEL } from "../src/levels.ts";

assert.equal(level(0), 1);
assert.equal(level(199), 1);
assert.equal(level(200), 2); // ~20 questions to level 2
assert.equal(levelOf(0).left, 200);
assert.equal(startXP(3), 200 + 240);
// startXP and levelOf agree on every boundary.
for (let n = 2; n <= MAX_LEVEL; n++) { assert.equal(level(startXP(n)), n); assert.equal(level(startXP(n) - 1), n - 1); }
assert.equal(level(10 ** 9), MAX_LEVEL);
assert.equal(levelOf(10 ** 9).fraction, 1);
assert.ok(startXP(MAX_LEVEL) > 200_000 && startXP(MAX_LEVEL) < 230_000);
assert.equal(rankAt(24), "Intern");
assert.equal(rankAt(25), "Resident");

// Every Shop item has a gate with the same name, and the owner's easy rules hold.
import { gates, gateLevel } from "../src/levels.ts";
import { frames, backgrounds, pets, titles, nameColors, nameFonts, outfitShop, weapons } from "../src/shop/cosmetics.ts";
import { outfits, glasses, makeup } from "../src/avatar/colors.ts";
import { items } from "../src/battle/fight.ts";
import { items as desk, chairs, themes } from "../src/cloud/roomArt.ts";
import { drinks, buy, unlocked } from "../src/wallet.ts";
for (const [id, v] of Object.entries(desk)) assert.equal(gates.find((g) => g.kind === "desk" && g.id === id)?.name, v.name, id);
for (const [id, v] of Object.entries(chairs)) assert.equal(gates.find((g) => g.kind === "chair" && g.id === id)?.name, v.name, id);
for (const [id, v] of Object.entries(themes)) if (id !== "night") assert.equal(gates.find((g) => g.kind === "room" && g.id === id)?.name, v, id);
const cats = { frame: frames, background: backgrounds, pet: pets, title: titles, color: nameColors, font: nameFonts, weapon: weapons };
const faces = Object.entries({ ...glasses, ...makeup }).filter(([id]) => id !== 'none');
for (const [id, name] of faces) assert.equal(gates.find((g) => g.kind === 'face' && g.id === id)?.name, name, id);
for (const [kind, cat] of Object.entries(cats)) for (const [id, v] of Object.entries(cat)) assert.equal(gates.find((g) => g.kind === kind && g.id === id)?.name, v.name, `${kind}:${id}`);
for (const [id, o] of Object.entries(outfitShop)) { const g = gates.find((x) => x.kind === "outfit" && x.id === id); assert.equal(g?.level, o.level, id); assert.equal(g?.name, outfits[id].label); }
for (const it of items) assert.equal(gates.find((g) => g.kind === "helper" && g.id === it.id)?.name, it.name);
for (const [id, d] of Object.entries(drinks)) assert.equal(gates.find((g) => g.kind === "drink" && g.id === id)?.name, d.name);
assert.equal(gates.length, Object.keys(cats).reduce((n, k) => n + Object.keys(cats[k]).length, 0) + Object.keys(outfitShop).length + faces.length + items.length + Object.keys(drinks).length + 2 + Object.keys(desk).length + Object.keys(chairs).length + Object.keys(themes).length - 1);
assert.ok(items.every((it) => gateLevel("helper", it.id) <= 5) && Object.keys(drinks).every((id) => gateLevel("drink", id) <= 7));
assert.ok(gates.every((g) => g.level <= MAX_LEVEL));
// Buying is refused below the level, even with the pills.
const m = new Map(), st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
st.setItem("medquest.rewards.v1", JSON.stringify({ xp: 0, coins: 0, solved: [], pills: 500 }));
assert.equal(unlocked(st, "drink", "monster"), false);
assert.equal(buy(st, "monster"), false);
assert.equal(buy(st, "tea"), true);
st.setItem("medquest.rewards.v1", JSON.stringify({ xp: startXP(7), coins: 0, solved: [], pills: 500 }));
assert.equal(buy(st, "monster"), true);
console.log("levels ok");
