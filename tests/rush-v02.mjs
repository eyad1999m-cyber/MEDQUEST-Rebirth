import assert from "node:assert/strict";
import { Session, trackRules } from "../src/rush/session.ts";
import { loadBooks, provider, question, subjects } from "../src/rush/questions.ts";
// No built-in questions: an empty bank gives an empty deck; an uploaded question book fills the games.
let bank = null;
globalThis.localStorage = { getItem: () => bank };
loadBooks();
assert.deepEqual([subjects, provider.deck(["Heart Sounds"], 5), question("Heart Sounds:sample-0")], [{}, [], null]);
const chapter = (title) => ({ title, questions: [0, 1, 2, 3].map((n) => ({ no: n + 1, stem: `${title} ${n}?`, choices: ["a", "b", "c", "d"], answer: 1, explanation: "" })) });
bank = JSON.stringify({ book: { subject: "Cardiology", chapters: [chapter("Cardiac Cycle"), chapter("Heart Valves")] } });
loadBooks();
assert.equal(question("Heart Valves:sample-2").stem, "Heart Valves 2?");
const make = () => new Session(provider.deck(["Heart Valves"], 2), () => {});
for (let i = 0; i < 1000; i++) {
  const g = make();
  assert.equal(g.normals.length, 2);
  for (const r of g.normals)
    assert(
      [1, 2].includes(new Set(r.lanes).size) &&
        r.at < trackRules.gateStop - 0.12,
    );
  assert(
    // at top boosted speed there is still 1.5 s between obstacle rows
    (g.normals[1].at - g.normals[0].at) / (trackRules.maxSpeed * 1.25) > 1.5,
  );
}
for (const shield of [false, true]) {
  const g = make();
  g.set("running");
  g.shield = shield;
  const row = g.normals[0];
  g.x = g.lane = row.lanes[0];
  g.items.forEach((i) => (i.used = true));
  g.z = row.at - 0.00001;
  g.tick(0.02);
  assert.equal(g.lives, shield ? 3 : 2);
  assert.equal(g.shield, false);
  assert.equal(g.pose, "Rear Hit");
  g.tick(0.02);
  assert.equal(g.lives, shield ? 3 : 2);
  assert.equal(g.phase, "running");
}
for (const lane of [-1, 0, 1])
  for (const correct of [false, true]) {
    const g = make();
    g.set("running");
    g.lane = g.x = lane;
    g.z = 0.85999;
    g.items.forEach((i) => (i.used = true));
    g.normals.forEach((r) => (r.passed = true));
    g.tick(0.03);
    assert.equal(g.phase, "question");
    g.move(1);
    assert.equal(g.lane, lane);
    const time = g.clock;
    g.tick(3600);
    assert.equal(g.clock, time);
    const a = g.deck[0].correct;
    g.answer(correct ? a : (a + 1) % 4);
    g.answer(a);
    assert.equal(g.index, 1);
    if (correct) assert.equal(g.pose, lane === 0 ? "Rear Slide" : "Rear Jump");
    while (g.phase === "action") g.tick(0.016);
    assert.equal(g.phase, "feedback");
    assert.equal(g.lives, correct ? 3 : 2);
  }
const g = make();
g.set("running");
g.items.forEach((i, k) =>
  Object.assign(i, { kind: "coin", at: k === 0 ? 0 : 2, x: 0 }),
);
g.tick(0.01);
g.tick(0.01);
assert.equal(g.picked, 1);
assert.equal(g.coins, 0, "picked coins are never paid");
let shields = 0;
for (let n = 0; n < 12; n++) {
  g.answers = Array(n).fill(1);
  g.spawn();
  shields += g.items.filter((i) => i.kind === "shield").length;
}
assert.equal(shields, 2, "one shield in 6 questions");
g.lives = 2;
g.shield = false;
g.hit();
assert.deepEqual([g.hits, g.lostHeart, g.lives], [1, 2, 1]);
g.lives = 2;
g.collect("heart");
g.collect("heart");
assert.equal(g.lives, 3);
console.log(
  "1000 safe layouts, hit, shield, six gate branches and single pickup passed",
);
const pace = make();
pace.set("running");
pace.items = [];
pace.normals = [];
for (const [position, min, max] of [[0.2, 0.99, 1.01], [0.8, 0.37, 0.4], [0.859, 0.1, 0.11]]) {
  pace.z = position;
  const before = pace.anim;
  pace.tick(0.01);
  const strideScale = (pace.anim - before) / 0.01;
  assert(strideScale >= min && strideScale <= max);
  assert(Math.abs(pace.z - position - 0.01 * trackRules.baseSpeed * strideScale) < 1e-9);
}
while (pace.phase === "running") pace.tick(1 / 60);
const stopped = pace.z;
pace.tick(120);
assert.equal(pace.phase, "question");
assert.equal(pace.z, stopped);
// Pick-by-lane: three choices including the correct one, and the lane run through is the answer.
{
  const g = make();
  g.laneMode = true;
  const q = g.deck[0];
  assert.equal(new Set(g.laneChoices).size, 3);
  assert(g.laneChoices.includes(q.correct));
  g.set("running");
  g.normals = [];
  g.items = [];
  g.lane = g.laneChoices.indexOf(q.correct) - 1;
  g.x = g.lane;
  while (g.phase === "running") g.tick(1 / 60);
  assert.equal(g.answers[0], q.correct);
  assert.equal(g.phase, "action");
  console.log("pick-by-lane answers by lane");
}

// Setup order: book keeps lectures and questions as printed, whatever order they were ticked; random keeps every question once.
const ids = (d) => d.map((q) => `${q.citations[0].lectureId}:${q.citations[0].passageId}`);
const book = ids(provider.deck(["Heart Valves", "Cardiac Cycle"], 8, "book"));
assert.deepEqual(book, [..."0123"].map((n) => `Cardiac Cycle:sample-${n}`).concat([..."0123"].map((n) => `Heart Valves:sample-${n}`)));
assert.deepEqual(ids(provider.deck(["Heart Valves", "Cardiac Cycle"], 8, "random")).sort(), [...book].sort());
// Lane mode gives at least 10 s from the question appearing to the gate, and steering stays quick while slowed.
{
  const g = make();
  g.laneMode = true;
  g.set("running");
  g.items = [];
  g.normals = [];
  let time = 0, shown = 0;
  while (g.phase === "running") {
    g.tick(1 / 60);
    time += 1 / 60;
    if (!shown && g.z >= trackRules.laneQuestionAt) shown = time;
    if (g.z > 0.8 && g.lane === 0) {
      g.move(1);
      for (let i = 0; i < 15; i++) g.tick(1 / 60);
      assert.equal(g.x, 1);
    }
  }
  assert(time - shown > 10);
}
