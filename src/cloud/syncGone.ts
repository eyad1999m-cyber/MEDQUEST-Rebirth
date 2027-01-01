// What the student deleted and the account has not heard of yet.
import { keyOf } from "./syncCore.ts";
export const GONE = "medquest.sync.gone.v1";
export const readGone = (s: Pick<Storage, "getItem">): string[] => { try { const x = JSON.parse(s.getItem(GONE) ?? "[]"); return Array.isArray(x) ? x.filter(k => typeof k === "string") : []; } catch { return []; } };
/** Taken back from the bin before the account heard of the delete. */
export function unmarkGone(s: Pick<Storage, "getItem" | "setItem">, kind: "card" | "deck", ids: string[]) {
  const back = new Set(ids.map(id => keyOf(kind, id)));
  try { s.setItem(GONE, JSON.stringify(readGone(s).filter(k => !back.has(k)))); } catch { /* full */ }
}
export function markGone(s: Pick<Storage, "getItem" | "setItem">, kind: "card" | "deck" | "note" | "question" | "miss" | "plan" | "infographic", ids: string[]) {
  if (!ids.length) return;
  try { s.setItem(GONE, JSON.stringify([...new Set([...readGone(s), ...ids.map(id => keyOf(kind, id))])])); } catch { /* full: it stays on the account and comes back */ }
}
