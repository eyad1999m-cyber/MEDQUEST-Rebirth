import assert from "node:assert/strict";
globalThis.window = new EventTarget();
globalThis.CustomEvent ??= class extends Event { constructor(t, o) { super(t); this.detail = o?.detail; } };
const { topicsFromOutline, readBook, writeBook, listBooks, markRead, pagesRead, topicPages, PAGE_READ } = await import("../src/bookTopics.ts");

assert.deepEqual(topicsFromOutline([{ title: "B", page: 10 }, { title: "A", page: 3 }, { title: " ", page: 5 }, { title: "Same", page: 10 }], 20).map(t => [t.title, t.from, t.to]),
  [["A", 3, 9], ["B", 10, 10], ["Same", 10, 20]]);

const m = new Map();
const store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), key: i => [...m.keys()][i], get length() { return m.size; } };
let heard = null;
window.addEventListener(PAGE_READ, e => { heard = e.detail; });
markRead("f1", "Book.pdf", 4, store);
markRead("f1", "Book.pdf", 2, store);
markRead("f1", "Book.pdf", 4, store);
assert.deepEqual(readBook("f1", store).read, [2, 4]);
assert.deepEqual(heard, { fileId: "f1", page: 4 });
const t = { id: "t", title: "Cycle", from: 3, to: 6 };
writeBook({ ...readBook("f1", store), topics: [t] }, store);
assert.equal(pagesRead(t, readBook("f1", store).read), 1);
assert.equal(topicPages(t), 4);
m.set("medquest.book.v1.bad", "{");
m.set("medquest.book.v1.f2", JSON.stringify({ fileId: "f2", fileName: "x", topics: [{ id: "a", title: "a", from: 5, to: 2 }], read: [] }));
assert.deepEqual(listBooks(store).map(b => b.fileId), ["f1"]); // damaged records are skipped
console.log("book-topics ok");

const { indexEntries, pageShift, topicsFromIndex, topicAt } = await import("../src/bookTopics.ts");
const index = "Index Page\nFertilization, Implantation, and the Umbilical Cord ........ 4\nMaternal Physiologic changes during Pregnancy ……… 5\nBleeding in early pregnancy (Ectopic Pregnancy) ..... 9\nnot a contents line 12\n";
assert.deepEqual(indexEntries(index), [
  { title: "Fertilization, Implantation, and the Umbilical Cord", page: 4 },
  { title: "Maternal Physiologic changes during Pregnancy", page: 5 },
  { title: "Bleeding in early pregnancy (Ectopic Pregnancy)", page: 9 },
]);
// Printed page 4 is PDF page 6 (two front pages): the shift is found from the page texts.
const texts = Array.from({ length: 14 }, () => "");
texts[0] = index; texts[5] = "Fertilization, Implantation ..."; texts[6] = "Maternal Physiologic changes during Pregnancy"; texts[10] = "Bleeding in early pregnancy (Ectopic)";
assert.equal(pageShift(indexEntries(index), texts), 2);
const topics = topicsFromIndex(index, texts);
assert.deepEqual(topics.map(t => [t.from, t.to]), [[6, 6], [7, 10], [11, 14]]);
assert.equal(topicAt(topics, 8).title, "Maternal Physiologic changes during Pregnancy");
assert.equal(topicAt(topics, 2), undefined);
console.log("index parsing ok");

// A book with two indexes (Obstetrics on page 1, Gynecology on page 6): each topic keeps its index,
// and the last topic of the first index stops before the second index page.
const { topicsFromIndexes, findIndexPages } = await import("../src/bookTopics.ts");
const two = Array.from({ length: 9 }, (_, i) => "page " + (i + 1));
two[0] = "Index\nLabor ...... 2\nBreech ...... 3\nPPH ...... 4\n";
two[5] = "Index\nPuberty ...... 7\nMenopause ...... 8\nPCOs ...... 9\n";
assert.deepEqual(findIndexPages(two), [1, 6]);
const both = topicsFromIndexes([1, 6], two);
assert.deepEqual(both.map(t => [t.title, t.from, t.to, t.index]), [
  ["Labor", 2, 2, 1], ["Breech", 3, 3, 1], ["PPH", 4, 5, 1], ["Puberty", 7, 7, 6], ["Menopause", 8, 8, 6], ["PCOs", 9, 9, 6],
]);
console.log("several indexes ok");
{
  const { pageHeading, topicsFromHeadings } = await import("../src/bookTopics.ts");
  const line = (text, size = 11, center = 0.3) => ({ text, size, center });
  // A question book page: a big centred "CARDIOLOGY" above the first question.
  assert.equal(pageHeading([line("CARDIOLOGY", 20, 0.5), line("1. The most specific marker for acute MI is:"), line("a. Myoglobin"), line("b. CK-MB")]), "Cardiology");
  assert.equal(pageHeading([line("12", 9, 0.5), line("Acute kidney injury", 16, 0.52), line("Body text here")]), "Acute kidney injury", "page number skipped, mixed case needs a clearly larger size");
  assert.equal(pageHeading([line("Acute kidney injury", 12.5, 0.5), line("Body text"), line("More text")]), null, "only a little larger and not in capitals");
  assert.equal(pageHeading([line("CARDIOLOGY", 20, 0.2), line("1. Stem"), line("a. A")]), null, "not centred");
  assert.equal(pageHeading([line("1. WHICH ONE?", 20, 0.5), line("a. A"), line("b. B")]), null, "a question is not a heading");
  assert.equal(pageHeading([line("Body"), line("Body"), line("Body"), line("NEPHROLOGY", 20, 0.5)]), null, "only the top lines count");
  const t = topicsFromHeadings(["Cardiology", null, "Cardiology", "Nephrology", null, null], 6);
  assert.deepEqual(t.map(x => [x.title, x.from, x.to]), [["Cardiology", 1, 3], ["Nephrology", 4, 6]], "a repeated heading stays one topic");
  assert.deepEqual(topicsFromHeadings(["A", "B", "C", "D", "E", "F", "G", "H"], 8), [], "a heading on every page is a running header");
}

