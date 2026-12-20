import assert from "node:assert/strict";
import { lectures, percent, resume, readMarks, setMark, markKey, examsByTopic, sections } from "../src/studies/progress.ts";

const book = { fileId: "b", fileName: "B.pdf", read: [1, 2, 3, 5, 9], indexes: [{ page: 1, name: "Obstetrics" }], topics: [
  { id: "a", title: "Intro", from: 1, to: 3, index: 1 },
  { id: "b", title: "Heart", from: 4, to: 6, index: 1 },
  { id: "c", title: "Lungs", from: 7, to: 8 },
] };
// Reading every page is not "done": only the student's own mark is.
let l = lectures(book);
assert.deepEqual(l.map(x => [x.status, x.read, x.pages, x.next, x.viewed]), [["started", 3, 3, 1, true], ["started", 1, 3, 4, true], ["new", 0, 2, 7, false]]);
assert.deepEqual(lectures(null), []);
assert.equal(percent(1, 3), 33);
assert.equal(percent(0, 0), 0);
const r = resume(book, 5);
assert.deepEqual([r.lecture?.title, r.number, r.total], ["Heart", 2, 3]);
assert.equal(resume(book, 20).lecture, undefined);

const store = new Map();
const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
assert.deepEqual(readMarks(storage), {});
setMark(storage, markKey("b", "c"), "mastered", true, 100);
assert.deepEqual(readMarks(storage)[markKey("b", "c")], { studied: 100, mastered: 100 });
l = lectures(book, readMarks(storage));
assert.deepEqual([l[2].status, l[2].studied, l[2].mastered, l[2].viewed], ["done", true, true, false]);
setMark(storage, markKey("b", "c"), "studied", false);
assert.equal(readMarks(storage)[markKey("b", "c")], undefined);
store.set("medquest.topicmarks.v1", "{bad");
assert.deepEqual(readMarks(storage), {});

const plans = [
  { id: "p1", exam: "OB final", examDate: "2027-01-10", topics: [{ fileId: "b", ref: "a" }, { fileId: "x", ref: "b" }, { title: "own" }] },
  { id: "p2", exam: "Midterm", examDate: "2026-12-30", topics: [{ fileId: "b", ref: "a" }] },
];
const ex = examsByTopic(plans, "b");
assert.deepEqual(ex.a.map(e => [e.exam, e.color]), [["OB final", 0], ["Midterm", 1]]);
assert.equal(ex.b, undefined);
assert.deepEqual(sections(book, lectures(book)).map(s => [s.name, s.lectures.length]), [["Obstetrics", 2], ["", 1]]);
console.log("studies ok");
const { readLinks, toggleLink, linkedTo, orbitLayout } = await import("../src/studies/progress.ts");
{
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  toggleLink(st, "b|a", "b|c");
  toggleLink(st, "b|c", "b|b");
  assert.deepEqual(linkedTo(readLinks(st), "b|c").sort(), ["b|a", "b|b"]);
  toggleLink(st, "b|a", "b|c"); // same pair, other order: removes it
  assert.deepEqual(linkedTo(readLinks(st), "b|c"), ["b|b"]);
  assert.equal(toggleLink(st, "x", "x").length, 1);
  const many = Array.from({ length: 20 }, (_, i) => ({ id: "t" + i }));
  const o = orbitLayout([{ name: "A", lectures: many.slice(0, 3) }, { name: "B", lectures: many.slice(3) }]);
  assert.equal(Object.keys(o.nodes).length, 20);
  assert.equal(o.rings.length, 2); // A, then B
  assert.ok(Math.abs(Math.hypot(o.nodes.t0.x, o.nodes.t0.y) - 230) < 1e-9);
  assert.deepEqual(o.labels.map(l => l.name), ["A", "B"]);
  const big = orbitLayout([{ name: "", lectures: Array.from({ length: 40 }, (_, i) => ({ id: "x" + i })) }]);
  assert.ok(big.rings.length >= 3 && Object.keys(big.nodes).length === 40); // a full ring spills outward
  console.log("links + layout ok");
}
