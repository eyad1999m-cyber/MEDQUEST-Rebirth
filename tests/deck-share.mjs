import assert from "node:assert/strict";
import { packDeck, unpackDeck, MAX_CARDS } from "../src/practice/deckShare.ts";

const card = (subject, front, extra = {}) => ({ id: "c" + front, subject, lecture: "L1", front, back: "back " + front, highlights: ["x"], due: 5, interval: 4320, reps: 7, created: 1, ...extra });
const cards = [card("endocrine", "a"), card("endocrine::ADH", "b", { frontImage: "data:image/png;base64,AAAA" }), card("cardio", "c")];
const sent = packDeck(cards, "endocrine");
assert.equal(sent.deck, "endocrine");
assert.deepEqual(sent.cards.map(c => [c.path, c.front]), [["", "a"], ["ADH", "b"]]);
assert.ok(!("due" in sent.cards[0]) && !("reps" in sent.cards[0]), "no schedule travels");
assert.equal(packDeck(cards, "endocrine::ADH").deck, "ADH");
assert.equal(packDeck(cards, "nothing"), "empty");
assert.equal(packDeck(Array.from({ length: MAX_CARDS + 1 }, (_, i) => card("big", "q" + i)), "big"), "too_many");
assert.equal(packDeck([card("fat", "f", { frontImage: "data:image/png;base64," + "A".repeat(3_600_000) })], "fat"), "too_big");

const got = unpackDeck(sent.cards, sent.deck, "Dana", 1000);
assert.equal(got.length, 2);
assert.deepEqual(got.map(c => c.subject), ["endocrine (from Dana)", "endocrine (from Dana)::ADH"]);
assert.ok(got.every(c => c.reps === 0 && c.interval === 0 && c.due === 1000 && c.id.startsWith("C-")), "fresh schedule, new ids");
assert.equal(got[1].frontImage, "data:image/png;base64,AAAA");
assert.deepEqual(got[0].highlights, ["x"]);
// Junk from the server is dropped, never thrown.
assert.deepEqual(unpackDeck("nope", "d", "S"), []);
assert.equal(unpackDeck([{ front: "q" }, null, 5, { front: "q", back: "a" }], "d", "S").length, 1);
console.log("deck share ok");
