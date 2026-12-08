import assert from "node:assert/strict";
import { storeSample, readSamples, milestones, cabinetSamples, moveCabinetSample } from "../src/focus/samples.ts";
const m = new Map();
const store = {
  get length() {
    return m.size;
  },
  key: (i) => [...m.keys()][i],
  getItem: (k) => m.get(k) ?? null,
  setItem: (k, v) => m.set(k, v),
};
for (let i = 1; i <= 500; i++) {
  const sample = {
    id: String(i),
    subject: "Cardiology",
    topic: "Valves",
    minutes: 45,
    completedAt: i,
  };
  storeSample(store, sample);
  storeSample(store, { ...sample, minutes: 2 });
  if (milestones.includes(i)) {
    const records = readSamples(store);
    assert.equal(records.length, i);
    assert.equal(records[0].minutes, 45);
  }
}
console.log("Sample persistence, replay and milestones passed");

const cabinetMap = new Map();
const cabinetStore = {
  get length() { return cabinetMap.size; },
  key: i => [...cabinetMap.keys()][i],
  getItem: key => cabinetMap.get(key) ?? null,
  setItem: (key, value) => cabinetMap.set(key, value),
};
for (let i = 0; i < 71; i++) {
  storeSample(cabinetStore, {
    id: `cabinet-${i}`,
    subject: "Cardiology",
    topic: `Shelf ${i % 3 + 1}`,
    minutes: 1,
    completedAt: i + 1,
  });
}
const stored = cabinetSamples(cabinetStore);
assert.equal(stored.length, 71);
assert.equal(new Set(stored.map(sample => `${sample.page}:${sample.shelf}:${sample.slot}`)).size, 71);
for (let page = 0; page < 4; page++) {
  for (let shelf = 0; shelf < 3; shelf++) {
    assert.equal(stored.filter(sample => sample.page === page && sample.shelf === shelf).length, page === 3 && shelf === 2 ? 5 : 6);
  }
}
assert.equal(moveCabinetSample(cabinetStore, "cabinet-0", { page: 3, shelf: 2, slot: 4 }), false);
assert.equal(moveCabinetSample(cabinetStore, "cabinet-0", { page: 3, shelf: 2, slot: 5 }), true);
assert.equal(cabinetSamples(cabinetStore).find(sample => sample.id === "cabinet-0")?.page, 3);
assert.equal(cabinetMap.size, 142);

const legacyMap = new Map();
const legacyStore = {
  get length() { return legacyMap.size; },
  key: i => [...legacyMap.keys()][i],
  getItem: key => legacyMap.get(key) ?? null,
  setItem: (key, value) => legacyMap.set(key, value),
};
legacyMap.set("medquest.focus.sample.v1.legacy", JSON.stringify({
  id: "legacy", subject: "Cardiology", topic: "Legacy placement", minutes: 25, completedAt: 1,
}));
legacyMap.set("medquest.focus.position.v1.legacy", "7");
const migrated = cabinetSamples(legacyStore);
assert.deepEqual(
  { page: migrated[0].page, shelf: migrated[0].shelf, slot: migrated[0].slot },
  { page: 1, shelf: 0, slot: 1 },
);
assert.equal(legacyMap.get("medquest.focus.position.v1.legacy"), "v2:1:0:1");

const overflowMap = new Map();
const overflowStore = {
  get length() { return overflowMap.size; },
  key: i => [...overflowMap.keys()][i],
  getItem: key => overflowMap.get(key) ?? null,
  setItem: (key, value) => overflowMap.set(key, value),
};
for (let i = 0; i < 73; i++) {
  storeSample(overflowStore, {
    id: `overflow-${i}`,
    subject: "Cardiology",
    topic: "Persist beyond page four",
    minutes: 1,
    completedAt: i + 1,
  });
}
const overflowSamples = cabinetSamples(overflowStore);
assert.equal(overflowSamples.length, 73);
assert.equal(new Set(overflowSamples.map(sample => `${sample.page}:${sample.shelf}:${sample.slot}`)).size, 73);
assert(overflowSamples.some(sample => sample.page === 4));
assert.equal(moveCabinetSample(overflowStore, "overflow-0", { page: 4, shelf: 0, slot: 1 }), true);
console.log("Three-shelf placement, four-page persistence, moves and legacy migration passed");
