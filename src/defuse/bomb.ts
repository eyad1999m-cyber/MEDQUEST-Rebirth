// Bomb Defusal rules: the bomb runs for the chosen minutes, each question has its own 45 s fuse,
// a wrong answer burns 10 s off the bomb, and enough right answers defuse it.
export const questionSeconds = 45, penaltySeconds = 10, modes = [2, 4, 5] as const;
export const goalFor = (minutes: number) => minutes * 3;
export type Bomb = { endsAt: number; fuseAt: number; goal: number; right: number; wrong: number; result: "defused" | "boom" | null; cause?: "fuse" | "bomb"; stoppedAt?: number };
export function arm(minutes: number, now: number): Bomb {
  const endsAt = now + minutes * 60000;
  return { endsAt, fuseAt: Math.min(endsAt, now + questionSeconds * 1000), goal: goalFor(minutes), right: 0, wrong: 0, result: null };
}
export function tick(b: Bomb, now: number): Bomb {
  if (b.result) return b;
  if (now >= b.endsAt) return { ...b, result: "boom", cause: "bomb", stoppedAt: now };
  if (now >= b.fuseAt) return { ...b, result: "boom", cause: "fuse", stoppedAt: now };
  return b;
}
export function answer(b: Bomb, correct: boolean, now: number): Bomb {
  const t = tick(b, now);
  if (t.result) return t;
  const right = b.right + (correct ? 1 : 0), endsAt = b.endsAt - (correct ? 0 : penaltySeconds * 1000);
  if (right >= b.goal) return { ...b, right, result: "defused", stoppedAt: now };
  const next = { ...b, right, wrong: b.wrong + (correct ? 0 : 1), endsAt, fuseAt: Math.min(endsAt, now + questionSeconds * 1000) };
  return tick(next, now);
}
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
