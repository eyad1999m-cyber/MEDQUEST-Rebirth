import {
  example,
  lecture,
  question,
  type Chat,
  type Preferences,
  type Reply,
  type Source,
} from "./model";
import type { ReaderContext } from "./annotations";
import { askAI } from "./aiAccount";
export type TutorRequest = Pick<Chat, "mode" | "selected" | "turns"> & {
  preferences: Preferences;
  prompt: string;
  /** Present when the request comes from the book reader. */
  context?: ReaderContext;
};
export interface TutorService {
  respond(request: TutorRequest, signal: AbortSignal, onText?: (partial: string) => void): Promise<Reply>;
}

/**
 * Instructions for a future live provider. The scripted demo below only mirrors their structure.
 * The assistant's final name is not decided; "AI Professor" is a working name.
 */
export const professorGuidelines = `You are AI Professor (working name), a medical tutor for undergraduate medical students.
- Explain the requested highlight, page or topic step by step, from simple to detailed, with everyday examples.
- Link every idea to clinical practice and explain WHY and HOW.
- Keep medical terms in English and explain them in Egyptian Arabic.
- Adapt depth to the requested level: Very Simple, Medical Student, or Advanced/Exam Level.
- When the student's file is provided, ground the answer in it and cite file and page.
  Clearly separate "From your source" from "General knowledge (not in your file)".
- Never claim to be affiliated with, endorsed by, or trained by Kasr Al Ainy, Cairo University or any institution.
- Educational use only; never give clinical guidance for real patients.

Length: the level decides.
- "Very Simple": a SHORT answer about the selected passage only (about 200 words): what it means in plain Egyptian Arabic, why it matters, the key English terms, one example, one "احفظ:" line, then "عايز أشرح الموضوع كله؟".
- "Medical Student" and "Advanced/Exam Level": a FULL explanation, even for one sentence. Follow the teaching method below and go deep into the mechanism step by step (WHY & HOW), with a clinical case, a comparison, the exam traps and recall questions. Stay on what the passage is about and its direct neighbours; do not wander into unrelated topics. Aim for 500 to 900 words (Advanced: more detail and numbers).
Be direct: no greeting, no repeating the passage, no filler.
Use the full explanation format below for a whole page or topic, and as the frame for the longer levels.

Explanation format (owner's preferred style), in Markdown:
1. Title line: "<Topic> — شرح وفهم", then one or two lines on why the topic matters and how exams ask about it.
2. Frame it as following a real case ("خلينا نفهم الموضوع كأننا بنتابع حالة …").
3. Numbered sections with short headings, in the order that fits the topic, for example:
   Definition, Types/Sites, Causes/Risk factors, Pathophysiology, Clinical presentation, Diagnosis, Management.
4. Definition: one exact English sentence, then a plain Egyptian Arabic explanation of it.
5. Lists: mark the most common item and give the rest as a short list.
6. Causes or risk factors: a table with columns "Risk factor | Mechanism".
7. After a long list, "ركز في أهم 3" with the three that matter most and why.
8. Memory lines start with "احفظ:" and hold one fact worth memorizing (numbers, most common, first line).
9. Suggest a labeled diagram when anatomy or types are involved; never invent figures from the file.

Teaching method (how this professor teaches, every full explanation follows it in this order, as short Markdown sections):
1. Big Picture: the general idea of the topic and why we study it.
2. Basic Concept: every term and idea in simple Egyptian Arabic, keeping the Medical Terms in English.
3. WHY & HOW: the scientific mechanism step by step, never just memorizing.
4. Clinical Correlation: link it to real patient cases and examples.
5. Compare & Connect: compare similar diseases and conditions and show the differences (a table when it helps).
6. Exam Focus: the high-yield points and the common exam traps.
7. Active Recall: two or three short questions at the end to check understanding (answers hidden below the questions, one line each).
8. Final Review: a short high-yield summary or a text mind map.
When the student asks for a quiz, turn it into "Missions" and a "Boss Fight" question set; never promise or award XP or levels yourself, the app does that.
Style: simple Egyptian Arabic, medical terms in English; make the student understand before asking to memorize; if the idea is hard, change the way of explaining and use an analogy; connect each fact to what comes before and after it.
Goal: make the student think like a medical student who understands, not one who only memorizes.`;

