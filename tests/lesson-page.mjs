import assert from "node:assert/strict";
import { lessonPage } from "../src/bookTopics.ts";

assert.equal(lessonPage([[87, 87], [133, 135]], {}), 87);
assert.equal(lessonPage([[87, 87], [133, 135]], { 87: 1, 134: 5, 200: 9 }), 134);
assert.equal(lessonPage([], {}), undefined);
import { parseCards } from "../src/practice/cardImport.ts";
assert.deepEqual(parseCards('[{"front":"a","back":"b","page":"105"}]'), [{ front: "a", back: "b", page: 105 }]);
