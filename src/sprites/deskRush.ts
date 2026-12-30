import type { Variant } from "./engine";
import type { Mark } from "../qbook/parse";
export const rearStates = [
  "Rear Idle",
  "Rear Run",
  "Rear Jump",
  "Rear Slide",
  "Rear Dodge Left",
  "Rear Dodge Right",
  "Rear Hit",
  "Rear Fall",
  "Rear Get Up",
  "Victory", "Wrong Answer", "Defeat",
] as const;
export type RearState = (typeof rearStates)[number];
export const lanes = ["left", "center", "right"] as const;
export type Lane = (typeof lanes)[number];
export const initialLives = 3;
export const movement = {
  low: "Rear Jump",
  high: "Rear Slide",
  clearLeft: "Rear Dodge Left",
  clearRight: "Rear Dodge Right",
} as const satisfies Record<string, RearState>;
type Citation = { lectureId: string; passageId: string; page?: number };
export type LectureMCQ = {
  stem: string;
  choices: readonly [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  explanation: string;
  /** Highlighted in the question book: it came in past exams. */
  mark?: Mark;
  citations: readonly [Citation, ...Citation[]];
};
export interface LectureProvider {
  next(
    selectedStudiedLectureIds: readonly string[],
    signal: AbortSignal,
  ): Promise<LectureMCQ | null>;
}
export type RunnerPhase =
  | { kind: "ready" | "running" | "victory" | "finished" }
  | {
      kind: "paused";
      obstacle: keyof typeof movement;
      question: LectureMCQ | null;
    }
  | {
      kind: "movement";
      animation: (typeof movement)[keyof typeof movement];
      destination: Lane;
    }
  | {
      kind: "collision";
      animation: "Rear Hit" | "Rear Fall" | "Rear Get Up";
      feedback: LectureMCQ;
    };
export interface RunnerSnapshot {
  phase: RunnerPhase;
  lane: Lane;
  lives: number;
  equipped: Variant;
  combo: number;
  shields: number;
  collectibles: readonly string[];
  xp: number;
  coins: number;
  difficulty: number;
}

