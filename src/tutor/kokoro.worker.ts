// Runs the Kokoro voice off the page's main thread, so making speech never freezes the reader.
import { KokoroTTS } from "kokoro-js";

let engine: Promise<KokoroTTS> | null = null;
const files = new Map<string, [number, number]>(); // file -> [bytes loaded, bytes total]

function load() {
  engine ??= KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
    dtype: "q8", device: "wasm",
    progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if ((p.status !== "progress" && p.status !== "done") || !p.file) return;
      const old = files.get(p.file);
      files.set(p.file, p.status === "done" ? [old?.[1] ?? 1, old?.[1] ?? 1] : [p.loaded ?? 0, p.total ?? 1]);
      const got = [...files.values()].reduce((a, f) => a + f[0], 0), all = [...files.values()].reduce((a, f) => a + f[1], 0);
      postMessage({ type: "progress", pct: all < 5e6 ? 0 : Math.min(99, Math.floor((got / all) * 100)) }); // small config files come first
    },
  }).catch(e => { engine = null; throw e; });
  return engine;
}

onmessage = async (e: MessageEvent<{ id: number; type: "load" } | { id: number; type: "say"; text: string; speed: number }>) => {
  const m = e.data;
  try {
    const tts = await load();
    if (m.type === "load") { postMessage({ id: m.id, type: "ready" }); return; }
    const audio = await tts.generate(m.text, { voice: "af_heart", speed: m.speed });
    postMessage({ id: m.id, type: "audio", blob: audio.toBlob() });
  } catch (err) { postMessage({ id: m.id, type: "error", message: String(err) }); }
};
