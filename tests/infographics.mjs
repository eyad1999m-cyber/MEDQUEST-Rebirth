import assert from "node:assert/strict";
import { buildPrompt, styles } from "../src/infographics/prompts.ts";

assert.equal(new Set(styles.map(s => s.id)).size, styles.length);
for (const s of styles.filter(s => !s.recommended)) {
  const p = buildPrompt("  Ectopic Pregnancy ", s);
  assert.match(p, /about "Ectopic Pregnancy", for a medical student/);
  assert.match(p, /Generate it as an image/);
  assert.match(buildPrompt(" ", s), /about the topic in the book text or screenshot I send/);
}
const rec = JSON.parse(buildPrompt(" Ectopic ", styles[0]));
assert.match(rec.lecture_content, /Topic: Ectopic/);
assert.equal(rec.accuracy_rules.length, 8);
assert.match(JSON.parse(buildPrompt("", styles[0])).lecture_content, /book text or screenshot/);
console.log("infographics ok");

const { grouped, linkTo } = await import("../src/infographics/store.ts");
const book = { fileId: "obg", fileName: "OBG.pdf", read: [], topics: [{ id: "t2", title: "Previa", from: 13, to: 15 }, { id: "t1", title: "Ectopic", from: 9, to: 12 }] };
const g = grouped([
  { id: "a", title: "x", added: 1, link: linkTo(book, book.topics[0]) },
  { id: "b", title: "y", added: 2 },
  { id: "c", title: "z", added: 3, link: linkTo(book, book.topics[1]) },
  { id: "d", title: "w", added: 4, link: linkTo(book, book.topics[1]) },
]);
assert.deepEqual(g.map(b => b.name), ["OBG", "Other"]);
assert.deepEqual(g[0].topics.map(t => [t.link.topic, t.items.length]), [["Ectopic", 2], ["Previa", 1]]);
assert.equal(g[0].topics[0].link.page, 9);
console.log("grouping ok");
