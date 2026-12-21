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
  storage.setItem(KEY, JSON.stringify(upgraded));
  return upgraded;
}

// Devices in the room. Each one can be bought once its department is open; some have better levels.
// x / y: where it stands on the floor, h: its height, all in % of the scene. Prices are provisional.
type Device = { id: string; name: string; dept: DepartmentId; price: number; max: number; x: number; y: number; h: number };
export const DEVICES: Device[] = [
  { id: "cabinet", name: "Bedside cabinet", dept: "reception", price: 150, max: 2, x: 66, y: 87, h: 17 },
  { id: "flowers", name: "Flowers", dept: "reception", price: 100, max: 1, x: 66, y: 75, h: 9 },
  { id: "drip", name: "IV drip", dept: "pharmacy", price: 200, max: 3, x: 65, y: 55, h: 33 },
  { id: "monitor", name: "Patient monitor", dept: "lab", price: 300, max: 1, x: 47, y: 55, h: 26 },
  { id: "ultrasound", name: "Ultrasound", dept: "ultrasound", price: 600, max: 1, x: 39, y: 89, h: 24 },
  { id: "oxygen", name: "Oxygen cylinder", dept: "er", price: 300, max: 1, x: 84, y: 73, h: 21 },
  { id: "cart", name: "Crash cart", dept: "er", price: 500, max: 1, x: 24, y: 77, h: 24 },
  { id: "lamp", name: "Surgical lamp", dept: "ot", price: 700, max: 1, x: 30, y: 67, h: 34 },
  { id: "ventilator", name: "Ventilator", dept: "icu", price: 900, max: 1, x: 39, y: 61, h: 27 },
];
const DEVICE_KEY = "medquest.hospital.devices.v1";

/** Owned level of every device, 0 when not bought yet. */
export function readDevices(storage: Storage): Record<string, number> {
  let saved: Record<string, unknown> = {};
  try { saved = JSON.parse(storage.getItem(DEVICE_KEY) ?? "{}") ?? {}; } catch { /* unreadable: empty room */ }
  return Object.fromEntries(DEVICES.map(d => {
    const n = saved[d.id];
    return [d.id, Number.isInteger(n) && (n as number) > 0 && (n as number) <= d.max ? (n as number) : 0];
  }));
}

/** Buys a device or its next level; null (nothing changes) if locked, at the top, or short of coins. */
export function buyDevice(storage: Storage, sessions: { minutes: number }[], id: string): Record<string, number> | null {
  const d = DEVICES.find(x => x.id === id), owned = readDevices(storage);
  if (!d || owned[id] >= d.max || !readLevels(storage)[d.dept] || !spend(storage, sessions, d.price)) return null;
  const next = { ...owned, [id]: owned[id] + 1 };
  storage.setItem(DEVICE_KEY, JSON.stringify(next));
  return next;
}
