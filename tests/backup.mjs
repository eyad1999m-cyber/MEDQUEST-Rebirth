import assert from "node:assert/strict";
import { test } from "node:test";
import { merge, pack, pointAt, readKeys, unpack, writeKeys } from "../src/backup/file.ts";

import { dailyDue, readDaily } from "../src/backup/daily.ts";

const store = (data = {}, room = Infinity) => ({ data, get length() { return Object.keys(data).length; }, key: (i) => Object.keys(data)[i] ?? null, getItem: (k) => data[k] ?? null,
  setItem: (k, v) => { if (v.length > room) throw new Error("full"); data[k] = v; } });
const contents = (more = {}) => ({ made: 1, keys: {}, notes: [], images: [], clips: [], books: [], ...more });

test("only study data goes in: no coins, XP, items or sign-in", () => {
  const s = store({ "medquest.flashcards.v1": "[]", "medquest.book.v1.f": "{}", "medquest.wallet.v1": "9", "medquest.rewards.v1": "{}", "medquest.studyrewards.v1": "{}", "medquest.studytotals.v1": "{}", "medquest.focus.sample.v1.a": "{}", "sb-x-auth-token": "{}", "medquest.planner.v1": "{bad" });
  assert.deepEqual(Object.keys(readKeys(s)).sort(), ["medquest.book.v1.f", "medquest.flashcards.v1"]);
  writeKeys(s, { "medquest.wallet.v1": 1000, "sb-x-auth-token": "stolen" }); // nor back out of a file someone edited
  assert.equal(s.data["medquest.wallet.v1"], "9"); assert.equal(s.data["sb-x-auth-token"], "{}");
});
test("restoring adds what is missing and never replaces", () => {
  assert.deepEqual(merge([{ id: "a", front: "new" }], [{ id: "a", front: "old" }, { id: "b" }]), [{ id: "a", front: "new" }, { id: "b" }]);
  assert.deepEqual(merge([["x", "y"]], [["x", "y"], ["x", "z"]]), [["x", "y"], ["x", "z"]]);
  assert.deepEqual(merge({ k: { rate: "got" } }, { k: { rate: "hard" }, m: { rate: "half" } }), { k: { rate: "got" }, m: { rate: "half" } });
  assert.deepEqual(merge({ topics: [], read: [2] }, { topics: [{ id: "t" }], read: [1, 2] }), { topics: [{ id: "t" }], read: [1, 2] });
  assert.deepEqual(merge(null, [1]), [1]);
  const s = store({}), saved = { "medquest.flashcards.v1": [{ id: "a" }] };
  assert.equal(writeKeys(s, saved), 0); writeKeys(s, saved);
  assert.equal(s.data["medquest.flashcards.v1"], '[{"id":"a"}]'); // twice changes nothing
  assert.equal(writeKeys(store({}, 5), saved), 1); // no room is counted, not thrown
});
test("the file gives the same bytes back, and refuses a wrong or cut file", async () => {
  const c = contents({ keys: { "medquest.planner.v1": [] }, books: [{ id: "كتاب.pdf:3:1", name: "كتاب.pdf", size: 3, added: 1, bytes: { at: 2, size: 3 } }], images: [{ id: "i", image: { at: 0, size: 2, type: "image/png" } }] });
  const file = pack(c, [new Blob([new Uint8Array([7, 8])]), new Blob([new Uint8Array([1, 2, 3])])]), back = await unpack(file);
  assert.deepEqual(back.contents, c);
  assert.deepEqual([...new Uint8Array(await back.bytes(back.contents.books[0].bytes).arrayBuffer())], [1, 2, 3]);
  await assert.rejects(unpack(new Blob(["%PDF-1.7 hello"])), /not a MEDQUEST/);
  await assert.rejects(unpack(file.slice(0, file.size - 1)), /damaged/);
  await assert.rejects(unpack(file.slice(0, 40)), /damaged/);
});
test("a book already here under another id gets the saved highlights and marks", () => {
  const old = 'A "b".pdf:9:1', now = 'A "b".pdf:9:2';
  const c = contents({ keys: { ["medquest.book.v1." + old]: { fileId: old }, "medquest.topicmarks.v1": { [old + "|t"]: { rate: "hard" } } }, notes: [{ id: "n", fileId: old }], books: [{ id: old, name: 'A "b".pdf', size: 9, added: 1 }] });
  const p = pointAt(c, [{ id: now, name: 'A "b".pdf', size: 9 }]);
  assert.deepEqual([Object.keys(p.keys)[0], Object.keys(p.keys["medquest.topicmarks.v1"])[0], p.notes[0].fileId, p.books[0].id], ["medquest.book.v1." + now, now + "|t", now, now]);
  assert.deepEqual(pointAt(c, [{ id: old, name: 'A "b".pdf', size: 9 }, { id: now, name: 'A "b".pdf', size: 9 }]), c); // the same book is here: leave it
});

test("the daily backup is due once after its time, also when the site was closed then", () => {
  const at = (d, h, m = 0) => new Date(2026, 11, d, h, m), due = (last, now, time = "23:00") => dailyDue({ at: time, last: +last }, now);
  assert.equal(due(at(26, 20), at(26, 22, 59)), false); // not yet
  assert.equal(due(at(26, 20), at(26, 23)), true);
  assert.equal(due(at(26, 23, 1), at(26, 23, 30)), false); // saved already
  assert.equal(due(at(26, 20), at(27, 9)), true); // closed at 23:00: the next morning
  assert.equal(due(at(27, 9), at(27, 22)), false);
  assert.equal(due(at(27, 9), at(27, 23)), true); // and again that night
  assert.equal(due(at(26, 23), at(27, 0, 30), "00:30"), true); // after midnight
  assert.equal(dailyDue(null), false);
  assert.equal(readDaily({ getItem: () => '{"at":"25:00","last":1}' }), null);
});
