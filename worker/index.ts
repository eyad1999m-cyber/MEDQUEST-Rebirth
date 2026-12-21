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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (new URL(req.url).pathname !== "/api/professor") return env.ASSETS.fetch(req);
    if (req.method !== "POST") return json(405, { error: "POST only" });
    if (!env.GEMINI_API_KEY) return json(501, { error: "No GEMINI_API_KEY secret on the Worker." });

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

    const r = await professor(await req.text(), env.GEMINI_API_KEY, env.GEMINI_MODEL || undefined);
    if (r.status === 200) used.set(user.id, n + 1);
    if (r.body instanceof ReadableStream) return new Response(r.body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    return json(r.status, r.body);
  },
};
