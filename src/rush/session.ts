import type { LectureMCQ, RearState } from "../sprites/deskRush";
export const obstacles = [
  "ruler",
  "desk",
  "books",
  "crate",
  "barrier",
  "bar",
  "gate",
] as const;
export const pickups = ["coin", "shield", "boost", "heart"] as const;
export type Item = (typeof pickups)[number];
export const rules = {
  boostSeconds: 5,
  milestone: 3,
  answerScore: 100,
  comboScore: 10,
};
export const trackRules = {
  baseSpeed: 0.125,
  maxSpeed: 0.17,
  speedStep: 0.003,
  normalSpacing: 0.34,
  firstNormal: 0.3,
  gateDepth: 1,
  gateStop: 0.86,
  slowStart: 0.7,
  slowFloor: 0.1,
  // Pick-by-lane: the question shows from laneQuestionAt and slow motion starts earlier so there is time to read.
  laneQuestionAt: 0.4,
  // Lane mode eases down over laneSlowRamp, then holds laneSlowFloor to the gate: about 10 s to read and steer.
  laneSlowStart: 0.5,
  laneSlowRamp: 0.16,
  laneSlowFloor: 0.15,
  laneSpeed: 5,
};
export type NormalKind = "books" | "crate" | "ruler" | "desk";
export type NormalRow = {
  at: number;
  lanes: number[];
  kind: NormalKind;
  passed: boolean;
};
export type QuestionGate = {
  kind: "Question Gate";
  at: number;
  lanes: Array<"ruler" | "desk" | "barrier" | "bar">;
};
export type Phase =
  | "ready"
  | "countdown"
  | "running"
  | "question"
  | "action"
  | "feedback"
  | "victory"
  | "defeat"
  | "results";
export interface SessionSink {
  recordOnce(
    id: string,
    summary: {
      xp: number;
      coins: number;
      best: number;
      distance: number;
      correct: number;
      score: number;
      won: boolean;
    },
  ): Promise<void>;
}
/** How slow the world is before a gate: depth = share of speed taken away, t = 0..1 for the screen tint. */
export function slowDown(lane: boolean, z: number) {
  const start = lane ? trackRules.laneSlowStart : trackRules.slowStart,
    span = lane ? trackRules.laneSlowRamp : trackRules.gateStop - start,
    t = Math.max(0, Math.min(1, (z - start) / span));
  return { t, depth: (1 - (lane ? trackRules.laneSlowFloor : trackRules.slowFloor)) * t * t * (3 - 2 * t) };
}
export class Session {
  id = Math.random().toString(36).slice(2);
  phase: Phase = "ready";
  paused = false;
  won = false;
  lane = 0;
  x = 0;
  gateLane = 0;
  z = 0;
  distance = 0;
  elapsed = 0;
  clock = 0;
  age = 0;
  lives = 3;
  shield = false;
  boost = 0;
  // Paid to the student by Game.tsx for new right answers.
  xp = 0;
  coins = 0;
  // Coins picked up on the way: play only, never paid.
  picked = 0;
  hits = 0;
  lostHeart = 0; // the heart the last hit took (1-3), 0 when the shield took it
  combo = 0;
  best = 0;
  score = 0;
  speed = 1;
  obstacle: (typeof obstacles)[number] = "ruler";
  pose: RearState = "Rear Idle";
  anim = 0;
  protectedHit = false;
  resolved = false;
  answers: number[] = [];
  // Pick-by-lane mode: three choices (indices into the question's choices) shown over lanes -1, 0, 1.
  laneMode = false;
  // Mixed: every gate picks classic or pick-by-lane at random (the game sets this; tests keep it off).
  mixed = false;
  laneChoices = [0, 1, 2];
  normals: NormalRow[] = [];
  gate: QuestionGate = {
    kind: "Question Gate",
    at: 1,
    lanes: ["ruler", "desk", "ruler"],
  };
  items = Array.from({ length: 11 }, () => ({
    kind: "coin" as Item,
    x: 0,
    at: 0,
    used: false,
  }));
  events: { name: string; time: number; x: number }[] = [];
  deck: LectureMCQ[];
  sound: (name: string, beat?: number) => void;
  constructor(
    deck: LectureMCQ[],
    sound: (name: string, beat?: number) => void,
  ) {
    this.deck = deck;
    this.sound = sound;
    this.spawn();
  }
  get index() {
    return this.answers.length;
  }
  get correct() {
    return this.answers.filter((a, i) => a === this.deck[i].correct).length;
  }
  get ok() {
    return (
      this.index > 0 &&
      this.answers.at(-1) === this.deck[this.index - 1].correct
    );
  }

