import assert from "node:assert/strict";
import { bookQuestions, isBook, addQuestion, clean, marked, toggleHighlight, outline, readBank, removeQuestion, select, shuffle } from "../src/practice/bank.ts";

const store = new Map();
const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const q = { subject: " Cardiology ", topic: "Heart Sounds", stem: "Which sound marks AV valve closure?", choices: ["S1", "S2", "S3", "S4"], correct: 0, explanation: "Mitral and tricuspid closure." };
assert.deepEqual(readBank(storage), []);
assert.equal(addQuestion(storage, q), true);
assert.equal(addQuestion(storage, { ...q, topic: "cardiac cycle", stem: "Q2" }), true);
assert.equal(addQuestion(storage, { ...q, subject: "cardiology", topic: "heart sounds", stem: "Q3" }), true);
// Invalid questions are refused.
assert.equal(addQuestion(storage, { ...q, correct: 4 }), false);
assert.equal(addQuestion(storage, { ...q, choices: ["only"] }), false);
assert.equal(addQuestion(storage, { ...q, choices: ["a", " "] }), false);
assert.equal(addQuestion(storage, { ...q, stem: "  " }), false);
assert.equal(clean({ ...q, correct: 1.5 }), null);
const bank = readBank(storage);
assert.equal(bank.length, 3);
assert.equal(bank[0].subject, "Cardiology");
assert.deepEqual(outline(bank), [{ subject: "Cardiology", topics: [{ topic: "cardiac cycle", count: 1 }, { topic: "Heart Sounds", count: 2 }] }]);
assert.equal(select(bank, "CARDIOLOGY").length, 3);
assert.equal(select(bank, "cardiology", "HEART SOUNDS").length, 2);
// Editing keeps the id and replaces the old copy.
assert.equal(addQuestion(storage, { ...bank[0], stem: "Edited" }), true);
assert.equal(readBank(storage).length, 3);
assert.equal(readBank(storage)[0].stem, "Edited");
removeQuestion(storage, bank[0].id);
assert.equal(readBank(storage).length, 2);
store.set("medquest.practice.v1", "{bad json");
assert.deepEqual(readBank(storage), []);
const s = shuffle([1, 2, 3, 4, 5]);
assert.deepEqual([...s].sort(), [1, 2, 3, 4, 5]);
assert.deepEqual(clean({ ...q, highlights: [" AV valve ", "AV valve", "", 3] }).highlights, ["AV valve"]);
assert.deepEqual(clean(q).highlights, []);
assert.deepEqual(marked("S1 closes AV valves", ["av valve"]), [{ text: "S1 closes ", mark: false }, { text: "AV valve", mark: true }, { text: "s", mark: false }]);
assert.deepEqual(marked("abc", []), [{ text: "abc", mark: false }]);
assert.deepEqual(toggleHighlight([], " closes "), ["closes"]);
assert.deepEqual(toggleHighlight(["closes"], "S1 closes"), []);
{
  const ch = { title: "Endocrine", questions: [{ no: 1, stem: "Stem one?", choices: ["a", "b", "c", "d"], answer: 2, explanation: "why" }, { no: 2, stem: "Stem two?", choices: ["a", "b"], answer: null, explanation: "" }] };
  const qs = bookQuestions("book.pdf:1:2", "Medicine", ch, []);
  assert.equal(qs.length, 2);
  assert.ok(qs.every(q => isBook(q.id) && q.topic === "Endocrine" && q.subject === "Medicine"));
  assert.equal(qs[0].correct, 2);
  assert.equal(qs[1].correct, -1);
  assert.equal(bookQuestions("book.pdf:1:2", "Medicine", ch, [])[0].id, qs[0].id); // stable ids
  // A saved edit (key set) replaces the book copy.
  const st = new Map(), sto = { getItem: k => st.get(k) ?? null, setItem: (k, v) => st.set(k, String(v)) };
  assert.equal(addQuestion(sto, { ...qs[1], correct: 1 }), true);
  assert.equal(bookQuestions("book.pdf:1:2", "Medicine", ch, readBank(sto))[1].correct, 1);
  assert.equal(addQuestion(sto, qs[1]), false); // no key yet: cannot be saved
}
console.log("practice ok");

// A newer edition of a book puts its new questions last: the old ones keep their ids (edits stay on them) and all show in the book's order.
{
  const b = (no, stem) => ({ no, stem, choices: ["a", "b"], answer: 0, explanation: "" });
  const old = bookQuestions("f", "S", { title: "T", questions: [b(1, "x"), b(2, "y")] }, []);
  const now = bookQuestions("f", "S", { title: "T", questions: [b(1, "x"), b(3, "y"), b(2, "new")] }, [{ ...old[1], explanation: "mine" }]);
  assert.deepEqual(now.map((x) => x.stem), ["x", "new", "y"]);
  assert.deepEqual([now[0].id, now[2].id, now[2].explanation], [old[0].id, old[1].id, "mine"]);
  assert.deepEqual(bookQuestions("f", "S", { title: "T", questions: [b(2, "x"), b(1, "y"), b(2, "z")] }, []).map((x) => x.stem), ["x", "y", "z"]);
}
