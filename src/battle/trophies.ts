import type { BookData } from "./Bestiary";
import { readDone } from "../cloud/roomTimers";
import { readRecord } from "./achievements";
import { readDefeats } from "./fight";

/** What the Bestiary and Timer book show, as saved on the account so others can look (migration 0032). */
export type Trophies = { wins: Record<string, number>; flawless: string[]; solo: string[]; done: Record<string, number> };
export function packTrophies(storage: Pick<Storage, "getItem">): Trophies {
  const r = readRecord(storage);
  return { wins: readDefeats(storage), flawless: Object.keys(r.flawlessBy), solo: Object.keys(r.soloBy), done: readDone(storage) as Record<string, number> };
}
/** Accepts only the shape above, so a damaged or hostile row shows as empty books. */
export function checkTrophies(t: unknown): Trophies {
  const o = (t && typeof t === "object" ? t : {}) as Partial<Trophies>;
  const counts = (x: unknown) => Object.fromEntries(Object.entries(x && typeof x === "object" ? x : {}).filter(([, n]) => Number.isInteger(n) && (n as number) > 0)) as Record<string, number>;
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === "string") : []);
  return { wins: counts(o.wins), flawless: ids(o.flawless), solo: ids(o.solo), done: counts(o.done) };
}
/** The shape Bestiary's `data` prop takes. */
export function bookData(t: Trophies): BookData {
  const ones = (ids: string[]) => Object.fromEntries(ids.map((i) => [i, 1]));
  return { wins: t.wins, record: { ...readRecord({ getItem: () => null }), flawlessBy: ones(t.flawless), soloBy: ones(t.solo) }, done: t.done as BookData["done"] };
}
