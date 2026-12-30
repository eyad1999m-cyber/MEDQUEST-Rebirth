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

// Every MEDQUEST book lists its topics, and marked questions never pass the total.
const { topics } = await import("../src/library/medquestTopics.ts");
const { readdirSync } = await import("node:fs");
assert.deepEqual(Object.keys(topics).sort(), readdirSync(new URL("../public/library", import.meta.url)).filter((f) => f.endsWith(".pdf")).sort());
for (const [title, all, red, yellow] of Object.values(topics).flat()) assert.ok(all > 0 && red + yellow <= all, title);
