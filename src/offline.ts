// "Use without internet" (Settings): downloads every file of the site to this device; public/sw.js serves them when there is no network.
import { useSyncExternalStore } from "react";

const CACHE = "medquest.offline.v1", KEY = "medquest.offline.v1", HASH = "x-medquest-hash";
type List = Record<string, [hash: string, size: number]>;
/** step: off, saving (done/total bytes), ready, or stopped (what was downloaded is kept, the next try continues). */
export type Offline = { step: "off" | "saving" | "ready" | "stopped"; done: number; total: number };

export const offlineSupported = "serviceWorker" in navigator && "caches" in globalThis;
const wanted = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

let state: Offline = { step: wanted() ? "ready" : "off", done: 0, total: 0 };
const subs = new Set<() => void>();
const set = (next: Offline) => { state = next; subs.forEach((f) => f()); };
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useOffline = () => useSyncExternalStore(watch, () => state);

const watchNet = (f: () => void) => {
  addEventListener("online", f); addEventListener("offline", f);
  return () => { removeEventListener("online", f); removeEventListener("offline", f); };
};
export const useOnline = () => useSyncExternalStore(watchNet, () => navigator.onLine);

const hex = async (bytes: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function download(onBytes: (done: number, total: number) => void) {
  const res = await fetch("/offline.json", { cache: "no-store" });
  if (!res.ok || !res.headers.get("Content-Type")?.includes("json")) throw new Error("no file list");
  const list = (await res.json()) as List, cache = await caches.open(CACHE);
  const total = Object.values(list).reduce((n, [, size]) => n + size, 0);
  let done = 0;
  const save = async (path: string) => {
    if (!wanted()) throw new Error("turned off");
    const [hash, size] = list[path], key = "/" + path;
    if ((await cache.match(key))?.headers.get(HASH) !== hash) {
      const r = await fetch(path === "index.html" ? "/" : key, path === "index.html" ? { cache: "no-store" } : {});
      const bytes = await r.arrayBuffer();
      // A missing file answers with the page itself, and a deploy can land in the middle: keep only the exact file.
      if (!r.ok || (await hex(bytes)) !== hash) throw new Error(`wrong file: ${path}`);
      const headers = new Headers(r.headers);
      headers.delete("Content-Encoding"); headers.delete("Content-Length");
      headers.set(HASH, hash);
      await cache.put(key, new Response(bytes, { headers }));
    }
    onBytes((done += size), total);
  };
  const queue = Object.keys(list).filter((p) => p !== "index.html");
  // One failure empties the queue, and the files on their way are waited for, so nothing still runs after this ends.
  const workers = await Promise.allSettled(Array.from({ length: 6 }, async () => {
    try { for (let p = queue.pop(); p; p = queue.pop()) await save(p); } catch (error) { queue.length = 0; throw error; }
  }));
  const failed = workers.find((w) => w.status === "rejected");
  if (failed) throw failed.reason;
  // The page goes last: until then the older copy stays whole.
  await save("index.html");
  for (const { url } of await cache.keys()) if (!(decodeURI(new URL(url).pathname).slice(1) in list)) await cache.delete(url);
}

let running: Promise<void> | null = null;
/** Downloads what is missing or changed. `quiet`: an update of a copy that already works, so a failure changes nothing. */
function sync(quiet: boolean) {
  return (running ??= (async () => {
    try {
      await navigator.serviceWorker.register("/sw.js");
      await download((done, total) => { if (!quiet) set({ step: "saving", done, total }); });
      if (wanted()) set({ step: "ready", done: 0, total: 0 });
    } catch {
      if (wanted() && !quiet) set({ step: "stopped", done: 0, total: 0 });
    } finally { running = null; if (!wanted()) void clear(); }
  })());
}
async function clear() {
  await caches.delete(CACHE);
  await (await navigator.serviceWorker.getRegistration())?.unregister();
}

export function turnOn() {
  localStorage.setItem(KEY, "1");
  set({ step: "saving", done: 0, total: 0 });
  void navigator.storage?.persist?.(); // asks the browser not to clear the copy (or the student's books) when space is low
  return sync(false);
}
export function turnOff() {
  localStorage.removeItem(KEY);
  set({ step: "off", done: 0, total: 0 });
  if (!running) void clear(); // else the running download stops and clears after itself
}

/** On every open, and when the internet returns: finish a stopped download or fetch the newest version. */
export async function keepOffline() {
  if (!offlineSupported) return;
  if (!wanted()) { if (await navigator.serviceWorker.getRegistration()) await clear(); return; } // "Delete my data" removed the switch: the copy goes too
  const whole = !!(await (await caches.open(CACHE)).match("/index.html"));
  if (!whole) set({ step: "stopped", done: 0, total: 0 });
  const update = () => { if (wanted()) void sync(state.step === "ready"); };
  addEventListener("online", update);
  setTimeout(update, 5000); // the page itself loads first
}
