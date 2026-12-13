import { useEffect, useState } from "react";

// The student's XP and coins on this device, plus the questions already answered right.
// A question pays XP only the first time it is answered right, so replaying the same questions earns nothing.
const key = "medquest.rewards.v1", changed = "medquest:wallet"; // same event as the Focus Lab coin wallet (src/economy/wallet.ts, PR 8)
export const xpPerQuestion = 10, coinsPerFreshWin = 5;
export const xpPerLevel = 4000; // shortcut: flat levels until the level system is designed
export type Wallet = { xp: number; coins: number; solved: string[] };
type Store = Pick<Storage, "getItem" | "setItem">;
export function readWallet(storage: Pick<Storage, "getItem">): Wallet {
  try {
    const w = JSON.parse(storage.getItem(key) ?? "null");
    if (Number.isInteger(w?.xp) && w.xp >= 0 && Number.isInteger(w?.coins) && w.coins >= 0 && Array.isArray(w?.solved))
      return { xp: w.xp, coins: w.coins, solved: w.solved.filter((s: unknown) => typeof s === "string") };
  } catch { /* damaged record: start again */ }
  return { xp: 0, coins: 0, solved: [] };
}
function save(storage: Store, w: Wallet) {
  try { storage.setItem(key, JSON.stringify(w)); } catch { /* storage blocked */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(changed));
}
// Records a right answer; returns the XP it earned (0 when the question was solved before).
export function solve(storage: Store, question: string) {
  const w = readWallet(storage);
  if (w.solved.includes(question)) return 0;
  save(storage, { ...w, xp: w.xp + xpPerQuestion, solved: [...w.solved, question] });
  return xpPerQuestion;
}
export function addCoins(storage: Store, coins: number) {
  if (coins <= 0) return;
  const w = readWallet(storage);
  save(storage, { ...w, coins: w.coins + coins });
}
export const level = (xp: number) => Math.floor(xp / xpPerLevel) + 1;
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
