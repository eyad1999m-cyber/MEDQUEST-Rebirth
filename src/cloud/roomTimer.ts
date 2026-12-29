// Where a study room's shared Pomodoro is (migration 0016 stores only start and pause times).
// Rounds are focus then break; the last round has no break, so the timer ends after the last focus.
export type RoomClock = { focus_minutes: number; break_minutes: number; rounds: number; timer_start: string | null; timer_paused: string | null };
export type Phase = { phase: "idle" | "focus" | "break" | "done"; round: number; left: number; length: number; paused: boolean };

export function phaseAt(r: RoomClock, now: number): Phase {
  const f = r.focus_minutes * 60, b = r.break_minutes * 60, paused = !!r.timer_paused;
  if (!r.timer_start) return { phase: "idle", round: 1, left: f, length: f, paused: false };
  const t = Math.max(0, ((paused ? Date.parse(r.timer_paused!) : now) - Date.parse(r.timer_start)) / 1000),
    round = Math.floor(t / (f + b)), into = t - round * (f + b);
  if (round >= r.rounds || (round === r.rounds - 1 && into >= f)) return { phase: "done", round: r.rounds, left: 0, length: f, paused };
  return into < f
    ? { phase: "focus", round: round + 1, left: Math.ceil(f - into), length: f, paused }
    : { phase: "break", round: round + 1, left: Math.ceil(f + b - into), length: b, paused };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
