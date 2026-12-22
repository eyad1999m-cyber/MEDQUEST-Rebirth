import assert from "node:assert/strict";
import { storeSample, readSamples, milestones, cabinetSamples, moveCabinetSample, updateSample, sampleLabel, formatLabelDate, code39, code39Patterns, markUsed, readUsed } from "../src/focus/samples.ts";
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
assert.equal(JSON.parse(m.get("medquest.rewards.v1")).xp, 500 * 45); // 1 XP a minute, paid once per session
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
assert.equal(cabinetMap.size, 143); // 71 samples, 71 positions, and the wallet with their XP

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

// Phase 4: dynamic sample labels.
const labelMap = new Map();
const labelStore = {
  get length() { return labelMap.size; },
  key: i => [...labelMap.keys()][i],
  getItem: key => labelMap.get(key) ?? null,
  setItem: (key, value) => labelMap.set(key, value),
};
const created = new Date(2026, 11, 7, 14, 32).getTime();
storeSample(labelStore, { id: "FL-ABCDEF0123456789", subject: "Cardiology", topic: "Cardiac Cycle", minutes: 90, completedAt: created });
storeSample(labelStore, { id: "FL-SECOND", subject: "Renal", topic: "Nephron", minutes: 25, completedAt: created + 1 });
let [first] = cabinetSamples(labelStore);
let label = sampleLabel(first);
assert.equal(label.id, "FL-ABCDEF0123456789");
assert.equal(label.shortId, "…456789");
assert.equal(label.name, "Unnamed Sample", "legacy records without a name show the fallback");
assert.equal(label.subject, "Cardiology");
assert.equal(label.topic, "Cardiac Cycle");
assert.equal(label.dateTime, "7 Dec 2026, 14:32");
assert.equal(label.status, "Stored");
assert.equal(sampleLabel(first, true).status, "In transfer");
assert.equal(label.location, "P1 · S1 · Slot 1");
assert.equal(formatLabelDate(Number.NaN), "Not recorded");

// Editing rewrites the record and keeps ID, duration, creation time and location.
assert.equal(updateSample(labelStore, "FL-ABCDEF0123456789", { name: "  EDTA whole blood ", subject: "Physiology", topic: "Pressure-volume loop" }), true);
assert.equal(updateSample(labelStore, "FL-ABCDEF0123456789", { name: "x", subject: " ", topic: "y" }), false);
assert.equal(updateSample(labelStore, "missing", { name: "x", subject: "y", topic: "z" }), false);
first = cabinetSamples(labelStore).find(s => s.id === "FL-ABCDEF0123456789");
label = sampleLabel(first);
assert.deepEqual([label.name, label.subject, label.topic, label.minutes, label.dateTime, label.location],
  ["EDTA whole blood", "Physiology", "Pressure-volume loop", "90 min", "7 Dec 2026, 14:32", "P1 · S1 · Slot 1"]);
assert.equal(readSamples(labelStore).length, 2, "editing never duplicates a record");
assert.equal(sampleLabel(cabinetSamples(labelStore).find(s => s.id === "FL-SECOND")).subject, "Renal", "other labels stay linked to their own records");

// Clearing the name returns to the fallback; storeSample replay cannot revert an edit.
updateSample(labelStore, "FL-ABCDEF0123456789", { name: "", subject: "Physiology", topic: "Pressure-volume loop" });
storeSample(labelStore, { id: "FL-ABCDEF0123456789", subject: "Cardiology", topic: "Cardiac Cycle", minutes: 90, completedAt: created });
assert.equal(JSON.parse(labelMap.get("medquest.focus.sample.v1.FL-ABCDEF0123456789")).name, undefined);
assert.equal(sampleLabel(cabinetSamples(labelStore)[0]).subject, "Physiology");

