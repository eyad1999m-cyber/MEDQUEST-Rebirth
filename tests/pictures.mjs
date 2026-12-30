import assert from "node:assert/strict";
import { picturesIn } from "../src/tutor/pictures.ts";
const OPS = { save: 1, restore: 2, transform: 3, paintFormXObjectBegin: 4, paintFormXObjectEnd: 5, paintImageXObject: 6, paintInlineImageXObject: 7, paintImageMaskXObject: 8 };
const view = [1, 0, 0, -1, 0, 800]; // a 600 x 800 page, y upwards in the file
const got = picturesIn({ fnArray: [1, 3, 6, 2, 1, 3, 6, 2], argsArray: [null, [300, 0, 0, 200, 150, 400], [], null, null, [600, 0, 0, 800, 0, 0], [], null] }, OPS, view, 600, 800);
assert.deepEqual(got, [{ x: 0.25, y: 0.25, w: 0.5, h: 0.25 }]); // the full-page picture (a scan) is left out
console.log("pictures ok");
