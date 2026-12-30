import assert from "node:assert/strict";
import { bookKey, incoming, keyOf, outgoing, print } from "../src/cloud/syncCore.ts";
import { markGone, readGone } from "../src/cloud/syncGone.ts";

assert.equal(bookKey("OBG.pdf:1200:1790000000000"), "OBG.pdf:1200");
assert.equal(bookKey("OBG.pdf:1200"), "OBG.pdf:1200");
assert.equal(print({ a: 1, b: [2, { c: 3, d: undefined }] }), print({ b: [2, { c: 3 }], a: 1 }), "key order does not matter");

// Two devices and an account.
const account = new Map();
const device = () => ({ local: new Map(), base: {}, gone: new Set() });
function sync(d) {
  for (const r of incoming([...account.values()], d.local, d.base, d.gone)) { const k = keyOf(r.kind, r.id); if (r.deleted) d.local.delete(k); else d.local.set(k, r.data); }
  const out = outgoing(d.local, d.base, d.gone);
  for (const r of out) { const k = keyOf(r.kind, r.id); account.set(k, r); if (r.deleted) delete d.base[k]; else d.base[k] = print(r.data); }
  d.gone.clear();
  return out.length;
}
const a = device(), b = device(), k = keyOf("card", "1");
a.local.set(k, { id: "1", front: "q" }); b.local.set(keyOf("card", "2"), { id: "2", front: "z" });
sync(a); sync(b); sync(a);
assert.equal(a.local.size, 2); assert.equal(b.local.size, 2, "a first sync joins both");
assert.equal(sync(a) + sync(b), 0, "nothing changed, nothing sent");
a.local.set(k, { id: "1", front: "q2" }); sync(a); sync(b);
assert.equal(b.local.get(k).front, "q2");
b.local.clear(); // the browser lost its storage: nothing is deleted on the account, and it all comes back
sync(b); assert.equal(account.get(k).deleted, false); assert.equal(b.local.size, 2);
a.local.delete(k); a.gone.add(k); sync(a); sync(b);
assert.equal(account.get(k).deleted, true); assert.equal(b.local.has(k), false, "a real delete travels");
const k2 = keyOf("card", "2");
a.local.set(k2, { id: "2", front: "from a" }); sync(a);
b.local.set(k2, { id: "2", front: "from b, not sent yet" }); sync(b); sync(a);
assert.equal(a.local.get(k2).front, "from b, not sent yet", "an unsent change wins");

const store = new Map(), s = { getItem: x => store.get(x) ?? null, setItem: (x, v) => store.set(x, v) };
markGone(s, "note", ["n1", "n1"]); assert.deepEqual(readGone(s), ["note\nn1"]);

{ // a setting never shared from this device gives way to the account's; anything else keeps the device's change
  const { default: assert } = await import("node:assert/strict");
  const rows = [{ kind: "setting", id: "look", data: { value: "account" }, deleted: false }, { kind: "card", id: "c", data: { front: "account" }, deleted: false }];
  const local = new Map([[keyOf("setting", "look"), { value: "here" }], [keyOf("card", "c"), { front: "here" }]]);
  assert.deepEqual(incoming(rows, local, {}, new Set()).map(r => r.kind), ["setting"]);
  assert.equal(incoming(rows, local, { [keyOf("setting", "look")]: "older" }, new Set()).length, 0);
}

{ // plans changed on two devices: ticks from both stay, and the account's own old copy coming back never undoes an untick
  const { joinPlan } = await import("../src/cloud/marks.ts");
  const k = keyOf("plan", "p"), plan = (a, b, exam = "End") => ({ id: "p", exam, tasks: [{ id: "1", done: a }, { id: "2", done: b }] });
  const join = (r, here) => joinPlan(here, r.data), row = data => [{ kind: "plan", id: "p", data, deleted: false }];
  const base = { [k]: print(plan(false, false)) }, local = new Map([[k, plan(false, true, "Mine")]]);
  const [got] = incoming(row(plan(true, false)), local, base, new Set(), join);
  assert.deepEqual(got.data, plan(true, true, "Mine"));
  assert.equal(outgoing(new Map([[k, got.data]]), base, new Set()).length, 1, "the joined plan goes back to the account");
  const sent = { [k]: print(plan(true, true)) };
  assert.equal(incoming(row(plan(true, true)), new Map([[k, plan(true, false)]]), sent, new Set(), join).length, 0);
}
