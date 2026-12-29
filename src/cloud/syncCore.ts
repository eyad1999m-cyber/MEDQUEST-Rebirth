// Which of the student's things go to the account, and which side wins. No network and no browser here, so it can be tested.
// Nothing is ever deleted because it is missing: a delete counts only when the student pressed delete (see syncGone.ts).
export type Row = { kind: string; id: string; data: unknown; deleted: boolean; updated_at?: string };
export type Base = Record<string, string>; // key → fingerprint of what both sides last agreed on

export const keyOf = (kind: string, id: string) => kind + "\n" + id;
/** The same text for the same content: the database hands object keys back in its own order. */
const stable = (v: unknown): string => Array.isArray(v) ? "[" + v.map(stable).join(",") + "]"
  : v && typeof v === "object" ? "{" + Object.keys(v).sort().filter(k => (v as Record<string, unknown>)[k] !== undefined).map(k => JSON.stringify(k) + ":" + stable((v as Record<string, unknown>)[k])).join(",") + "}" : JSON.stringify(v) ?? "null";
export function print(v: unknown) { // FNV-1a, enough to notice a change
  const s = stable(v);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36) + "." + s.length.toString(36);
}

/** A book's id holds the file's date, which differs from device to device; its name and size do not. */
export const bookKey = (fileId: string) => fileId.replace(/^(.*:\d+):\d+$/, "$1");

/** What the account has and this device should take. A change made here and not yet sent wins over it,
 *  unless `join` can put the two together (undefined: it can't). */
export function incoming(rows: Row[], local: Map<string, unknown>, base: Base, gone: Set<string>, join?: (r: Row, here: unknown) => unknown) {
  const take: Row[] = [];
  for (const r of rows) {
    const k = keyOf(r.kind, r.id), here = local.get(k);
    if (gone.has(k) && here === undefined) continue; // deleted here, the account hears of it next
    // A setting this device never shared yet gives way to the account's: the student already chose it elsewhere.
    if (here !== undefined && print(here) !== base[k] && !(r.kind === "setting" && !base[k] && !r.deleted)) {
      if (r.deleted || print(r.data) === base[k]) continue; // nothing new from the account
      const both = print(here) === print(r.data) ? undefined : join?.(r, here);
      if (both !== undefined) take.push({ ...r, data: both });
      if (both !== undefined || print(here) === print(r.data)) base[k] = print(r.data);
      continue;
    }
    if (r.deleted) { delete base[k]; if (here !== undefined) take.push(r); continue; }
    if (here === undefined || print(here) !== print(r.data)) take.push(r);
    base[k] = print(r.data);
  }
  return take;
}

/** What this device has and the account should take. */
export function outgoing(local: Map<string, unknown>, base: Base, gone: Set<string>): Row[] {
  const out: Row[] = [], row = (k: string, data: unknown, deleted: boolean) => { const at = k.indexOf("\n"); out.push({ kind: k.slice(0, at), id: k.slice(at + 1), data, deleted }); };
  for (const [k, data] of local) if (print(data) !== base[k] && JSON.stringify(data).length <= 180_000) row(k, data, false);
  for (const k of gone) if (!local.has(k)) row(k, null, true);
  return out;
}
