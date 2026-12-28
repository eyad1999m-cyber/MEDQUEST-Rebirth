// The lectures of the student's plans that sit in one book: the reader draws a start line and a finish line for each.
export type LectureMark = { title: string; from: number; to: number };
export const PLAN_STORE = "medquest.planner.v1";
export function lectureMarks(fileId?: string): LectureMark[] {
  if (!fileId) return [];
  try {
    const plans = JSON.parse(localStorage.getItem(PLAN_STORE) || "[]") as { topics?: { title: string; fileId?: string; from?: number; to?: number; ranges?: [number, number][] }[] }[];
    const out: LectureMark[] = [];
    for (const p of plans) for (const t of p.topics ?? []) {
      if (t.fileId !== fileId) continue;
      const r = t.ranges?.length ? t.ranges : t.from && t.to ? [[t.from, t.to] as [number, number]] : [];
      // a lecture in separate parts of the book gets a start and a finish on each part
      for (const [from, to] of r) out.push({ title: t.title, from, to });
    }
    return out;
  } catch { return []; }
}
