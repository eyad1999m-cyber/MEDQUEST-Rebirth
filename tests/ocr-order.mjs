import assert from "node:assert/strict";
import { cleanWords, columnOrder } from "../src/tutor/ocrWords.ts";

// Two columns whose rows were read as single lines: l = row number.
const word = (t, x, y, l) => ({ t, x, y, w: 0.08, h: 0.015, l });
const words = [
  word("a1", 0.1, 0.1, 1), word("a2", 0.2, 0.1, 1), word("b1", 0.6, 0.1, 1), word("b2", 0.7, 0.1, 1),
  word("a3", 0.1, 0.13, 2), word("a4", 0.2, 0.13, 2), word("b3", 0.6, 0.13, 2), word("b4", 0.7, 0.13, 2),
];
assert.deepEqual(columnOrder(words, 1.4).map(w => w.t), ["a1", "a2", "a3", "a4", "b1", "b2", "b3", "b4"]);
// One column keeps its order; lone symbols are dropped.
assert.deepEqual(columnOrder([word("y", 0.1, 0.2, 2), word("x", 0.1, 0.1, 1)], 1.4).map(w => w.t), ["x", "y"]);
assert.deepEqual(cleanWords([word("&", 0, 0, 1), word("~", 0, 0, 1), word("a", 0, 0, 1), word("12", 0, 0, 1), word("Heart", 0, 0, 1)]).map(w => w.t), ["a", "12", "Heart"]);
console.log("ocr order ok");
