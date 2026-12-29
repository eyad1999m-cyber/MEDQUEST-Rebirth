import assert from "node:assert/strict";
import { label, normalizeRects, textOffsets, searchPages, sortForList, contextPrompt, surrounding } from "../src/tutor/annotations.ts";

const page = { left: 100, top: 50, width: 400, height: 800 };
assert.deepEqual(normalizeRects([{ left: 200, top: 250, width: 100, height: 20 }, { left: 0, top: 0, width: 0.2, height: 9 }], page), [{ x: 0.25, y: 0.25, w: 0.25, h: 0.025 }]);

const text = "The aortic valve opens.\n Later the  aortic valve closes.";
assert.deepEqual(textOffsets(text, "aortic  valve"), { start: 4, end: 16 });
assert.deepEqual(textOffsets(text, "aortic valve", 40), { start: 34, end: 46 });
assert.deepEqual(textOffsets(text, "mitral"), { start: -1, end: -1 });

const hits = searchPages(["no match here", "Aortic pressure and aortic valve"], "AORTIC");
assert.deepEqual(hits.map((h) => [h.page, h.index]), [[2, 0], [2, 20]]);
assert.equal(searchPages(["abc"], "a").length, 0);

const sorted = sortForList([{ page: 2, created: 1 }, { page: 1, created: 5 }, { page: 1, created: 2 }]);
assert.deepEqual(sorted.map((a) => a.page + ":" + a.created), ["1:2", "1:5", "2:1"]);

const c = { fileName: "cycle.pdf", scope: "selection", page: 3, quotes: [{ text: "Valves closed", page: 3 }, { text: "S1", page: 4 }], tool: "Explain", level: "Medical Student" };
assert.equal(contextPrompt(c), "Explain · Medical Student\n“Valves closed” (p. 3)\n“S1” (p. 4)\n— cycle.pdf · p. 3");
assert.equal(contextPrompt({ ...c, scope: "topic", topic: "Starling" }), "Explain: Starling (cycle.pdf) · Medical Student");

const long = "a ".repeat(400) + "KEY " + "b ".repeat(400);
const around = surrounding(long, "KEY", 10);
assert.ok(around.startsWith("…") && around.endsWith("…") && around.includes("KEY"));
console.log("reader ok");

// a highlighter stroke is listed by the words under it
assert.equal(label({ kind: "drawing", tool: "marker", text: "aortic valve" }), "aortic valve");
assert.equal(label({ kind: "drawing", tool: "marker" }), "Highlight");
