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
export type Reply = {
  text: string;
  refs: Source[];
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
    selected: [],
    turns: [],
  };
}
let serial = 0;
export function sessionId() {
  return "tutor-" + ++serial;
}
