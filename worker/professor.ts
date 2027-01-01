// Professor AI core, shared by the dev route (dev/professorApi.ts) and the hosted Worker (worker/index.ts).
// Takes the raw JSON body { system, prompt, images?, audio? } (system: "professor" or "translate" for the standing instructions kept here on the server, else the text of a small task; images: base64 JPEGs of areas of scanned pages; audio: { type, data } one base64 recording) and returns the HTTP status and JSON reply { text } or { error }.
import { guidelines } from "../src/tutor/guidelines.ts";

const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

const streamEndpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

const FALLBACK = "gemini-flash-lite-latest";

/** Gemini's server-sent events -> a plain text stream of the answer's words. */
function textStream(src: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const dec = new TextDecoder(), enc = new TextEncoder();
  let buf = "", ended = "";
  const read = (l: string, out: TransformStreamDefaultController<Uint8Array>) => {
    if (!l.startsWith("data:")) return;
    try {
      const c = (JSON.parse(l.slice(5)) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] }).candidates?.[0];
      ended = c?.finishReason ?? ended;
      const t = c?.content?.parts?.map(p => p.text ?? "").join("") ?? "";
      if (t) out.enqueue(enc.encode(t));
    } catch { /* not a whole event */ }
  };
  return src.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, out) {
      buf += dec.decode(chunk, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() ?? "";
      for (const l of lines) read(l, out);
    },
    flush(out) {
      read(buf + dec.decode(), out); // the last event may come without a newline
      if (ended !== "STOP") out.enqueue(enc.encode("\n\n**الرد اتقطع قبل ما يكمل. اسأل تاني.**"));
    },
  }));
}

/** The reply is a JSON body, or (when the student asked for streaming and Gemini answered) a stream of text. */
export async function professor(raw: string, key: string, model = "gemini-flash-latest"): Promise<{ status: number; body: object | ReadableStream<Uint8Array> }> {
  const reply = (status: number, body: object) => ({ status, body });
  let body: { system?: unknown; prompt?: unknown; images?: unknown; audio?: unknown; deep?: unknown };
  try { body = JSON.parse(raw); } catch { return reply(400, { error: "Invalid JSON" }); }
  if (typeof body.system !== "string" || body.system.length > 20_000 || typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 60_000)
    return reply(400, { error: "system and prompt must be strings (prompt up to 60k characters)" });
  const system = Object.hasOwn(guidelines, body.system) ? guidelines[body.system] : body.system;
  const images = body.images ?? [];
  if (!Array.isArray(images) || images.length > 4 || images.some((i) => typeof i !== "string" || !/^[A-Za-z0-9+/=]{1,2000000}$/.test(i)))
    return reply(400, { error: "images must be up to 4 base64 JPEGs (about 1.5 MB each)" });
  const audio = body.audio as { type?: unknown; data?: unknown } | null | undefined;
  if (audio != null && (typeof audio.type !== "string" || !/^audio\/(webm|mp4|ogg|aac|mpeg|wav)$/.test(audio.type) || typeof audio.data !== "string" || !/^[A-Za-z0-9+/=]{1,3800000}$/.test(audio.data)))
    return reply(400, { error: "audio must be one base64 recording (up to about 2.8 MB)" });
  // Flash "thinks" before it answers, which is most of the wait: switch that off, and cap the length.
  // deep: the student asked for a harder think; Gemini decides its own thinking budget (slower, smarter).
  const deep = body.deep === true;
  // Fast answers come from the light model (about 4 s when the main one needs 15 s or hangs); Deep uses the main model and thinks. Each is the other's spare when busy.
  const primary = deep ? model : FALLBACK, spare = deep ? FALLBACK : model;
  // The light model refuses thinkingConfig with a 400, so it is never sent there.
  const thinks = (m: string) => m !== FALLBACK;
  const config = (thinking: boolean) => ({ maxOutputTokens: deep ? 9000 : 5000, temperature: audio ? 0 : 0.4, ...(thinking ? { thinkingConfig: { thinkingBudget: deep ? -1 : 0 } } : {}) });
  const request = (thinking: boolean) => JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [...images.map((data: string) => ({ inlineData: { mimeType: "image/jpeg", data } })), ...(audio ? [{ inlineData: { mimeType: audio.type, data: audio.data } }] : []), { text: body.prompt }] }],
    generationConfig: config(thinking),
  });
  if ((body as { stream?: unknown }).stream === true) {
    // Streaming: send the answer as it is written. Anything that goes wrong (busy, quota) falls through to the normal path below, which retries.
    // A busy Gemini can accept the stream and then say nothing: wait only a few seconds for the first piece, then use the normal path (which has the lighter model).
    try {
      const up = await fetch(streamEndpoint(primary), { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: request(thinks(primary)), signal: AbortSignal.timeout(90_000) });
      if (up.ok && up.body) {
        const rd = up.body.getReader();
        const first = await Promise.race([rd.read(), new Promise<null>((ok) => setTimeout(() => ok(null), deep ? 40_000 : 7_000))]);
        if (first && !first.done) {
          let sent = false;
          const whole = new ReadableStream<Uint8Array>({
            async pull(c) { if (!sent) { sent = true; c.enqueue(first.value); return; } const n = await rd.read(); if (n.done) c.close(); else c.enqueue(n.value); },
            cancel() { rd.cancel(); },
          });
          return { status: 200, body: textStream(whole) };
        }
        rd.cancel().catch(() => undefined);
      }
    } catch { /* use the normal path */ }
  }
  const send = (m: string, thinking: boolean) =>
    fetch(endpoint(m), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: request(thinking),
      signal: AbortSignal.timeout(45_000), // never leave the student waiting forever
    });
  const call = async (m: string) => {
    const r = await send(m, thinks(m));
    return r.status === 400 && thinks(m) ? send(m, false) : r; // a model that cannot switch thinking off
  };
  try {
    // Gemini's free tier often answers 503 (busy) or 429 (this model's quota): wait and retry,
    // then try the lighter Flash model, which has its own quota.
    let r = await call(primary);
    // Busy (503) or out of quota (429): go straight to the lighter model, which answers in about a second when the main one is overloaded.
    // In Fast the spare is the slow main model, so a busy light model gets one more try first.
    if (r.status === 503 && !deep) { await new Promise((ok) => setTimeout(ok, 700)); r = await call(primary); }
    if (r.status === 503 || r.status === 429) {
      r = await call(spare);
      if (r.status === 503) { await new Promise((ok) => setTimeout(ok, 1000)); r = await call(spare); }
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
