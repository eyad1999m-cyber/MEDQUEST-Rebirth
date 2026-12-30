// Professor AI answers in the book with the shared MEDQUEST free AI (Gemini free tier).
// Students can also open the same request in their own ChatGPT, Claude or Gemini tab.

/** Explanations a browser may ask the shared free AI for each day. */
export const FREE_DAILY = 20;
/** Status text the UI recognises to offer the student's own AI site instead. */
export const LIMIT_MESSAGE = "خلص الحد المجاني بتاع النهارده. كمّل الشرح على حسابك في ChatGPT أو Claude أو Gemini، أو ارجع بكرة.";

const usageKey = "medquest.ai.free-usage.v1";

/** Free requests this browser made today. */
export function freeUsed(store: Pick<Storage, "getItem"> = localStorage, today = new Date().toISOString().slice(0, 10)) {
  try {
    const u = JSON.parse(store.getItem(usageKey) ?? "null");
    return u?.day === today && typeof u.count === "number" ? u.count : 0;
  } catch { return 0; }
}
function countFree(store: Pick<Storage, "getItem" | "setItem"> = localStorage, today = new Date().toISOString().slice(0, 10)) {
  try { store.setItem(usageKey, JSON.stringify({ day: today, count: freeUsed(store, today) + 1 })); } catch { /* ignore */ }
}

export class LimitError extends Error {
  constructor() { super(LIMIT_MESSAGE); }
}

/** The signed-in Supabase access token, read from storage: supabase.auth.getSession() can wait forever on its auth lock. */
export function accessToken(store: Pick<Storage, "length" | "key" | "getItem"> = localStorage) {
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k?.startsWith("sb-") && k.endsWith("-auth-token")) return JSON.parse(store.getItem(k) ?? "null")?.access_token as string | undefined;
    }
  } catch { /* storage blocked */ }
  return undefined;
}

/** Asks the free AI; returns the answer, or null when no live AI is available here (use the demo). */
const DEEP_KEY = "medquest.professor.deep";
/** The student's "Think deeper" choice: slower, smarter answers from the same free AI. */
export const deepOn = () => { try { return localStorage.getItem(DEEP_KEY) === "1"; } catch { return false; } };
export function setDeep(on: boolean) { try { localStorage.setItem(DEEP_KEY, on ? "1" : "0"); } catch { /* storage blocked */ } }

/** One recording: its audio type without codecs, and base64 data. */
type Sound = { type: string; data: string };
/** Asks the free AI; with `onText` the answer streams in. A stream that sends no word in time is dropped and the normal request is made instead. */
export async function askAI(system: string, prompt: string, signal: AbortSignal, images: string[] = [], onText?: (text: string) => void, audio?: Sound): Promise<string | null> {
  if (!onText) return askOnce(system, prompt, signal, images, undefined, audio);
  const own = new AbortController(), stop = () => own.abort();
  signal.addEventListener("abort", stop, { once: true });
  let words = false;
  const timer = setTimeout(() => { if (!words) own.abort(); }, deepOn() ? 60_000 : 15_000); // thinking deeper takes longer before the first word
  try {
    return await askOnce(system, prompt, own.signal, images, t => { words = true; clearTimeout(timer); onText(t); });
  } catch (e) {
    if (signal.aborted || words) throw e;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
  return askOnce(system, prompt, signal, images);
}

async function askOnce(system: string, prompt: string, signal: AbortSignal, images: string[] = [], onText?: (text: string) => void, audio?: Sound): Promise<string | null> {
  // shortcut: counted per browser, easy to reset; the hosted function (plan G2) must enforce it server-side.
  if (freeUsed() >= FREE_DAILY) throw new LimitError();
  const token = accessToken();
  let res: Response;
  try {
    // The hosted Worker only answers signed-in students; the dev route ignores the header.
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    res = await fetch("/api/professor", { method: "POST", headers, body: JSON.stringify({ system, prompt, ...(images.length ? { images } : {}), ...(onText ? { stream: true } : {}), ...(audio ? { audio } : deepOn() ? { deep: true } : {}) }), signal });
  } catch {
    if (signal.aborted) throw new Error("Stopped");
    if (navigator.onLine === false) throw new Error("No internet connection."); // not the demo answer
    return null;
  }
  // No live route here (production build, static host, or no GEMINI_API_KEY): use the demo.
  // A streamed answer: the words arrive as they are written.
  if (res.ok && onText && res.body && res.headers.get("Content-Type")?.includes("text/plain")) {
    const rd = res.body.getReader(), dec = new TextDecoder();
    let text = "";
    try { for (let c = await rd.read(); !c.done; c = await rd.read()) { text += dec.decode(c.value, { stream: true }); onText(text); } }
    catch { if (signal.aborted) throw new Error("Stopped"); }
    if (!text.trim()) throw new Error("Professor AI returned no answer.");
    countFree();
    return text;
  }
  if (res.status === 404 || res.status === 501 || !res.headers.get("Content-Type")?.includes("json")) return null;
  const body = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (res.status === 429) throw new LimitError();
  if (!res.ok || !body.text) throw new Error(body.error ?? `Professor AI failed (${res.status}).`);
  countFree();
  return body.text;
}

export type Site = "ChatGPT" | "Claude" | "Gemini";
export const sites: Site[] = ["ChatGPT", "Claude", "Gemini"];
const MAX_URL = 8000; // the usual limit of a web server; the prompt is on the clipboard too

/** Link that opens the site with the prompt filled in, or its home page when the prompt is too long for a URL. */
export function siteUrl(site: Site, prompt: string) {
  const q = encodeURIComponent(prompt);
  if (site === "ChatGPT") return q.length < MAX_URL ? `https://chatgpt.com/?q=${q}` : "https://chatgpt.com/";
  if (site === "Claude") return q.length < MAX_URL ? `https://claude.ai/new?q=${q}` : "https://claude.ai/new";
  return "https://gemini.google.com/app"; // Gemini has no documented way to prefill a prompt.
}

/** Opens the student's own AI in a new tab (signed in with their account) and copies the prompt. */
export function openIn(site: Site, prompt: string) {
  window.open(siteUrl(site, prompt), "_blank", "noopener");
  navigator.clipboard?.writeText(prompt).catch(() => { /* clipboard blocked: the link still carries the prompt */ });
}
