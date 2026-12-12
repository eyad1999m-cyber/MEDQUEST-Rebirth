import assert from "node:assert/strict";
import { care, DEFAULT_LENGTH, transfusionTubes } from "../src/hospital/care.ts";

const start = new Date(2026, 11, 1, 9).getTime();
const at = (d, h = 10) => { const t = new Date(start); t.setDate(t.getDate() + d); t.setHours(h, 0, 0, 0); return t.getTime(); };
const midnight = d => { const t = new Date(start); t.setDate(t.getDate() + d); t.setHours(0, 0, 0, 0); return t.getTime(); };
assert.equal(DEFAULT_LENGTH, 4);

// Arrival: Adam, Stable, nothing done; a missed today is covered by grace, so the drop is two midnights away.
let c = care(null, [], start);
assert.equal(c.patient.first, "Adam"); assert.equal(c.condition, "Stable"); assert.equal(c.done, 0);
assert.equal(c.declineAt, midnight(2));
const w = c.ward;

// A session today: care day 1, Improving. Two sessions the same day count once.
c = care(w, [at(0), at(0, 15)], at(0, 16));
assert.equal(c.done, 1); assert.equal(c.caredToday, true); assert.equal(c.condition, "Improving");
assert.equal(c.declineAt, midnight(3));

// One missed day (grace): no change, and today is now the last day before a drop.
c = care(w, [at(0)], at(2, 9));
assert.equal(c.condition, "Improving"); assert.equal(c.declineAt, midnight(3));
// Each further missed day lowers one step, never below Critical.
assert.equal(care(w, [at(0)], at(3)).condition, "Stable");
assert.equal(care(w, [at(0)], at(5)).condition, "Critical");
assert.equal(care(w, [at(0)], at(30)).condition, "Critical");
// Free recovery: a session lifts a Critical patient one step.
assert.equal(care(w, [at(0), at(30)], at(30, 12)).condition, "Weak");

// Four care days discharge the patient (Recovered); Nour arrives the next day.
const four = [0, 1, 2, 3].map(d => at(d));
c = care(w, four, at(3, 20));
assert.equal(c.complete, true); assert.equal(c.condition, "Recovered"); assert.equal(c.declineAt, null);
c = care(c.ward, four, at(4));
assert.equal(c.patient.first, "Nour"); assert.equal(c.done, 0); assert.equal(c.previous.first, "Adam"); assert.equal(c.condition, "Stable");

// The cycle length is a setting.
c = care({ ...w, length: 6 }, four, at(3, 20));
assert.equal(c.length, 6); assert.equal(c.complete, false); assert.equal(c.done, 4);

// Blood transfusion: only on a day back after a missed day, once per cycle; lifts one step,
// forgives the absence, and never counts as a care day.
assert.equal(care(w, [at(0)], at(1)).canTransfuse, false);
c = care(w, [at(0)], at(2, 9));
assert.equal(c.missed, 1); assert.equal(c.canTransfuse, true);
c = care(w, [at(0)], at(5));
assert.equal(c.condition, "Critical"); assert.equal(c.missed, 4); assert.equal(c.canTransfuse, true);
const treated = { ...w, transfusion: at(5, 9) };
c = care(treated, [at(0)], at(5, 11));
assert.equal(c.condition, "Weak"); assert.equal(c.done, 1); assert.equal(c.missed, 4); assert.equal(c.transfused, true); assert.equal(c.canTransfuse, false);
// The next missed day is covered by grace again; after that the decline goes on.
assert.equal(care(treated, [at(0)], at(6)).condition, "Weak");
assert.equal(care(treated, [at(0)], at(7)).condition, "Weak");
assert.equal(care(treated, [at(0)], at(8)).condition, "Critical");
// Coming back and studying today still allows the transfusion; each lifts one step.
c = care(w, [at(0), at(5, 8)], at(5, 9));
assert.equal(c.caredToday, true); assert.equal(c.missed, 4); assert.equal(c.canTransfuse, true); assert.equal(c.condition, "Weak");
assert.equal(care(treated, [at(0), at(5, 8)], at(5, 11)).condition, "Stable");
// A new patient starts without the previous patient's transfusion.
c = care(care({ ...w, transfusion: at(1) }, four, at(3, 20)).ward, four, at(4));
assert.equal(c.patient.first, "Nour"); assert.equal(c.transfused, false); assert.equal(c.ward.transfusion, undefined);

// Tubes for a transfusion: today's unused tubes only, oldest first, until they reach 2 hours.
const tube = (id, minutes, t) => ({ id, minutes, completedAt: t });
const tubes = [tube("a", 30, at(4)), tube("b", 50, at(5, 8)), tube("c", 25, at(5, 9)), tube("d", 30, at(5, 10)), tube("e", 30, at(5, 11)), tube("f", 90, at(5, 12))];
let pick = transfusionTubes(tubes, { c: { at: 1 } }, at(5, 13));
assert.deepEqual(pick.ids, ["b", "d", "e", "f"]); assert.equal(pick.minutes, 200); assert.equal(pick.enough, true);
pick = transfusionTubes(tubes.slice(0, 4), {}, at(5, 13));
assert.deepEqual(pick.ids, ["b", "c", "d"]); assert.equal(pick.minutes, 105); assert.equal(pick.enough, false);
console.log("Hospital care rules passed");