// A book in two parts: each part has its own contents page and restarts its page numbers; headings are not lectures; a long heading wraps.
{
  const { topicsFromIndexes, indexEntries } = await import("../src/bookTopics.ts");
  const idx1 = "CONTENTS\n1. BLEEDING\nAbortion .......... 1\nEctopic .......... 5\nPlacenta previa .......... 9\n2. DIAGNOSIS OF PREGNANCY, ANTENATAL CARE, PRENATAL\nDIAGNOSIS.......... 12\n";
  const idx2 = "CONTENTS\n1- ANATOMY\nPelvis .......... 1\nUterus .......... 6\nOvary .......... 10\n";
  assert.equal(indexEntries(idx1).at(-1).title, "2. DIAGNOSIS OF PREGNANCY, ANTENATAL CARE, PRENATAL DIAGNOSIS");
  const texts = ["cover", idx1, "Abortion text", "x", "x", "x", "Ectopic text", "x", "x", "x", "Placenta previa text", "x", "x", "x", idx2, "Pelvis text", "x", "x", "x", "x", "Uterus", "x", "x", "x", "Ovary"];
  const t = topicsFromIndexes([2, 15], texts);
  assert.deepEqual(t.map(x => [x.title, x.from]), [["Abortion", 3], ["Ectopic", 7], ["Placenta previa", 11], ["2. DIAGNOSIS OF PREGNANCY, ANTENATAL CARE, PRENATAL DIAGNOSIS", 14], ["Pelvis", 16], ["Uterus", 21], ["Ovary", 25]]);
}
{
  const { topicsFromIndexes } = await import("../src/bookTopics.ts");
  const t = topicsFromIndexes([2], ["cover", "CONTENTS\n1. BLEEDING .......... 1\nAbortion .......... 1\nEctopic .......... 5\n2. RH ISOIMMUNIZATION .......... 9\n", "Abortion", "x", "x", "x", "Ectopic", "x", "x", "x", "x"]);
  assert.deepEqual(t.map(x => [x.title, x.chapter]), [["Abortion", "1. BLEEDING"], ["Ectopic", "1. BLEEDING"], ["2. RH ISOIMMUNIZATION", undefined]], "lectures know their chapter; a chapter with no lectures stays a lecture");
}
{
  const { indexEntries } = await import("../src/bookTopics.ts");
  const e = indexEntries("3. INFERTILITY ..... 45\n4. FEMALE SEXUAL DYSFUNCTION AND FEMALE GENITAL MUTILATION55\n5. CONTRACEPTION ..... 58");
  assert.deepEqual(e.map(x => x.page), [45, 55, 58], "a numbered heading with no dot leader is still read");
}
{
  const { indexName, indexGroups, topicsFromIndexes } = await import("../src/bookTopics.ts");
  assert.deepEqual(indexGroups([6, 4, 5, 187, 188]), [[4, 5, 6], [187, 188]]);
  const gy = "CONTENTS\n1. ANATOMY\nPelvis .......... 1\nUterus .......... 6\nOvary .......... 10\n";
  assert.equal(indexName(["OBSTETRICS", gy], 2, "Index 2"), "Obstetrics", "title on the page before");
  assert.equal(indexName(["x", "Gynecology\n" + gy], 2, "Index 2"), "Gynecology", "title on the index page");
  assert.equal(indexName(["x", "Menstrual cycle .... 1\nOvary .... 4\nContraception .... 7"], 2, "Index 2"), "Gynecology", "guessed from the titles");
  assert.equal(indexName(["x", "Intro .... 1\nOutro .... 4\nMore .... 7"], 2, "Index 2"), "Index 2");
  assert.ok(topicsFromIndexes([2, 3], ["c", gy, gy, "x"]).every(t => t.index === 2), "topics of neighbouring pages share one index");
}

{ // scanned titles: a misread bullet or quote in front is dropped
  const t = ["e ..... Gestational Trophoblast diseases ..... 30", "\"3. BLEEDING IN EARLY PREGNANCY ..... 19", "• Abortion ..... 19"].join("\n");
  assert.deepEqual(indexEntries(t).map(e => e.title), ["Gestational Trophoblast diseases", "3. BLEEDING IN EARLY PREGNANCY", "Abortion"]);
}

// Numbered contents entries still find their unnumbered chapter pages.
{
  const names = ["Heart failure", "Arrhythmias", "Valvular disease"], starts = [5, 12, 20];
  const texts = Array.from({ length: 30 }, (_, i) => starts.includes(i + 1) ? names[starts.indexOf(i + 1)] : "text");
  texts[1] = names.map((n, i) => `${i + 1}. ${n} ........ ${starts[i]}`).join("\n");
  const { topicsFromIndexes } = await import("../src/bookTopics.ts");
  assert.deepEqual(topicsFromIndexes([2], texts).map(t => t.from), starts);
}
