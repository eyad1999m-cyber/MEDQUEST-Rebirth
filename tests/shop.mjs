import assert from "node:assert/strict";
import { buyHelper, helperPrices } from "../src/shop/helpers.ts";
import { readItems } from "../src/battle/fight.ts";
import { addTestCoins } from "../src/economy/wallet.ts";

const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const s = store();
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
const c = store();
assert.equal(buyCosmetic(c, "frame", "gold"), false); // no coins
addTestCoins(c, 1000);
assert.equal(buyCosmetic(c, "frame", "gold"), true);
assert.deepEqual(readCosmetics(c), { owned: ["frame:gold"], frame: "gold", background: null, pet: null });
assert.equal(buyCosmetic(c, "frame", "gold"), false); // already owned, not charged twice
assert.equal(buyCosmetic(c, "background", "gold"), false); // a frame id is not a background
assert.equal(buyCosmetic(c, "background", "campus"), false); // 300 left, costs 400
assert.equal(wear(c, "background", "campus"), false); // not owned
assert.equal(wear(c, "frame", null), true); assert.equal(readCosmetics(c).frame, null);
c.setItem("medquest.cosmetics.v1", JSON.stringify({ owned: ["frame:gold", "frame:hack"], frame: "hack", background: "galaxy" }));
assert.deepEqual(readCosmetics(c), { owned: ["frame:gold"], frame: null, background: null, pet: null });
console.log("Shop cosmetics passed");

const q = store(); addTestCoins(q, 700);
assert.equal(buyCosmetic(q, "pet", "chick"), true); assert.equal(readCosmetics(q).pet, "chick");
assert.equal(buyCosmetic(q, "pet", "owl"), false); assert.equal(buyCosmetic(q, "pet", "gold"), false);
console.log("Shop pets passed");
