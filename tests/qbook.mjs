import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuestions, splitChapters } from "../src/qbook/parse.ts";

test("numbered questions, options per line, inline answers with explanation", () => {
  const qs = parseQuestions(`Chapter 3: Preeclampsia
1. Which drug prevents eclamptic
seizures?
a) Magnesium sulfate
b) Diazepam
c) Phenytoin
d) Labetalol
Answer: a
Magnesium is the drug of choice.
2) The first sign of magnesium toxicity is
(a) Loss of patellar reflex
(b) Respiratory depression
(c) Cardiac arrest
(d) Oliguria
Ans. (a)`);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].stem, "Which drug prevents eclamptic seizures?");
  assert.deepEqual(qs[0].choices, ["Magnesium sulfate", "Diazepam", "Phenytoin", "Labetalol"]);
  assert.equal(qs[0].answer, 0);
  assert.equal(qs[0].explanation, "Magnesium is the drug of choice.");
  assert.equal(qs[1].answer, 0);
});

test("Q-numbering, options on one line, answer key at the end of the chapter", () => {
  const qs = parseQuestions(`Q1. Normal fetal heart rate is
a) 60-100 b) 110-160 c) 170-200 d) 200-240
Q2. Commonest site of ectopic pregnancy
A. Ampulla B. Isthmus C. Ovary D. Cervix
Q3. True or false only
a) True b) False
Answers
1. b  2. a  3-a`);
  assert.equal(qs.length, 3);
  assert.deepEqual(qs[0].choices, ["60-100", "110-160", "170-200", "200-240"]);
  assert.deepEqual([qs[0].answer, qs[1].answer, qs[2].answer], [1, 0, 0]);
});

test("questions without answers are still counted; prose is not a question", () => {
  const qs = parseQuestions(`This chapter has 2 parts.
1. Stem one
a) x
b) y
2. Stem two
a) x
b) y
c) z`);
  assert.equal(qs.length, 2);
  assert.deepEqual(qs.map((q) => q.answer), [null, null]);
});

test("dash options, lone answer letters and chapter headings (Gyna style)", async () => {
  const { chapters } = await import("../src/qbook/bank.ts");
  const page = `Endocrine\n1- Which feature?\nA- Hirsutism.\nB- Spina bifida.\nC- Absence.\nD- Short.\nE- Cyclic pain\nE\n2- After menopause: Which is true?\nA- one\nB- two\nC- three\nD- four\nE- five\nC\nInfertility\n1- Next step?\nA- a\nB- b\nC- c\nD- d\nB`;
  const list = chapters([page], [{ id: "x", title: "Blank Page", from: 1, to: 1 }, { id: "y", title: "Blank Page", from: 1, to: 1 }], "Gyna");
  assert.deepEqual(list.map((c) => [c.title, c.questions.map((q) => q.answer)]), [["Endocrine", [4, 2]], ["Infertility", [1]]]);
  assert.equal(list[0].questions[1].stem, "After menopause: Which is true?");
});

test("margin answer notes are placed under the option above them", async () => {
  const { pageWithAnswers } = await import("../src/qbook/bank.ts");
  const line = (s, y) => [{ str: s, transform: [0, 0, 0, 0, 0, y] }, { str: "", hasEOL: true, transform: [0, 0, 0, 0, 0, y] }];
  const items = [...line("1- Q?", 700), ...line("A- x", 650), ...line("B- y", 620), ...line("2- R?", 500)];
  assert.equal(pageWithAnswers(items, [{ subtype: "FreeText", contents: "B", rect: [560, 590, 580, 610] }]), "1- Q?\nA- x\nB- y\nB\n2- R?");
});

test("an ANSWERS title before the key is not a chapter, and numbered chapter names are", () => {
  const ask = (n) => `${n}. Stem ${n}\nA. one\nB. two\nC. three\nD. four`;
  const book = `CHAPTER 1 CARDIOLOGY\n${ask(1)}\n${ask(2)}\nANSWERS\n1. B\n2. C\nChapter 2: Neurology\n${ask(1)}\nAnswer key\n1. D`;
  const parts = splitChapters(book);
  assert.deepEqual(parts.map(p => p.heading), ["CHAPTER 1 CARDIOLOGY", "Chapter 2: Neurology"]);
  assert.deepEqual(parts.map(p => parseQuestions(p.text).map(q => [q.answer, q.choices[3]])), [[[1, "four"], [2, "four"]], [[3, "four"]]]);
});

