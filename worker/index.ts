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

// shortcut: counts live in one Worker instance's memory, so a busy day across instances or a restart
// can allow more than FREE_DAILY; move to KV or a Supabase table when real traffic arrives.
let day = "";
const used = new Map<string, number>();
// shortcut: per-IP burst limit also lives in instance memory; add a Cloudflare rate-limit rule for a hard cap.
const hits = new Map<string, number[]>();
const MAX_BODY = 4_000_000; // 4 images of ~1 MB each + text
const burst = (ip: string) => {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 10; // more than 10 requests a minute from one address
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (new URL(req.url).pathname !== "/api/professor") return env.ASSETS.fetch(req);
    if (req.method !== "POST") return json(405, { error: "POST only" });
    if (!env.GEMINI_API_KEY) return json(501, { error: "No GEMINI_API_KEY secret on the Worker." });
    if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY) return json(413, { error: "Request too large." });
    if (burst(req.headers.get("CF-Connecting-IP") ?? "unknown")) return json(429, { error: "Too many requests. Wait a minute." });

    // Only signed-in students may spend the shared Gemini key.
    const auth = req.headers.get("Authorization") ?? "";
    const who = auth.startsWith("Bearer ")
      ? await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth } })
      : null;
    const user = who?.ok ? ((await who.json()) as { id?: string }) : null;
    if (!user?.id) return json(401, { error: "سجّل دخول الأول عشان تستخدم البروفيسور." });

    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; used.clear(); }
    const n = used.get(user.id) ?? 0;
    if (n >= FREE_DAILY) return json(429, { error: "Daily limit reached." });

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(413, { error: "Request too large." });
    const r = await professor(raw, env.GEMINI_API_KEY, env.GEMINI_MODEL || undefined);
    if (r.status === 200) used.set(user.id, n + 1);
    if (r.body instanceof ReadableStream) return new Response(r.body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    return json(r.status, r.body);
  },
};
