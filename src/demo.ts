import { useState, useEffect, useRef } from "react";
import { solve, useWallet, xpPerLevel } from "./wallet";
export const options = [
  "Mitral valve",
  "Tricuspid valve",
  "Aortic valve",
  "Pulmonary valve",
];
const key = "medquest.demo.valve.v1";
function saved() {
  try {
    const a = localStorage.getItem(key);
    if (a && options.includes(a)) return a;
  } catch {}
  return "";
}
export function useDemo() {
  const [answer, setAnswer] = useState(saved), wallet = useWallet();
  useEffect(() => {
    const sync = () => setAnswer(saved());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function submit(a: string) {
    if (answer) return;
    const choice = saved() || a;
    try {
      localStorage.setItem(key, choice);
    } catch {}
    if (choice === options[0]) solve(localStorage, "dashboard:valve");
    setAnswer(choice);
  }
  const correct = answer === options[0];
  return { answer, submit, correct, xp: wallet.xp, coins: wallet.coins, boostLeft: Math.ceil((wallet.boostUntil - Date.now()) / 60000) }; // shortcut: minutes refresh on the next render, add a timer if the chip must tick live
}
export type Demo = ReturnType<typeof useDemo>;
const durations = [5400, 1200];
export function useTimer(
  onFinish?: (phase: number, completedAt: number) => void,
  breakMs = durations[1] * 1000,
) {
  const callback = useRef(onFinish);
  callback.current = onFinish;
  const finished = useRef(0);
  const [total, setTotal] = useState(durations[0] * 1000);
  function start(ms: number, p: number) {
    setPhase(p);
    setTotal(ms);
    set(ms);
    finished.current = 0;
    deadline(Date.now() + ms);
  }
  function finish() {
    if (finished.current === end) return;
    finished.current = end;
    callback.current?.(phase, end);
    reset(1 - phase);
  }
  const [phase, setPhase] = useState(0),
    [remaining, set] = useState(durations[0] * 1000),
    [end, deadline] = useState(0);
  function reset(p = phase) {
    deadline(0);
    setPhase(p);
    const ms = p ? breakMs : durations[0] * 1000;
    set(ms);
    setTotal(ms);
  }
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const left = end - Date.now();
      if (left <= 0) finish();
      else set(left);
    }, 200);
    return () => clearInterval(id);
  }, [end, phase]);
  function toggle() {
    if (!end) deadline(Date.now() + remaining);
    else if (end <= Date.now()) finish();
    else {
      set(end - Date.now());
      deadline(0);
    }
  }
  const s = Math.ceil(remaining / 1000);
  return {
    phase,
    reset,
    toggle,
    start,
    total,
    remaining,
    running: !!end,
    time: [Math.floor(s / 60), s % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":"),
  };
}
export const nextLevelXP = xpPerLevel;
