import assert from "node:assert/strict";
import { buyHelper, helperPrices } from "../src/shop/helpers.ts";
import { readItems } from "../src/battle/fight.ts";
import { addTestCoins } from "../src/economy/wallet.ts";

const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const s = store(); s.setItem("medquest.rewards.v1", JSON.stringify({ xp: 1e6, coins: 0, solved: [] }));
// No coins: nothing bought.
assert.equal(buyHelper(s, "hint"), false); assert.equal(readItems(s).hint, 0);
addTestCoins(s, helperPrices.hint + helperPrices.shield);
assert.equal(buyHelper(s, "hint"), true); assert.equal(readItems(s).hint, 1);
assert.equal(buyHelper(s, "shield"), true); assert.equal(readItems(s).shield, 1);
// Balance spent: the next one is refused and the bag keeps what it has.
assert.equal(buyHelper(s, "heart"), false); assert.deepEqual(readItems(s), { hint: 1, fifty: 0, shield: 1, heart: 0 });
assert.equal(buyHelper(s, "toString"), false);
console.log("Shop helpers passed");

import { buyCosmetic, readCosmetics, wear } from "../src/shop/cosmetics.ts";
const c = store(); c.setItem("medquest.rewards.v1", JSON.stringify({ xp: 1e6, coins: 0, solved: [] }));
assert.equal(buyCosmetic(c, "frame", "gold"), false); // no coins
addTestCoins(c, 1000);
assert.equal(buyCosmetic(c, "frame", "gold"), true);
assert.deepEqual(readCosmetics(c), { owned: ["frame:gold"], frame: "gold", background: null, pet: null, title: null, color: null, font: null, weapon: null });
assert.equal(buyCosmetic(c, "frame", "gold"), false); // already owned, not charged twice
assert.equal(buyCosmetic(c, "background", "gold"), false); // a frame id is not a background
assert.equal(buyCosmetic(c, "background", "campus"), false); // 300 left, costs 400
assert.equal(wear(c, "background", "campus"), false); // not owned
assert.equal(wear(c, "frame", null), true); assert.equal(readCosmetics(c).frame, null);
c.setItem("medquest.cosmetics.v1", JSON.stringify({ owned: ["frame:gold", "frame:hack"], frame: "hack", background: "galaxy" }));
assert.deepEqual(readCosmetics(c), { owned: ["frame:gold"], frame: null, background: null, pet: null, title: null, color: null, font: null, weapon: null });
console.log("Shop cosmetics passed");

const q = store(); q.setItem("medquest.rewards.v1", JSON.stringify({ xp: 1e6, coins: 0, solved: [] })); addTestCoins(q, 700);
assert.equal(buyCosmetic(q, "pet", "chick"), true); assert.equal(readCosmetics(q).pet, "chick");
assert.equal(buyCosmetic(q, "pet", "owl"), false); assert.equal(buyCosmetic(q, "pet", "gold"), false);
// Weapons: the level opens them, coins buy them, the free pen is weapon null.
const wp = store(); wp.setItem("medquest.rewards.v1", JSON.stringify({ xp: 0, coins: 0, solved: [] })); addTestCoins(wp, 600);
assert.equal(buyCosmetic(wp, "weapon", "hammer"), false); // level 1, needs 5
wp.setItem("medquest.rewards.v1", JSON.stringify({ xp: 1e6, coins: 0, solved: [] }));
assert.equal(buyCosmetic(wp, "weapon", "scalpel"), false); assert.equal(buyCosmetic(wp, "weapon", "hammer"), true);
assert.equal(readCosmetics(wp).weapon, "hammer"); assert.equal(wear(wp, "weapon", null), true); assert.equal(readCosmetics(wp).weapon, null);
console.log("Shop pets and weapons passed");

import { buyOutfit, nameStyle, outfitShop } from "../src/shop/cosmetics.ts";
import { startXP } from "../src/levels.ts";
import { outfitUnlocked } from "../src/avatar/colors.ts";
const o = store(); addTestCoins(o, 20000);
assert.equal(buyOutfit(o, "resident"), false); // level 1, needs 15
o.setItem("medquest.rewards.v1", JSON.stringify({ xp: startXP(15), coins: 0, solved: [] })); // level 15
assert.equal(buyOutfit(o, "navy"), false); // needs 25
assert.equal(outfitUnlocked(o, "resident"), false);
assert.equal(buyOutfit(o, "resident"), true); assert.equal(outfitUnlocked(o, "resident"), true);
assert.equal(buyOutfit(o, "resident"), false); // not charged twice
assert.equal(buyOutfit(o, "student"), false); // free outfit is not for sale
assert.equal(outfitShop.legendary.level, 80);
// Names: a bought title/color/font is worn, and nameStyle only styles what is worn.
const n = store(); n.setItem("medquest.rewards.v1", JSON.stringify({ xp: 1e6, coins: 0, solved: [] })); addTestCoins(n, 2000);
assert.equal(buyCosmetic(n, "title", "owl"), true); assert.equal(buyCosmetic(n, "color", "gold"), true); assert.equal(buyCosmetic(n, "font", "serif"), true);
const worn = readCosmetics(n); assert.equal(worn.title, "owl");
assert.match(nameStyle(worn).fontFamily, /Lora/); assert.deepEqual(nameStyle({ ...worn, color: null, font: null }), {});
console.log("Shop skins and names passed");

// A look from the account (not this device's storage) still sees outfits bought on this device.
import { loadLook } from "../src/avatar/colors.ts";
const acct = { getItem: () => JSON.stringify({ outfit: "resident" }) };
assert.equal(loadLook(acct, o).outfit, "resident"); // o bought resident above
assert.equal(loadLook(acct, store()).outfit, "student");
console.log("Shop account look passed");
