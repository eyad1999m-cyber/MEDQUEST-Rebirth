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
