// The lectures of the student's plans that sit in one book: the reader draws a start line and a finish line for each.
export type LectureMark = { title: string; from: number; to: number; done: boolean; planned: boolean };
type Stored = { tasks?: { topicId: string; kind: string; done?: boolean }[]; topics?: { id?: string; title: string; fileId?: string; from?: number; to?: number; ranges?: [number, number][] }[] };
export const PLAN_STORE = "medquest.planner.v1";
export function lectureMarks(fileId?: string): LectureMark[] {
  if (!fileId) return [];
  try {
    const plans = JSON.parse(localStorage.getItem(PLAN_STORE) || "[]") as Stored[];
    const out: LectureMark[] = [];
    for (const p of plans) for (const t of p.topics ?? []) {
      if (t.fileId !== fileId) continue;
      const r = t.ranges?.length ? t.ranges : t.from && t.to ? [[t.from, t.to] as [number, number]] : [];
      // finished = every study session of it is ticked in the plan
      const study = (p.tasks ?? []).filter(x => x.topicId === t.id && x.kind === "study"), done = study.every(x => x.done); // none planned: crossing the line is all there is
      // a lecture in separate parts of the book gets a start and a finish on each part
      for (const [from, to] of r) out.push({ title: t.title, from, to, done, planned: study.length > 0 });
    }
    return out;
  } catch { return []; }
}

export const PAGE_SECONDS = 120;
/** How many of these pages have not had their two minutes of reading yet. */
export function pagesLeft(parts: { from: number; to: number }[], seen: Record<number, number>) {
  const pages = new Set(parts.flatMap(({ from, to }) => Array.from({ length: to - from + 1 }, (_, i) => from + i)));
  return [...pages].filter(n => !((seen[n] ?? 0) >= PAGE_SECONDS)).length;
}
/** Ticks every study session of a lecture in the plan, as ticking them in Study Plan would. False when it could not be saved. */
export function finishLecture(fileId: string, title: string) {
  try {
    // the stored text as it is, not readPlans: a damaged plan beside this one must not be dropped by saving
    const plans = JSON.parse(localStorage.getItem(PLAN_STORE) || "[]") as Stored[];
    for (const p of plans) for (const t of p.topics ?? []) if (t.fileId === fileId && t.title === title)
      for (const x of p.tasks ?? []) if (x.topicId === t.id && x.kind === "study") x.done = true;
    localStorage.setItem(PLAN_STORE, JSON.stringify(plans));
    return true;
  } catch { return false; }
}

/** A line of a page's text and how far down the page it sits (0 top, 1 bottom). */
export type PageLine = { text: string; y: number };
const plain = (s: string) => s.toLowerCase().replace(/y/g, "i").replace(/[^\p{L}]+/gu, " ").trim(); // books and titles differ on "dystocia" / "distocia"
const names = (title: string) => title.replace(/^\s*L\s*\d+\s*[.:)-]?/i, "").split(/[,&;\/]|\band\b/i).map(plain).filter(x => x.length >= 4);
/** Where on the page a lecture's own heading is: a short line in capitals that says one of the names in its title. */
export function headingAt(lines: PageLine[], title: string): number | undefined {
  const own = names(title);
  // "THE AMNIOTIC FLUID" heads "Amniotic fluid disorders": two or more of a name's words, and nothing else.
  const says = (text: string) => own.some(n => {
    const t = " " + plain(text) + " ", words = plain(text).split(" ").filter(w => w !== "the");
    return (t.includes(" " + n + " ") && plain(text).length <= n.length + 12) || (words.length > 1 && (" " + n + " ").includes(" " + words.join(" ") + " "));
  });
  const hit = lines.filter(l => l.text === l.text.toUpperCase() && says(l.text));
  return hit.length ? Math.min(...hit.map(l => l.y)) : undefined;
}
