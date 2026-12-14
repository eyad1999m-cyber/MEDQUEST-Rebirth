// Dev-only route for Professor AI: POST /api/professor { system, prompt } -> { text }.
// Runs inside `pnpm dev` on the owner's PC; never part of the production build.
// Calls Google Gemini with GEMINI_API_KEY from .env (git-ignored). The hosted site uses worker/index.ts.
import type { Plugin } from "vite";
import { loadEnv } from "vite";
import { professor } from "../worker/professor";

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
        const r = await professor(raw, key, model);
        reply(r.status, r.body);
      });
    },
  };
}
