import { useEffect, useRef, type RefObject } from "react";

type Svg = RefObject<SVGSVGElement | null>;

/** Grab the map and move it, with a short glide on release. While held, the finished picture slides (GPU only);
 *  the viewBox is redrawn once, when it stops. A press that moves is never a click on a planet. */
export function usePan(svg: Svg, back: Svg, view: RefObject<number[]>, size: { width: number; height: number }, grabbed: () => void) {
  const ref = useRef<HTMLDivElement>(null), latest = useRef({ size, grabbed });
  latest.current = { size, grabbed };
  useEffect(() => {
    const el = ref.current!, fingers = new Set<number>();
    let held = false, moved = false, last = { x: 0, y: 0, t: 0 }, press = { x: 0, y: 0 }, dx = 0, dy = 0, vx = 0, vy = 0, scale = 1, glide = 0;
    const layers = () => [svg.current, back.current].filter(l => !!l);
    const slide = (x: number, y: number) => {
      const [vX, vY, w, h] = view.current, { width, height } = latest.current.size;
      const keep = (d: number, centre: number, max: number) => Math.min(centre, Math.max(centre - max, d / scale)) * scale; // the middle of the screen stays over the galaxy
      dx = keep(x, vX + w / 2, width); dy = keep(y, vY + h / 2, height);
      for (const l of layers()) l.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const settle = () => {
      cancelAnimationFrame(glide); glide = 0;
      if (!dx && !dy) return;
      const [x, y, w, h] = view.current;
      view.current = [x - dx / scale, y - dy / scale, w, h]; dx = dy = 0;
      for (const l of layers()) { l.setAttribute("viewBox", view.current.join(" ")); l.style.transform = ""; }
    };
    const down = (e: PointerEvent) => {
      fingers.add(e.pointerId);
      if (e.button || (e.target as Element).closest("button")) return;
      settle(); moved = false;
      held = fingers.size === 1; // two fingers are a zoom
      press = { x: e.clientX, y: e.clientY }; last = { ...press, t: e.timeStamp }; vx = vy = 0;
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      if (!moved) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
        moved = true; el.setPointerCapture(e.pointerId); el.classList.add("grabbing");
        latest.current.grabbed();
        scale = svg.current!.getScreenCTM()!.a;
        last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; return;
      }
      const dt = Math.max(1, e.timeStamp - last.t), mx = e.clientX - last.x, my = e.clientY - last.y;
      vx = vx * 0.6 + (mx / dt) * 0.4; vy = vy * 0.6 + (my / dt) * 0.4;
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      slide(dx + mx, dy + my);
    };
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (!held) return;
      held = false; el.classList.remove("grabbing");
      if (!moved) return;
      if (e.timeStamp - last.t > 80 || matchMedia("(prefers-reduced-motion: reduce)").matches) return settle();
      let t = performance.now();
      const step = (now: number) => {
        const dt = Math.max(0, now - t), slow = 0.995 ** dt; t = now;
        slide(dx + vx * dt, dy + vy * dt); vx *= slow; vy *= slow;
        if (Math.hypot(vx, vy) > 0.02) glide = requestAnimationFrame(step); else settle();
      };
      glide = requestAnimationFrame(step);
    };
    const click = (e: MouseEvent) => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } };
    // Before React's handlers and the camera: a planet pressed mid-glide starts from where the map really is.
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      cancelAnimationFrame(glide);
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, []);
  return ref;
}
