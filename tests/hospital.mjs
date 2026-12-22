import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { person, portrait } from "../src/hospital/people.ts";
import { growth, hospitalStorage, keepWard, mergeCare, mergeHospital, packCare, packHospital, switchHospital } from "../src/hospital/share.ts";
import { ADDED, addPatient, MAX_ADDED, mergeAdded, readAdded, removePatient } from "../src/hospital/added.ts";
import { readLevels } from "../src/hospital/departments.ts";
import { pickSky, readSky } from "../src/hospital/sky.ts";
import { pickLook, readLook, readRoom, readSpots, shownRoom, roomPrice, upgradeRoom, upgradeSpot } from "../src/hospital/room.ts";
import { care, dayPassed, DEFAULT_LENGTH, givePotion, nextPatient, readHistory, readWard, stayDays, transfusionTubes, visit, writeWard } from "../src/hospital/care.ts";

const start = new Date(2026, 11, 1, 9).getTime();
const at = (d, h = 10) => { const t = new Date(start); t.setDate(t.getDate() + d); t.setHours(h, 0, 0, 0); return t.getTime(); };
const midnight = d => { const t = new Date(start); t.setDate(t.getDate() + d); t.setHours(0, 0, 0, 0); return t.getTime(); };
assert.equal(DEFAULT_LENGTH, 7);
assert.deepEqual([0, 24, 25, 50, 75, 100].map(stayDays), [7, 7, 6, 5, 4, 3]);

// Arrival: blood 100%, the arrival counts as today's visit, so the drop is two midnights away.
let c = care(null, [], start);
assert.equal(c.length, 7); assert.ok(Number.isInteger(c.ward.who));
c = care({ patient: 0, since: start, length: 4 }, [], start); // a record from before patients were random is Adam
assert.equal(c.patient.first, "Adam"); assert.equal(c.condition, "Healthy"); assert.equal(c.blood, 100);
assert.equal(c.visitedToday, true); assert.equal(c.declineAt, midnight(2));
const w = c.ward;

// Each day with no visit drops 25%: 75, 50, 25, then the patient dies.
assert.equal(care(w, [], at(1)).declineAt, midnight(2)); // not visited yet today
assert.equal(care(w, [], at(2)).blood, 75); assert.equal(care(w, [], at(2)).condition, "Tired");
assert.equal(care(w, [], at(3)).blood, 50); assert.equal(care(w, [], at(4)).condition, "Critical");
c = care(w, [], at(5));
assert.equal(c.died, true); assert.equal(c.condition, "Died"); assert.equal(c.blood, 0); assert.equal(c.declineAt, null);
assert.equal(care(w, [], at(30)).died, true);

// A visit (tapping the patient) keeps the blood level; it does not raise it.
let v = visit(visit(w, at(1)), at(1, 20));
assert.deepEqual(v.visits.length, 1);
c = care(v, [], at(1, 21));
assert.equal(c.blood, 100); assert.equal(c.visitedToday, true); assert.equal(c.declineAt, midnight(3));
v = visit(w, at(2));
assert.equal(care(v, [], at(2, 12)).blood, 75); // day 1 was missed
assert.equal(care(v, [], at(4)).blood, 50); // day 3 missed after the visit

// A focus session counts as a visit and a care day, and gives back 25%.
c = care(w, [at(2)], at(2, 12));
assert.equal(c.done, 1); assert.equal(c.caredToday, true); assert.equal(c.blood, 100);
assert.equal(care(w, [at(4)], at(4, 12)).blood, 50); // 25% after three missed days, +25%

// Four care days discharge this patient; the next one arrives the day after.
const four = [0, 1, 2, 3].map(d => at(d));
c = care(w, four, at(3, 20));
assert.equal(c.complete, true); assert.equal(c.condition, "Recovered"); assert.equal(c.declineAt, null);
c = care(c.ward, four, at(4));
assert.equal(c.ward.patient, 1); assert.equal(c.done, 0); assert.equal(c.previous.first, "Adam"); assert.equal(c.blood, 100);

