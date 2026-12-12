import assert from "node:assert/strict";
import { care, DEFAULT_LENGTH } from "../src/hospital/care.ts";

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

// Medicine: only when Critical or Weak, lifts one step, never counts as a care day, once per cycle.
assert.equal(care(w, [at(0)], at(2, 9)).canTreat, false);
c = care(w, [at(0)], at(5));
assert.equal(c.condition, "Critical"); assert.equal(c.canTreat, true);
const treated = { ...w, medicine: at(5) };
c = care(treated, [at(0)], at(5, 11));
assert.equal(c.condition, "Weak"); assert.equal(c.done, 1); assert.equal(c.medicineUsed, true); assert.equal(c.canTreat, false);
// It does not stop a later decline; studying is still the way forward.
assert.equal(care(treated, [at(0)], at(6)).condition, "Weak");
assert.equal(care(treated, [at(0)], at(7)).condition, "Critical");
assert.equal(care(treated, [at(0), at(6)], at(6, 12)).condition, "Stable");
// A new patient starts without the previous patient's medicine.
c = care(care({ ...w, medicine: at(1) }, four, at(3, 20)).ward, four, at(4));
assert.equal(c.patient.first, "Nour"); assert.equal(c.medicineUsed, false); assert.equal(c.ward.medicine, undefined);
console.log("Hospital care rules passed");
