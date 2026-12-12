import assert from "node:assert/strict";
import { care, careDays } from "../src/hospital/care.ts";

const D = 86400000, start = new Date(2026, 11, 1, 9).getTime(), at = (d, h = 10) => start + d * D + (h - 9) * 3600000;
// First visit: Adam, day 1, nothing logged.
let c = care(null, [], start);
assert.equal(c.patient.first, "Adam"); assert.equal(c.day, 1); assert.equal(c.caredToday, false);
// Sessions before the patient arrived do not count; two sessions the same day count once.
assert.deepEqual(careDays([start - D, at(0), at(0, 15)], start).length, 1);
c = care(c.ward, [at(0)], at(0, 12));
assert.equal(c.day, 1); assert.equal(c.caredToday, true);
// Next day: day 2, not yet cared. A skipped day does not end the cycle.
c = care(c.ward, [at(0)], at(2));
assert.equal(c.day, 2); assert.equal(c.caredToday, false);
// Seven care days: complete on the seventh, next patient the day after.
const seven = [0, 1, 2, 3, 4, 5, 6].map(d => at(d));
c = care(c.ward, seven, at(6, 20));
assert.equal(c.day, 7); assert.equal(c.complete, true); assert.equal(c.patient.first, "Adam");
c = care(c.ward, seven, at(7));
assert.equal(c.patient.first, "Nour"); assert.equal(c.day, 1); assert.equal(c.previous.first, "Adam"); assert.equal(c.caredToday, false);
c = care(c.ward, [...seven, at(7, 11)], at(7, 12));
assert.equal(c.day, 1); assert.equal(c.caredToday, true); assert.equal(c.previous, undefined);
console.log("Hospital care cycle passed");
