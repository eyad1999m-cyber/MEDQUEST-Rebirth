// A natural voice that runs on the student's own device (Piper, open source), in a background worker.
// The voice file (about 60 MB) downloads once and the browser keeps it. English voice here.
const READY = "medquest.piper.ready.v2";
export const piperReady = () => { try { return localStorage.getItem(READY) === "1"; } catch { return false; } };

type Answer = { id: number; pct?: number; done?: boolean; blob?: Blob; error?: string };
let worker: Worker | undefined, seq = 0, idle = 0;
const jobs = new Map<number, (a: Answer) => void>();
/** The engine holds a lot of memory: let it go after two quiet minutes. */
function rest() { clearTimeout(idle); idle = window.setTimeout(() => { if (jobs.size) return rest(); worker?.terminate(); worker = undefined; }, 120000); }
function ask(text: string | undefined, progress: (pct: number) => void = () => {}) {
  if (!worker) {
    worker = new Worker(new URL("./piper.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => jobs.get(data.id)?.(data);
    worker.onerror = () => { jobs.forEach((answer, id) => answer({ id, error: "voice engine stopped" })); worker?.terminate(); worker = undefined; };
  }
  const id = ++seq;
  return new Promise<Blob | undefined>((ok, no) => {
    jobs.set(id, a => {
      if (a.pct !== undefined) return progress(a.pct);
      jobs.delete(id); rest();
      if (a.error) no(new Error(a.error)); else ok(a.blob);
    });
    worker!.postMessage({ id, text });
  });
}

/** Downloads (first time) the English voice; progress gets 0-99. */
export async function loadPiper(progress?: (pct: number) => void) {
  await ask(undefined, progress);
  try { localStorage.setItem(READY, "1"); } catch { /* storage blocked */ }
}
/** A playable URL of the text spoken in English. */
export async function piperSay(text: string) {
  return URL.createObjectURL((await ask(text.slice(0, 1500)))!);
}