// After a death the player receives the next patient.
c = care(nextPatient(w, at(6)), [], at(6, 11));
assert.equal(c.ward.patient, 1); assert.equal(c.previous.first, "Adam"); assert.equal(c.died, false); assert.equal(c.blood, 100); assert.equal(c.ward.lost, true);

// A longer stay needs more care days; a grown hospital shortens it for the patient already in care.
c = care({ ...w, length: 6 }, four, at(3, 20));
assert.equal(c.length, 6); assert.equal(c.complete, false); assert.equal(c.done, 4);
c = care({ ...w, length: 7 }, [at(0), at(1)], at(3, 9), 5); assert.equal(c.length, 5); assert.equal(c.ward.length, 5);
c = care({ ...w, length: 7 }, four, at(4, 9), 3); assert.equal(c.length, 5); assert.equal(c.complete, false); // still needs today's care
c = care({ ...w, length: 7 }, four, at(3, 20), 3); assert.equal(c.complete, true); // cared today: goes home today
assert.equal(care({ ...w, length: 7 }, [], at(6), 3).died, true); // an upgrade does not bring anyone back

// A potion: only after a missed day, fills the blood and forgives the absence; study on another device counts.
assert.equal(care(w, [], at(1)).canPotion, false);
c = care(w, [], at(4)); assert.equal(c.canPotion, true); assert.equal(c.blood, 25); assert.equal(c.absent, 3);
c = care(givePotion(c.ward, at(4)), [], at(4, 11));
assert.equal(c.blood, 100); assert.equal(c.canPotion, false); assert.equal(c.canTransfuse, false); assert.equal(c.visitedToday, true);
assert.equal(care(c.ward, [], at(6)).blood, 75);
c = care({ ...w, cares: ["2026-12-1", "2026-12-2"] }, [], at(1, 20)); assert.equal(c.done, 2); assert.equal(c.caredToday, true);
assert.equal(care(dayPassed(dayPassed(w)), [], at(0)).blood, 75); // the test tool: arrived two days ago, missed yesterday

// Blood transfusion: only on a day back after a missed day, once per patient; gives back 25% and
// forgives the absence, and never counts as a care day.
assert.equal(care(w, [], at(1)).canTransfuse, false);
c = care(w, [], at(3, 9));
assert.equal(c.missed, 2); assert.equal(c.canTransfuse, true); assert.equal(c.blood, 50);
const treated = { ...w, transfusion: at(3, 9) };
c = care(treated, [], at(3, 11));
assert.equal(c.blood, 75); assert.equal(c.done, 0); assert.equal(c.transfused, true); assert.equal(c.canTransfuse, false);
// Coming back and studying today still allows the transfusion.
c = care(w, [at(3, 8)], at(3, 9));
assert.equal(c.caredToday, true); assert.equal(c.canTransfuse, true); assert.equal(c.blood, 75);
assert.equal(care(treated, [at(3, 8)], at(3, 9)).blood, 100);
// A new patient starts without the previous patient's transfusion.
c = care(care({ ...w, transfusion: at(1) }, four, at(3, 20)).ward, four, at(4));
assert.equal(c.ward.patient, 1); assert.equal(c.transfused, false); assert.equal(c.ward.transfusion, undefined);

// Tubes for a transfusion: today's unused tubes only, oldest first, until they reach 2 hours.
const tube = (id, minutes, t) => ({ id, minutes, completedAt: t });
const tubes = [tube("a", 30, at(4)), tube("b", 50, at(5, 8)), tube("c", 25, at(5, 9)), tube("d", 30, at(5, 10)), tube("e", 30, at(5, 11)), tube("f", 90, at(5, 12))];
let pick = transfusionTubes(tubes, { c: { at: 1 } }, at(5, 13));
assert.deepEqual(pick.ids, ["b", "d", "e", "f"]); assert.equal(pick.minutes, 200); assert.equal(pick.enough, true);
pick = transfusionTubes(tubes.slice(0, 4), {}, at(5, 13));
assert.deepEqual(pick.ids, ["b", "c", "d"]); assert.equal(pick.minutes, 105); assert.equal(pick.enough, false);
console.log("Hospital care rules passed");

