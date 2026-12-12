// Seven-day patient care: each day with a completed Focus Lab session counts as one day of care.
export const CARE_DAYS = 7;
export const patients = [
  { name: "Adam Hassan", first: "Adam", sex: "male" },
  { name: "Nour Salem", first: "Nour", sex: "female" },
] as const;
export type Ward = { patient: number; since: number };
const KEY = "medquest.hospital.v1";

export function readWard(storage: Storage): Ward | null {
  try {
    const w = JSON.parse(storage.getItem(KEY) ?? "null");
    return w && Number.isSafeInteger(w.patient) && w.patient >= 0 && Number.isFinite(w.since) ? w : null;
  } catch { return null; }
}
export const writeWard = (storage: Storage, w: Ward) => storage.setItem(KEY, JSON.stringify(w));

const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Local dates (oldest first) with at least one completed focus session since the patient arrived. */
export function careDays(completed: number[], since: number) {
  return [...new Set(completed.filter(t => t >= since).sort((a, b) => a - b).map(day))].slice(0, CARE_DAYS);
}

export type Care = {
  ward: Ward;
  patient: (typeof patients)[number];
  /** The day of care shown, 1 to 7. */
  day: number;
  caredToday: boolean;
  /** All seven days are done (the last one today). */
  complete: boolean;
  /** The previous patient finished their cycle and this one just arrived. */
  previous?: (typeof patients)[number];
};

/** Works out today's care; starts the first patient, or the next one the day after a finished cycle. */
export function care(ward: Ward | null, completed: number[], now: number): Care {
  let w = ward ?? { patient: 0, since: now };
  let days = careDays(completed, w.since);
  const today = day(now);
  if (days.length >= CARE_DAYS && days.at(-1) !== today) {
    w = { patient: w.patient + 1, since: startOfDay(now) };
    days = careDays(completed, w.since);
  }
  const caredToday = days.at(-1) === today, n = days.length;
  const at = (i: number) => patients[i % patients.length];
  return {
    ward: w,
    patient: at(w.patient),
    day: Math.min(CARE_DAYS, caredToday ? n : n + 1),
    caredToday,
    complete: n >= CARE_DAYS,
    ...(w.patient > 0 && n === 0 ? { previous: at(w.patient - 1) } : {}),
  };
}
