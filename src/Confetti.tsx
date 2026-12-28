import { useEffect, useRef, type RefObject } from "react";

// Confetti with real physics: pieces fall, land on top of the card (and on each other), pile up, and the mouse sweeps them off.
// shortcut: O(n²) support checks, fine for ~170 pieces; use a column map if the count grows.
type Piece = { x: number; y: number; vx: number; vy: number; a: number; va: number; w: number; h: number; c: string; k: "coin" | "pill" | "bit"; rest: boolean; t: number };
const colors = ["#ffcf5e", "#38dfef", "#3ee6a0", "#7c5cff", "#ff7a8a"], flat = 3, gravity = 1500;

/** Falls over the whole page, but lets every click through. target is the card the pieces land on. */
export function Confetti({ target, count = 170, className = "" }: { target: RefObject<HTMLElement | null>; count?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext("2d")!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let W = 0, H = 0, D = 0, raf = 0, last = performance.now();
    // The canvas's own size, not the window's: on an iPad the two differ, and the pieces would land beside the card's edge.
    const fit = () => { const d = devicePixelRatio || 1; if (W === cv.offsetWidth && H === cv.offsetHeight && D === d) return; W = cv.offsetWidth; H = cv.offsetHeight; D = d; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    fit();
    // The card's place inside the canvas, wherever the browser really put the canvas.
    const place = () => {
      const c = target.current?.getBoundingClientRect(), v = cv.getBoundingClientRect(), k = W / v.width || 1, m = H / v.height || 1;
      return c && { left: (c.left - v.left) * k, right: (c.right - v.left) * k, top: (c.top - v.top) * m };
    };
    const pieces: Piece[] = Array.from({ length: count }, (_, i) => {
      const k = i % 9 === 0 ? "pill" : i % 5 === 0 ? "coin" : "bit";
      return { x: Math.random() * W, y: -20 - Math.random() * 40, vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 120, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 9,
        w: k === "coin" ? 11 : k === "pill" ? 12 : 7 + Math.random() * 4, h: k === "coin" ? 11 : k === "pill" ? 5 : 5 + Math.random() * 3, c: colors[i % 5], k, rest: false, t: (i / count) * 1.6 };
    });
    // Mouse: remember the last position so a fast move can push pieces.
    const mouse = { x: -999, y: -999, vx: 0, vy: 0 };
    const move = (e: PointerEvent) => { const v = cv.getBoundingClientRect(), x = e.clientX - v.left, y = e.clientY - v.top; mouse.vx = x - mouse.x; mouse.vy = y - mouse.y; mouse.x = x; mouse.y = y; };
    addEventListener("pointermove", move);
    // The surface a piece would land on below it: the card top, the screen bottom, or a piece resting there.
    const surface = (p: Piece, card: ReturnType<typeof place>) => {
      let s = H;
      if (card && p.x > card.left && p.x < card.right && p.y + flat / 2 <= card.top + 2) s = Math.min(s, card.top);
      for (const q of pieces) if (q.rest && q !== p && Math.abs(q.x - p.x) < (p.w + q.w) / 3 && q.y - flat / 2 >= p.y - 1) s = Math.min(s, q.y - flat / 2);
      return s;
    };
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      fit();
      const card = place();
      ctx.clearRect(0, 0, W, H);
      for (const p of pieces) {
        if (p.t > 0) { p.t -= dt; continue; }
        if (p.rest) {
          const d = Math.hypot(p.x - mouse.x, p.y - mouse.y), speed = Math.hypot(mouse.vx, mouse.vy);
          if (d < 46 && speed > 2) { p.rest = false; p.vx = mouse.vx * 25 + (Math.random() - 0.5) * 120; p.vy = -120 - Math.random() * 160 - speed * 6; p.va = (Math.random() - 0.5) * 12; }
          else if (surface({ ...p, y: p.y - flat }, card) > p.y + flat / 2 + 1.5) p.rest = false; // what held it is gone
        }
        if (!p.rest) {
          const before = p.y;
          p.vy += gravity * dt; p.vx *= 1 - 0.8 * dt; p.vy = Math.min(p.vy, 420 + (p.k === "bit" ? 0 : 120));
          p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
          const s = surface({ ...p, y: before }, card);
          if (p.y + flat / 2 >= s && p.vy > 0) { p.y = s - flat / 2; p.rest = true; p.vx = p.vy = 0; p.a = (Math.random() - 0.5) * 0.4; p.va = 0; }
        }
        if (p.x < -60 || p.x > W + 60 || p.y > H + 60) { p.t = 1e9; p.rest = false; p.x = -999; continue; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
        const sy = p.rest ? flat / p.h : Math.abs(Math.cos(p.a * 1.3)) * 0.8 + 0.2;
        ctx.scale(1, sy);
        if (p.k === "coin") { ctx.fillStyle = "#ffcf5e"; ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 6.28); ctx.fill(); }
        else if (p.k === "pill") { ctx.beginPath(); ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, p.h / 2); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      mouse.vx = mouse.vy = 0;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", move); };
  }, [target, count]);
  return <canvas ref={canvas} className={"confetti-fall " + className} aria-hidden="true" />;
}
