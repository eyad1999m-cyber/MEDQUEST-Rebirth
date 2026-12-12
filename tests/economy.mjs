import assert from "node:assert/strict";
import { balance, earned, spend, spent } from "../src/economy/wallet.ts";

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
console.log("Economy wallet passed");
