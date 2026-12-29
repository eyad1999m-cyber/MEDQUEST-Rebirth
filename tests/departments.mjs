import assert from "node:assert/strict";
import { departments, nextLevel, readLevels, STARTING, writeLevels, MAX_LEVEL } from "../src/hospital/departments.ts";

const m = new Map(), store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
// The hospital starts with Reception and one Patient Room; the rest is locked.
let lv = readLevels(store);
assert.deepEqual(lv, STARTING);
assert.equal(departments.length, 9);
// Opening the Pharmacy needs Reception 1 (there from the start) and costs its base.
assert.deepEqual(nextLevel(lv, "pharmacy"), { level: 1, cost: 300, missing: [] });
// Patient Room level 2 needs the Pharmacy first; level n costs base × n.
assert.deepEqual(nextLevel(lv, "room"), { level: 2, cost: 600, missing: [["pharmacy", 1]] });
assert.deepEqual(nextLevel(lv, "ot").missing, [["er", 1], ["lab", 2]]);
assert.deepEqual(nextLevel(lv, "garage"), { level: 1, cost: 1000, missing: [["er", 1]] });
lv = { ...lv, pharmacy: 1 };
assert.deepEqual(nextLevel(lv, "room").missing, []);
// No level past the top.
assert.equal(nextLevel({ ...lv, reception: MAX_LEVEL }, "reception"), null);
// Saved levels round-trip; bad values fall back to the start.
writeLevels(store, { ...lv, lab: 2 });
assert.equal(readLevels(store).lab, 2); assert.equal(readLevels(store).pharmacy, 1);
store.setItem("medquest.hospital.departments.v1", JSON.stringify({ reception: 0, lab: 9, er: "x" }));
assert.deepEqual(readLevels(store), STARTING);
store.setItem("medquest.hospital.departments.v1", "{bad"); assert.deepEqual(readLevels(store), STARTING);
console.log("Hospital departments passed");