// Moving updates the location shown on the label; a fresh read (refresh) keeps everything.
assert.equal(moveCabinetSample(labelStore, "FL-ABCDEF0123456789", { page: 2, shelf: 1, slot: 4 }), true);
const reopened = cabinetSamples(labelStore).find(s => s.id === "FL-ABCDEF0123456789");
assert.equal(sampleLabel(reopened).location, "P3 · S2 · Slot 5");
assert.equal(sampleLabel(reopened).name, "Unnamed Sample");
assert.equal(sampleLabel(reopened).dateTime, "7 Dec 2026, 14:32");
// Pages studied: set at the end of a session, kept by later label edits.
assert.equal(updateSample(labelStore, "FL-ABCDEF0123456789", { name: "", subject: "Physiology", topic: "Pressure-volume loop", pages: 7 }), true);
assert.equal(updateSample(labelStore, "FL-ABCDEF0123456789", { name: "Renamed", subject: "Physiology", topic: "Pressure-volume loop" }), true);
assert.equal(readSamples(labelStore).find(s => s.id === "FL-ABCDEF0123456789").pages, 7);
// The session note is kept by label edits too.
assert.equal(updateSample(labelStore, "FL-ABCDEF0123456789", { name: "Renamed", subject: "Physiology", topic: "Pressure-volume loop", note: " First time " }), true);
assert.equal(updateSample(labelStore, "FL-ABCDEF0123456789", { name: "Renamed", subject: "Physiology", topic: "Pressure-volume loop", pages: 9 }), true);
assert.equal(readSamples(labelStore).find(s => s.id === "FL-ABCDEF0123456789").note, "First time");
console.log("Dynamic sample labels: fields, edits, moves and persistence passed");

// Code 39 table structure (ISO/IEC 16388): 0-9, A-J, K-T and U-*.
const barGroups = ["wnnnw", "nwnnw", "wwnnn", "nnwnw", "wnwnn", "nwwnn", "nnnww", "wnnwn", "nwnwn", "nnwwn"];
const groups = [["1234567890", 3], ["ABCDEFGHIJ", 5], ["KLMNOPQRST", 7], ["UVWXYZ-. *", 1]];
for (const [chars, wideSpace] of groups)
  [...chars].forEach((char, i) => {
    const p = code39Patterns[char];
    assert.equal([...p].filter((_, j) => j % 2 === 0).join(""), barGroups[i], `bars of ${char}`);
    assert.equal([...p].filter((_, j) => j % 2 === 1).map((e, j) => e === "w" ? j * 2 + 1 : "").join(""), String(wideSpace), `space of ${char}`);
  });
for (const char of "$/+%") assert.equal([...code39Patterns[char]].filter((e, j) => j % 2 === 0 && e === "w").length, 0);
assert.equal(new Set(Object.values(code39Patterns)).size, 44);
assert(Object.values(code39Patterns).every(p => p.length === 9 && [...p].filter(e => e === "w").length === 3));
const encoded = code39("fl-0a");
assert.equal(encoded.bars.length, 5 * 7, "start, 5 characters and stop each have five bars");
assert.equal(encoded.width, 7 * 15 + 6, "each character is 15 modules plus a 1-module gap");
assert.deepEqual(encoded.bars.slice(0, 5), [[0, 1], [4, 1], [6, 3], [10, 3], [14, 1]], "start character *");
assert.equal(code39("FL*1"), null);
assert.equal(code39("é"), null);
console.log("Code 39 sample ID barcode passed");

// Tubes used for a transfusion leave the cabinet but stay in the study record.
const before = cabinetSamples(store).length;
markUsed(store, ["1", "2"], "Adam Hassan", 99);
markUsed(store, ["2"], "Nour Salem", 100); // a tube is used once; the first record stays
assert.deepEqual(readUsed(store)["2"], { at: 99, patient: "Adam Hassan" });
assert.equal(cabinetSamples(store).length, before - 2);
assert.ok(!cabinetSamples(store).some(s => s.id === "1"));
assert.equal(readSamples(store).length, before);
store.setItem("medquest.focus.used.v1", "{bad"); assert.deepEqual(readUsed(store), {});
console.log("Transfusion tubes passed");
