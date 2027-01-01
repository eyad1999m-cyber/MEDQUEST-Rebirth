import { foreign } from "../others.ts";
import { readWallet } from "../wallet.ts";
// Coins are earned from completed Focus Lab sessions (owner spec 10.2, plan H2). Earnings are
// worked out from the stored samples, so a session can never be counted twice; only spending (and dev test coins) is stored.
export const COINS_PER_MINUTE = 1;
export const WALLET_EVENT = "medquest:wallet";
const KEY = "medquest.wallet.v1";

export const earned = (sessions: { minutes: number }[]) =>
  sessions.reduce((sum, s) => sum + Math.max(0, Math.floor(s.minutes)) * COINS_PER_MINUTE, 0);

const record = (storage: Storage) => {
  try { const r = JSON.parse(storage.getItem(KEY) ?? "null"); return r && typeof r === "object" ? r : {}; } catch { return {}; }
};
/** Coins from topics confirmed in My Studies: a running total kept by src/studies/rewards.ts. */
const studyCoins = (storage: Storage) => count((() => { try { return JSON.parse(storage.getItem("medquest.studytotals.v1") ?? "{}").coins; } catch { return 0; } })());
const count = (n: unknown) => (Number.isSafeInteger(n) && (n as number) > 0 ? (n as number) : 0);
export const spent = (storage: Storage) => count(record(storage).spent);
/** Test coins added from the local dev build only (see HospitalMap); never earned in the real app. */
export const bonus = (storage: Storage) => count(record(storage).bonus);

/** Coins of the student's other devices, kept by accountCoins.ts; can be negative. */
export const ACCOUNT_KEY = "medquest.coins.account.v1";
const extra = (storage: Storage) => { try { const n = JSON.parse(storage.getItem(ACCOUNT_KEY) ?? "null")?.extra; return Number.isSafeInteger(n) ? (n as number) : 0; } catch { return 0; } };

// Game coins from src/wallet.ts (battles, missions) and coins for topics confirmed in My Studies join the same balance, so the header and Hospital show one number.
/** Coins ever earned and spent on this device. */
export const totals = (storage: Storage, sessions: { minutes: number; id?: string }[]) => ({ earned: earned(sessions.filter(s => !foreign(storage).includes(s.id!))) + studyCoins(storage) + bonus(storage) + readWallet(storage).coins, spent: spent(storage) });
export const balance = (storage: Storage, sessions: { minutes: number }[]) => { const t = totals(storage, sessions); return Math.max(0, t.earned - t.spent + extra(storage)); };

export function addTestCoins(storage: Storage, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return;
  storage.setItem(KEY, JSON.stringify({ ...record(storage), bonus: bonus(storage) + amount }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(WALLET_EVENT));
}

/** Takes the price from the balance; false (and nothing changes) when the balance is too low. */
export function spend(storage: Storage, sessions: { minutes: number }[], price: number) {
  if (!Number.isSafeInteger(price) || price <= 0 || balance(storage, sessions) < price) return false;
  storage.setItem(KEY, JSON.stringify({ ...record(storage), spent: spent(storage) + price }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(WALLET_EVENT));
  return true;
}