// Statistics: history of patients who left the ward, plus the current one.
{
  const { hospitalStats, logOutcome, readHistory } = await import("../src/hospital/care.ts");
  const mem = new Map(), st = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const dead = { patient: 0, since: start, length: 4 }; // no visits: last day alive is day 4, shown dead on day 5
  logOutcome(st, dead, [], at(7)); logOutcome(st, dead, [], at(8));
  assert.deepEqual(readHistory(st), [{ patient: 0, since: start, end: midnight(4), died: true, cares: 0, absent: 4 }], "logged once, ends on the last day alive");
  const next = nextPatient(dead, at(7), 4);
  const cured = [at(7), at(8), at(9), at(10)]; // 4 care days: discharged on day 10
  assert.equal(care(next, cured, at(10, 20)).complete, true);
  logOutcome(st, next, cured, at(11));
  logOutcome(st, { patient: 2, since: at(11) }, [], at(11)); // still in care: not logged
  assert.equal(readHistory(st).length, 2);
  assert.deepEqual(hospitalStats(readHistory(st), null, at(11)), { days: 5 + 4, discharged: 1, died: 1 });
  const now = care({ patient: 2, since: at(11) }, [], at(12));
  assert.deepEqual(hospitalStats(readHistory(st), now, at(12)), { days: 11, discharged: 1, died: 1 }, "current patient: 2 days so far");
  assert.deepEqual(hospitalStats([], care(dead, [], at(9)), at(9)), { days: 5, discharged: 0, died: 1 }, "dead patient still in the ward counts");
  mem.set("medquest.hospital.history.v1", "{bad"); assert.deepEqual(readHistory(st), []);
}

// Patient room: each part upgrades on its own, only with enough coins, up to level 3.
{
  const mem = new Map(), st = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const studied = [{ minutes: 900 }]; // 900 coins
  assert.deepEqual(readRoom(st), { left: 1, right: 1, floor: 1 });
  assert.deepEqual(upgradeRoom(st, studied, "right"), { left: 1, right: 2, floor: 1 });
  assert.deepEqual(upgradeRoom(st, studied, "right"), { left: 1, right: 3, floor: 1 });
  assert.equal(upgradeRoom(st, studied, "right"), null); // top level
  assert.equal(upgradeRoom(st, studied, "left"), null); // no coins left
  assert.equal(roomPrice(2) + roomPrice(3), 900);
  mem.set("medquest.hospital.room.v1", '{"left":9,"floor":"2"}');
  assert.deepEqual(readRoom(st), { left: 1, right: 1, floor: 1 });
}
console.log("Patient room upgrade rules passed");

// Equipment spots: each level replaces the last one and waits for its department.
{
  const mem = new Map(), st = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  const studied = [{ minutes: 1000 }];
  assert.equal(upgradeSpot(st, studied, "care"), null); // Pharmacy not open
  assert.equal(upgradeSpot(st, studied, "table").table, 1);
  assert.equal(upgradeSpot(st, studied, "table"), null); // level 2 needs Reception level 2
  mem.set("medquest.hospital.departments.v1", '{"reception":3,"icu":1}');
  assert.equal(upgradeSpot(st, studied, "table").table, 2);
  assert.equal(upgradeSpot(st, studied, "table").table, 3);
  assert.equal(upgradeSpot(st, [{ minutes: 9000 }], "table"), null); // top level
  assert.equal(upgradeSpot(st, studied, "nope"), null);
  mem.set("medquest.hospital.devices.v1", '{"table":9,"care":2}');
  assert.deepEqual(readSpots(st), { table: 0, care: 2, machine: 0 });
  assert.equal(upgradeSpot(st, studied, "care"), null); // 200 coins left, the ventilator costs 900
}
// Owned things are swapped freely, never above what is owned; a new purchase is shown at once.
{
  const mk = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const st = mk(), rich = [{ minutes: 5000 }];
  upgradeRoom(st, rich, "left"); pickLook(st, "left", 1); assert.equal(shownRoom(st).room.left, 1); assert.equal(readRoom(st).left, 2);
  upgradeRoom(st, rich, "left"); assert.equal(shownRoom(st).room.left, 3);
  pickLook(st, "floor", 3); assert.equal(shownRoom(st).room.floor, 1);
  upgradeSpot(st, rich, "table"); pickLook(st, "table", 0); assert.equal(shownRoom(st).spots.table, 0); assert.equal(readSpots(st).table, 1);
  const other = mk(); mergeHospital(other, JSON.parse(JSON.stringify(packHospital(st))));
  assert.deepEqual(shownRoom(other), shownRoom(st)); assert.deepEqual(shownRoom(hospitalStorage(packHospital(st))), shownRoom(st));
  st.setItem("medquest.hospital.look.v1", '{"at":"x","pick":{"left":0,"nope":2,"care":"1"}}'); assert.deepEqual(readLook(st), { at: 0, pick: {} });
}
console.log("Room equipment rules passed");

