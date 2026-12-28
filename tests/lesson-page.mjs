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
