// A natural English voice that runs on the student's own device (Kokoro, open source) in a background worker.
// Loaded only when asked: the model (about 90 MB) downloads once and the browser keeps it. English only.
const READY = "medquest.kokoro.ready";
export const kokoroReady = () => { try { return localStorage.getItem(READY) === "1"; } catch { return false; } };

let worker: Worker | null = null, serial = 0;
let onProgress: (pct: number) => void = () => {};
const waiting = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void }>();
function talk<T>(msg: { type: "load" } | { type: "say"; text: string; speed: number }) {
  if (!worker) {
    worker = new Worker(new URL("./kokoro.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = e => {
      if (e.data.type === "progress") { onProgress(e.data.pct); return; }
      const w = waiting.get(e.data.id); waiting.delete(e.data.id);
      if (e.data.type === "error") w?.fail(new Error(e.data.message)); else w?.ok(e.data);
    };
    worker.onerror = () => { worker = null; waiting.forEach(w => w.fail(new Error("The voice engine stopped."))); waiting.clear(); };
  }
  const id = ++serial;
  return new Promise<T>((ok, fail) => { waiting.set(id, { ok: ok as (v: unknown) => void, fail }); worker!.postMessage({ id, ...msg }); });
}
/** Downloads (first time) and starts the voice; progress gets 0-99. */
export async function loadKokoro(progress: (pct: number) => void = () => {}) {
  onProgress = progress;
  await talk({ type: "load" });
  try { localStorage.setItem(READY, "1"); } catch { /* storage blocked */ }
}
/** A playable URL of the text spoken in English. shortcut: one call per sentence, about 1500 characters in all. */
export async function kokoroSay(text: string, speed: number) {
  const r = await talk<{ blob: Blob }>({ type: "say", text: text.slice(0, 1500), speed });
  return URL.createObjectURL(r.blob);
}
