import type { Sample } from "./focus/samples";

// Every answered question (Desk Rush gates for now), counted from the day this shipped.
const answerKey = "medquest.answers.v1";
type Answers = { total: number; correct: number };
export function readAnswers(storage: Pick<Storage, "getItem">): Answers {
  try {
    const a = JSON.parse(storage.getItem(answerKey) ?? "null");
    if (Number.isInteger(a?.total) && Number.isInteger(a?.correct) && a.correct <= a.total) return a;
  } catch { /* damaged record: start again */ }
  return { total: 0, correct: 0 };
}
export function recordAnswer(storage: Pick<Storage, "getItem" | "setItem"> | undefined, correct: boolean) {
  if (!storage) return;
  const a = readAnswers(storage);
  try { storage.setItem(answerKey, JSON.stringify({ total: a.total + 1, correct: a.correct + (correct ? 1 : 0) })); } catch { /* storage blocked */ }
}

const day = (t: number) => new Date(t).toDateString();
export function studyStats(samples: Pick<Sample, "minutes" | "completedAt">[], answers: Answers) {
  const minutes = samples.reduce((m, s) => m + s.minutes, 0),
    days = new Set(samples.map((s) => day(s.completedAt))).size;
  return {
    minutes,
    days,
    longest: samples.reduce((m, s) => Math.max(m, s.minutes), 0),
    dailyAverage: days ? minutes / days : 0,
    questions: answers.total,
    correct: answers.correct,
    accuracy: answers.total ? answers.correct / answers.total : null,
  };
}
export const hours = (m: number) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);
