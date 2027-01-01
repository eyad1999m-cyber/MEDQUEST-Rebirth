import assert from "node:assert/strict";
import { readShelf, shelve, unshelve, bySubject } from "../src/library/shelf.ts";

const store = new Map();
const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
assert.deepEqual(readShelf(storage), {});
assert.equal(shelve(storage, ["a", "b"], { subject: " Obstetrics ", shelf: "study" }), true);
assert.equal(shelve(storage, ["c"], { subject: "obstetrics", shelf: "study" }), true);
assert.equal(shelve(storage, ["q"], { subject: "Pharmacology", shelf: "questions" }), true);
assert.equal(shelve(storage, ["x"], { subject: "  ", shelf: "study" }), false);
const files = ["a", "b", "c", "q", "loose"].map(id => ({ id }));
const study = bySubject(files, readShelf(storage), "study");
assert.deepEqual(study.map(g => [g.subject, g.files.length]), [["Obstetrics", 3]]);
assert.deepEqual(bySubject(files, readShelf(storage), "questions").map(g => g.subject), ["Pharmacology"]);
// Adding a file again moves it.
shelve(storage, ["a"], { subject: "Gynecology", shelf: "study" });
assert.deepEqual(bySubject(files, readShelf(storage), "study").map(g => [g.subject, g.files.length]), [["Gynecology", 1], ["Obstetrics", 2]]);
unshelve(storage, "b");
assert.equal(readShelf(storage).b, undefined);
store.set("medquest.library.v1", "{bad json");
assert.deepEqual(readShelf(storage), {});
console.log("Library shelves passed");

// Every MEDQUEST book is there as questions only (never a PDF), and the topics shown before downloading match it.
const { topics } = await import("../src/library/medquestTopics.ts");
const { readdirSync, readFileSync } = await import("node:fs");
const dir = new URL("../public/library/", import.meta.url), inLibrary = readdirSync(dir);
assert.deepEqual(inLibrary.filter((f) => f.endsWith(".pdf")), []);
const books = [...readFileSync(new URL("../src/library/ourBooks.ts", import.meta.url), "utf8").matchAll(/slug: "([^"]+)", version: (\d+)/g)].map((m) => [m[1], `${m[1]}.${m[2]}.json`]);
assert.deepEqual(books.map(([, file]) => file).sort(), inLibrary.filter((f) => f.endsWith(".json")).sort());
assert.deepEqual(Object.keys(topics).sort(), books.map(([slug]) => slug).sort());
for (const [slug, file] of books) {
  const n = (c, l) => c.questions.filter((q) => q.mark?.level === l).length;
  assert.deepEqual(JSON.parse(readFileSync(new URL(file, dir), "utf8")).map((c) => [c.title, c.questions.length, n(c, "red"), n(c, "yellow")]), topics[slug]);
}
