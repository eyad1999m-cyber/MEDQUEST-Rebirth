// One balance for the student on every device (migration 0027). This device sends two totals that only go up,
// coins earned and spent here; the account adds up all devices, and what the others hold is kept in `extra`.
import { ACCOUNT_KEY, totals, WALLET_EVENT } from "./wallet.ts";

type Pair = { earned: number; spent: number };
/** base: totals on this device that belong to someone else or to an older record; sent: what the account has from this device. */
type Link = { user: string; device: string; base: Pair; sent: Pair; extra: number };
type Sessions = { minutes: number }[];
const none: Pair = { earned: 0, spent: 0 }, net = (p: Pair) => p.earned - p.spent;
const isPair = (p: any): p is Pair => Number.isSafeInteger(p?.earned) && Number.isSafeInteger(p?.spent);

function readLink(storage: Storage): Link | "none" | "damaged" {
  const raw = storage.getItem(ACCOUNT_KEY);
  if (raw === null) return "none";
  try {
    const l = JSON.parse(raw);
    if (typeof l?.user === "string" && typeof l.device === "string" && isPair(l.base) && isPair(l.sent) && Number.isSafeInteger(l.extra)) return l;
  } catch { /* damaged */ }
  return "damaged";
}
/** The account this device's coins were last linked to. */
export const linkedUser = (storage: Storage) => { const l = readLink(storage); return typeof l === "string" ? null : l.user; };

/** What to send for this account. The link is saved first, so a lost answer can never count the same coins twice. */
export function prepareCoins(storage: Storage, sessions: Sessions, user: string) {
  const old = readLink(storage), now = totals(storage, sessions);
  const fresh = (base: Pair, extra: number): Link => ({ user, device: crypto.randomUUID(), base, sent: none, extra });
  let link: Link;
  if (old === "none") link = fresh(none, 0); // first link: the coins already here join the account
  else if (old === "damaged" || old.user !== user) link = fresh(now, -net(now)); // coins here belong to another student
  else if (now.earned - old.base.earned < old.sent.earned || now.spent - old.base.spent < old.sent.spent)
    link = fresh(now, old.extra + net(old.base) + net(old.sent) - net(now)); // records were deleted here: keep the coins, count on from now
  else link = old;
  if (link !== old) storage.setItem(ACCOUNT_KEY, JSON.stringify(link));
  return { device: link.device, earned: now.earned - link.base.earned, spent: now.spent - link.base.spent };
}

/** Takes the account's balance after `sent` was saved there. */
export function finishCoins(storage: Storage, user: string, sent: { device: string } & Pair, balance: number) {
  const link = readLink(storage);
  if (typeof link === "string" || link.user !== user || link.device !== sent.device || !Number.isSafeInteger(balance)) return;
  const extra = balance - net(sent) - net(link.base);
  storage.setItem(ACCOUNT_KEY, JSON.stringify({ ...link, sent: { earned: sent.earned, spent: sent.spent }, extra }));
  if (extra !== link.extra && typeof window !== "undefined") window.dispatchEvent(new Event(WALLET_EVENT));
}