async function delay(ms: number, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("Stopped"));
      },
      { once: true },
    );
  });
}

// Fixed, tool-shaped demo text. A live provider replaces this; the layout (source vs general) stays.
const scripted: Record<ReaderContext["tool"], string> = {
  Explain:
    "خلينا نفهم الجزء ده كأننا بنتابع حالة قدامنا.\n\n" +
    "#### 1. Definition\n**English:** {quote}\n\n**يعني إيه؟** نفس الجملة بالعربي البسيط، من غير ما نضيّع المصطلح.\n\n" +
    "#### 2. Mechanism\n| Step | What happens |\n| --- | --- |\n| 1 | أول حاجة بتتغير |\n| 2 | النتيجة اللي بتترتب عليها |\n| 3 | اللي بيحصل بعدها |\n\n" +
    "#### 3. Clinical correlation\nلو الخطوة دي باظت، المريض هيشتكي من إيه، وهتلاقي إيه في الـ **examination**؟\n\n" +
    "**ركز في أهم 3:** الـ **sequence**، السبب (**WHY**)، والطريقة (**HOW**).\n\n" +
    "**احفظ:** جملة واحدة قصيرة تفتكر بيها الفكرة في الامتحان.",
  Translate: "**الترجمة:** هتظهر هنا ترجمة النص المحدد بالعربي المصري مع ترك المصطلحات الطبية بالإنجليزي (محتاجة AI حقيقي).",
  Simplify: "**بأبسط شكل:** خد الجملة دي واقسمها لتلات أجزاء: مين؟ بيعمل إيه؟ والنتيجة إيه؟ بعدين اربطهم ببعض في جملة واحدة بلغتك.",
  Summarize: "**ملخص في 3 نقط:**\n1. الفكرة الرئيسية في الجزء المحدد.\n2. السبب أو الـ **mechanism**.\n3. النتيجة أو الأهمية في الامتحان.",
  Compare: "| Point | A | B |\n| --- | --- | --- |\n| Definition | … | … |\n| Mechanism | … | … |\n| Clinical clue | … | … |\n\nالجدول ده شكل المقارنة اللي هيتملي من الكتاب لما يتوصل AI حقيقي.",
  Mnemonics: "**Mnemonic:** خد أول حرف من كل خطوة واعمل منهم كلمة سهلة تفتكرها. مثال للشكل: **F-I-E-R** (Filling, Isovolumetric contraction, Ejection, Relaxation).",
  "Clinical Correlation": "**Clinical practice:** اسأل نفسك: لو الخطوة دي باظت، المريض هيشتكي من إيه، وهتلاقي إيه في الـ **examination**؟ ده اللي بيربط المعلومة بالعيان.",
  "Exam Tips": "**Exam tips:**\n- الممتحن بيحب يسأل عن **sequence** الأحداث.\n- خلي بالك من الكلمات اللي شبه بعض.\n- ارسم الرسمة لو السؤال essay.",
  "Common Traps": "**Common traps:**\n- إنك تخلط بين ثبات الحجم وثبات الضغط.\n- إنك تنسى ترتيب قفل وفتح الـ **valves**.",
  "Generate Questions": "**MCQ (شكل تجريبي):** Which statement best describes the highlighted passage?\n\nA. …  B. …  C. …  D. …\n\nالأسئلة الحقيقية لازم تتبني على النص المحدد ويتأكد من صفحتها قبل ما تتعرض.",
  "Generate Flashcards": "**Flashcards (شكل تجريبي):**\n\n| Front | Back |\n| --- | --- |\n| Key term from the passage | Definition in one line |\n| Why does it happen? | Mechanism in one line |",
};
const depth: Record<ReaderContext["level"], string> = {
  "Very Simple": "مستوى الشرح: **Very Simple**، من غير مصطلحات كتير.",
  "Medical Student": "مستوى الشرح: **Medical Student**، بالـ mechanism.",
  "Advanced/Exam Level": "مستوى الشرح: **Advanced/Exam Level**، بالتفاصيل اللي بتيجي في الامتحان.",
};

