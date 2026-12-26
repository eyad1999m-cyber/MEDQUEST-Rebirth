import { useEffect, useRef } from "react";
/** Pointer-down handler that scrolls `box` as the pointer is dragged: the hand tool for a zoomed picture. */
export function pan(box: HTMLElement | null) {
  return (e: React.PointerEvent) => {
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX, sy = e.clientY, left = box.scrollLeft, top = box.scrollTop;
    const move = (m: PointerEvent) => { box.scrollLeft = left - (m.clientX - sx); box.scrollTop = top - (m.clientY - sy); };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
}

/** Two fingers zoom the board in `box` and move it, around the spot between them. The size follows the fingers through the CSS variable --z alone; React hears of it when they lift. */
export function usePinch(box: React.RefObject<HTMLElement | null>, zoom: number, set: (z: number) => void, max = 4) {
  const now = useRef(zoom);
  now.current = zoom;
  useEffect(() => {
    const el = box.current!;
    let at: { d: number; z: number; fx: number; fy: number; to: number } | null = null;
    const two = (e: TouchEvent) => { const [a, b] = [e.touches[0], e.touches[1]]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
    const board = () => el.firstElementChild!.getBoundingClientRect();
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2 || [...e.touches].some(t => (t as Touch & { touchType?: string }).touchType === "stylus")) return;
      const p = two(e), r = board();
      at = { d: p.d, z: now.current, to: now.current, fx: (p.x - r.left) / r.width, fy: (p.y - r.top) / r.height };
    };
    const move = (e: TouchEvent) => {
      if (!at || e.touches.length < 2) return;
      if (e.cancelable) e.preventDefault(); // or Safari zooms the whole page
      const p = two(e);
      at.to = Math.min(max, Math.max(1, (at.z * p.d) / at.d));
      el.style.setProperty("--z", String(at.to));
      const r = board(), dx = r.left + at.fx * r.width - p.x, dy = r.top + at.fy * r.height - p.y;
      el.scrollLeft += dx;
      el.scrollTop += dy;
    };
    const end = (e: TouchEvent) => { if (at && e.touches.length < 2) { set(at.to); at = null; } };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end); };
  }, [box, set, max]);
}
