import { useEffect, useRef, useState } from "react";
import { Check, Mic, Square } from "lucide-react";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import { askAI } from "../tutor/aiAccount";
import { check, RECITE_PROMPT, RECITE_SYSTEM, type Checked } from "./recite";

const MAX = 2_700_000; // bytes the Worker takes; about 11 minutes at the asked bit rate, less where the browser ignores it

/** Is there a voice in it? The AI makes up words for silence, so a silent recording is never sent. */
async function silent(bytes: ArrayBuffer) {
  const ctx = new AudioContext();
  try { return (await ctx.decodeAudioData(bytes)).getChannelData(0).reduce((max, x) => Math.max(max, Math.abs(x)), 0) < 0.02; }
  catch { return false; } // cannot be opened here: let the AI try
  finally { void ctx.close(); }
}
const base64 = (blob: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

/** Recite from memory: records, has the AI write down what it heard, and shows what was forgotten or said differently. */
export function Recite({ n, quiet, result, setResult }: { n: number; quiet: () => void; result?: Checked; setResult: (r?: Checked) => void }) {
  const [state, setState] = useState<"idle" | "asking" | "recording" | "checking">("idle"), [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null), life = useRef(new AbortController());
  useEffect(() => {
    const own = life.current = new AbortController();
    return () => { own.abort(); if (rec.current?.state === "recording") rec.current.stop(); };
  }, []);

  const judge = async (blob: Blob, signal: AbortSignal) => {
    const say = (text: string) => { if (!signal.aborted) { setError(text); setState("idle"); } };
    if (!blob.size || await silent(await blob.arrayBuffer())) return say("Nothing was heard. Come closer to the microphone and try again.");
    try {
      const heard = await askAI(RECITE_SYSTEM, RECITE_PROMPT, signal, [], undefined, { type: blob.type.split(";")[0], data: await base64(blob) });
      if (signal.aborted) return;
      if (heard === null) return say("The AI is not available here.");
      const found = check(n, heard);
      if (!found) return say("This did not sound like this surah. Try again.");
      setResult(found); setState("idle");
    } catch (e) { say((e as Error).message); }
  };
  const start = async () => {
    const { signal } = life.current;
    quiet(); setError(""); setResult(undefined);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError("This browser can't record sound.");
    setState("asking");
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }), off = () => mic.getTracks().forEach((t) => t.stop());
      if (signal.aborted) return off(); // the page was left while the browser was asking
      const r = new MediaRecorder(mic, { audioBitsPerSecond: 32_000 }), parts: Blob[] = [];
      let size = 0;
      r.ondataavailable = (e) => { parts.push(e.data); size += e.data.size; if (size > MAX && r.state === "recording") r.stop(); };
      r.onstop = () => { off(); rec.current = null; if (!signal.aborted) { setState("checking"); void judge(new Blob(parts, { type: r.mimeType }), signal); } };
      r.start(1000);
      rec.current = r; setState("recording");
    } catch (e) {
      if (signal.aborted) return;
      setState("idle");
      setError((e as Error).name === "NotAllowedError" ? "The microphone is blocked. Allow it for this site in the browser settings, then try again." : "No microphone was found.");
    }
  };

  const slips = result?.ayahs.flatMap((words, i) => {
    const of = (mark: string) => words.filter((w) => w.mark === mark), missed = of("missed");
    return [
      ...(missed.length ? [{ i, label: "You forgot:", text: missed.map((w) => w.text).join(" "), heard: "" }] : []),
      ...of("wrong").map((w) => ({ i, label: "You said another word:", text: w.text, heard: w.heard })),
      ...of("near").map((w) => ({ i, label: "Check this word, the AI heard it differently:", text: w.text, heard: w.heard })),
    ];
  }) ?? [];
  const reached = result?.ayahs.at(-1)!.at(-1)!.mark === "left" ? result.ayahs.filter((words) => words[0].mark !== "left").length : 0; // 0: he reached the end
  const busy = state === "asking" || state === "checking";
  return (
    <div className="qr-recite">
      <button type="button" className="action row" disabled={busy} onClick={() => (state === "recording" ? rec.current?.stop() : void start())}>
        {state === "recording" ? <Square /> : <Mic />} {tr(state === "recording" ? "Done: check me" : state === "checking" ? "Checking your recitation…" : result ? "Recite again" : "Recite, and the AI corrects me")}
      </button>
      <div role="status">
        {state === "recording" && <p>{tr("Recording. Recite the surah from memory.")}</p>}
        {result && <>
          {!slips.length && !reached && <p><Check aria-hidden="true" /> {tr("All of it is right")}</p>}
          <ul>{slips.map((s, k) => <li key={k}><b>{trf("Ayah {n}", { n: s.i + 1 })}</b> · {tr(s.label)} <bdi lang="ar">{s.text}</bdi>{s.heard && <> ({tr("heard:")} <bdi lang="ar">{s.heard}</bdi>)</>}</li>)}</ul>
          {reached > 0 && <p>{trf("You stopped at ayah {n}. Press a covered ayah to see it.", { n: reached })}</p>}
          {result.extra.length > 0 && <p>{tr("Extra or repeated words:")} <bdi lang="ar">{result.extra.join(" ")}</bdi></p>}
        </>}
      </div>
      {error && <p role="alert">{tr(error)}</p>}
      <small>{tr(result ? "The AI can miss a mistake or hear a right word wrong, and it does not judge tajweed or vowels. A sheikh is the final word." : "Your voice goes to Google's AI to be written down. MEDQUEST does not keep it.")}</small>
    </div>
  );
}
