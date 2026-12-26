// How deep Professor AI should go: measured here from the student's input, so it costs no extra AI request.
import type { ReaderContext } from "./annotations";

export type Size = "word" | "term" | "sentence" | "paragraph" | "lecture" | "question" | "confused" | "image";

const CONFUSED = /(مش|ما|لسه مش|مو)\s*(فاهم|فهمت|واضح)|مفهمتش|مفهمتهاش|ما?فهمتش|(don'?t|do not|didn'?t|did not|can'?t|cannot|still not)\s+(really\s+)?(understand|get it)|(it'?s|this is) (still )?not clear|\bi'?( a)?m (still |so )?(confused|lost)\b/i;
const WHOLE = /بالتفصيل|(المحاضرة|محاضرة|الموضوع|الدرس|الشابتر)\s+(كله|كلها|كامل|كاملة)|شرح كامل|\b(full|whole|entire|complete)\s+(lecture|topic|chapter|explanation|lesson)\b|\bin (full )?detail\b/i;
// "What is …?", "يعني ايه …؟": the words around the term do not count.
const ASKING = /^(?:(?:please|pls|ممكن|لو سمحت)\s+)?(?:explain|define|what(?:'s| is| are| does)|meaning of|اشرح(?:لي|لى)?|عرف(?:لي)?|(?:يعني|معنى|معني)(?:\s+(?:ايه|إيه|اية))?|(?:ايه|إيه|ما)\s+(?:هو|هي|هى|معنى|معني)|ايه|إيه)\s+(?:the\s+|an?\s+|(?:يعني|معنى|معني|هو|هي|هى|كلمة|مصطلح)\s+)*/i;
const COMMAND = /^(quiz|test|ask|continue|go on|more|thanks|thank|hi|hello|yes|no|ok|why|how|كمل|كمّل|شكرا|تمام|اسألني|امتحني|اختبرني|ليه|لية|ازاي|إزاي|طب|طيب|و?ليه|اه|لا|ملخص|لخص|قارن)(?=\s|[?؟!.,]|$)/i;

const words = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’%°./+-]*/gu)?.length ?? 0;
const sentences = (s: string) => s.match(/[\p{L}\p{N})\]"”][.!?؟](?=\s|$)/gu)?.length ?? 0;

/** The size of a piece of source text (a selection, a page, pasted notes). */
export function sizeOfText(text: string): Size {
  const s = text.replace(/\s+/g, " ").trim(), n = words(s);
  if (n <= 1) return "word";
  if (n <= 5 && !/[.!?؟:;]\s/.test(s)) return "term";
  if (n <= 14 || (n <= 45 && sentences(s) <= 1)) return "sentence";
  return n <= 220 ? "paragraph" : "lecture";
}

/** What a typed message is: pasted text is measured, a short message can also be a question, a request for the whole topic, or "I don't understand". */
export function sizeOfMessage(text: string): Size {
  const s = text.trim(), n = words(s);
  if (n <= 25 && CONFUSED.test(s)) return "confused";
  if (n <= 40 && WHOLE.test(s)) return "lecture";
  if (n > 45) return sizeOfText(s);
  if (COMMAND.test(s)) return "question";
  const core = s.replace(ASKING, "").replace(/[?؟.!\s]+$/, "").replace(/\s+(يعني\s+)?(ايه|إيه)$/, "");
  const size = sizeOfText(core);
  if (size === "word" || size === "term") return size;
  return core !== s || /[?؟]/.test(s) ? "question" : size === "sentence" ? "question" : size;
}

export function sizeOfRequest(c: ReaderContext): Size {
  if (c.scope === "page") return "lecture";
  if (c.scope === "topic") return sizeOfMessage(c.topic ?? "");
  const text = c.quotes.map(q => q.text).join(" ");
  return c.quotes.some(q => q.image) ? "image" : sizeOfText(text);
}

/** The one depth rule sent with a request: only the matching rule, to keep the prompt small. */
export const depthRules: Record<Size, string> = {
  word: "The input is a SINGLE WORD. Give a one-line definition and its simple meaning in Egyptian Arabic, plus one short example only if it helps. Do not add causes or mechanisms. 2 to 4 lines, no headings, no table, no summary, no questions.",
  term: "The input is a SHORT TERM. Say what it means, why it matters, the main mechanism behind it in one sentence, and one brief clinical context. About 60 to 130 words, no headings. If it is really a command or a small question, just answer it in the same length.",
  sentence: "The input is ONE SENTENCE (or a short line). Explain what it actually means in simple Egyptian Arabic, why it is so (the mechanism in a sentence or two), and what it means for a patient in one sentence if it has a clinical side. About 80 to 180 words, no headings, no lecture sections.",
  paragraph: "The input is a PARAGRAPH. Explain it as one connected, structured explanation: the main idea first, then each point in order with the reason or mechanism behind it, clarifying the difficult concepts, and the clinical link where there is one. Do not expand into topics it does not mention. About 200 to 450 words; a few short headings or one table only if they make it clearer.",
  lecture: "The input is a FULL PAGE, LECTURE OR WHOLE TOPIC. Deliver a complete teaching session in connected explanation, not a bullet-point copy of the source: keep the source's structure and order, use logical headings, explain every important concept and skip no important detail (numbers, criteria, doses, exceptions), explain why and how things happen (for each disease, the pathophysiology from the cause to the signs), show how the concepts connect, use a table where things are compared or listed, add clinical correlation where useful, mark exam-relevant points, separate essential from supplementary, and finish with a short high-yield summary. As long as the material needs, without filler. If the source text is short, keep the session short too.",
  question: "The input is a QUESTION or a follow-up message. Answer exactly what was asked, directly, starting with the answer, then the reason behind it (why or how) in a sentence or two unless the message needs none. Do not restart or re-explain the whole topic. Usually 50 to 200 words; longer only if the question itself is broad.",
  confused: "The student DID NOT UNDERSTAND the last explanation. Do not repeat it or rephrase it line by line. Pick the core idea, explain it in a different and simpler way (an everyday analogy or a small step-by-step story), using fewer terms, then connect it back to the medical term. Shorter than the last explanation. End with one short question that checks the point they were stuck on.",
  image: "The input is an AREA OF A PAGE as an image. First judge how much is in it, then match the depth: a word or label gets 2 to 4 lines, a sentence a short explanation, a paragraph or figure a structured explanation, and only a full page a complete teaching session.",
};
