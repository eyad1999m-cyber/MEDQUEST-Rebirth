import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuestions } from "../src/qbook/parse.ts";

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
