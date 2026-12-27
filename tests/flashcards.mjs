import assert from "node:assert/strict";
import { cleanCard, decks, intervalLabel, schedule, pick, putCard, rate, readCards, removeCard } from "../src/practice/cards.ts";

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const fresh = { interval: 0 };

// Anki's default scheduler, without the random fuzz.
const DAY = 1440, T0 = new Date(2026, 0, 10, 12).getTime(), dawn = d => new Date(2026, 0, 10 + d, 4).getTime();
const go = (c, g, at = c.due) => ({ ...c, ...schedule(c, g, at, null), reps: c.reps + 1 });
const first = { id: "x", reps: 0, interval: 0, due: T0 };
assert.deepEqual(["again", "hard", "good", "easy"].map(g => schedule(first, g, T0, null).interval), [1, 5.5, 10, 4 * DAY]);
assert.equal(intervalLabel(5.5), "<6m"); assert.equal(intervalLabel(4 * DAY), "4d"); assert.equal(intervalLabel(75 * DAY), "2.5mo"); assert.equal(intervalLabel(400 * DAY), "1.1y");
let c = go(go(first, "good", T0), "good");
assert.deepEqual([c.interval, c.due], [DAY, dawn(1)]); // learned: tomorrow, from 4 in the morning
c = go(c, "good"); assert.equal(c.interval, 3 * DAY); // 1 x 2.5, rounded
c = go(c, "good"); assert.equal(c.interval, 8 * DAY); // 3 x 2.5
assert.deepEqual(["hard", "good", "easy"].map(g => schedule(c, g, c.due, null).interval / DAY), [10, 20, 26]);
assert.equal(schedule(c, "good", c.due + 4 * DAY * 60_000, null).interval, 25 * DAY); // half of the 4 late days counts
const lapsed = go(c, "again");
assert.deepEqual([lapsed.interval, lapsed.ease, lapsed.relearn], [10, 2.3, 1]);
assert.equal(go(lapsed, "hard").interval, 15);
assert.deepEqual([go(lapsed, "good").interval, go(lapsed, "good").ease, go(lapsed, "easy").interval], [DAY, 2.3, 2 * DAY]);

// Storage: invalid cards are refused, edits keep their place, decks count due cards.
const s = mem(), now = 1_000_000;
assert.equal(putCard(s, { subject: "OBG", front: "", back: "b" }), false);
assert.ok(putCard(s, { id: "a", subject: "OBG", lecture: "Embryology", front: "f1", back: "b1", due: now }));
assert.ok(putCard(s, { id: "b", subject: "obg", lecture: "", front: "f2", back: "b2", due: now + 1e9 }));
assert.ok(putCard(s, { id: "a", subject: "OBG", lecture: "Embryology", front: "f1 edited", back: "b1" }));
let cards = readCards(s);
assert.deepEqual(cards.map(c => c.id), ["a", "b"]);
assert.equal(cards[0].front, "f1 edited");
const d = decks(cards, now + 10);
assert.equal(d.length, 1); assert.equal(d[0].total, 2); assert.equal(d[0].lectures.length, 2);
assert.equal(pick(cards, "OBG", "-").length, 1); assert.equal(pick(cards, "", "embryology").length, 1);
const r = rate(cleanCard({ subject: "S", front: "f", back: "b" }, now), "good", now);
assert.equal(r.reps, 1); assert.equal(r.due, now + 10 * 60_000);
removeCard(s, "a"); assert.equal(readCards(s).length, 1);
console.log("flashcards ok");

