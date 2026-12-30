import assert from "node:assert/strict";
import { lessonPage } from "../src/bookTopics.ts";

assert.equal(lessonPage([[87, 87], [133, 135]], {}), 87);
assert.equal(lessonPage([[87, 87], [133, 135]], { 87: 1, 134: 5, 200: 9 }), 134);
assert.equal(lessonPage([], {}), undefined);
import { parseCards } from "../src/practice/cardImport.ts";
assert.deepEqual(parseCards('[{"front":"a","back":"b","page":"105"}]'), [{ front: "a", back: "b", page: 105 }]);
import { headingAt } from "../src/planner/lectureMarks.ts";
const page = [{ text: "MANAGEMENT:", y: 0.1 }, { text: "SHOULDER DYSTOCIA", y: 0.5 }, { text: "Shoulder dystocia occurs when", y: 0.55 }];
assert.equal(headingAt(page, "L33.Preterm & posterm labor, Macrosomia, Shoulder distocia"), 0.5);
assert.equal(headingAt(page, "L32. RH incompatibility, Anemia"), undefined);
assert.equal(headingAt([{ text: "SOURCES OF AMNIOTIC FLUID", y: 0.8 }, { text: "THE AMNIOTIC FLUID", y: 0.7 }], "L35. PROM, Amniotic fluid disorders"), 0.7);
assert.equal(headingAt([{ text: "SOURCES OF AMNIOTIC FLUID", y: 0.8 }], "L35. PROM, Amniotic fluid disorders"), undefined);
import { lectureMarks } from "../src/planner/lectureMarks.ts";
globalThis.localStorage = { getItem: () => JSON.stringify([{ tasks: [{ topicId: "a", kind: "study", done: true }, { topicId: "b", kind: "study" }], topics: [{ id: "a", title: "A", fileId: "f", from: 1, to: 2 }, { id: "b", title: "B", fileId: "f", from: 3, to: 4 }] }]) };
assert.deepEqual(lectureMarks("f").map(l => l.done), [true, false]);

{ // tapping the finish line ticks that lecture's study sessions, and nothing else
  const { finishLecture } = await import("../src/planner/lectureMarks.ts");
  const task = (topicId, kind) => ({ topicId, kind }), store = {};
  globalThis.localStorage = { getItem: k => store[k], setItem: (k, v) => { store[k] = v; } };
  localStorage.setItem("medquest.planner.v1", JSON.stringify([{ broken: true }, { topics: [{ id: "a", title: "A", fileId: "f", from: 1, to: 2 }, { id: "b", title: "B", fileId: "f", from: 3, to: 4 }], tasks: [task("a", "study"), task("a", "review"), task("b", "study")] }]));
  assert.equal(finishLecture("f", "A"), true);
  const [kept, plan] = JSON.parse(localStorage.getItem("medquest.planner.v1"));
  assert.deepEqual([kept.broken, plan.tasks.map(t => !!t.done)], [true, [true, false, false]]);
}

{ // the finish line opens only when every page of the lecture had two minutes
  const { pagesLeft } = await import("../src/planner/lectureMarks.ts");
  assert.equal(pagesLeft([{ from: 1, to: 3 }, { from: 3, to: 4 }], { 1: 120, 2: 119, 3: 500 }), 2);
  assert.equal(pagesLeft([{ from: 1, to: 1 }], { 1: 121 }), 0);
}
