// A natural English voice that runs on the student's own device (Kokoro, open source). Loaded only when asked:
// the model (about 90 MB) downloads once and the browser keeps it. English only.
const READY = "medquest.kokoro.ready";
export const kokoroReady = () => { try { return localStorage.getItem(READY) === "1"; } catch { return false; } };

type Engine = { generate(text: string, o: { voice: string; speed: number }): Promise<{ toBlob(): Blob }> };
let engine: Promise<Engine> | null = null;
/** Downloads (first time) and starts the voice; onProgress gets 0-100. */
export function loadKokoro(onProgress: (pct: number) => void = () => {}) {
  engine ??= import("kokoro-js").then(async m => {
    const files = new Map<string, [number, number]>(); // file -> [bytes loaded, bytes total]
    const e = await m.KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8", device: "wasm",
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if ((p.status === "progress" || p.status === "done") && p.file) {
          const old = files.get(p.file);
          files.set(p.file, p.status === "done" ? [old?.[1] ?? 1, old?.[1] ?? 1] : [p.loaded ?? 0, p.total ?? 1]);
          // the big model file dominates: count bytes over all files seen, never reaching 100 until the engine has started
          const got = [...files.values()].reduce((a, f) => a + f[0], 0), all = [...files.values()].reduce((a, f) => a + f[1], 0);
          onProgress(all < 5e6 ? 0 : Math.min(99, Math.floor((got / all) * 100))); // small config files come first
        }
      },
    });
    try { localStorage.setItem(READY, "1"); } catch { /* storage blocked */ }
    return e as unknown as Engine;
  }).catch(err => { engine = null; throw err; });
  return engine;
}
/** A playable URL of the text spoken in English. shortcut: one call per text, about 1500 characters. */
export async function kokoroSay(text: string, speed: number) {
  const e = await loadKokoro();
  return URL.createObjectURL((await e.generate(text.slice(0, 1500), { voice: "af_heart", speed })).toBlob());
}