test("two books with the same chapter name in different subjects keep their own questions", async () => {
  const { bySubject } = await import("../src/qbook/bank.ts");
  const chapter = (stem) => ({ title: "Endocrine", questions: [{ no: 1, stem, choices: [], answer: null, explanation: "" }] });
  const out = bySubject({ a: { subject: "Medicine", chapters: [chapter("one")] }, b: { subject: "Surgery", chapters: [chapter("two")] } });
  assert.equal(out.Medicine.Endocrine[0].stem, "one");
  assert.equal(out.Surgery["Endocrine (2)"][0].stem, "two");
});

test("a highlighted question gets its mark, and the badge above it its figures", async () => {
  const { pageWithAnswers, toRow, chapters } = await import("../src/qbook/bank.ts");
  // One drawn piece per item, the way browsers print PDFs; Arabic comes letter by letter from left to right.
  const line = (y, ...parts) => [...parts.map(([str, x]) => ({ str, width: str.length * 5, height: 10, transform: [10, 0, 0, 10, x, y] })), { str: "", hasEOL: true, transform: [0, 0, 0, 0, 0, y] }];
  const opts = (y) => ["A. one", "B. two", "C. three", "D. four"].flatMap((o, i) => line(y - 10 * i, [o, 50])).concat(line(y - 40, ["Answer: B) two Book p.5", 50]));
  const items = [
    ...line(700, ["2 questions", 500]), // the title of this chapter comes later in the file
    ...line(680, ["ﺮ", 400], ["ﺮﻜﺗا", 405], ["64%", 300], ["5", 200], [" ", 205], ["تاﺮﻣ", 180]),
    ...line(660, ["12. ", 40], ["Highlighted stem", 60]), ...opts(650),
    ...line(600, ["ﻊ", 60], ["ﺑ", 65], ["ر", 70], ["ا", 75], [" ", 80], ["cyst", 85]),
    ...line(700, ["Vulva & VIN", 40]),
    ...line(560, ["13. Plain stem", 40]), ...opts(550),
  ];
  const seen = [];
  const text = pageWithAnswers(items.map((i) => ({ ...i, str: i.str === "تاﺮﻣ" ? "مرات" : i.str === "ﺮﻜﺗا" ? "اتكر" : i.str })), [], (box) => { seen.push(box); return box[3] > 600 ? "red" : undefined; });
  assert.equal(seen[0][0], 60, "the question number is not part of the highlight");
  const [ch] = chapters([text], [{ id: "x", title: "Whole file", from: 1, to: 1 }], "file");
  assert.equal(ch.title, "Vulva & VIN");
  assert.deepEqual(ch.questions.map((q) => [q.stem, q.answer, q.mark]), [["Highlighted stem", 1, { level: "red", percent: 64, times: 5 }], ["Plain stem", 1, undefined]]);
  assert.equal(ch.questions[0].explanation, "Book p.5 cyst اربع"); // reading order, choice not repeated
  assert.deepEqual(toRow(ch.questions[0])[6], { level: "red", percent: 64, times: 5 });
});

test("highlighter colours: red and yellow boxes count, coloured letters and other colours do not", async () => {
  const { mostly, tint } = await import("../src/qbook/highlight.ts");
  assert.deepEqual([[255, 200, 200], [255, 90, 90], [255, 240, 150], [255, 255, 0], [255, 255, 255], [220, 235, 255], [225, 240, 225], [40, 40, 40]].map((c) => tint(...c)),
    ["red", "red", "yellow", "yellow", undefined, undefined, undefined, undefined]);
  const px = (n, c) => Array.from({ length: n }, () => [...c, 255]).flat();
  assert.equal(mostly([...px(60, [255, 240, 150]), ...px(40, [20, 20, 20])]), "yellow");
  assert.equal(mostly([...px(15, [220, 30, 30]), ...px(85, [255, 255, 255])]), undefined);
});

test("a numbered line inside an explanation does not swallow the next question; choices go up to F", () => {
  const ask = (n) => `${n}. Stem ${n}\nA. one\nB. two\nC. three\nD. four\nE. five\nF. six\nAnswer: F) six Book p.2`;
  const qs = parseQuestions(`${ask(321)}\nExplanation: the sum is\n11. More than 5 is ready.\nMnemonic: add them\n5 / 39\n${ask(322)}`);
  assert.deepEqual(qs.map((q) => [q.no, q.answer, q.choices.length]), [[321, 5, 6], [322, 5, 6]]);
  assert.equal(qs[0].explanation, "Book p.2\nthe sum is 11. More than 5 is ready. Mnemonic: add them 5 / 39");
});

test("choices go past F when the book lists more", () => {
  const all = "ABCDEFGHI".split(""), [q] = parseQuestions(`1. Stem\n${all.map((l) => `${l}. choice ${l}`).join("\n")}\nAnswer: H) choice H p.54`);
  assert.deepEqual([q.choices.length, q.answer, q.explanation], [9, 7, "p.54"]);
});
