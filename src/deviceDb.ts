// The student's own things on this device (books, highlights, infographics, voice notes), in IndexedDB.
// iOS drops the open connection while the app is in the background; every later read then fails and the pages look empty.
const dropped = (e: unknown) => ["InvalidStateError", "UnknownError"].includes((e as DOMException | null)?.name ?? "");
let asked = false;

/** One shared connection per database, opened again (and the request repeated once) when the browser dropped it. */
export function deviceDb(name: string, upgrade: (d: IDBDatabase) => void) {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => upgrade(req.result);
    req.onsuccess = () => { req.result.onclose = () => { opening = null; }; resolve(req.result); };
    req.onerror = () => { opening = null; reject(req.error); };
  }));
  return async function run<T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const once = async () => {
      const d = await open();
      return new Promise<T>((resolve, reject) => {
        const tx = d.transaction(store, mode), req = work(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
      });
    };
    // Asks the browser not to clear these when space is low.
    if (mode === "readwrite" && !asked) { asked = true; void navigator.storage?.persist?.().catch(() => {}); }
    // Every request here is a get, or a put or delete by id, so repeating one is safe.
    return once().catch((e) => { if (!dropped(e)) throw e; opening = null; return once(); });
  };
}
