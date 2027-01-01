import { useEffect, useState } from "react";
import { addCoins, quiet } from "./wallet.ts";
import { soon } from "./others.ts";
export { quiet };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// Daily gift: 5 minutes of real use with the page open and visible, then one small gift per day.
// Stored on this device like the rest of the rewards (the server wallet is a separate phase).
const key = "medquest.gift.v1", changed = "medquest:gift";
export const giftSeconds = 300, giftCoins = 15, luckyCoins = 10, luckyOdds = 8; // a rare bonus: about 1 gift in 8
export type Gift = { day: string; secs: number; claimed: boolean };
type Store = Pick<Storage, "getItem" | "setItem">;
export function readGift(storage: Pick<Storage, "getItem">, now = new Date()): Gift {
  try {
    const g = JSON.parse(storage.getItem(key) ?? "null");
    if (g?.day === dayKey(now) && Number.isFinite(g.secs) && g.secs >= 0) return { day: g.day, secs: Math.min(g.secs, giftSeconds), claimed: g.claimed === true };
  } catch { /* damaged record: start the day again */ }
  return { day: dayKey(now), secs: 0, claimed: false };
}
function save(storage: Store, g: Gift) {
  try { storage.setItem(key, JSON.stringify(g)); } catch { /* storage blocked */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(changed));
}
export function tickGift(storage: Store, now = new Date()) {
  const g = readGift(storage, now);
  if (!g.claimed && g.secs < giftSeconds) save(storage, { ...g, secs: g.secs + 1 });
}
// Pays once per day; returns the coins given, or 0 when it is not ready or already opened.
export function claimGift(storage: Store, now = new Date(), roll = Math.random()) {
  const g = readGift(storage, now);
  if (g.claimed || g.secs < giftSeconds) return 0;
  const coins = giftCoins + (roll < 1 / luckyOdds ? luckyCoins : 0);
  quiet.until = Date.now() + 1500;
  addCoins(storage, coins);
  save(storage, { ...g, claimed: true }); soon();
  return coins;
}
export function useGift() {
  const [gift, setGift] = useState(() => readGift(localStorage));
  useEffect(() => {
    const read = () => setGift(readGift(localStorage));
    window.addEventListener(changed, read);
    return () => window.removeEventListener(changed, read);
  }, []);
  return { gift, claim: () => claimGift(localStorage) };
}
// Mounted once in the app shell, so the 5 minutes count on any page, not only while the Dashboard is open.
export function useGiftClock() {
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") tickGift(localStorage); }, 1000);
    return () => clearInterval(timer);
  }, []);
}
