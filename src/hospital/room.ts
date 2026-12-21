// The patient room's walls and floor, each upgraded on its own with coins (level 1 is the empty room).
import { spend } from "../economy/wallet.ts";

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
