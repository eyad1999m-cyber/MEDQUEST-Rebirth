// The hospital as saved on the student's account (public.hospitals, migration 0026) and shown to friends.
import { departments, readLevels, writeLevels, type DepartmentId } from "./departments.ts";
import { readRoom, readSpots } from "./room.ts";
import { readSky } from "./sky.ts";

const KEYS = {
  departments: "medquest.hospital.departments.v1", room: "medquest.hospital.room.v1", devices: "medquest.hospital.devices.v1",
  sky: "medquest.hospital.sky.v1", ward: "medquest.hospital.v1",
};
export type HospitalState = Partial<Record<keyof typeof KEYS, unknown>>;

export function packHospital(storage: Storage): HospitalState {
  let ward: { patient?: unknown; since?: unknown } | null = null;
  try { ward = JSON.parse(storage.getItem(KEYS.ward) ?? "null"); } catch { /* no patient yet */ }
  return {
    departments: readLevels(storage), room: readRoom(storage), devices: readSpots(storage), sky: readSky(storage),
    ...(ward ? { ward: { patient: ward.patient, since: ward.since } } : {}), // who is in the bed, not how they are treated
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
  const a = readSky(storage), b = readSky(saved);
  storage.setItem(KEYS.sky, JSON.stringify({ on: storage.getItem(KEYS.sky) ? a.on : b.on, owned: [...new Set([...a.owned, ...b.owned])] }));
}

/** Another student signed in on this device: put the last one's hospital aside and bring back theirs, if it was here. */
export function switchHospital(storage: Storage, from: string, to: string) {
  for (const key of [KEYS.departments, KEYS.room, KEYS.devices, KEYS.sky]) {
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
