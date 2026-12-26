// What the other devices counted: shown once, and never paid or sent again as this device's own.
import assert from "node:assert/strict";
import { totals, balance } from "../src/economy/wallet.ts";
import { FOREIGN, OTHERS, others } from "../src/others.ts";
import { allAnswers, readAnswers, recordAnswer } from "../src/stats.ts";
import { grant, ownXP, readWallet } from "../src/wallet.ts";
import { snapshot } from "../src/cloud/statsSync.ts";

const m = new Map(), storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } };
storage.setItem(OTHERS, JSON.stringify({ d2: { xp: 100, total: 10, correct: 7 }, d3: { xp: "x", total: -1 } }));
assert.deepEqual(others(storage), { xp: 100, total: 10, correct: 7 }, "damaged rows count nothing");
grant(storage, { xp: 5, coins: 0 }); grant(storage, { xp: 5, coins: 0 });
assert.equal(readWallet(storage).xp, 110);
assert.equal(ownXP(storage), 10, "another device's XP is never written into this one's");
recordAnswer(storage, true);
assert.deepEqual(readAnswers(storage), { total: 1, correct: 1 });
assert.deepEqual(allAnswers(storage), { total: 11, correct: 8 });
assert.equal(snapshot(storage).xp, 110);
storage.setItem(FOREIGN, JSON.stringify(["there"]));
const sessions = [{ id: "here", minutes: 25 }, { id: "there", minutes: 50 }];
assert.equal(totals(storage, sessions).earned, 25, "a session from another device earns no coins here");
assert.equal(balance(storage, sessions), 25);
console.log("account progress ok");
