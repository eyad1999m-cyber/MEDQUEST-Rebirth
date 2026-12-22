// The hospital as saved on the student's account (public.hospitals, migration 0026) and shown to friends.
import { care, checkHistory, checkWard, logOutcome, readHistory, readWard, stayDays, writeHistory, writeWard, type Care, type Ward } from "./care.ts";
import { ADDED, mergeAdded, readAll } from "./added.ts";
import { departments, readLevels, writeLevels, type DepartmentId } from "./departments.ts";
import { readLook, readRoom, readSpots, writeLook } from "./room.ts";
import { readSky } from "./sky.ts";

const KEYS = {
  departments: "medquest.hospital.departments.v1", room: "medquest.hospital.room.v1", devices: "medquest.hospital.devices.v1",
  sky: "medquest.hospital.sky.v1", look: "medquest.hospital.look.v1", ward: "medquest.hospital.v1",
};
export type HospitalState = Partial<Record<keyof typeof KEYS, unknown>>;

export function packHospital(storage: Storage): HospitalState {
  const ward = readWard(storage);
  return {
    departments: readLevels(storage), room: readRoom(storage), devices: readSpots(storage), sky: readSky(storage), look: readLook(storage),
    ...(ward ? { ward: { patient: ward.patient, since: ward.since, who: ward.who } } : {}), // who is in the bed, not how they are treated
  };
}

/** A saved hospital as read-only storage, so the normal readers check every value in it. */
export const hospitalStorage = (state: HospitalState | null) => ({
  getItem: (key: string) => {
    const part = (Object.keys(KEYS) as (keyof typeof KEYS)[]).find(k => KEYS[k] === key), value = part && state?.[part];
    return value ? JSON.stringify(value) : null;
  },
  setItem: () => {},
}) as unknown as Storage;

/** Brings the account's hospital to this device. Upgrades only go up, so the higher level of the two wins. */
export function mergeHospital(storage: Storage, state: HospitalState) {
  const saved = hospitalStorage(state);
  const best = <T extends Record<string, number>>(a: T, b: T) => Object.fromEntries(Object.keys(a).map(k => [k, Math.max(a[k], b[k])])) as T;
  writeLevels(storage, best(readLevels(storage), readLevels(saved)));
  storage.setItem(KEYS.room, JSON.stringify(best(readRoom(storage), readRoom(saved))));
  storage.setItem(KEYS.devices, JSON.stringify(best(readSpots(storage), readSpots(saved))));
  if (readLook(saved).at > readLook(storage).at) writeLook(storage, readLook(saved));
  const a = readSky(storage), b = readSky(saved);
  storage.setItem(KEYS.sky, JSON.stringify({ on: storage.getItem(KEYS.sky) ? a.on : b.on, owned: [...new Set([...a.owned, ...b.owned])] }));
}

/** Brings the ward up to date and saves it: today's study counts, and a patient who left goes to the archive. */
export function keepWard(storage: Storage, completed: number[], now: number): Care {
  const last = readWard(storage), c = care(last, completed, now, stayDays(growth(storage).percent));
  if (last && last.patient !== c.ward.patient) logOutcome(storage, last, completed, now);
  if (JSON.stringify(last) !== JSON.stringify(checkWard(c.ward))) writeWard(storage, c.ward);
  return c;
}

/** The patient and the archive as saved on the account (column care, migration 0030); friends never get it. */
export type CareState = { ward?: unknown; history?: unknown; added?: unknown };
export const packCare = (storage: Storage): CareState => ({ ward: readWard(storage), history: readHistory(storage).slice(-120), added: readAll(storage) }); // 120 past patients and 80 added ones fit the column's size limit
export function mergeCare(storage: Storage, saved: CareState) {
  const here = readWard(storage), there = checkWard(saved.ward);
  const both = (a?: string[], b?: string[]) => [...new Set([...(a ?? []), ...(b ?? [])])];
  const same = (a: Ward, b: Ward) => a.patient === b.patient && a.since === b.since && a.who === b.who;
  if (there && here && same(here, there)) writeWard(storage, checkWard({
    ...there, ...here, visits: both(here.visits, there.visits), cares: both(here.cares, there.cares), potions: both(here.potions, there.potions),
    length: Math.min(here.length ?? 7, there.length ?? 7),
  })!);
  // Different patients: the later one is newer; for the same number, the one who arrived first (a new device starts its own).
  else if (there && (!here || there.patient > here.patient || (there.patient === here.patient && there.since < here.since))) writeWard(storage, there);
  mergeAdded(storage, saved.added);
  const known = readHistory(storage), more = checkHistory(saved.history).filter(o => !known.some(k => k.patient === o.patient && k.since === o.since));
  if (more.length) writeHistory(storage, [...known, ...more].sort((a, b) => a.end - b.end));
}

/** Another student signed in on this device: put the last one's hospital aside and bring back theirs, if it was here. */
export function switchHospital(storage: Storage, from: string, to: string) {
  for (const key of [...Object.values(KEYS), "medquest.hospital.history.v1", ADDED, "medquest.room.potions"]) {
    const now = storage.getItem(key), back = storage.getItem(`${key}.${to}`);
    if (now !== null) storage.setItem(`${key}.${from}`, now);
    if (back !== null) storage.setItem(key, back); else storage.removeItem(key);
  }
}

const shown = departments.map(d => d.id).filter((id): id is DepartmentId => id !== "room"); // the patient room is upgraded inside
/** How far a hospital has grown: opened departments and the share of all department levels. */
export function growth(storage: Storage, levels = readLevels(storage)) {
  const sum = shown.reduce((n, id) => n + levels[id], 0);
  return { open: shown.filter(id => levels[id]).length, of: shown.length, percent: Math.round(sum / (shown.length * 3) * 100) };
}
