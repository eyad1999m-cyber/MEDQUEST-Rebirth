import assert from "node:assert/strict";
import { dueStations, rateStation, shelves } from "../src/hospital/palace.ts";

const now = 1_000_000_000_000, day = 86_400_000;
const p = (id, topic, room, review = {}) => ({ id, subject: "OBGYN", topic, title: id, room, review, data: { intro: "", sections: [], stations: [1, 2, 3].map((n) => ({ n })) } });
let review = rateStation({}, 1, "good", now);
assert.deepEqual(review[1], { interval: 1440, due: now + day });
review = rateStation(review, 2, "again", now);
assert.deepEqual(dueStations(p("a", "x", "room", review), now).map((s) => s.n), [3], "answered places rest, new ones are due");
assert.deepEqual(dueStations(p("a", "x", "room", review), now + 60_000).map((s) => s.n), [2, 3], "Again is back after a minute");
assert.equal(rateStation(review, 1, "good", now + day)[1].interval, 2880, "the gap grows");
const list = [p("prom", "Complications", "room"), p("sheehan", "Bleeding", "lab"), p("aph", "Bleeding", "room")];
assert.deepEqual(shelves(list).map((s) => [s.topic, s.palaces.map((x) => x.id)]), [["Bleeding", ["sheehan", "aph"]], ["Complications", ["prom"]]]);
assert.deepEqual(shelves(list, "lab").map((s) => s.topic), ["Bleeding"], "one room only");
console.log("palace: passed");
