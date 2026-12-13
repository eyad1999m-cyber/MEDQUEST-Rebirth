import assert from "node:assert/strict";
import { lectures, percent, resume } from "../src/studies/progress.ts";

const book = { fileId: "b", fileName: "B.pdf", read: [1, 2, 3, 5, 9], topics: [
  { id: "a", title: "Intro", from: 1, to: 3 },
  { id: "b", title: "Heart", from: 4, to: 6 },
  { id: "c", title: "Lungs", from: 7, to: 8 },
] };
const l = lectures(book);
assert.deepEqual(l.map(x => [x.status, x.read, x.pages, x.next]), [["done", 3, 3, 1], ["started", 1, 3, 4], ["new", 0, 2, 7]]);
assert.deepEqual(lectures(null), []);
assert.equal(percent(1, 3), 33);
assert.equal(percent(0, 0), 0);
const r = resume(book, 5);
assert.deepEqual([r.lecture?.title, r.number, r.total], ["Heart", 2, 3]);
assert.equal(resume(book, 20).lecture, undefined);
console.log("studies ok");
