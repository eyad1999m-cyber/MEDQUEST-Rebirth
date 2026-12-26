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
