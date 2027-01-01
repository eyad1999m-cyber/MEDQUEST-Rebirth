// Highlighter strokes, old and new: a shaky line along the words is shown straight; a curve is left alone.
import assert from "node:assert/strict";
import { levelled } from "../src/tutor/inkPath.ts";
assert.deepEqual(levelled([[0.1, 0.2], [0.3, 0.205], [0.5, 0.2]], 0.022, 1.4), [[0.1, 0.2025], [0.5, 0.2025]]);
assert.equal(levelled([[0.1, 0.2], [0.3, 0.3], [0.5, 0.2]], 0.022, 1.4), null, "a curve stays");
assert.equal(levelled([[0.1, 0.2], [0.11, 0.2]], 0.022, 1.4), null, "a dab stays");
console.log("marker level ok");
