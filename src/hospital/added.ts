import { bloods, hairs, type Person } from "./people.ts";

/** Patients the student wrote in the archive by hand. They never count in the ward or in Statistics. */
export const states = ["In care", "Recovered", "Died"] as const;
export type Added = Omit<Person, "first"> & { id: number; state: (typeof states)[number] }; // id: when it was added
type Gone = { id: number; gone: true }; // a deleted patient, kept so another device does not bring them back
export const ADDED = "medquest.hospital.added.v1", MAX_ADDED = 80, NAME_MAX = 40, ILLNESS_MAX = 60;

const isGone = (a: Added | Gone): a is Gone => "gone" in a;
export function checkAdded(list: unknown): (Added | Gone)[] {
  if (!Array.isArray(list)) return [];
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const ok = list.flatMap((a): (Added | Gone)[] => {
    if (!Number.isSafeInteger(a?.id) || a.id <= 0) return [];
    if (a.gone === true) return [{ id: a.id, gone: true }];
    const name = text(a.name, NAME_MAX), illness = text(a.illness, ILLNESS_MAX);
    if (!name || !illness || !["male", "female"].includes(a.sex) || !hairs.includes(a.hair) || !bloods.includes(a.blood) || !states.includes(a.state)
      || !Number.isInteger(a.age) || a.age < 0 || a.age > 120) return [];
    return [{ id: a.id, name, illness, sex: a.sex, hair: a.hair, blood: a.blood, state: a.state, age: a.age }];
  });
  return [...ok.filter(a => !isGone(a)).slice(-MAX_ADDED), ...ok.filter(isGone).slice(-MAX_ADDED)];
}
export function readAll(storage: Pick<Storage, "getItem">) {
  try { return checkAdded(JSON.parse(storage.getItem(ADDED) ?? "[]")); } catch { return []; /* damaged list: start again */ }
}
export const readAdded = (storage: Pick<Storage, "getItem">) => readAll(storage).filter(a => !isGone(a)) as Added[];
const write = (storage: Pick<Storage, "setItem">, list: (Added | Gone)[]) => storage.setItem(ADDED, JSON.stringify(checkAdded(list)));
/** Saves a new patient; false when a field is missing or wrong, or the book is full. */
export function addPatient(storage: Pick<Storage, "getItem" | "setItem">, a: Added) {
  if (!checkAdded([a]).length || readAdded(storage).length >= MAX_ADDED) return false;
  write(storage, [...readAll(storage), a]);
  return true;
}
export const removePatient = (storage: Pick<Storage, "getItem" | "setItem">, id: number) =>
  write(storage, [...readAll(storage).filter(a => a.id !== id), { id, gone: true }]);
/** Joins the account's list with this device's; a patient deleted on either stays deleted. */
export function mergeAdded(storage: Pick<Storage, "getItem" | "setItem">, saved: unknown) {
  const by = new Map<number, Added | Gone>();
  for (const a of [...readAll(storage), ...checkAdded(saved)]) if (isGone(a) || !by.has(a.id)) by.set(a.id, a);
  if (by.size) write(storage, [...by.values()].sort((a, b) => a.id - b.id));
}
