// Progress only goes up: two copies of a record (this device, the account) combine by the larger count,
// the larger claimed number and the union of titles. That keeps a claimed star claimed on every device.
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function mergeMax<T>(a: T, b: unknown): T {
  if (typeof a === "number") return (typeof b === "number" && Number.isFinite(b) && b > a ? Math.floor(b) : a) as T;
  if (Array.isArray(a)) return (Array.isArray(b) ? [...new Set([...a, ...b.filter((x) => typeof x === "string")])] : a) as T;
  if (plain(a)) {
    const out: Record<string, unknown> = { ...a }, from = plain(b) ? b : {};
    for (const k of Object.keys(from)) {
      if (k === "__proto__" || k === "constructor") continue; // a row from the account must not touch the prototype
      out[k] = k in out ? mergeMax(out[k], from[k]) : typeof from[k] === "number" && Number.isFinite(from[k]) && (from[k] as number) > 0 ? Math.floor(from[k] as number) : undefined;
    }
    for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
    return out as T;
  }
  return a;
}
