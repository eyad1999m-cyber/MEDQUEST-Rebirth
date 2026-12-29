// Special study-room timers (migration 0016): art cells, goals, who can use them and what finishing pays.
// Timers come from the daily room drop; they are never sold for coins (spending coins to earn coins would be a loop).
import type { RoomClock } from "./roomTimer.ts";
export type TimerKind = "tree" | "candle" | "ice" | "potion" | "hourglass" | "fireplace";
export type TimerInfo = { name: string; goal: number; players: string; reward: string; sessions?: boolean; xp?: number; coins?: number; flat?: number };
// goal = focus minutes. xp / coins are multipliers on what the minutes would earn; flat is a prize of coins.
export const timers: Record<TimerKind, TimerInfo> = {
  tree: { name: "Tree", goal: 300, players: "4 students", reward: "900 coins each", sessions: true, flat: 900 },
  candle: { name: "Candle", goal: 90, players: "2+ students", reward: "1.5x XP", xp: 1.5 },
  hourglass: { name: "Hourglass", goal: 120, players: "2+ students", reward: "2x XP", xp: 2 },
  ice: { name: "Ice", goal: 90, players: "anyone", reward: "1.5x coins", coins: 1.5 },
  potion: { name: "Potion", goal: 90, players: "anyone", reward: "a potion for a patient" },
  fireplace: { name: "Fireplace", goal: 180, players: "3+ students", reward: "2x XP and 2x coins", sessions: true, xp: 2, coins: 2 },
};
export const timerKinds = Object.keys(timers) as TimerKind[];
export const xpPerMinute = 2; // shortcut: a guess; there is no XP-per-minute rule yet, set it when the level system is designed
export const coinsPerMinute = 1; // same as COINS_PER_MINUTE in economy/wallet.ts
export const potionsKey = "medquest.room.potions"; // potions won for hospital patients (hospital use comes later)
export const roomPrizeEvent = "medquest:room-prize";
export const stages = 7; // art cells 0-6 fill up as time passes, cell 7 is the golden finish

export type TimerRoom = RoomClock & { timer_kind: TimerKind | null; timer_done: number };

/** How far the special timer is, 0 to 1, counting earlier sessions (a tree grows over several). */
export function fraction(r: TimerRoom, sessionDone: number) {
  if (!r.timer_kind) return 0;
  return Math.min(1, (r.timer_done * 60 + sessionDone) / (timers[r.timer_kind].goal * 60));
}
/** Which art cell to show: 0-6 while growing, 7 once finished. */
export const stageOf = (f: number) => (f >= 1 ? stages : Math.min(stages - 1, Math.floor(f * stages)));

/** Bonus coins and XP for finishing, on top of what the minutes already earned. Nothing for a half-done timer. */
export function prize(kind: TimerKind) {
  const t = timers[kind], minutes = t.goal;
  return { coins: Math.round((t.flat ?? 0) + (((t.coins ?? 1) - 1) * minutes * coinsPerMinute)), xp: Math.round(((t.xp ?? 1) - 1) * minutes * xpPerMinute), potion: kind === "potion" };
}

// Finished special timers per kind, counted on this device for the Timer book.
const doneKey = "medquest.room.done";
export function readDone(storage: Pick<Storage, "getItem">): Partial<Record<TimerKind, number>> {
  try { return JSON.parse(storage.getItem(doneKey) ?? "null") ?? {}; } catch { return {}; }
}
export function addDone(storage: Pick<Storage, "getItem" | "setItem">, kind: TimerKind) {
  const done = readDone(storage);
  storage.setItem(doneKey, JSON.stringify({ ...done, [kind]: (done[kind] ?? 0) + 1 }));
}