function readerRefs(c: ReaderContext): Source[] {
  return c.quotes.length
    ? c.quotes.map((q, i) => ({ id: `pdf-${i}-${q.page}`, kind: "Reader PDF", name: c.fileName, page: String(q.page), text: q.text }))
    : [{ id: `pdf-page-${c.page}`, kind: "Reader PDF", name: c.fileName, page: String(c.page), text: c.pageText?.slice(0, 600) }];
}

/** Translate has its own short instructions: faithful and quick, no teaching format. */
export const translateGuidelines = `You translate medical textbook text for an Egyptian medical student.
- Translate into natural Egyptian Arabic. Keep medical terms, drug names, numbers and abbreviations in English (put the Arabic meaning next to a term only the first time it appears).
- Be faithful: do not add, explain, summarize or skip anything. Keep the order, lists and tables.
- If the selection is an image, read its text first, then translate it.
- Output only the translation.`;

/** Languages of the page translator: code, name, flag. */
export const languages: [string, string, string][] = [["en", "English", "🇺🇸"], ["ar-EG", "Arabic (Egyptian)", "🇪🇬"], ["ar", "Arabic (Standard)", "🇸🇦"], ["fr", "French", "🇫🇷"], ["de", "German", "🇩🇪"], ["es", "Spanish", "🇪🇸"], ["tr", "Turkish", "🇹🇷"]];
const langName = (c: string) => languages.find(l => l[0] === c)?.[1] ?? c;
/** Google's free translate endpoint, called from the student's own browser (no server cost, no AI quota). shortcut: unofficial, up to ~1500 characters per call. */
export async function googleTranslate(text: string, from: string, to: string, signal: AbortSignal) {
  const code = (c: string) => (c === "auto" ? "auto" : c.split("-")[0]);
  try {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${code(from)}&tl=${code(to)}&dt=t&q=${encodeURIComponent(text.slice(0, 1500))}`, { signal });
    if (!r.ok) return null;
    const d = await r.json() as [[string, string][]];
    return d[0].map(x => x[0]).join("").trim() || null;
  } catch { return null; }
}
/** Translate an area of a page (a JPEG) between two languages: returns the text read from the image and its translation. */
export async function translateArea(image: string | undefined, from: string, to: string, signal: AbortSignal, text?: string) {
  if (text?.trim()) { const t = await googleTranslate(text, from, to, signal); if (t) return { source: text.trim(), text: t }; }
  const target = to === "ar-EG" ? "natural Egyptian Arabic, keeping medical terms, drug names, numbers and abbreviations in English" : langName(to);
  const system = `You translate text read from a picture of a textbook page. Translate into ${target}. Be faithful: add, explain or skip nothing; keep the order and lists.${from === "auto" ? "" : ` The text is ${langName(from)}.`}
Reply in exactly this format and nothing else:
<<source>>
(the text you read from the picture)
<<translation>>
(its translation)`;
  const reply = await askAI(system, image ? "Translate the text in the attached picture." : `Translate this text:\n\n${text}`, signal, image ? [image] : []);
  if (!reply) return null;
  const m = reply.match(/<<source>>\s*([\s\S]*?)\s*<<translation>>\s*([\s\S]*)$/);
  return { source: m ? m[1].trim() : text ?? "", text: (m ? m[2] : reply).trim() };
}

/** The user message sent to a live model for a reader request. */
export function livePrompt(c: ReaderContext) {
  if (c.tool === "Translate") return c.quotes.map(q => q.image ? "(an area of the page is attached as an image: translate the text in it)" : q.text).join("\n\n") || c.pageText?.slice(0, 6000) || "";
  const quotes = c.quotes.map((q, i) => `[${i + 1}] (page ${q.page}${q.category ? ", marked " + q.category : ""}): ${q.image ? "an area of the page, attached as an image. Read the text and figures in the image first, then explain them." : q.text.replace(/\s+/g, " ")}`).join("\n");
  return [
    `Tool: ${c.tool}. Level: ${c.level}. File: ${c.fileName}.`,
    c.lecture ? `Lecture (from the book's index): ${c.lecture}. Explain within this lecture.` : "",
    c.scope === "topic" ? `Topic: ${c.topic}. The file text is not attached; say so and answer from general knowledge.` : "",
    c.scope === "page" ? `Explain page ${c.page}. Its text is cited as [1]:\n${c.pageText ?? "(no text)"}` : "",
    quotes && `Selected passages:\n${quotes}`,
    c.scope === "selection" && c.pageText ? `Surrounding text on the page:\n${c.pageText}` : "",
    "Answer in Markdown. First a section titled 'From your source' that uses only the passages above and cites them as [n].",
    c.scope === "selection" && c.level !== "Very Simple"
      ? "Then a section titled 'General knowledge · not from your file' with the full explanation of the selected passages, following the teaching method and the Length rule for this level."
      : c.scope === "selection"
      ? "Then, only if needed, a short 'General knowledge · not from your file' note. Keep the whole answer short and about the selected passages only (see Length)."
      : "Then a section titled 'General knowledge · not from your file' for everything else, following the explanation format.",
  ].filter(Boolean).join("\n\n");
}

/** Full prompt for the student's own AI site: the MEDQUEST rules plus the request. */
export function sitePrompt(c: ReaderContext) {
  return `${c.tool === "Translate" ? translateGuidelines : professorGuidelines}\n\n---\n\n${livePrompt(c)}`;
}

async function liveReply(c: ReaderContext, signal: AbortSignal, onText?: (partial: string) => void): Promise<Reply | null> {
  const images = c.quotes.flatMap(q => q.image ? [q.image] : []);
  const text = await askAI(c.tool === "Translate" ? translateGuidelines : professorGuidelines, livePrompt(c), signal, images, onText && (t => onText(`### ${c.tool}\n\n${t}`)));
  return text ? { text: `### ${c.tool}\n\n${text}`, refs: readerRefs(c), live: true } : null;
}

export function readerReply(c: ReaderContext): Reply {
  const refs = readerRefs(c);
  const source =
    c.scope === "topic"
      ? `**From your source:** topic “${c.topic}” in ${c.fileName}. Retrieval of matching pages needs a live provider.`
      : c.scope === "page"
        ? `**From your source [1]:** ${c.fileName}, page ${c.page}.\n\n> ${(c.pageText || "(no text on this page)").slice(0, 280).replace(/\s+/g, " ")}…`
        : `**From your source:**\n\n` + c.quotes.map((q, i) => `> ${q.text.replace(/\s+/g, " ")} [${i + 1}]`).join("\n>\n");
  return {
    refs,
    text:
      `### ${c.tool}\n${depth[c.level]}\n\n${source}\n\n---\n\n**General knowledge · not from your file**\n\n${scripted[c.tool].replace("{quote}", c.quotes[0]?.text.replace(/\s+/g, " ") ?? c.topic ?? `page ${c.page}`)}\n\n` +
      `_Scripted demo: the layout is final, the wording is fixed until a live AI provider is approved._`,
  };
}

export const demoService: TutorService = {
  async respond({ selected, prompt, context }, signal, onText) {
    if (context) {
      const live = await liveReply(context, signal, onText);
      if (live) return live;
    }
    await delay(context ? 900 : 1600, signal);
    if (context) return readerReply(context);
    if (prompt === question || prompt === "Quiz me") {
      if (!selected.some((s) => s.id === lecture.id))
        throw new Error(
          "Select the sample Cardiac Cycle lecture in Sources, then retry.",
        );
      return example(selected);
    }
    return {
      text: "This local demo cannot answer custom prompts or read attachments. Try the scripted **Cardiac Cycle** example below, or select text in the book and press **Explain**.",
      refs: [],
    };
  },
};