  get high() {
    return ["bar", "desk", "gate"].includes(this.obstacle);
  }
  get changeLane() {
    return (
      !this.paused &&
      this.phase === "running" &&
      this.z < trackRules.gateStop &&
      this.pose !== "Rear Hit"
    );
  }
  set(p: Phase) {
    this.phase = p;
    this.age = 0;
  }
  animate(p: RearState) {
    this.pose = p;
    this.anim = 0;
  }
  effect(name: string) {
    this.sound(name);
    this.events.push({ name, time: this.clock, x: this.x });
  }
  spawn() {
    this.z = 0;
    this.resolved = false;
    this.gateLane = this.lane;
    const pick = (n: number) => Math.floor(Math.random() * n);
    const sides = [-1, 0, 1];
    // Books stay on the side shelves only; they are not lane obstacles.
    const types: NormalKind[] = ["crate", "ruler", "desk"];
    this.normals = [0, 1].map((_, i) => {
      const safe = sides[pick(3)],
        blocked = sides.filter((l) => l !== safe);
      return {
        at: trackRules.firstNormal + trackRules.normalSpacing * i,
        lanes: pick(2) ? blocked : [blocked[pick(2)]],
        kind: types[pick(types.length)],
        passed: false,
      };
    });
    if (this.mixed) this.laneMode = Math.random() < 0.5;
    const q = this.deck[this.index];
    if (q) {
      const wrong = [0, 1, 2, 3].filter((i) => i !== q.correct).sort(() => Math.random() - 0.5).slice(0, 2);
      this.laneChoices = [q.correct, ...wrong].sort(() => Math.random() - 0.5);
    }
    const cycle = ["ruler", "desk", "barrier", "bar"] as const;
    this.gate = {
      kind: "Question Gate",
      at: trackRules.gateDepth,
      lanes: sides.map((_, i) => cycle[(this.index + i) % 4]),
    };
    this.items.forEach((p, i) => {
      const group = i < 5 ? 0 : 1,
        j = i - (group ? 5 : 0),
        row = this.normals[group];
      const safe = sides.filter((l) => !row.lanes.includes(l));
      Object.assign(p, {
        at: row.at - 0.2 + j * 0.028,
        x: safe[(this.index + group) % safe.length],
        used: false,
        kind:
          j !== 4 || ((this.index + group) % 3 === 0 && !(group && this.index % 6 === 2))
            ? "coin" // a shield comes once in 6 questions
            : (["shield", "boost", "heart"] as const)[(this.index + group) % 3],
      });
    });
  }
  hit() {
    this.hits++;
    this.combo = 0;
    this.animate("Rear Hit");
    this.effect("hit");
    this.protectedHit = this.shield;
    if (this.shield) {
      this.shield = false;
      this.effect("break");
      this.lostHeart = 0;
    } else {
      this.lostHeart = this.lives;
      this.lives = Math.max(0, this.lives - 1);
    }
  }
  start() {
    if (this.phase === "ready") {
      this.set("countdown");
      this.sound("count");
    }
  }
  move(dir: number) {
    if (!this.changeLane || Math.abs(this.lane + dir) > 1) return;
    this.lane += dir;
    this.animate(dir < 0 ? "Rear Dodge Left" : "Rear Dodge Right");
    this.effect("dodge");
  }
  collect(kind: Item) {
    if (kind === "coin") this.picked++;
    if (kind === "shield") this.shield = true;
    if (kind === "heart") this.lives = Math.min(3, this.lives + 1);
    if (kind === "boost") this.boost = rules.boostSeconds;
    this.effect(kind);
  }
  answer(i: number) {
    if (
      this.paused ||
      this.phase !== "question" ||
      !Number.isInteger(i) ||
      i < 0 ||
      i > 3
    )
      return;
    this.answers.push(i);
    this.set("action");
    this.protectedHit = false;
    if (this.ok) {
      this.combo++;
      this.best = Math.max(this.best, this.combo);
      this.score += rules.answerScore + rules.comboScore * (this.combo - 1);
      this.effect("correct");
      if (this.combo % rules.milestone === 0) this.effect("combo");
      this.animate(this.high ? "Rear Slide" : "Rear Jump");
      this.effect(this.high ? "slide" : "jump");
    } else {
      this.combo = 0;
      this.effect("wrong");
      this.animate("Rear Run");
    }
  }
  finish(won: boolean) {
    this.won = won;
    this.set(won ? "victory" : "defeat");
    this.animate(won ? "Victory" : "Defeat");
    this.effect(this.phase);
  }
  next() {
    if (this.paused || this.phase !== "feedback") return;
    if (!this.lives || this.index === this.deck.length)
      this.finish(this.lives > 0);
    else {
      this.spawn();
      this.set("running");
      this.animate("Rear Run");
    }
  }
  tick(dt: number) {
    if (this.paused || ["ready", "results"].includes(this.phase)) return;
    if (!["countdown", "victory", "defeat"].includes(this.phase))
      this.elapsed += dt;
    if (this.phase === "question" || this.phase === "feedback") return;
    // Keep study time in real seconds. Slow the world, strides, footsteps and effects together.
    const real = dt;
    if (this.phase === "running") dt *= 1 - slowDown(this.laneMode, this.z).depth;
    const before = this.age;
    this.age += dt;
    this.clock += dt;
    // Lane mode: strides and steering stay fluid while the world is slow.
    this.anim += this.laneMode && this.phase === "running" ? Math.max(dt, real * 0.45) : dt;
    while (this.events.length && this.clock - this.events[0].time > 2)
      this.events.shift();
    this.x +=
      Math.sign(this.lane - this.x) *
      Math.min(Math.abs(this.lane - this.x), (this.laneMode ? real : dt) * trackRules.laneSpeed);
    if (this.phase === "countdown") {
      if (Math.floor(this.age) > Math.floor(before))
        this.sound(this.age >= 3 ? "go" : "count");
      if (this.age >= 3.6) {
        this.set("running");
        this.animate("Rear Run");
      }
    } else if (this.phase === "running") {
      if (!this.lives) {
        if (this.anim >= 0.42) this.finish(false);
        return;
      }
      if (
        this.pose !== "Rear Run" &&
        this.anim > (this.pose.includes("Dodge") ? 0.28 : 1)
      )
        this.animate("Rear Run");
      const velocity =
        Math.min(
          trackRules.maxSpeed,
          trackRules.baseSpeed + this.index * trackRules.speedStep,
        ) *
        this.speed *
        (this.boost > 0 ? 1.25 : 1);
      this.boost = Math.max(0, this.boost - dt);
      const prev = this.z;
      this.z = Math.min(trackRules.gateStop, this.z + velocity * dt);
      this.distance += (this.z - prev) * 42;
      for (const row of this.normals)
        if (!row.passed && this.z >= row.at) {
          row.passed = true;
          if (row.lanes.some((l) => Math.abs(this.x - l) < 0.6)) {
            this.hit();
            if (!this.lives) return;
          }
        }
      for (const item of this.items)
        if (!item.used && this.z >= item.at) {
          item.used = true;
          if (Math.abs(this.x - item.x) < 0.46) this.collect(item.kind);
        }
      if (Math.floor(before * 4) < Math.floor(this.age * 4)) this.sound("step");
      if (Math.floor(before * 2) < Math.floor(this.age * 2))
        this.sound("music", Math.floor(this.clock * 2));
      if (this.z >= trackRules.gateStop) {
        this.gateLane = this.lane;
        this.obstacle = this.gate.lanes[this.lane + 1];
        this.set("question");
        this.animate("Rear Idle");
        // Pick-by-lane: the lane you run through is your answer.
        if (this.laneMode) this.answer(this.laneChoices[this.lane + 1]);
      }
    } else if (this.phase === "action") {
      const prev = this.z;
      this.z = Math.min(this.ok ? 1.18 : 0.99, 0.86 + this.age * 0.26);
      this.distance += (this.z - prev) * 42;
      if (!this.resolved && this.z >= 0.985) {
        this.resolved = true;
        if (!this.ok) this.hit();
      }
      if (this.age > 1.06 && this.pose === "Rear Jump") {
        this.effect("land");
        this.animate("Rear Run");
      }
      if (this.age > 0.94 && this.pose === "Rear Hit")
        this.animate("Wrong Answer");
      if (this.age > 1.48) {
        this.set("feedback");
        if (this.ok) this.animate("Rear Run");
      }
    } else if (this.age > 1.65) this.set("results");
  }
}

