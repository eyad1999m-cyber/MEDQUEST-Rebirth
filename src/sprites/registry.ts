import type { Clip } from "./engine";

export type Metadata = Omit<Clip, "image">;
type Entry = { id: string; meta: Metadata; version: string };
let connection: Promise<IDBDatabase> | undefined;
function database() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("medquest-character-lab", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("clips", { keyPath: "id" });
      r.result.createObjectStore("png");
    };
    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  }));
}
function result<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function catalog(): Promise<Entry[]> {
  return result(
    (await database()).transaction("clips").objectStore("clips").getAll(),
  );
}
export async function register(entry: Entry, file?: Blob) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["clips", "png"], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? Error("Sheet changed. Reload before editing."));
    const clips = tx.objectStore("clips");
    if (file) {
      tx.objectStore("png").put(file, entry.id);
      clips.put(entry);
    } else {
      const previous = clips.get(entry.id);
      previous.onsuccess = () =>
        (previous.result?.version ?? "bundled") === entry.version
          ? clips.put(entry)
          : tx.abort();
    }
  });
}
// Decode only requested slots, before starting playback. Callers own decoded image lifetimes.
export async function preload(
  id: string,
): Promise<{ clip: Clip; version: string }> {
  const tx = (await database()).transaction(["clips", "png"]);
  const [entry, file] = await Promise.all([
    result<Entry>(tx.objectStore("clips").get(id)),
    result<Blob>(tx.objectStore("png").get(id)),
  ]);
  if(entry?.version==="bundled"){const {builtin}=await import("../rush/assets");const base=await builtin(id);return {version:"bundled",clip:{...entry.meta,image:base.clip.image}}}
  if (!entry || !file) throw Error("Sheet unavailable");
  const image = new Image(),
    url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    return { clip: { ...entry.meta, image }, version: entry.version };
  } finally {
    URL.revokeObjectURL(url);
  }
}

