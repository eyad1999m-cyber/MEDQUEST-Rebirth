// Atmospheres for the hospital street, bought once with coins and then switched freely.
import { spend } from "../economy/wallet.ts";

/** Prices are provisional, to be tuned by the owner. */
export const SKIES = [
  { id: "day", name: "Daytime", price: 0 },
  { id: "sunset", name: "Sunset", price: 300 },
  { id: "rain", name: "Rain", price: 400 },
  { id: "night", name: "Night", price: 600 },
] as const;
export type SkyId = (typeof SKIES)[number]["id"];
export type Sky = { on: SkyId; owned: SkyId[] };
const KEY = "medquest.hospital.sky.v1";

export function readSky(storage: Storage): Sky {
  let saved: { on?: unknown; owned?: unknown } = {};
  try { saved = JSON.parse(storage.getItem(KEY) ?? "{}") ?? {}; } catch { /* unreadable: plain day */ }
  const bought: unknown[] = Array.isArray(saved.owned) ? saved.owned : [];
  const owned = SKIES.filter(s => !s.price || bought.includes(s.id)).map(s => s.id);
  return { on: owned.find(id => id === saved.on) ?? "day", owned };
}

/** Switches to an atmosphere, buying it first if needed; null (nothing changes) without enough coins. */
export function pickSky(storage: Storage, sessions: { minutes: number }[], id: SkyId): Sky | null {
  const { owned } = readSky(storage), sky = SKIES.find(s => s.id === id)!;
  if (!owned.includes(id) && !spend(storage, sessions, sky.price)) return null;
  const next = { on: id, owned: owned.includes(id) ? owned : [...owned, id] };
  storage.setItem(KEY, JSON.stringify(next));
  return next;
}
