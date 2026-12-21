// Hosted MEDQUEST: serves dist/ and answers POST /api/professor for signed-in students.
// GEMINI_API_KEY is a Cloudflare secret (never in the repo); SUPABASE_* are public values from wrangler.jsonc.
import { professor } from "./professor";
import { FREE_DAILY } from "../src/tutor/aiAccount";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
}

const json = (status: number, body: object) => Response.json(body, { status });

// Answers per student today, in this instance's memory; the hard limit is professor_ok() in the database (migration 0027).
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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // workers.dev also answers plain http; _headers adds HSTS, so a browser asks only once.
    if (url.protocol === "http:" && url.hostname.endsWith(".workers.dev")) {
      url.protocol = "https:";
      return Response.redirect(url.href, 301);
    }
    if (url.pathname !== "/api/professor") return env.ASSETS.fetch(req);
    if (req.method !== "POST") return json(405, { error: "POST only" });
    if (!env.GEMINI_API_KEY) return json(501, { error: "No GEMINI_API_KEY secret on the Worker." });
    if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY) return json(413, { error: "Request too large." });

    // Only signed-in students may spend the shared Gemini key.
    const auth = req.headers.get("Authorization") ?? "";
    const who = auth.startsWith("Bearer ")
      ? await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth } })
      : null;
    const user = who?.ok ? ((await who.json()) as { id?: string }) : null;
    if (!user?.id) return json(401, { error: "سجّل دخول الأول عشان تستخدم البروفيسور." });

    if (burst(user.id)) return json(429, { error: "Too many requests. Wait a minute." }); // per student, so a shared campus IP is fine

    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; used.clear(); }
    const n = used.get(user.id) ?? 0;
    if (n >= FREE_DAILY) return json(429, { error: "Daily limit reached." });

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(413, { error: "Request too large." });

    // Only a clear "false" blocks: if the database is down or 0027 is missing, the memory limits above still hold.
    const ok = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/professor_ok`, {
      method: "POST", headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth, "Content-Type": "application/json" }, body: "{}",
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (ok === false) return json(429, { error: "Daily limit reached." });
    const r = await professor(raw, env.GEMINI_API_KEY, env.GEMINI_MODEL || undefined);
    if (r.status === 200) used.set(user.id, n + 1);
    if (r.body instanceof ReadableStream) return new Response(r.body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    return json(r.status, r.body);
  },
};
