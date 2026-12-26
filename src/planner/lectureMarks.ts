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
      if (r.length) out.push({ title: t.title, from: Math.min(...r.map(x => x[0])), to: Math.max(...r.map(x => x[1])) });
    }
    return out;
  } catch { return []; }
}
