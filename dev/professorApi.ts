// Dev-only route for Professor AI: POST /api/professor { system, prompt } -> { text }.
// Runs inside `pnpm dev` on the owner's PC; never part of the production build.
// Calls Google Gemini with GEMINI_API_KEY from .env (git-ignored).
// shortcut: no per-user daily limit here, the hosted function (plan step G2) adds it.
import type { Plugin } from "vite";
import { loadEnv } from "vite";

const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export function professorApi(): Plugin {
  let key = "";
  let model = "gemini-flash-latest";
  return {
    name: "medquest-professor-api",
    apply: "serve",
    configResolved(config) {
      const env = loadEnv(config.mode, config.root, "");
      key = env.GEMINI_API_KEY ?? "";
      model = env.GEMINI_MODEL || model;
    },
    configureServer(server) {
      server.middlewares.use("/api/professor", async (req, res) => {
        const reply = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (req.method !== "POST") return reply(405, { error: "POST only" });
        if (!key) return reply(501, { error: "No GEMINI_API_KEY in .env." });
        let raw = "";
        for await (const chunk of req) raw += chunk;
        let body: { system?: unknown; prompt?: unknown };
        try { body = JSON.parse(raw); } catch { return reply(400, { error: "Invalid JSON" }); }
        if (typeof body.system !== "string" || typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 60_000)
          return reply(400, { error: "system and prompt must be strings (prompt up to 60k characters)" });
        try {
          const r = await fetch(endpoint(model), {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: body.system }] },
              contents: [{ role: "user", parts: [{ text: body.prompt }] }],
            }),
          });
          const data = (await r.json().catch(() => ({}))) as {
            error?: { message?: string };
            candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
            promptFeedback?: { blockReason?: string };
          };
          if (r.status === 429) return reply(429, { error: "وصلنا للحد المجاني بتاع Gemini. استنى شوية وجرّب تاني." });
          if (r.status === 400 || r.status === 403) return reply(401, { error: "مفتاح Gemini مش شغال. اتأكد من GEMINI_API_KEY في ملف .env." });
          if (!r.ok) return reply(502, { error: `Gemini error ${r.status}: ${data.error?.message ?? "unknown"}` });
          const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
          if (!text) return reply(422, { error: `Gemini returned no answer (${data.promptFeedback?.blockReason ?? data.candidates?.[0]?.finishReason ?? "empty"}).` });
          reply(200, { text });
        } catch {
          reply(502, { error: "مش قادر أوصل لـ Gemini. اتأكد من الإنترنت." });
        }
      });
    },
  };
}
