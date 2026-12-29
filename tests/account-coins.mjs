// One balance on every device: run with node tests/account-coins.mjs
import assert from "node:assert/strict";
import { balance, spend } from "../src/economy/wallet.ts";
import { finishCoins, linkedUser, prepareCoins } from "../src/economy/accountCoins.ts";

const device = () => { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const study = minutes => [{ minutes }];
// The same rules as coins_sync() in migration 0027.
const rows = new Map();
const server = (user, s) => {
  const id = `${user}/${s.device}`, old = rows.get(id) ?? { earned: 0, spent: 0 };
  assert.ok(s.earned >= 0 && s.spent >= 0);
  rows.set(id, { earned: Math.max(old.earned, s.earned), spent: Math.max(old.spent, s.spent) });
  return [...rows].filter(([k]) => k.startsWith(user + "/")).reduce((n, [, r]) => n + r.earned - r.spent, 0);
};
const sync = (d, work, user = "ali", lost = false) => { const s = prepareCoins(d, work, user), b = server(user, s); if (!lost) finishCoins(d, user, s, b); };

const pc = device(), phone = device();
sync(pc, study(500), "ali", true); sync(pc, study(500)); sync(pc, study(500)); // a lost answer and repeats count once
assert.equal(balance(pc, study(500)), 500);
sync(phone, []); assert.equal(balance(phone, []), 500); // a new device sees the coins
assert.ok(spend(phone, [], 300)); sync(phone, []); // and can spend them
assert.equal(balance(phone, []), 200);
sync(pc, study(500)); assert.equal(balance(pc, study(500)), 200);
assert.equal(spend(pc, study(500), 201), false);
assert.equal(balance(pc, study(560)), 260); // offline work counts at once
sync(pc, study(560)); sync(phone, []); assert.equal(balance(phone, []), 260);

// Records deleted on one device: the coins stay, and new work still counts.
const kept = balance(pc, study(560)), s = prepareCoins(pc, study(10), "ali");
assert.equal(balance(pc, study(10)), kept);
finishCoins(pc, "ali", s, server("ali", s)); assert.equal(balance(pc, study(10)), kept);
sync(pc, study(25)); assert.equal(balance(pc, study(25)), kept + 15);

// Another student on the same device starts with their own coins, and the first one gets theirs back.
sync(pc, study(25), "sara"); assert.equal(linkedUser(pc), "sara"); assert.equal(balance(pc, study(25)), 0);
sync(pc, study(65), "sara"); assert.equal(balance(pc, study(65)), 40);
sync(pc, study(65), "ali"); assert.equal(balance(pc, study(65)), kept + 15);
sync(pc, study(65), "sara"); assert.equal(balance(pc, study(65)), 40);

pc.m.set("medquest.coins.account.v1", "{bad"); sync(pc, study(65), "sara"); // a damaged link adds nothing twice
assert.equal(balance(pc, study(65)), 40);
console.log("Account coins passed");
