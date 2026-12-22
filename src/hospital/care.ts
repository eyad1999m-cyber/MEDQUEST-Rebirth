// Patient care (owner spec 10.2, owner rules 2026-12-12 and 2026-12-22). The patient's blood level starts at 100%.
// Every calendar day without a visit (tapping the patient) or a completed focus session drops it by
// 25%: 75%, 50%, 25%, and with the fourth missed day the patient dies. A day with a focus session is a
// care day and gives back 25%. A patient goes home after 7 care days, fewer in a hospital that has grown.
import { person, randomWho, type Person } from "./people.ts";
export const DEFAULT_LENGTH = 7, SHORTEST = 4, STAY_STEP = 30;
/** Care days a patient needs in a hospital built this far: one fewer for every 30%, so 7 at the start and 4 from 90%. */
export const stayDays = (percent: number) => Math.max(SHORTEST, DEFAULT_LENGTH - Math.floor(percent / STAY_STEP));
/** Index = blood level in quarters (0 = died, 4 = 100%). */
export const conditions = ["Died", "Critical", "Weak", "Tired", "Healthy", "Recovered"] as const;
export type Condition = (typeof conditions)[number];
const FULL = 4, RECOVERED = 5;

/** who: the person (people.ts). visits: days (local "Y-M-D") the player tapped the patient. cares: days with a focus
    session, kept here so other devices know them. transfusion: when blood was given (once per patient). potions: days a
    potion was given. lost: the previous patient died. before: the previous patient. */
export type Ward = {
  patient: number; since: number; who?: number; length?: number; transfusion?: number; visits?: string[]; cares?: string[]; potions?: string[];
  lost?: true; before?: { patient: number; who?: number };
};
const KEY = "medquest.hospital.v1";

export function readWard(storage: Storage): Ward | null {
  try { return checkWard(JSON.parse(storage.getItem(KEY) ?? "null")); } catch { return null; }
}
/** Keeps only valid values of a saved ward; null when it is not a ward. */
export function checkWard(w: any): Ward | null {
  if (!w || !Number.isSafeInteger(w.patient) || w.patient < 0 || !Number.isFinite(w.since)) return null;
  const who = (n: unknown) => (Number.isSafeInteger(n) ? { who: n as number } : {});
  const days = (k: "visits" | "cares" | "potions") => {
    const list = Array.isArray(w[k]) ? w[k].filter((v: unknown) => typeof v === "string") : [];
    return list.length ? { [k]: list as string[] } : {};
  };
  return {
    patient: w.patient, since: w.since, ...who(w.who),
    // 3 was the shortest stay before; patients promised that keep it.
    ...(Number.isInteger(w.length) && w.length >= 3 && w.length <= DEFAULT_LENGTH ? { length: w.length } : {}),
    ...(Number.isFinite(w.transfusion) ? { transfusion: w.transfusion } : {}),
    ...days("visits"), ...days("cares"), ...days("potions"),
    ...(w.lost === true ? { lost: true } : {}),
    ...(Number.isSafeInteger(w.before?.patient) && w.before.patient >= 0 ? { before: { patient: w.before.patient, ...who(w.before.who) } } : {}),
  };
}
export const writeWard = (storage: Storage, w: Ward) => storage.setItem(KEY, JSON.stringify(w));

const key = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };

/** Logs today's visit (the player tapped the patient). */
export const visit = (w: Ward, now: number): Ward =>
  w.visits?.includes(key(now)) ? w : { ...w, visits: [...(w.visits ?? []), key(now)].slice(-60) };
/** Test tool: moves the patient one day into the past, as if a day went by without a visit. */
export function dayPassed(w: Ward): Ward {
  const back = (list?: string[]) => list?.map(d => { const [y, m, n] = d.split("-").map(Number); return key(new Date(y, m - 1, n - 1).getTime()); });
  return JSON.parse(JSON.stringify({ ...w, since: addDays(w.since, -1), transfusion: w.transfusion && addDays(w.transfusion, -1), visits: back(w.visits), cares: back(w.cares), potions: back(w.potions) }));
}
/** Gives a potion today: the blood is full again and the absence is forgiven. */
export const givePotion = (w: Ward, now: number): Ward => visit({ ...w, potions: [...(w.potions ?? []), key(now)] }, now);
const arrive = (last: Ward, since: number, length: number): Ward =>
  ({ patient: last.patient + 1, since, who: randomWho(), length, before: { patient: last.patient, ...(last.who === undefined ? {} : { who: last.who }) } });