// Reminders
import { dayKey, defaults, dueSummary, shouldNotify } from "../src/practice/reminders.ts";
const at = (h, m) => new Date(2026, 11, 20, h, m);
const mk = (o) => cleanCard({ subject: "OBG", front: "f", back: "b", ...o }, 0);
const sum = dueSummary([mk({ lecture: "A", due: 0 }), mk({ lecture: "A", due: 0 }), mk({ lecture: "B", due: 0 }), mk({ lecture: "C", due: 9e15 })], 100);
assert.equal(sum.total, 3); assert.deepEqual(sum.groups, [{ deck: "OBG", count: 3 }]);
assert.deepEqual(dueSummary([mk({ due: 0 }), mk({ subject: "OBG::Fetus", due: 0 }), mk({ subject: "obg::fetus", due: 0 })], 100).groups, [{ deck: "OBG::Fetus", count: 2 }, { deck: "OBG", count: 1 }]);
assert.equal(shouldNotify(defaults, 0, at(9, 0), null), false);            // nothing due
assert.equal(shouldNotify(defaults, 2, at(9, 0), null), true);             // cards found due, never told
const told = { day: dayKey(at(9, 0)), count: 2, at: at(9, 0).getTime() };
assert.equal(shouldNotify(defaults, 2, at(9, 30), told), false);           // same cards, already told
assert.equal(shouldNotify(defaults, 3, at(9, 5), told), false);            // more due but under 10 minutes
assert.equal(shouldNotify(defaults, 3, at(9, 11), told), true);            // more due, gap passed
assert.equal(shouldNotify({ ...defaults, on: false }, 5, at(9, 0), null), false);
const daily = { ...defaults, time: "20:00" };
assert.equal(shouldNotify(daily, 4, at(19, 59), null), false);             // before the time
assert.equal(shouldNotify(daily, 4, at(20, 0), null), true);               // at the time
assert.equal(shouldNotify(daily, 4, at(21, 0), { day: dayKey(at(20, 0)), count: 4, at: 1 }), false); // once a day
assert.equal(shouldNotify(daily, 4, new Date(2026, 11, 21, 20, 5), { day: dayKey(at(20, 0)), count: 4, at: 1 }), true);
// Decks
import { addDeck, deleteDeck, readDeckNames, renameDeck } from "../src/practice/cards.ts";
const dk = mem(); globalThis.window = { dispatchEvent() {} };
assert.ok(addDeck(dk, "Pharma")); assert.equal(addDeck(dk, "pharma"), false); assert.equal(addDeck(dk, " "), false);
putCard(dk, { id: "x", subject: "OBG", front: "f", back: "b" });
assert.equal(addDeck(dk, "obg"), false); // a deck with cards already has that name
assert.deepEqual(decks(readCards(dk), Date.now(), readDeckNames(dk)).map(d => [d.subject, d.total]), [["OBG", 1], ["Pharma", 0]]);
assert.ok(renameDeck(dk, "OBG", "Obstetrics")); assert.equal(readCards(dk)[0].subject, "Obstetrics");
assert.ok(renameDeck(dk, "Pharma", "Obstetrics")); assert.deepEqual(readDeckNames(dk), ["Obstetrics"]);
assert.ok(deleteDeck(dk, "Obstetrics")); assert.equal(readCards(dk).length, 0); assert.deepEqual(readDeckNames(dk), []);
// Anki-style counts, nested decks, images and highlights
import { counts, deckTree, kindOf, studyQueue } from "../src/practice/cards.ts";
const T = 10_000_000, card = (o) => cleanCard({ subject: "x", front: "f", back: "b", ...o }, T);
const newC = card({ id: "n" }), learn = card({ id: "l", reps: 1, interval: 10, due: T - 1 }), rev = card({ id: "r", reps: 3, interval: 4320, due: T - 1 }), later = card({ id: "z", reps: 2, interval: 4320, due: T + 1e9 });
assert.deepEqual(["n", "l", "r", "z"].map(id => kindOf({ n: newC, l: learn, r: rev, z: later }[id], T)), ["new", "learn", "due", "later"]);
assert.deepEqual(counts([newC, learn, rev, later], T), { new: 1, learn: 1, due: 1, total: 4 });
assert.deepEqual(studyQueue([newC, rev, later, learn], T).map(c => c.id), ["l", "r", "n"]);
const nested = [card({ id: "a", subject: "endocrine::ADH" }), card({ id: "b", subject: "endocrine" }), card({ id: "c", subject: "chest" })];
const tree = deckTree(nested, T, ["Empty::Sub"]);
assert.deepEqual(tree.map(d => [d.path, d.counts.new, d.children.map(c => c.path)]), [["chest", 1, []], ["Empty", 0, ["Empty::Sub"]], ["endocrine", 2, ["endocrine::ADH"]]]);
assert.equal(pick(nested, "endocrine").length, 2); assert.equal(pick(nested, "endocrine::ADH").length, 1);
const nd = mem(); for (const c of nested) putCard(nd, c); addDeck(nd, "chest::old");
assert.ok(renameDeck(nd, "endocrine", "Endo")); assert.deepEqual(readCards(nd).map(c => c.subject).sort(), ["Endo", "Endo::ADH", "chest"]);
assert.ok(deleteDeck(nd, "Endo")); assert.deepEqual(readCards(nd).map(c => c.subject), ["chest"]);
const px = "data:image/jpeg;base64,/9j/4AAQ";
assert.ok(cleanCard({ subject: "s", front: "", frontImage: px, back: "b" })); // a picture can stand in for the text
assert.equal(cleanCard({ subject: "s", front: "", back: "b" }), null);
assert.equal(cleanCard({ subject: "s", front: "f", back: "b", backImage: "javascript:alert(1)" }).backImage, undefined);
assert.deepEqual(cleanCard({ subject: "s", front: "f", back: "b", highlights: ["x", "x", " "] }).highlights, ["x"]);
console.log("reminders ok");

import { paint, paintWith } from "../src/practice/cardHl.ts";
const hl = paintWith([], "left atrium", "g");
assert.deepEqual(hl, ["g:left atrium"]);
assert.deepEqual(paintWith(hl, "left atrium", "r"), ["r:left atrium"]); // another colour recolours
assert.deepEqual(paintWith(hl, "left atrium", "g"), []); // the same colour removes
assert.deepEqual(paint("The left atrium fills", ["left atrium", "r:fills"]).map(p => p.color), ["", "y", "", "r"]); // old unprefixed = yellow

