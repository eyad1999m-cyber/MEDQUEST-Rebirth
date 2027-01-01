import assert from "node:assert/strict";
import { addTestCoins, balance, bonus, earned, spend, spent } from "../src/economy/wallet.ts";

const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const s = store(), sessions = [{ minutes: 50 }, { minutes: 25.7 }, { minutes: -3 }];
// 1 coin per whole focused minute; damaged durations earn nothing.
assert.equal(earned(sessions), 75);
assert.equal(balance(s, sessions), 75);
// Too little: nothing changes.
assert.equal(spend(s, sessions, 100), false); assert.equal(spent(s), 0);
assert.equal(spend(s, sessions, 60), true); assert.equal(balance(s, sessions), 15);
// Bad prices and a damaged record are refused or ignored.
assert.equal(spend(s, sessions, -5), false); assert.equal(spend(s, sessions, 1.5), false);
s.setItem("medquest.wallet.v1", "{oops"); assert.equal(spent(s), 0);
// Dev test coins add to the balance and survive spending.
const d = store(); addTestCoins(d, 5000); addTestCoins(d, -1); addTestCoins(d, 2.5);
assert.equal(bonus(d), 5000); assert.equal(balance(d, sessions), 5075);
assert.equal(spend(d, sessions, 1000), true); assert.equal(bonus(d), 5000); assert.equal(balance(d, sessions), 4075);
// Coins for studied topics (My Studies) join the balance.
const t = store(); t.setItem("medquest.studytotals.v1", JSON.stringify({ coins: 10, xp: 5 }));
assert.equal(balance(t, sessions), 75 + 10);
console.log("Economy wallet passed");
