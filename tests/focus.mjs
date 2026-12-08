import assert from "node:assert/strict";
import { storeSample, readSamples, milestones } from "../src/focus/samples.ts";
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