/** After a death the player receives the next patient. */
export const nextPatient = (w: Ward, now: number, stay = DEFAULT_LENGTH): Ward => ({ ...arrive(w, now, stay), lost: true });

export type Care = {
  ward: Ward;
  patient: Person;
  length: number;
  /** Care days done in this cycle. */
  done: number;
  caredToday: boolean;
  /** Visited today (tapped the patient or finished a focus session). */
  visitedToday: boolean;
  /** All care days are done (the last one today); the next patient arrives tomorrow. */
  complete: boolean;
  died: boolean;
  condition: Condition;
  /** Blood level, 0 to 100 in steps of 25. */
  blood: number;
  /** When the blood drops next without a visit (null once the cycle is over). */
  declineAt: number | null;
  previous?: Person;
  /** All days missed with this patient so far. */
  absent: number;
  /** Days missed in a row before today. A transfusion can be given on the day the player comes back. */
  missed: number;
  /** Day the patient died or was discharged (start of day), null while in care. */
  end: number | null;
  /** A blood transfusion was already given to this patient. */
  transfused: boolean;
  /** A transfusion can be given today: the player is back after a missed day and has not used it yet. */
  canTransfuse: boolean;
  /** A potion can be given today: the player is back after a missed day. */
  canPotion: boolean;
};

function run(w: Ward, completed: number[], now: number) {
  const length = w.length ?? DEFAULT_LENGTH, studied = new Set([...(w.cares ?? []), ...completed.filter(t => t >= w.since).map(key)]), today = startOfDay(now);
  const visits = new Set([...(w.visits ?? []), key(w.since)]); // arriving counts as a visit
  const cares: string[] = [], transfusion = w.transfusion !== undefined && w.transfusion >= w.since ? startOfDay(w.transfusion) : null;
  let done = 0, blood = FULL, missed = 0, lastCare = -1, caredToday = false, away = 0, absent = 0, died = false, d = startOfDay(w.since);
  for (; d <= today && done < length; d = addDays(d, 1)) {
    if (d === today) away = missed; // missed days before today, kept after today's visit
    const cared = studied.has(key(d));
    if (cared) {
      done++; lastCare = d; cares.push(key(d)); blood = Math.min(FULL, blood + 1); // free recovery: a care day gives back 25%
      if (d === today) caredToday = true;
    }
    if (cared || visits.has(key(d))) missed = 0;
    else if (d < today) {
      missed++; absent++;
      if (--blood <= 0) { died = true; break; }
    }
    if (d === transfusion) { blood = Math.min(FULL, blood + 1); missed = 0; } // gives back 25% and forgives the absence
    if (w.potions?.includes(key(d))) { blood = FULL; missed = 0; }
  }
  const end = died ? d : done >= length ? lastCare : null; // day of death or discharge
  return { length, done, cares, absent, blood, died, end, missed, away, lastCare, caredToday, visitedToday: caredToday || visits.has(key(today)) };
}

/** Works out the patient's state; starts the first patient, or the next one the day after a discharge.
    `stay` is what the hospital needs today: a patient already in care goes home sooner too, but never before today's care. */
export function care(ward: Ward | null, completed: number[], now: number, stay = ward?.length ?? DEFAULT_LENGTH): Care {
  let w: Ward = ward ?? { patient: 0, since: now, who: randomWho(), length: stay };
  let r = run(w, completed, now);
  if (!r.died && r.done >= r.length && r.lastCare !== startOfDay(now)) {
    w = arrive(w, startOfDay(now), stay);
    r = run(w, completed, now);
  }
  const length = Math.max(stay, r.caredToday ? r.done : r.done + 1);
  if (!r.died && r.done < r.length && length < r.length) { w = { ...w, length }; r = run(w, completed, now); }
  if (r.cares.length) w = { ...w, cares: r.cares };
  const complete = !r.died && r.done >= r.length;
  const back = !complete && !r.died && r.away >= 1 && !w.potions?.includes(key(now)), transfused = w.transfusion !== undefined && w.transfusion >= w.since;
  return {
    ward: w, patient: person(w), length: r.length, done: r.done, caredToday: r.caredToday, visitedToday: r.visitedToday,
    complete, died: r.died, end: r.end, blood: r.died ? 0 : r.blood * 25,
    condition: conditions[complete ? RECOVERED : r.died ? 0 : r.blood],
    // Without a visit the blood drops at the end of the first day that has none.
    declineAt: complete || r.died ? null : addDays(startOfDay(now), r.visitedToday ? 2 : 1),
    absent: r.absent, missed: r.away, transfused, canTransfuse: back && !transfused, canPotion: back,
    ...(w.patient > 0 && r.done === 0 && r.missed === 0 && !r.died ? { previous: person(w.before ?? { patient: w.patient - 1 }) } : {}),
  };
}

