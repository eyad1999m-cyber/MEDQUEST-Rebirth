import assert from "node:assert/strict";
import { cleanCard, decks, intervalLabel, nextInterval, pick, putCard, rate, readCards, removeCard } from "../src/practice/cards.ts";

const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const fresh = { interval: 0 };

// Anki-like steps for a new card, as the owner described them.
assert.deepEqual(["again", "hard", "good", "easy"].map(g => nextInterval(fresh, g)), [1, 10, 1440, 4320]);
assert.equal(intervalLabel(10), "10m"); assert.equal(intervalLabel(1440), "1d"); assert.equal(intervalLabel(4320), "3d");
// A card that is already a day old grows.
assert.equal(nextInterval({ interval: 1440 }, "good"), 2880);
assert.equal(nextInterval({ interval: 1440 }, "easy"), 4320);
assert.equal(nextInterval({ interval: 4320 }, "easy"), 12960);
assert.equal(nextInterval({ interval: 4320 }, "hard"), 5760);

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
assert.equal(r.reps, 1); assert.equal(r.due, now + 1440 * 60_000);
removeCard(s, "a"); assert.equal(readCards(s).length, 1);
console.log("flashcards ok");
