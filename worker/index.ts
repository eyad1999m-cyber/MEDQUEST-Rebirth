// Hosted MEDQUEST: serves dist/, answers POST /api/professor for signed-in students and keeps their reminders (/api/notes, worker/notes.ts).
// GEMINI_API_KEY is a Cloudflare secret (never in the repo); SUPABASE_* are public values from wrangler.jsonc.
import { professor } from "./professor";
import { FREE_DAILY } from "../src/tutor/aiAccount";
import type { Namespace } from "./notes";
export { Notes } from "./notes";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  NOTES?: Namespace;
}

const json = (status: number, body: object) => Response.json(body, { status });

// Answers per student today, in this instance's memory; the hard limit is professor_ok() in the database (migration 0029).
let day = "";
const used = new Map<string, number>();
// shortcut: per-student burst limit also lives in instance memory; add a Cloudflare rate-limit rule for a hard cap.
const hits = new Map<string, number[]>();
const MAX_BODY = 4_000_000; // 4 images of ~1 MB each + text
const burst = (id: string) => {
  const now = Date.now();
  const recent = (hits.get(id) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 30; // more than 30 requests a minute from one student (a question can cost 2)
};

/** The signed-in student behind a request, or null. */
async function student(auth: string, env: Env) {
  const who = auth.startsWith("Bearer ")
    ? await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth } })
    : null;
  return who?.ok ? ((await who.json()) as { id?: string }).id ?? null : null;
}

// GET: the public key a browser needs to allow notifications. POST { sub, jobs }: this device's next reminders, replacing its old ones.
async function notes(req: Request, env: Env): Promise<Response> {
  if (!env.NOTES) return json(501, { error: "Notifications are not set up here." });
  const box = (name: string) => env.NOTES!.get(env.NOTES!.idFromName(name));
  if (req.method === "GET") return json(200, { key: ((await (await box("keys").fetch("https://notes/")).json()) as { publicKey: string }).publicKey });
  if (req.method !== "POST") return json(405, { error: "GET or POST only" });
  const id = await student(req.headers.get("Authorization") ?? "", env);
  if (!id) return json(401, { error: "Sign in first." });
  if (burst("notes " + id)) return json(429, { error: "Too many requests. Wait a minute." });
  const body = await req.text();
  if (body.length > 60_000) return json(413, { error: "Request too large." });
  return box("student " + id).fetch("https://notes/", { method: "POST", body });
}

// The reader's natural voice (src/tutor/piper.ts), served from our own site: fetching it from Hugging Face failed on iPad.
// Only these two files; the body is streamed through, never held here.
const VOICE = "en_US-hfc_female-medium.onnx";
async function voice(name: string) {
  if (name !== VOICE && name !== VOICE + ".json") return new Response("Not found", { status: 404 });
  const r = await fetch("https://huggingface.co/diffusionstudio/piper-voices/resolve/main/en/en_US/hfc_female/medium/" + name, { headers: { "Accept-Encoding": "identity" } });
  if (!r.ok) return new Response("The voice file is not available", { status: 502 });
  const size = r.headers.get("Content-Length");
  return new Response(r.body, { headers: { "Content-Type": name.endsWith(".json") ? "application/json" : "application/octet-stream", "Cache-Control": "public, max-age=31536000", ...(size && { "Content-Length": size }), "X-Content-Type-Options": "nosniff" } });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // workers.dev also answers plain http; _headers adds HSTS, so a browser asks only once.
    if (url.protocol === "http:" && url.hostname.endsWith(".workers.dev")) {
      url.protocol = "https:";
      return Response.redirect(url.href, 301);
    }
    if (url.pathname === "/api/notes") return notes(req, env);
    if (url.pathname.startsWith("/api/voice/") && req.method === "GET") return voice(url.pathname.slice("/api/voice/".length));
    if (url.pathname !== "/api/professor") return env.ASSETS.fetch(req);
    if (req.method !== "POST") return json(405, { error: "POST only" });
    if (!env.GEMINI_API_KEY) return json(501, { error: "No GEMINI_API_KEY secret on the Worker." });
    if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY) return json(413, { error: "Request too large." });

    // Only signed-in students may spend the shared Gemini key.
    const auth = req.headers.get("Authorization") ?? "";
    const id = await student(auth, env);
    if (!id) return json(401, { error: "سجّل دخول الأول عشان تستخدم البروفيسور." });

    if (burst(id)) return json(429, { error: "Too many requests. Wait a minute." }); // per student, so a shared campus IP is fine

    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; used.clear(); }
    const n = used.get(id) ?? 0;
    if (n >= FREE_DAILY) return json(429, { error: "Daily limit reached." });

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(413, { error: "Request too large." });

    // Only a clear "false" blocks: if the database is down or 0029 is missing, the memory limits above still hold.
    const ok = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/professor_ok`, {
      method: "POST", headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth, "Content-Type": "application/json" }, body: "{}",
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (ok === false) return json(429, { error: "Daily limit reached." });
    const r = await professor(raw, env.GEMINI_API_KEY, env.GEMINI_MODEL || undefined);
    if (r.status === 200) used.set(id, n + 1);
    if (r.body instanceof ReadableStream) return new Response(r.body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    return json(r.status, r.body);
  },
};
