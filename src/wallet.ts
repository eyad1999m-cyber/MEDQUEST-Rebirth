import { others } from "./others.ts";
import { useEffect, useState } from "react";
import { gateLevel, level } from "./levels.ts";

// The student's XP and coins on this device, plus the questions already answered right.
// A question pays XP and coins only the first time it is answered right, so replaying the same questions earns nothing.
const key = "medquest.rewards.v1", changed = "medquest:wallet"; // same event as the Focus Lab coin wallet (src/economy/wallet.ts, PR 8)
export const xpPerQuestion = 4, coinsPerQuestion = 2;
// While this runs, the header's full-screen gain burst stays away: a game or a gift card is showing the reward itself.
export const quiet = { until: 0 };
// Boost drinks: won from mission set bonuses, kept in the inventory, drunk when the student chooses. One drink at a time.
export const drinks = {
  tea: { name: "Tea", xp: 1.5, coins: 1, minutes: 60 },
  coffee: { name: "Coffee", xp: 2, coins: 1, minutes: 60 },
  nescafe: { name: "Nescafé 3in1", xp: 3, coins: 3, minutes: 30 },
  redbull: { name: "Red Cell", xp: 1, coins: 4, minutes: 30 },
  monster: { name: "Mito Power", xp: 5, coins: 1, minutes: 30 },
} as const;
export type DrinkId = keyof typeof drinks;
// Pills: earned only from achievement stars, spent in the Shop on the drink you want. Strong drinks cost a lot on purpose.
export const prices: Record<DrinkId, number> = { tea: 4, coffee: 8, nescafe: 20, redbull: 45, monster: 80 };
export const isDrink = (id: unknown): id is DrinkId => typeof id === "string" && Object.hasOwn(drinks, id);
export type Wallet = { xp: number; coins: number; solved: string[]; boostUntil: number; pills: number; drinks: Partial<Record<DrinkId, number>>; drink: { id: DrinkId; until: number } | null };
export const boostMinutes = 30;
type Store = Pick<Storage, "getItem" | "setItem">;
// XP from confirmed My Studies topics lives in its own key; readWallet adds it so level and unlocks see one total, and save() takes it back out.
const studyXP = (storage: Pick<Storage, "getItem">) => {
  try { const x = JSON.parse(storage.getItem("medquest.studytotals.v1") ?? "null")?.xp; return Number.isSafeInteger(x) && x > 0 ? x : 0; } catch { return 0; }
};
/** XP counted outside this device's wallet record: confirmed topics here, and everything from the other devices. */
const outside = (storage: Pick<Storage, "getItem">) => studyXP(storage) + others(storage).xp;
/** The XP earned on this device alone: what it sends to the account. */
export const ownXP = (storage: Pick<Storage, "getItem">) => readStored(storage).xp + studyXP(storage);
export const readWallet = (storage: Pick<Storage, "getItem">): Wallet => {
  const w = readStored(storage);
  return { ...w, xp: w.xp + outside(storage) };
};
function readStored(storage: Pick<Storage, "getItem">): Wallet {
  try {
    const w = JSON.parse(storage.getItem(key) ?? "null");
    if (Number.isInteger(w?.xp) && w.xp >= 0 && Number.isInteger(w?.coins) && w.coins >= 0 && Array.isArray(w?.solved))
      return {
        xp: w.xp, coins: w.coins, solved: w.solved.filter((s: unknown) => typeof s === "string"), boostUntil: Number.isFinite(w.boostUntil) ? w.boostUntil : 0,
        pills: Number.isInteger(w.pills) && w.pills > 0 ? w.pills : 0,
        drinks: Object.fromEntries(Object.entries(w.drinks ?? {}).filter(([k, n]) => isDrink(k) && Number.isInteger(n) && (n as number) > 0)),
        drink: isDrink(w.drink?.id) && Number.isFinite(w.drink?.until) ? { id: w.drink.id, until: w.drink.until } : null,
      };
  } catch { /* damaged record: start again */ }
  return { xp: 0, coins: 0, solved: [], boostUntil: 0, pills: 0, drinks: {}, drink: null };
}
function save(storage: Store, w: Wallet) {
  try { storage.setItem(key, JSON.stringify({ ...w, xp: Math.max(0, w.xp - outside(storage)) })); } catch { /* storage blocked */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(changed));
}
// Records a right answer and pays it at once, whether the round is won or lost; null when the question was solved before.
export function solve(storage: Store, question: string, now = Date.now()) {
  const w = readWallet(storage);
  if (w.solved.includes(question)) return null;
  const xp = Math.round(xpPerQuestion * multiplier(w, "xp", now)), coins = Math.round(coinsPerQuestion * multiplier(w, "coins", now));
  quiet.until = Date.now() + 1500;
  save(storage, { ...w, xp: w.xp + xp, coins: w.coins + coins, solved: [...w.solved, question] });
  return { xp, coins };
}
// Strongest running boost wins; boosts never stack (Double XP from achievements, or the active drink).
export function multiplier(w: Wallet, kind: "xp" | "coins", now = Date.now()) {
  const drink = w.drink && now < w.drink.until ? drinks[w.drink.id][kind] : 1;
  return Math.max(drink, kind === "xp" && now < w.boostUntil ? 2 : 1);
}
// Drinks one from the inventory; refused while another drink is still running.
export function drink(storage: Store, id: DrinkId, now = Date.now()) {
  const w = readWallet(storage);
  if (!(w.drinks[id] ?? 0) || (w.drink && now < w.drink.until)) return false;
  save(storage, { ...w, drinks: { ...w.drinks, [id]: (w.drinks[id] ?? 0) - 1 }, drink: { id, until: now + drinks[id].minutes * 60000 } });
  return true;
}
// Shop: trades pills for one drink; false when the student cannot afford it.
export function buy(storage: Store, id: DrinkId) {
  const w = readWallet(storage);
  if (w.pills < prices[id] || !unlocked(storage, "drink", id)) return false;
  save(storage, { ...w, pills: w.pills - prices[id], drinks: { ...w.drinks, [id]: (w.drinks[id] ?? 0) + 1 } });
  return true;
}
// Achievement rewards: XP and coins, and optionally a Double XP boost that starts now (or extends a running one).
// Rewards are flat: boosts only multiply what is earned by playing and studying.
export function grant(storage: Store, r: { xp: number; coins: number; boost?: boolean; drink?: DrinkId; pills?: number }, now = Date.now()) {
  const w = readWallet(storage), d = r.drink;
  save(storage, { ...w, xp: w.xp + r.xp, coins: w.coins + r.coins, boostUntil: r.boost ? Math.max(now, w.boostUntil) + boostMinutes * 60000 : w.boostUntil, pills: w.pills + (r.pills ?? 0), drinks: d ? { ...w.drinks, [d]: (w.drinks[d] ?? 0) + 1 } : w.drinks });
}
// Coins of the daily gift, multiplied by a running coin drink.
export function addCoins(storage: Store, coins: number, now = Date.now()) {
  if (coins <= 0) return;
  const w = readWallet(storage);
  save(storage, { ...w, coins: w.coins + Math.round(coins * multiplier(w, "coins", now)) });
}
export { level };
/** Shop rule: an item opens at its level (see gates in levels.ts). */
export const unlocked = (storage: Pick<Storage, "getItem">, kind: string, id: string) => level(readWallet(storage).xp) >= gateLevel(kind, id);
export function useWallet() {
  const [w, set] = useState(() => readWallet(localStorage));
  useEffect(() => {
    const sync = () => set(readWallet(localStorage));
    window.addEventListener(changed, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(changed, sync); window.removeEventListener("storage", sync); };
  }, []);
  return w;
}
