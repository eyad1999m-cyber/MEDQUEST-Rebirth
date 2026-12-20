// A natural English voice that runs on the student's own device (Kokoro, open source). Loaded only when asked:
// the model (about 90 MB) downloads once and the browser keeps it. English only.
const READY = "medquest.kokoro.ready";
export const kokoroReady = () => { try { return localStorage.getItem(READY) === "1"; } catch { return false; } };

type Engine = { generate(text: string, o: { voice: string; speed: number }): Promise<{ toBlob(): Blob }> };
let engine: Promise<Engine> | null = null;
/** Downloads (first time) and starts the voice; onProgress gets 0-100. */
export function loadKokoro(onProgress: (pct: number) => void = () => {}) {
  engine ??= import("kokoro-js").then(async m => {
    const files = new Map<string, number>();
    const e = await m.KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8", device: "wasm",
      progress_callback: (p: { status: string; file?: string; progress?: number }) => {
        if (p.status === "progress" && p.file) { files.set(p.file, p.progress ?? 0); onProgress(Math.round(Math.max(...files.values()))); }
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
