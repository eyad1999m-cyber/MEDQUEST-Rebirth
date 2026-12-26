// Voice recordings made beside a book. They stay in this browser (IndexedDB) and are never uploaded.
import { useEffect, useRef, useState } from "react";

export type Clip = { id: string; fileId: string; page: number; /** when it started, so writing made meanwhile can be replayed with it */ start: number; ms: number; type: string; bytes: ArrayBuffer };
const DB = "medquest-voice"; // emptied by a progress reset too (src/cloud/progressReset.ts)
let opening: Promise<IDBDatabase> | null = null;
function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore("clips", { keyPath: "id" }).createIndex("fileId", "fileId"); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opening = null; reject(req.error); };
  });
  return opening.then(d => new Promise<T>((resolve, reject) => {
    const tx = d.transaction("clips", mode), req = work(tx.objectStore("clips"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
  }));
}
export const allClips = () => run<Clip[]>("readonly", s => s.getAll());
export const putClip = (c: Clip) => run("readwrite", s => s.put(c));
const clipsOf = (fileId: string) => run<Clip[]>("readonly", s => s.index("fileId").getAll(fileId));
export async function deleteClips(fileId: string) { for (const c of await clipsOf(fileId)) await run("readwrite", s => s.delete(c.id)); }

export const clock = (ms: number) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/** Recording and playing for the open book. `say` shows a message to the student. */
export function useVoice(fileId: string | undefined, page: number, say: (text: string) => void) {
  const [clips, setClips] = useState<Clip[]>([]),
    [since, setSince] = useState(0), // when the running recording started, 0 when none
    [now, setNow] = useState(0),
    [playing, setPlaying] = useState<{ clip: Clip; at: number } | null>(null);
  const rec = useRef<MediaRecorder | null>(null), audio = useRef<HTMLAudioElement | null>(null), asking = useRef(false), open = useRef(fileId);
  open.current = fileId;
  const load = (id = open.current) => id ? clipsOf(id).then(l => { if (open.current === id) setClips(l.sort((a, b) => b.start - a.start)); }).catch(() => {}) : setClips([]);
  function hush() { audio.current?.pause(); audio.current = null; setPlaying(null); }
  function stop() { if (rec.current?.state === "recording") rec.current.stop(); }
  useEffect(() => { setClips([]); void load(); return () => { stop(); hush(); }; }, [fileId]);
  useEffect(() => { if (!since) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [since]);
  async function start() {
    const id = fileId;
    if (!id || asking.current || rec.current) return;
    asking.current = true;
    hush();
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { say("This browser can't record sound."); return; }
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }), off = () => mic.getTracks().forEach(t => t.stop());
      if (open.current !== id) { off(); return; } // another book was opened while the browser was asking
      const r = new MediaRecorder(mic), parts: Blob[] = [], began = Date.now(), at = page;
      r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      r.onstop = async () => {
        off(); rec.current = null; setSince(0);
        const ms = Date.now() - began, bytes = await new Blob(parts, { type: r.mimeType }).arrayBuffer();
        if (!bytes.byteLength) { say("Nothing was recorded. Check the microphone and try again."); return; }
        try { await run("readwrite", s => s.put({ id: "v" + began, fileId: id, page: at, start: began, ms, type: r.mimeType, bytes } satisfies Clip)); } catch { say("The recording could not be saved: this device may be out of space."); }
        void load();
      };
      r.start(1000);
      rec.current = r; setNow(began); setSince(began);
    } catch (e) {
      say((e as Error).name === "NotAllowedError" ? "The microphone is blocked. Allow it for this site in the browser settings, then try again." : "No microphone was found.");
    } finally { asking.current = false; }
  }
  function play(clip: Clip) {
    if (playing?.clip.id === clip.id) { hush(); return; }
    hush();
    const url = URL.createObjectURL(new Blob([clip.bytes], { type: clip.type })), a = new Audio(url);
    audio.current = a;
    a.ontimeupdate = () => { if (audio.current === a) setPlaying({ clip, at: a.currentTime * 1000 }); };
    a.onended = () => { if (audio.current === a) hush(); };
    a.onpause = () => URL.revokeObjectURL(url);
    setPlaying({ clip, at: 0 });
    a.play().catch(() => { if (audio.current === a) { hush(); say("This recording can't be played in this browser."); } });
  }
  async function remove(clip: Clip) { if (playing?.clip.id === clip.id) hush(); await run("readwrite", s => s.delete(clip.id)); void load(); }
  return { clips, recording: since > 0, ms: since ? Math.max(0, now - since) : 0, start, stop, playing, play, remove };
}
