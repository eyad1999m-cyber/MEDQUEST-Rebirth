// Patient care (owner spec 10.2, owner rules 2026-12-12). The patient's blood level starts at 100%.
// Every calendar day without a visit (tapping the patient) or a completed focus session drops it by
// 25%: 75%, 50%, 25%, and the next missed day the patient dies. A day with a focus session is a care
// day and gives back 25%; a cycle of `length` care days discharges the patient.
export const DEFAULT_LENGTH = 4, LENGTHS = [3, 4, 5, 6, 7];
/** Index = blood level in quarters (0 = died, 4 = 100%). */
export const conditions = ["Died", "Critical", "Weak", "Tired", "Healthy", "Recovered"] as const;
export type Condition = (typeof conditions)[number];
const FULL = 4, RECOVERED = 5;

export const patients = [
  { name: "Adam Hassan", first: "Adam", sex: "male" },
  { name: "Nour Salem", first: "Nour", sex: "female" },
] as const;
/** visits: days (local "Y-M-D") the player tapped the patient. transfusion: when blood was given (once per patient). */
/** lost: the previous patient died. */
export type Ward = { patient: number; since: number; length?: number; transfusion?: number; visits?: string[]; lost?: true };
const KEY = "medquest.hospital.v1";

export function readWard(storage: Storage): Ward | null {
  try {
    const w = JSON.parse(storage.getItem(KEY) ?? "null");
    if (!w || !Number.isSafeInteger(w.patient) || w.patient < 0 || !Number.isFinite(w.since)) return null;
    const visits = Array.isArray(w.visits) ? w.visits.filter((v: unknown) => typeof v === "string") : [];
    return {
      patient: w.patient, since: w.since,
      ...(LENGTHS.includes(w.length) ? { length: w.length } : {}),
      ...(Number.isFinite(w.transfusion) ? { transfusion: w.transfusion } : {}),
      ...(visits.length ? { visits } : {}),
      ...(w.lost === true ? { lost: true } : {}),
    };
  } catch { return null; }
}
export const writeWard = (storage: Storage, w: Ward) => storage.setItem(KEY, JSON.stringify(w));

const key = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };

/** Logs today's visit (the player tapped the patient). */
export const visit = (w: Ward, now: number): Ward =>
  w.visits?.includes(key(now)) ? w : { ...w, visits: [...(w.visits ?? []), key(now)].slice(-60) };
/** After a death the player receives the next patient. */
export const nextPatient = (w: Ward, now: number): Ward =>
  ({ patient: w.patient + 1, since: now, lost: true, ...(w.length ? { length: w.length } : {}) });

export type Care = {
  ward: Ward;
  patient: (typeof patients)[number];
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
  previous?: (typeof patients)[number];
  /** Days missed in a row before today. A transfusion can be given on the day the player comes back. */
  missed: number;
  /** Day the patient died or was discharged (start of day), null while in care. */
  end: number | null;
  /** A blood transfusion was already given to this patient. */
  transfused: boolean;
  /** A transfusion can be given today: the player is back after a missed day and has not used it yet. */
  canTransfuse: boolean;
};

function run(w: Ward, completed: number[], now: number) {
  const length = w.length ?? DEFAULT_LENGTH, studied = new Set(completed.filter(t => t >= w.since).map(key)), today = startOfDay(now);
  const visits = new Set([...(w.visits ?? []), key(w.since)]); // arriving counts as a visit
  const transfusion = w.transfusion !== undefined && w.transfusion >= w.since ? startOfDay(w.transfusion) : null;
  let done = 0, blood = FULL, missed = 0, lastCare = -1, caredToday = false, away = 0, died = false, d = startOfDay(w.since);
  for (; d <= today && done < length; d = addDays(d, 1)) {
    if (d === today) away = missed; // missed days before today, kept after today's visit
    const cared = studied.has(key(d));
    if (cared) {
      done++; lastCare = d; blood = Math.min(FULL, blood + 1); // free recovery: a care day gives back 25%
      if (d === today) caredToday = true;
    }
    if (cared || visits.has(key(d))) missed = 0;
    else if (d < today) {
      missed++;
      if (--blood <= 0) { died = true; break; }
    }
    if (d === transfusion) { blood = Math.min(FULL, blood + 1); missed = 0; } // gives back 25% and forgives the absence
  }
  const end = died ? d : done >= length ? lastCare : null; // day of death or discharge
  return { length, done, blood, died, end, missed, away, lastCare, caredToday, visitedToday: caredToday || visits.has(key(today)) };
}

/** Works out the patient's state; starts the first patient, or the next one the day after a discharge. */
export function care(ward: Ward | null, completed: number[], now: number): Care {
  let w: Ward = ward ?? { patient: 0, since: now };
  let r = run(w, completed, now);
  if (!r.died && r.done >= r.length && r.lastCare !== startOfDay(now)) {
    w = { patient: w.patient + 1, since: startOfDay(now), ...(w.length ? { length: w.length } : {}) };
    r = run(w, completed, now);
  }
  const complete = !r.died && r.done >= r.length;
  const at = (i: number) => patients[i % patients.length];
  const transfused = w.transfusion !== undefined && w.transfusion >= w.since;
  return {
    ward: w, patient: at(w.patient), length: r.length, done: r.done, caredToday: r.caredToday, visitedToday: r.visitedToday,
    complete, died: r.died, end: r.end, blood: r.died ? 0 : r.blood * 25,
    condition: conditions[complete ? RECOVERED : r.died ? 0 : r.blood],
    // Without a visit the blood drops at the end of the first day that has none.
    declineAt: complete || r.died ? null : addDays(startOfDay(now), r.visitedToday ? 2 : 1),
    missed: r.away, transfused, canTransfuse: !complete && !r.died && !transfused && r.away >= 1,
    ...(w.patient > 0 && r.done === 0 && r.missed === 0 && !r.died ? { previous: at(w.patient - 1) } : {}),
  };
}

// Patients who left the ward, for Statistics. The ward itself only keeps the current patient.
export type Outcome = { patient: number; since: number; end: number; died: boolean };
const HISTORY = "medquest.hospital.history.v1";
export function readHistory(storage: Pick<Storage, "getItem">): Outcome[] {
  try {
    const h = JSON.parse(storage.getItem(HISTORY) ?? "[]");
    if (Array.isArray(h)) return h.filter(o => Number.isSafeInteger(o?.patient) && Number.isFinite(o.since) && Number.isFinite(o.end) && typeof o.died === "boolean");
  } catch { /* damaged history: start again */ }
  return [];
}
/** Logs how `prev` left the ward, once, when the ward moves on to another patient. */
export function logOutcome(storage: Pick<Storage, "getItem" | "setItem">, prev: Ward, completed: number[], now: number) {
  const h = readHistory(storage), r = run(prev, completed, now);
  if (r.end === null || h.some(o => o.patient === prev.patient)) return;
  try { storage.setItem(HISTORY, JSON.stringify([...h, { patient: prev.patient, since: prev.since, end: r.end, died: r.died }])); } catch { /* storage blocked */ }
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