// Patients who left the ward, for the archive and Statistics. The ward itself only keeps the current patient.
/** cares / absent: days with a focus session and days missed; blood / potions: treatments given. Older records have none of these. */
export type Outcome = { patient: number; since: number; end: number; died: boolean; who?: number; cares?: number; absent?: number; blood?: true; potions?: number };
const HISTORY = "medquest.hospital.history.v1";
export function readHistory(storage: Pick<Storage, "getItem">): Outcome[] {
  try { return checkHistory(JSON.parse(storage.getItem(HISTORY) ?? "[]")); } catch { return []; /* damaged history: start again */ }
}
export const writeHistory = (storage: Pick<Storage, "setItem">, h: Outcome[]) => storage.setItem(HISTORY, JSON.stringify(h));
export function checkHistory(h: unknown): Outcome[] {
  if (!Array.isArray(h)) return [];
  const count = (o: any, k: string) => (Number.isSafeInteger(o[k]) && o[k] >= 0 ? { [k]: o[k] } : {});
  return h.filter(o => Number.isSafeInteger(o?.patient) && o.patient >= 0 && Number.isFinite(o.since) && Number.isFinite(o.end) && typeof o.died === "boolean").map(o => ({
    patient: o.patient, since: o.since, end: o.end, died: o.died,
    ...(Number.isSafeInteger(o.who) ? { who: o.who } : {}), ...count(o, "cares"), ...count(o, "absent"), ...count(o, "potions"), ...(o.blood === true ? { blood: true as const } : {}),
  }));
}
/** Logs how `prev` left the ward, once, when the ward moves on to another patient. */
export function logOutcome(storage: Pick<Storage, "getItem" | "setItem">, prev: Ward, completed: number[], now: number) {
  const h = readHistory(storage), r = run(prev, completed, now);
  if (r.end === null || h.some(o => o.patient === prev.patient && o.since === prev.since)) return;
  try {
    writeHistory(storage, [...h, {
      patient: prev.patient, since: prev.since, end: r.end, died: r.died, ...(prev.who === undefined ? {} : { who: prev.who }), cares: r.done, absent: r.absent,
      ...(prev.transfusion === undefined ? {} : { blood: true as const }), ...(prev.potions ? { potions: prev.potions.length } : {}),
    }]);
  } catch { /* storage blocked */ }
}
const daysIn = (since: number, end: number) => Math.round((startOfDay(end) - startOfDay(since)) / 86_400_000) + 1;
/** Days with a patient in the ward, patients discharged and patients died; `current` is the patient in the ward now, if any. */
export function hospitalStats(history: Outcome[], current: Care | null, now: number) {
  let days = 0, discharged = 0, died = 0;
  for (const o of history) { days += daysIn(o.since, o.end); o.died ? died++ : discharged++; }
  if (current && current.ward.since <= now) {
    days += daysIn(current.ward.since, current.end ?? now);
    if (current.died) died++; else if (current.complete) discharged++;
  }
  return { days, discharged, died };
}

/** Study time a transfusion needs, from sample tubes completed today. */
export const TRANSFUSION_MINUTES = 120;
type Tube = { id: string; minutes: number; completedAt: number };
/** Today's unused tubes, oldest first, until they reach TRANSFUSION_MINUTES; later tubes stay in the cabinet. */
export function transfusionTubes(tubes: Tube[], used: Record<string, unknown>, now: number) {
  const today = startOfDay(now), pick: string[] = [];
  let minutes = 0;
  for (const t of [...tubes].sort((a, b) => a.completedAt - b.completedAt)) {
    if (minutes >= TRANSFUSION_MINUTES || used[t.id] || startOfDay(t.completedAt) !== today) continue;
    pick.push(t.id); minutes += Math.max(0, t.minutes);
  }
  return { ids: pick, minutes, enough: minutes >= TRANSFUSION_MINUTES };
}
