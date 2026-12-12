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
export type TutorRequest = Pick<Chat, "mode" | "selected" | "turns"> & {
  preferences: Preferences;
  prompt: string;
  /** Present when the request comes from the book reader. */
  context?: ReaderContext;
};
export interface TutorService {
  respond(request: TutorRequest, signal: AbortSignal): Promise<Reply>;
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
- Educational use only; never give clinical guidance for real patients.`;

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
  Explain: "**الفكرة ببساطة:** النص ده بيوصف خطوة في الـ **mechanism**. ابدأ بالسؤال: إيه اللي بيتغير هنا، وليه؟\n\n**WHY:** كل تغيير في الضغط أو الحجم ليه سبب فسيولوجي.\n\n**HOW:** تتبّع الترتيب خطوة بخطوة، وارسمه لو تقدر.\n\n**مثال من الحياة:** زي ما تقفل باب الأوضة وتزق الهوا جواها، الضغط بيعلى من غير ما حاجة تخرج.",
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

export function readerReply(c: ReaderContext): Reply {
  const refs: Source[] = c.quotes.length
    ? c.quotes.map((q, i) => ({ id: `pdf-${i}-${q.page}`, kind: "Reader PDF", name: c.fileName, page: String(q.page), text: q.text }))
    : [{ id: `pdf-page-${c.page}`, kind: "Reader PDF", name: c.fileName, page: String(c.page), text: c.pageText?.slice(0, 600) }];
  const source =
    c.scope === "topic"
      ? `**From your source:** topic “${c.topic}” in ${c.fileName}. Retrieval of matching pages needs a live provider.`
      : c.scope === "page"
        ? `**From your source [1]:** ${c.fileName}, page ${c.page}.\n\n> ${(c.pageText || "(no text on this page)").slice(0, 280).replace(/\s+/g, " ")}…`
        : `**From your source:**\n\n` + c.quotes.map((q, i) => `> ${q.text.replace(/\s+/g, " ")} [${i + 1}]`).join("\n>\n");
  return {
    refs,
    text:
      `### ${c.tool}\n${depth[c.level]}\n\n${source}\n\n---\n\n**General knowledge · not from your file**\n\n${scripted[c.tool]}\n\n` +
      `_Scripted demo: the layout is final, the wording is fixed until a live AI provider is approved._`,
  };
}

export const demoService: TutorService = {
  async respond({ selected, prompt, context }, signal) {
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
