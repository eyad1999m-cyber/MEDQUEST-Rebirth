// Coins are earned from completed Focus Lab sessions (owner spec 10.2, plan H2). Earnings are
// worked out from the stored samples, so they can never be counted twice; only spending is stored.
export const COINS_PER_MINUTE = 1;
/** Medicine / Recovery Item: priced at about three ordinary focus sessions so it never replaces studying. */
export const MEDICINE_PRICE = 150;
export const WALLET_EVENT = "medquest:wallet";
const KEY = "medquest.wallet.v1";

export const earned = (sessions: { minutes: number }[]) =>
  sessions.reduce((sum, s) => sum + Math.max(0, Math.floor(s.minutes)) * COINS_PER_MINUTE, 0);

export function spent(storage: Storage) {
  try {
    const n = JSON.parse(storage.getItem(KEY) ?? "null")?.spent;
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  } catch { return 0; }
}

export const balance = (storage: Storage, sessions: { minutes: number }[]) => Math.max(0, earned(sessions) - spent(storage));

/** Takes the price from the balance; false (and nothing changes) when the balance is too low. */
export function spend(storage: Storage, sessions: { minutes: number }[], price: number) {
  if (!Number.isSafeInteger(price) || price <= 0 || balance(storage, sessions) < price) return false;
  storage.setItem(KEY, JSON.stringify({ spent: spent(storage) + price }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(WALLET_EVENT));
  return true;
}
