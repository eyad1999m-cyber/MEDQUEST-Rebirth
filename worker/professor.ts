// Professor AI core, shared by the dev route (dev/professorApi.ts) and the hosted Worker (worker/index.ts).
// Takes the raw JSON body { system, prompt, images? } (images: base64 JPEGs of areas of scanned pages) and returns the HTTP status and JSON reply { text } or { error }.

const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

const FALLBACK = "gemini-flash-lite-latest";

export async function professor(raw: string, key: string, model = "gemini-flash-latest"): Promise<{ status: number; body: object }> {
  const reply = (status: number, body: object) => ({ status, body });
  let body: { system?: unknown; prompt?: unknown; images?: unknown };
  try { body = JSON.parse(raw); } catch { return reply(400, { error: "Invalid JSON" }); }
  if (typeof body.system !== "string" || typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 60_000)
    return reply(400, { error: "system and prompt must be strings (prompt up to 60k characters)" });
  const images = body.images ?? [];
  if (!Array.isArray(images) || images.length > 4 || images.some((i) => typeof i !== "string" || !/^[A-Za-z0-9+/=]{1,2000000}$/.test(i)))
    return reply(400, { error: "images must be up to 4 base64 JPEGs (about 1.5 MB each)" });
  // Flash "thinks" before it answers, which is most of the wait: switch that off, and cap the length.
  const call = (m: string, thinking = true) =>
    fetch(endpoint(m), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: body.system }] },
        contents: [{ role: "user", parts: [...images.map((data: string) => ({ inlineData: { mimeType: "image/jpeg", data } })), { text: body.prompt }] }],
        generationConfig: { maxOutputTokens: 3000, temperature: 0.4, ...(thinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
      }),
      signal: AbortSignal.timeout(45_000), // never leave the student waiting forever
    });
  try {
    // Gemini's free tier often answers 503 (busy) or 429 (this model's quota): wait and retry,
    // then try the lighter Flash model, which has its own quota.
    let r = await call(model);
    if (r.status === 400) r = await call(model, false); // a model that cannot switch thinking off
    for (const [wait, m] of [[1000, model], [3000, model], [0, FALLBACK]] as const) {
      if (r.status !== 503 && r.status !== 429) break;
      if (r.status === 429 && m === model) continue; // retrying the same model's spent quota is pointless
      await new Promise((ok) => setTimeout(ok, wait));
      r = await call(m);
      if (r.status === 400) r = await call(m, false);
    }
    const data = (await r.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    if (r.status === 429) return reply(429, { error: "وصلنا للحد المجاني بتاع Gemini. استنى شوية وجرّب تاني." });
    if (r.status === 503) return reply(503, { error: "Gemini عليه ضغط كبير دلوقتي. استنى دقيقة ودوس Retry. (Gemini is busy, try again in a minute.)" });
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
