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
const { readLinks, toggleLink, linkedTo } = await import("../src/studies/progress.ts");
{
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  toggleLink(st, "b|a", "b|c");
  toggleLink(st, "b|c", "b|b");
  assert.deepEqual(linkedTo(readLinks(st), "b|c").sort(), ["b|a", "b|b"]);
  toggleLink(st, "b|a", "b|c"); // same pair, other order: removes it
  assert.deepEqual(linkedTo(readLinks(st), "b|c"), ["b|b"]);
  assert.equal(toggleLink(st, "x", "x").length, 1);
  const { galaxyLayout, bodySize } = await import("../src/studies/progress.ts");
  const many = Array.from({ length: 20 }, (_, i) => ({ id: "t" + i }));
  const g = galaxyLayout([{ name: "A", lectures: many.slice(0, 3) }, { name: "B", lectures: many.slice(3) }]);
  assert.equal(Object.keys(g.nodes).length, 20);
  assert.deepEqual(g.systems.map(s => [s.name, s.rings.length]), [["A", 1], ["B", 2]]); // B fills a ring and spills
  const [A, B] = g.systems;
  assert.ok(Math.abs(Math.hypot(g.nodes.t0.x - A.x, g.nodes.t0.y - A.y) - 135) < 1e-9);
  assert.ok(A.x + A.radius <= B.x - B.radius); // side by side, no overlap
  assert.ok(g.width >= 2 * (A.radius + B.radius));
  const five = galaxyLayout(Array.from({ length: 5 }, (_, i) => ({ name: "S" + i, lectures: [{ id: "q" + i }] })));
  assert.equal(new Set(five.systems.map(s => s.y)).size, 2); // 3 + 2 in two rows
  const nine = galaxyLayout([{ name: "N", lectures: many.slice(0, 13) }]); // more than one ring holds
  const dist = Object.values(nine.nodes).map(p => Math.round(Math.hypot(p.x - nine.systems[0].x, p.y - nine.systems[0].y)));
  assert.ok(dist.filter(d => d === 245).length >= 4); // the outer ring gets a fair share
  assert.equal(bodySize(1), 0);
  assert.ok(bodySize(4) < bodySize(30));
  console.log("links + layout ok");
}
{
  const { cleanTitle, wrapTitle } = await import("../src/studies/progress.ts");
  assert.equal(cleanTitle("■ Fertilization, Implantation"), "Fertilization, Implantation");
  assert.equal(cleanTitle("15. NORMAL LABOR"), "15. NORMAL LABOR");
  assert.equal(cleanTitle("■"), "■");
  const w = wrapTitle("■ Anatomy of female Pelvis and Fetal Skull", 16);
  assert.deepEqual(w, ["Anatomy of", "female Pelvis", "and Fetal Skull"]);
  assert.equal(w.join(" "), "Anatomy of female Pelvis and Fetal Skull"); // nothing dropped
  assert.deepEqual(wrapTitle("Hyperemesisgravidarumlongword", 10), ["Hyperemesisgravidarumlongword"]);
  console.log("titles ok");
}
{
  const { rewardFor, claimStudy, studyCoins, studyXP, readPaid } = await import("../src/studies/rewards.ts");
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  assert.deepEqual(rewardFor("studied", 4), { coins: 8, xp: 4 });
  assert.deepEqual(rewardFor("mastered", 4), { coins: 16, xp: 8 });
  assert.deepEqual(claimStudy(st, "b|a", "studied", 4), { coins: 8, xp: 4 });
  assert.equal(claimStudy(st, "b|a", "studied", 4), null); // toggling the mark again pays nothing
  assert.deepEqual(claimStudy(st, "b|a", "mastered", 4), { coins: 16, xp: 8 }); // studied already paid
  assert.deepEqual(claimStudy(st, "b|c", "mastered", 2), { coins: 12, xp: 6 }); // skipped studied: both paid
  assert.equal(claimStudy(st, "b|c", "mastered", 2), null);
  assert.equal(claimStudy(st, "b|z", "studied", 0), null);
  assert.equal(studyCoins(st), 8 + 16 + 12);
  assert.equal(studyXP(st), 4 + 8 + 6);
  assert.deepEqual(JSON.parse(m.get("medquest.studytotals.v1")), { coins: 36, xp: 18 });
  m.set("medquest.studyrewards.v1", "{bad");
  assert.deepEqual(readPaid(st), {});
  assert.equal(studyCoins(st), 0);
  console.log("rewards ok");
}

// review state from flashcards
{
  const { reviewOf } = await import("../src/studies/review.ts");
  const t = { title: "■ Anemia", from: 5, to: 9 }, now = 1000;
  const r = (cards) => reviewOf(cards, "b.pdf", t, now);
  if (r([]).state !== "none") throw new Error("FAIL review none");
  if (r([{ subject: "Med", lecture: "anemia", due: 0 }]).state !== "due") throw new Error("FAIL review by name");
  if (r([{ subject: "Med", file: "b.pdf", page: 7, due: 5000, reps: 2 }]).state !== "done") throw new Error("FAIL review by page");
  if (r([{ subject: "Med", file: "b.pdf", page: 12, due: 0 }]).state !== "none") throw new Error("FAIL review outside");
  console.log("review ok");
}

// The student's own rating sits beside the marks and neither wipes the other.
{
  const { setRate } = await import("../src/studies/progress.ts"), m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  setRate(s, "b|a", "hard", 5);
  assert.deepEqual(readMarks(s)["b|a"], { studied: undefined, mastered: undefined, rate: "hard", rated: 5 });
  setMark(s, "b|a", "studied", true, 7);
  setMark(s, "b|a", "studied", false);
  assert.equal(readMarks(s)["b|a"].rate, "hard");
  setRate(s, "b|a");
  assert.equal(readMarks(s)["b|a"], undefined);
}
