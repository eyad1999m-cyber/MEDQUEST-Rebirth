// The patient room's walls and floor, each upgraded on its own with coins (level 1 is the empty room).
import { spend } from "../economy/wallet.ts";
import { readLevels, type DepartmentId } from "./departments.ts";

export const ROOM_PARTS = { left: "Left wall", right: "Right wall", floor: "Floor" } as const;
export type RoomPart = keyof typeof ROOM_PARTS;
export type RoomLevels = Record<RoomPart, number>;
export const ROOM_MAX = 3;
/** Provisional prices, to be tuned by the owner: level 2 costs 300 coins, level 3 costs 600. */
export const roomPrice = (level: number) => 300 * (level - 1);
const KEY = "medquest.hospital.room.v1";

export function readRoom(storage: Storage): RoomLevels {
  let saved: Partial<RoomLevels> = {};
  try { saved = JSON.parse(storage.getItem(KEY) ?? "{}") ?? {}; } catch { /* unreadable: start at level 1 */ }
  const level = (n: unknown) => (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= ROOM_MAX ? (n as number) : 1);
  return { left: level(saved.left), right: level(saved.right), floor: level(saved.floor) };
}

/** Buys the next level of one part; null (nothing changes) at the top level or without enough coins. */
export function upgradeRoom(storage: Storage, sessions: { minutes: number }[], part: RoomPart): RoomLevels | null {
  const room = readRoom(storage), next = room[part] + 1;
  if (next > ROOM_MAX || !spend(storage, sessions, roomPrice(next))) return null;
  const upgraded = { ...room, [part]: next };
  storage.setItem(KEY, JSON.stringify(upgraded)); showNewest(storage, part);
  return upgraded;
}

// Equipment spots. Every device has its own place on the floor, clear of the bed, the doors and the other devices.
// A later level of the same spot replaces the one before it.
// x / y: where it stands on the floor, h: its height, all in % of the scene. Prices are provisional.
type SpotLevel = { name: string; price: number; dept: DepartmentId; deptLevel: number; h: number };
type Spot = { id: string; name: string; x: number; y: number; levels: SpotLevel[] };
export const SPOTS: Spot[] = [
  { id: "table", name: "Bedside table", x: 48.3, y: 54.5, levels: [
    { name: "Cabinet", price: 150, dept: "reception", deptLevel: 1, h: 14 },
    { name: "Cabinet with water", price: 250, dept: "reception", deptLevel: 2, h: 14 },
    { name: "Cabinet with flowers", price: 400, dept: "reception", deptLevel: 3, h: 17.5 },
  ] },
  { id: "monitor", name: "Monitoring", x: 33.6, y: 62, levels: [
    { name: "Patient monitor", price: 450, dept: "lab", deptLevel: 1, h: 21 },
    { name: "Ventilator", price: 900, dept: "icu", deptLevel: 1, h: 21.5 },
  ] },
  { id: "drip", name: "IV drip", x: 85.6, y: 74, levels: [
    { name: "Infusion pump", price: 200, dept: "pharmacy", deptLevel: 1, h: 20 },
    { name: "IV stand", price: 300, dept: "pharmacy", deptLevel: 2, h: 24 },
    { name: "IV stand with saline", price: 400, dept: "pharmacy", deptLevel: 3, h: 24 },
  ] },
  { id: "oxygen", name: "Oxygen", x: 18.5, y: 76, levels: [
    { name: "Oxygen cylinder", price: 300, dept: "pharmacy", deptLevel: 1, h: 18 },
  ] },
  { id: "lamp", name: "Exam lamp", x: 30, y: 83.5, levels: [
    { name: "Exam lamp", price: 600, dept: "ot", deptLevel: 1, h: 23 },
  ] },
  { id: "cart", name: "Crash cart", x: 70, y: 84.5, levels: [
    { name: "Crash cart", price: 800, dept: "er", deptLevel: 1, h: 17.5 },
  ] },
  { id: "ultrasound", name: "Ultrasound", x: 59.5, y: 91, levels: [
    { name: "Ultrasound", price: 500, dept: "ultrasound", deptLevel: 1, h: 19 },
  ] },
];
const SPOT_KEY = "medquest.hospital.devices.v1";

/** Level of every spot, 0 while it is empty. */
export function readSpots(storage: Storage): Record<string, number> {
  let saved: Record<string, unknown> = {};
  try { saved = JSON.parse(storage.getItem(SPOT_KEY) ?? "{}") ?? {}; } catch { /* unreadable: empty room */ }
  const care = Number(saved.care) || 0, machine = Number(saved.machine) || 0; // devices bought when several shared one spot
  if (care || machine) saved = { oxygen: +(care > 0), monitor: Math.max(care - 1, 0), ultrasound: +(machine > 0), cart: +(machine > 1), ...saved };
  return Object.fromEntries(SPOTS.map(({ id, levels }) => {
    const n = saved[id];
    return [id, Number.isInteger(n) && (n as number) > 0 && (n as number) <= levels.length ? (n as number) : 0];
  }));
}

/** Buys the next level of a spot; null (nothing changes) if locked, at the top, or short of coins. */
export function upgradeSpot(storage: Storage, sessions: { minutes: number }[], id: string): Record<string, number> | null {
  const owned = readSpots(storage), next = SPOTS.find(s => s.id === id)?.levels[owned[id]];
  if (!next || readLevels(storage)[next.dept] < next.deptLevel || !spend(storage, sessions, next.price)) return null;
  const spots = { ...owned, [id]: owned[id] + 1 };
  storage.setItem(SPOT_KEY, JSON.stringify(spots)); showNewest(storage, id);
  return spots;
}

// What the student chose to show in place of the newest thing they own; 0 leaves an equipment spot empty.
export type Look = { at: number; pick: Record<string, number> }; // at: when it last changed, so the later device wins
const LOOK_KEY = "medquest.hospital.look.v1";
export function readLook(storage: Pick<Storage, "getItem">): Look {
  let saved: Partial<Look> = {};
  try { saved = JSON.parse(storage.getItem(LOOK_KEY) ?? "{}") ?? {}; } catch { /* unreadable: show the newest things */ }
  const pick = Object.entries(saved.pick ?? {}).filter(([id, n]) => (id in ROOM_PARTS || SPOTS.some(s => s.id === id)) && Number.isInteger(n) && n >= (id in ROOM_PARTS ? 1 : 0));
  return { at: Number.isSafeInteger(saved.at) ? saved.at! : 0, pick: Object.fromEntries(pick) };
}
export const writeLook = (storage: Pick<Storage, "setItem">, look: Look) => storage.setItem(LOOK_KEY, JSON.stringify(look));
export const pickLook = (storage: Storage, id: string, level: number) => writeLook(storage, { at: Date.now(), pick: { ...readLook(storage).pick, [id]: level } });
function showNewest(storage: Storage, id: string) {
  const { [id]: old, ...pick } = readLook(storage).pick;
  if (old !== undefined) writeLook(storage, { at: Date.now(), pick });
}
/** The room as it is shown: the picked level of each thing, never above what is owned. */
export function shownRoom(storage: Storage): { room: RoomLevels; spots: Record<string, number> } {
  const { pick } = readLook(storage);
  const show = <T extends Record<string, number>>(owned: T) => Object.fromEntries(Object.entries(owned).map(([id, n]) => [id, Math.min(n, pick[id] ?? n)])) as T;
  return { room: show(readRoom(storage)), spots: show(readSpots(storage)) };
}
