// Patient care (owner spec 10.2): study sessions are care. Each calendar day with at least one
// completed Focus Lab session is one care day; a cycle of `length` care days discharges the patient.
export const DEFAULT_LENGTH = 4, LENGTHS = [3, 4, 5, 6, 7];
/** Missed days that change nothing; each further missed day lowers the condition one step. */
export const GRACE_DAYS = 1;
export const conditions = ["Critical", "Weak", "Stable", "Improving", "Recovered"] as const;
export type Condition = (typeof conditions)[number];
const START = 2, BEST_IN_CARE = 3, RECOVERED = 4;

export const patients = [
  { name: "Adam Hassan", first: "Adam", sex: "male" },
  { name: "Nour Salem", first: "Nour", sex: "female" },
] as const;
/** medicine: when the Medicine / Recovery Item was given to this patient (at most once per cycle). */
export type Ward = { patient: number; since: number; length?: number; medicine?: number };
const KEY = "medquest.hospital.v1";

export function readWard(storage: Storage): Ward | null {
  try {
    const w = JSON.parse(storage.getItem(KEY) ?? "null");
    if (!w || !Number.isSafeInteger(w.patient) || w.patient < 0 || !Number.isFinite(w.since)) return null;
    return {
      patient: w.patient, since: w.since,
      ...(LENGTHS.includes(w.length) ? { length: w.length } : {}),
      ...(Number.isFinite(w.medicine) ? { medicine: w.medicine } : {}),
    };
  } catch { return null; }
}
export const writeWard = (storage: Storage, w: Ward) => storage.setItem(KEY, JSON.stringify(w));

const key = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };

export type Care = {
  ward: Ward;
  patient: (typeof patients)[number];
  length: number;
  /** Care days done in this cycle. */
  done: number;
  caredToday: boolean;
  /** All care days are done (the last one today); the next patient arrives tomorrow. */
  complete: boolean;
  condition: Condition;
  /** When the condition drops next if no session is completed (null once the cycle is complete). */
  declineAt: number | null;
  previous?: (typeof patients)[number];
  /** The Medicine / Recovery Item was already given in this cycle. */
  medicineUsed: boolean;
  /** Medicine can be given now: Critical or Weak, cycle not complete, not used yet. */
  canTreat: boolean;
};

function run(w: Ward, completed: number[], now: number) {
  const length = w.length ?? DEFAULT_LENGTH, studied = new Set(completed.filter(t => t >= w.since).map(key)), today = startOfDay(now);
  const medicine = w.medicine !== undefined && w.medicine >= w.since ? startOfDay(w.medicine) : null;
  let done = 0, level = START, missed = 0, lastCare = -1, caredToday = false;
  for (let d = startOfDay(w.since); d <= today && done < length; d = addDays(d, 1)) {
    if (studied.has(key(d))) {
      done++; missed = 0; lastCare = d;
      level = Math.min(BEST_IN_CARE, level + 1); // free recovery: any session helps, even from Critical
      if (d === today) caredToday = true;
    } else if (d < today) {
      if (++missed > GRACE_DAYS) level = Math.max(0, level - 1); // limited decline: never below Critical
    }
    if (d === medicine) level = Math.min(BEST_IN_CARE, level + 1); // lifts one step, never counts as a care day
  }
  return { length, done, level: done >= length ? RECOVERED : level, missed, lastCare, caredToday };
}

/** Works out the patient's state; starts the first patient, or the next one the day after a discharge. */
export function care(ward: Ward | null, completed: number[], now: number): Care {
  let w: Ward = ward ?? { patient: 0, since: now };
  let r = run(w, completed, now);
  if (r.done >= r.length && r.lastCare !== startOfDay(now)) {
    w = { patient: w.patient + 1, since: startOfDay(now), ...(w.length ? { length: w.length } : {}) };
    r = run(w, completed, now);
  }
  const complete = r.done >= r.length;
  // Days still covered by grace, counting today when it has no session yet.
  const free = r.caredToday ? GRACE_DAYS + 1 : Math.max(0, GRACE_DAYS - r.missed);
  const at = (i: number) => patients[i % patients.length];
  const medicineUsed = w.medicine !== undefined && w.medicine >= w.since;
  return {
    ward: w, patient: at(w.patient), length: r.length, done: r.done, caredToday: r.caredToday, complete,
    condition: conditions[r.level],
    declineAt: complete ? null : addDays(startOfDay(now), free + 1),
    medicineUsed, canTreat: !complete && !medicineUsed && r.level <= 1,
    ...(w.patient > 0 && r.done === 0 && r.missed === 0 ? { previous: at(w.patient - 1) } : {}),
  };
}
