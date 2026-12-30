// The natural voice's engine, off the page's own thread: making speech takes seconds and froze the whole site.
import * as ort from "onnxruntime-web";
import * as vits from "@diffusionstudio/vits-web";

const EN = "en_US-hfc_female-medium" as const;
const HOME = "https://huggingface.co/diffusionstudio/piper-voices/resolve/main/en/en_US/hfc_female/medium/";

// The library's own store breaks on iPad (it can leave an empty file behind), so the voice is kept in the browser's cache instead.
try { Object.defineProperty(navigator.storage, "getDirectory", { value: () => Promise.reject(new Error("unused")) }); } catch { /* no storage manager */ }
const direct = self.fetch.bind(self);
self.fetch = async (input, init) => {
  if (typeof input !== "string" || !input.startsWith(HOME)) return direct(input, init);
  const store = await caches.open("medquest-piper").catch(() => null), kept = await store?.match(input);
  if (kept) return kept;
  // Through our own site first; a site without the route answers with its own page.
  const own = await direct("/api/voice/" + input.slice(HOME.length), init).catch(() => null);
  const res = own?.ok && !own.headers.get("Content-Type")?.includes("text/html") ? own : await direct(input, init);
  if (res.ok) store?.put(input, res.clone()).catch(() => {});
  return res;
};

// Loading the 60 MB model for every sentence is what made each one slow: load it once.
const create = ort.InferenceSession.create.bind(ort.InferenceSession) as (...a: unknown[]) => Promise<ort.InferenceSession>;
let session: Promise<ort.InferenceSession> | undefined;
ort.InferenceSession.create = ((...a: unknown[]) => session ??= create(...a).catch(e => { session = undefined; throw e; })) as typeof ort.InferenceSession.create;

let queue: Promise<unknown> = Promise.resolve(); // one job at a time: the model cannot run twice at once
self.onmessage = ({ data: { id, text } }: MessageEvent<{ id: number; text?: string }>) => {
  queue = queue.then(async () => {
    try {
      const blob = text === undefined
        ? void await vits.download(EN, p => self.postMessage({ id, pct: p.total ? Math.min(99, Math.floor((p.loaded / p.total) * 100)) : 0 }))
        : await vits.predict({ text, voiceId: EN });
      self.postMessage({ id, done: true, blob });
    } catch (e) { self.postMessage({ id, error: String(e) }); }
  });
};
