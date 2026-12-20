// A fast natural voice that runs on the student's own device (Piper, open source). The engine makes speech in its own
// background worker. The voice file (about 60 MB) downloads once and the browser keeps it. English voice here.
const READY = "medquest.piper.ready";
export const piperReady = () => { try { return localStorage.getItem(READY) === "1"; } catch { return false; } };
const EN = "en_US-hfc_female-medium" as const;

/** Downloads (first time) the English voice; progress gets 0-99. */
export async function loadPiper(progress: (pct: number) => void = () => {}) {
  const v = await import("@diffusionstudio/vits-web");
  await v.download(EN, p => progress(p.total ? Math.min(99, Math.floor((p.loaded / p.total) * 100)) : 0));
  try { localStorage.setItem(READY, "1"); } catch { /* storage blocked */ }
}
/** A playable URL of the text spoken in English. */
export async function piperSay(text: string) {
  const v = await import("@diffusionstudio/vits-web");
  return URL.createObjectURL(await v.predict({ text: text.slice(0, 1500), voiceId: EN }));
}
