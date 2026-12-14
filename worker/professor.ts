// Professor AI core, shared by the dev route (dev/professorApi.ts) and the hosted Worker (worker/index.ts).
// Takes the raw JSON body { system, prompt } and returns the HTTP status and JSON reply { text } or { error }.

const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export async function professor(raw: string, key: string, model = "gemini-flash-latest"): Promise<{ status: number; body: object }> {
  const reply = (status: number, body: object) => ({ status, body });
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
      signal: AbortSignal.timeout(60_000), // never leave the student waiting forever
    });
    const data = (await r.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    if (r.status === 429) return reply(429, { error: "وصلنا للحد المجاني بتاع Gemini. استنى شوية وجرّب تاني." });
    if (r.status === 400 || r.status === 403) return reply(401, { error: "مفتاح Gemini مش شغال. اتأكد من GEMINI_API_KEY." });
    if (!r.ok) return reply(502, { error: `Gemini error ${r.status}: ${data.error?.message ?? "unknown"}` });
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text) return reply(422, { error: `Gemini returned no answer (${data.promptFeedback?.blockReason ?? data.candidates?.[0]?.finishReason ?? "empty"}).` });
    return reply(200, { text });
  } catch (e) {
    if ((e as Error).name === "TimeoutError") return reply(504, { error: "Gemini اتأخر في الرد. جرّب تاني." });
    return reply(502, { error: "مش قادر أوصل لـ Gemini. اتأكد من الإنترنت." });
  }
}