// Atmospheres are bought once, then switched for free; a damaged record is a plain day.
{
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  const coins = [{ minutes: 700 }];
  assert.deepEqual(readSky(st), { on: "day", owned: ["day"] });
  assert.equal(pickSky(st, [], "night"), null); assert.equal(readSky(st).on, "day");
  assert.deepEqual(pickSky(st, coins, "night"), { on: "night", owned: ["day", "night"] });
  assert.equal(pickSky(st, coins, "rain"), null); // 100 coins left
  assert.equal(pickSky(st, coins, "day").on, "day"); assert.equal(pickSky(st, coins, "night").on, "night");
  m.set("medquest.hospital.sky.v1", '{"on":"rain","owned":["x"]}'); assert.deepEqual(readSky(st), { on: "day", owned: ["day"] });
  m.set("medquest.hospital.sky.v1", "{bad"); assert.equal(readSky(st).on, "day");
  console.log("Atmosphere rules passed");
}

// The account copy: packs, shows to friends with bad values ignored, and merges by the higher level.
{
  const store = o => { const m = new Map(Object.entries(o)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const D = "medquest.hospital.departments.v1", S = "medquest.hospital.sky.v1", W = "medquest.hospital.v1";
  const a = store({ [D]: '{"lab":3,"er":1}', [S]: '{"on":"night","owned":["night"]}', [W]: '{"patient":1,"since":5,"visits":["2026-1-1"]}' });
  const packed = JSON.parse(JSON.stringify(packHospital(a)));
  assert.deepEqual(packed.ward, { patient: 1, since: 5 });
  assert.deepEqual(readLevels(hospitalStorage(packed)), readLevels(a)); assert.equal(readSky(hospitalStorage(packed)).on, "night");
  assert.deepEqual(readLevels(hospitalStorage({ departments: { lab: 99 }, room: "x" })), readLevels(store({}))); assert.equal(growth(hospitalStorage(null)).open, 1);
  assert.deepEqual(growth(a), { open: 3, of: 8, percent: 21 });
  const b = store({ [D]: '{"lab":1,"pharmacy":2}' });
  mergeHospital(b, packed);
  const l = readLevels(b); assert.equal(l.lab, 3); assert.equal(l.pharmacy, 2); assert.equal(l.er, 1);
  assert.equal(readSky(b).on, "night"); // a device with no choice yet takes the saved one
  mergeHospital(b, {}); assert.equal(readLevels(b).lab, 3); // an empty account copy takes nothing away
  // Another student signs in on this device: each keeps their own hospital.
  b.removeItem = k => b.setItem(k, "{}");
  switchHospital(b, "ali", "sara"); assert.equal(readLevels(b).lab, 0);
  mergeHospital(b, { departments: { er: 2 } }); switchHospital(b, "sara", "ali");
  assert.equal(readLevels(b).lab, 3); assert.equal(readLevels(b).er, 1);
  switchHospital(b, "ali", "sara"); assert.equal(readLevels(b).er, 2);
  console.log("Shared hospital rules passed");

  // The patient on two devices: visits and care days add up, the newer patient wins, the archive is joined.
  const pc = store({}), phone = store({});
  writeWard(pc, { patient: 0, since: start, who: 5, length: 7, visits: ["2026-12-2"] });
  keepWard(pc, [at(0)], at(1)); assert.deepEqual(readWard(pc).cares, ["2026-12-1"]);
  keepWard(phone, [], at(1)); mergeCare(phone, packCare(pc)); assert.equal(readWard(phone).who, 5); // the older arrival is the real patient
  writeWard(phone, visit(readWard(phone), at(2))); mergeCare(pc, packCare(phone));
  assert.deepEqual(readWard(pc).visits, ["2026-12-2", "2026-12-3"]); assert.equal(care(readWard(pc), [], at(3)).blood, 100);
  writeWard(phone, nextPatient(readWard(phone), at(9))); mergeCare(pc, packCare(phone)); assert.equal(readWard(pc).patient, 1);
  mergeCare(phone, packCare(pc)); assert.equal(readWard(phone).patient, 1);
  const cured = store({}); writeWard(cured, { patient: 0, since: start, who: 9, length: 3 });
  assert.equal(keepWard(cured, [at(0), at(1), at(2)], at(3)).ward.patient, 1);
  assert.deepEqual(readHistory(cured), [{ patient: 0, since: start, end: midnight(2), died: false, who: 9, cares: 3, absent: 0 }]);
  mergeCare(pc, packCare(cured)); mergeCare(pc, packCare(cured)); assert.equal(readHistory(pc).length, 1);
  mergeCare(pc, { ward: "x", history: [1, null] }); assert.equal(readWard(pc).patient, 1); // damaged copies change nothing
  // Patients written by hand: checked, joined across devices, and a deleted one stays deleted.
  const own = (id, more) => ({ id, name: " منى ", illness: "Asthma", sex: "female", hair: "ginger", blood: "A-", state: "Recovered", age: 30, ...more });
  const desk = store({}), tab = store({});
  assert.ok(addPatient(desk, own(1))); assert.equal(readAdded(desk)[0].name, "منى");
  for (const bad of [{ name: "  " }, { age: 121 }, { age: NaN }, { blood: "C" }, { sex: "x" }, { state: "" }]) assert.ok(!addPatient(desk, own(2, bad)));
  addPatient(tab, own(3)); mergeCare(tab, packCare(desk)); assert.deepEqual(readAdded(tab).map(a => a.id), [1, 3]);
  removePatient(tab, 1); mergeCare(desk, packCare(tab)); mergeCare(tab, packCare(desk));
  assert.deepEqual([readAdded(desk).map(a => a.id), readAdded(tab).map(a => a.id)], [[3], [3]]);
  mergeAdded(desk, "x"); assert.equal(readAdded(desk).length, 1); assert.equal(readHistory(desk).length, 0);
  const full = store({}); for (let i = 1; i <= MAX_ADDED; i++) assert.ok(addPatient(full, own(i))); assert.ok(!addPatient(full, own(999))); assert.ok(full.getItem(ADDED));
  const people = Array.from({ length: 200 }, (_, i) => person({ patient: i, who: i * 7919 }));
  assert.equal(new Set(people.map(p => p.hair)).size, 5); assert.ok(people.filter(p => p.sex === "male").length > 60 && people.filter(p => p.sex === "female").length > 60);
  assert.ok(new Set(people.map(p => p.name)).size > 150); assert.deepEqual(person({ patient: 3, who: 42 }), person({ patient: 8, who: 42 }));
  for (const p of people) for (const m of ["asleep", "awake", "happy", "tired", "weak", "critical", "stand"]) for (const f of portrait(p, m)) assert.ok(existsSync("public" + f), f);
  console.log("Patients and account copy passed");
}