// Groups: decks move in and out with their cards and schedules; nothing is ever merged or lost.
import { findDeck, moveDeck } from "../src/practice/cards.ts";
const gm = mem(), subj = () => readCards(gm).map(c => c.subject);
putCard(gm, { id: "1", subject: "ADH", front: "f", back: "b", due: 5, interval: 4320, reps: 3 }); putCard(gm, { id: "2", subject: "ADH::sub", front: "f", back: "b" }); putCard(gm, { id: "3", subject: "OBG", front: "f", back: "b" });
gm.setItem("medquest.flashcards.lastdeck", "ADH");
assert.ok(moveDeck(gm, "ADH", "endocrine")); // the group is made on the way
assert.deepEqual(subj(), ["endocrine::ADH", "endocrine::ADH::sub", "OBG"]);
assert.deepEqual([readCards(gm)[0].due, readCards(gm)[0].interval, readCards(gm)[0].reps], [5, 4320, 3]);
assert.equal(gm.getItem("medquest.flashcards.lastdeck"), "endocrine::ADH");
assert.equal(findDeck(gm, "adh"), "endocrine::ADH"); assert.equal(findDeck(gm, "New"), "New");
assert.equal(deckTree(readCards(gm), 10, readDeckNames(gm)).find(d => d.path === "endocrine").counts.total, 2);
for (const g of ["endocrine::ADH", "endocrine::ADH::sub", "endocrine"]) assert.equal(moveDeck(gm, "endocrine::ADH", g), false); // itself, its child, where it already is
assert.equal(moveDeck(gm, "endocrine", "endocrine::ADH"), false);
putCard(gm, { id: "4", subject: "adh", front: "f", back: "b" });
assert.equal(moveDeck(gm, "endocrine::ADH", ""), false); assert.equal(subj().length, 4); // the name is taken outside: no merge
assert.equal(moveDeck(gm, "OBG", "x".repeat(198)), false); // too long: the end would be cut off
removeCard(gm, "4"); assert.ok(moveDeck(gm, "endocrine::ADH", "")); assert.deepEqual(subj(), ["ADH", "ADH::sub", "OBG"]);
assert.ok(readDeckNames(gm).includes("endocrine")); // an emptied group stays
console.log("groups ok");

// Adding many cards at once: JSON in its usual shapes, or one "front | back" line each.
const { parseCards } = await import("../src/practice/cardImport.ts");
assert.deepEqual(parseCards('[{"front":"a","back":"b","lecture":"L1"}]'), [{ front: "a", back: "b", lecture: "L1" }]);
assert.deepEqual(parseCards('{"cards":[["q","a"]]}'), [{ front: "q", back: "a" }]);
assert.deepEqual(parseCards("```json\n[{\"q\":\"x\",\"a\":\"y\"}]\n```"), [{ front: "x", back: "y" }]);
assert.deepEqual(parseCards("a | b\n\nc\td | e"), [{ front: "a", back: "b" }, { front: "c", back: "d | e" }]);
assert.equal(parseCards("only a front"), null);
assert.equal(parseCards('[{"front":"a"}]'), null);
assert.equal(parseCards("[broken"), null);

{ // a deleted deck waits in the bin and comes back whole
  const { addDeck, deleteDeck, putCard, readBin, readCards, readDeckNames, restoreBin, emptyBin, removeCard } = await import("../src/practice/cards.ts");
  const { readGone } = await import("../src/cloud/syncGone.ts");
  const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  addDeck(s, "OBG");
  putCard(s, { id: "C-1", subject: "OBG::PROM", lecture: "", front: "q", back: "a", highlights: [], created: 1, due: 1, interval: 0, reps: 0 });
  deleteDeck(s, "OBG");
  assert.equal(readCards(s).length, 0);
  assert.equal(readBin(s)[0].cards.length, 1);
  assert.ok(restoreBin(s, readBin(s)[0].at));
  assert.equal(readCards(s)[0].front, "q");
  assert.deepEqual(readDeckNames(s), ["OBG"]);
  assert.deepEqual(readGone(s), []);
  removeCard(s, "C-1");
  emptyBin(s, readBin(s)[0].at);
  assert.equal(readBin(s).length, 0);
  addDeck(s, "Nh::OBG");
  putCard(s, { id: "C-2", subject: "Nh::OBG::PROM", lecture: "", front: "q2", back: "a", highlights: [], created: 1, due: 1, interval: 0, reps: 0 });
  const { ungroup } = await import("../src/practice/cards.ts");
  assert.ok(ungroup(s, "Nh"));
  assert.equal(readCards(s)[0].subject, "OBG::PROM");
  assert.ok(readDeckNames(s).includes("OBG"));
  console.log("bin ok");
}
// as pasted on an iPhone from an AI answer: words around it, curly quotes, a trailing comma, another list name
assert.deepEqual(parseCards('Here:\n{“flashcards”:[{“front”:“q”,“back”:“a”},]}'), [{ front: "q", back: "a" }]);
assert.deepEqual(parseCards('What is "x" [1] | a'), [{ front: 'What is "x" [1]', back: "a" }]);
