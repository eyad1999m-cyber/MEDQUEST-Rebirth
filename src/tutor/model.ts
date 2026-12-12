import type { ReaderContext } from "./annotations";
export const modes = {
  "Professor Mode": "Detailed, mechanism-based medical explanations.",
  "Simplified Mode": "Build difficult concepts in simple steps.",
  "Exam Mode": "Focus on distinctions tested in written exams.",
  "Clinical Mode": "Reason through simulated clinical cases.",
  "Socratic Mode": "Explore concepts through guided questions.",
  "Oral Exam": "Practice answering an examiner aloud.",
};
export type Mode = keyof typeof modes;
export const defaults = {
  University: "",
  "Academic year": "Year 3",
  Subject: "Cardiology",
  "Explanation language": "Egyptian Arabic",
  Difficulty: "Medical student",
  Detail: "Mechanism-based",
  "Interactive questions": true,
  "Clinical correlation": true,
};
export type Preferences = typeof defaults;
export type Source = {
  id: string;
  kind: string;
  name: string;
  page?: string;
  text?: string;
};
export const lecture: Source = {
  id: "lecture",
  kind: "Saved lecture",
  name: "Cardiac Cycle",
  page: "4",
  text: "In the normal left ventricle, pressure rises after mitral closure. Until the aortic valve opens, both valves are closed and volume stays constant. Ejection starts when ventricular pressure exceeds aortic pressure and the aortic valve opens. Volume then falls.",
};
export const notes: Source = {
  id: "notes",
  kind: "Lecture notes",
  name: "Heart Sounds",
  page: "2",
  text: "S1 is associated with closure of the mitral and tricuspid valves near the start of ventricular systole.",
};
export type Reply = {
  text: string;
  refs: Source[];
  quiz?: boolean;
  answer?: number;
  /** Written by a live model, not the scripted demo. */
  live?: boolean;
};
export type Turn = {
  id: string;
  prompt: string;
  reply?: Reply;
  status?: string;
  /** Set when the turn came from the book reader (highlight, page or topic). */
  context?: ReaderContext;
};
export type Chat = {
  id: string;
  title: string;
  archived: boolean;
  mode: Mode;
  draft: string;
  selected: Source[];
  turns: Turn[];
};
export function fresh(): Chat {
  return {
    id: sessionId(),
    title: "New conversation",
    archived: false,
    mode: "Professor Mode",
    draft: "",
    selected: [lecture, notes],
    turns: [],
  };
}
export const question =
  "Why does ventricular pressure rise without a change in volume?";
export function example(sources: Source[]): Reply {
  const hasNotes = sources.some((s) => s.id === notes.id);
  return {
    refs: hasNotes ? [lecture, notes] : [lecture],
    quiz: true,
    text:
      `### Isovolumetric contraction
في بداية الانقباض، عضلة البطين الشمال بتشدّ والضغط جواه بيعلى. الـ **mitral valve** قفل والـ **aortic valve** لسه ما فتحش، فمفيش دم داخل أو خارج. عشان كده الحجم ثابت. [1]

| Left ventricular phase | Mitral valve | Aortic valve | Volume |
| --- | --- | --- | --- |
| Isovolumetric contraction | Closed | Closed | Constant |
| Ejection | Closed | Open | Falls |

` +
      (hasNotes
        ? "**Clinical correlation [2]**"
        : "**External knowledge · outside selected lecture**") +
      "\n\nأول صوت للقلب **S1** مرتبط بقفل الـ **mitral** والـ **tricuspid** في بداية الانقباض.",
  };
}
export function seed(): Chat {
  const c = fresh();
  return {
    ...c,
    title: "Cardiac Cycle",
    turns: [{ id: "sample", prompt: question, reply: example(c.selected) }],
  };
}
export const actions = [
  "Explain further",
  "Simplify",
  "Explain the mechanism",
  "Give a clinical example",
  "Compare conditions",
  "Quiz me",
  "Generate MCQs",
  "Generate flashcards",
  "Generate infographic",
  "Create mind map",
  "Save to study notes",
  "Add to revision list",
];
let serial = 0;
export function sessionId() {
  return "tutor-" + ++serial;
}
