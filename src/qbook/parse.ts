// Reads multiple-choice questions out of a question book's text (one chapter at a time).
// Books students upload are written in many ways, so this accepts the common ones:
//   "12. stem" / "12) stem" / "Q12. stem" / "Question 12: stem"
//   options "a) …" "(b) …" "C. …", one per line or several on one line
//   the answer right after the question ("Answer: b", "Ans. (c)", "Key: D", "Correct answer: a")
//   or an answer key anywhere in the chapter ("1. b  2. d  3-a" or "1) B").
// Text after an inline answer, up to the next question, becomes the explanation.

export type BookQuestion = { no: number; stem: string; choices: string[]; answer: number | null; explanation: string };

const START = /^\s*(?:q(?:uestion)?\s*)?(\d{1,4})\s*[.):\-]\s*(.*)$/i;
const OPTION = /^\s*\(?([a-e])\s*[.)\-]\s*(.+)$/i;
const INLINE_OPTION = /\s\(?([b-e])\s*[.)\-]\s+/gi;
const ANSWER = /^\s*(?:ans(?:wer)?|key|correct(?:\s+answer)?)\s*[.:\-]?\s*\(?([a-e])\b\)?[.:\-]?\s*(.*)$/i;
const KEY_PAIR = /(\d{1,4})\s*[.):\-]?\s*\(?([a-e])\)?(?=[\s,;]|$)/gi;
/** "Answers", "Answer key", "Model answers of chapter 2": the title of an answer key, never a chapter. */
const KEY_TITLE = /^(?:(?:correct|model)\s+)?(?:answers?(?:\s+(?:keys?|sheet|of|to|for)\b.*)?|key)\s*:?$/i;
const HEADING = /^(?:[A-Za-z][A-Za-z &/,'()-]{2,}|(?:chapter|unit|lecture|section|part|module|test|exam)\b[\w &/,'().:-]*)$/i;
const letter = (l: string) => l.toLowerCase().charCodeAt(0) - 97;

/** True when the whole line is answer-key pairs such as "1. b  2. d  3-a". */
function keyPairs(line: string): [number, number][] | null {
  const pairs = [...line.matchAll(KEY_PAIR)];
  if (!pairs.length || line.replace(KEY_PAIR, "").replace(/[\s,;|]/g, "") !== "") return null;
  return pairs.map((m) => [Number(m[1]), letter(m[2])]);
}

/** Page numbers in Arabic-Indic digits get glued to the last line of a page ("E- Pelvic MRI٠٠١"). */
export const cleanLine = (raw: string) => raw.replace(/[\u0660-\u0669\u06F0-\u06F9]+\s*$/, "").trim();

/** Splits a book into chapters: a chapter starts at a heading, a short line of words (never an option)
 *  right above question 1, page-number lines aside. Text before the first heading (title pages) is dropped; no heading at all gives one chapter. */
export function splitChapters(text: string): { heading: string; text: string }[] {
  const lines = text.split(/\r?\n/).map(cleanLine).filter((l) => l && !/^\d+$/.test(l));
  const out: { heading: string; text: string }[] = [];
  let body: string[] = [];
  lines.forEach((l, i) => {
    const next = lines[i + 1]?.match(START);
    if (next && +next[1] === 1 && l.length <= 60 && HEADING.test(l) && !KEY_TITLE.test(l) && !OPTION.test(l)) {
      if (out.length) out[out.length - 1].text = body.join("\n");
      out.push({ heading: l, text: "" });
      body = [];
    } else body.push(l);
  });
  if (!out.length) return [{ heading: "", text: body.join("\n") }];
  out[out.length - 1].text = body.join("\n");
  return out;
}

export function parseQuestions(text: string): BookQuestion[] {
  const out: BookQuestion[] = [], key = new Map<number, number>();
  let q: BookQuestion | null = null, part: "stem" | "options" | "after" = "stem";
  const addOptions = (first: string) => {
    // "a) x  b) y  c) z" on one line: split before each later letter.
    const pieces = first.split(INLINE_OPTION).filter((_, i) => i % 2 === 0);
    q!.choices.push(...pieces.map((p) => p.trim()));
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = cleanLine(raw);
    if (!line) continue;
    if (KEY_TITLE.test(line)) { if (q) part = "after"; continue; }
    const pairs = keyPairs(line);
    if (pairs && (!q || part !== "stem")) {
      pairs.forEach(([n, a]) => key.set(n, a));
      continue;
    }
    const opt = line.match(OPTION);
    if (q && opt && part !== "after" && letter(opt[1]) === q.choices.length) {
      part = "options";
      addOptions(opt[2]);
      continue;
    }
    // Some books mark the answer with a lone letter after the options ("E").
    const lone = line.match(/^\(?([a-e])\)?\.?$/i);
    if (q && lone && part === "options" && letter(lone[1]) < q.choices.length) {
      q.answer = letter(lone[1]);
      part = "after";
      continue;
    }
    const ans = line.match(ANSWER);
    if (q && ans && part === "options") {
      q.answer = letter(ans[1]);
      q.explanation = ans[2].trim();
      part = "after";
      continue;
    }
    const start = line.match(START);
    // Inside a stem, only the next number (or a restart at 1) starts a question: "12 patients…" stays text.
    if (start && start[2] && (!q || part !== "stem" || +start[1] === q.no + 1 || +start[1] === 1)) {
      q = { no: Number(start[1]), stem: start[2].trim(), choices: [], answer: null, explanation: "" };
      out.push(q);
      part = "stem";
      continue;
    }
    if (!q) continue;
    if (part === "stem") q.stem += " " + line;
    else if (part === "options") q.choices[q.choices.length - 1] += " " + line;
    else q.explanation = (q.explanation + " " + line).trim();
  }
  // A question needs at least two options; key answers fill the ones with no inline answer.
  return out
    .filter((x) => x.choices.length >= 2)
    .map((x) => ({ ...x, answer: x.answer ?? (key.has(x.no) && key.get(x.no)! < x.choices.length ? key.get(x.no)! : null) }));
}
