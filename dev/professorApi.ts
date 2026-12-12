// Dev-only route for Professor AI: POST /api/professor { system, prompt } -> { text }.
// Runs inside `pnpm dev` on the owner's PC; never part of the production build.
// Credentials: ANTHROPIC_API_KEY in .env (git-ignored), or an `ant auth login` profile.
import Anthropic from "@anthropic-ai/sdk";
import type { Plugin } from "vite";
import { loadEnv } from "vite";

export function professorApi(): Plugin {
  let client: Anthropic | null = null;
  return {
    name: "medquest-professor-api",
    apply: "serve",
    configResolved(config) {
      const key = loadEnv(config.mode, config.root, "").ANTHROPIC_API_KEY;
      try {
        client = key ? new Anthropic({ apiKey: key }) : new Anthropic();
      } catch {
        client = null; // no credentials: the app falls back to the scripted demo
      }
    },
    configureServer(server) {
      server.middlewares.use("/api/professor", async (req, res) => {
        const reply = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (req.method !== "POST") return reply(405, { error: "POST only" });
        if (!client) return reply(501, { error: "No Claude credentials. Add ANTHROPIC_API_KEY to .env and restart pnpm dev." });
        let raw = "";
        for await (const chunk of req) raw += chunk;
        let body: { system?: unknown; prompt?: unknown };
        try { body = JSON.parse(raw); } catch { return reply(400, { error: "Invalid JSON" }); }
        if (typeof body.system !== "string" || typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 60_000)
          return reply(400, { error: "system and prompt must be strings (prompt up to 60k characters)" });
        try {
          const message = await client.beta.messages
            .stream({
              model: "claude-opus-5-5",
              max_tokens: 64000,
              output_config: { effort: "medium" },
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
              system: body.system,
              messages: [{ role: "user", content: body.prompt }],
            })
            .finalMessage();
          if (message.stop_reason === "refusal") return reply(422, { error: "Professor AI declined this request." });
          const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n\n");
          reply(200, { text });
        } catch (error) {
          if (error instanceof Anthropic.CredentialsError) return reply(501, { error: "No Claude credentials." });
          if (error instanceof Anthropic.AuthenticationError) return reply(401, { error: "The API key was rejected. Check ANTHROPIC_API_KEY in .env." });
          if (error instanceof Anthropic.RateLimitError) return reply(429, { error: "Rate limited. Wait a moment and retry." });
          if (error instanceof Anthropic.APIError) return reply(502, { error: `Claude API error ${error.status}: ${error.message}` });
          reply(502, { error: "Could not reach the Claude API." });
        }
      });
    },
  };
}
