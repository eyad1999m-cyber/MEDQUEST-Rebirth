import { useEffect, useRef, type PointerEvent as Press } from "react";

const EDGE = 60, SPEED = 9; // px from the list's visible end where the page starts to scroll, px a frame

/** Press a row ([data-i]) and drag over others: they all take the state the first one changed to, like the Study Plan's topics.
 *  With a mouse anywhere on a row; with a finger from its box (<i>), so the rest of the row still scrolls the page.
 *  Near the top or bottom the page scrolls by itself. */
export function useBrush(isOn: (i: number) => boolean, set: (i: number, on: boolean) => void) {
  const stop = useRef(() => {}), brushed = useRef(false), paint = useRef(set);
  paint.current = set;
  useEffect(() => () => stop.current(), []);
  function onPointerDown(e: Press<HTMLElement>) {
    const target = e.target as Element, row = target.closest("[data-i]"), list = e.currentTarget;
    brushed.current = !!row && e.button === 0 && (e.pointerType === "mouse" || !!target.closest("i"));
    if (!brushed.current || !row) return;
    stop.current();
    const on = !isOn(+row.getAttribute("data-i")!), done = new Set<Element>();
    let x = e.clientX, y = e.clientY, frame = 0;
    const mark = (r: Element | null | undefined) => { if (r && list.contains(r) && !done.has(r)) { done.add(r); paint.current(+r.getAttribute("data-i")!, on); } };
    const top = () => Math.max(document.querySelector("header")?.getBoundingClientRect().bottom ?? 0, 0),
      bottom = () => list.nextElementSibling?.getBoundingClientRect().top ?? innerHeight; // the Start bar covers the rows under it
    const at = (px: number, py: number) => mark(document.elementFromPoint(px, Math.min(Math.max(py, top() + 4), bottom() - 4))?.closest("[data-i]"));
    const move = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      // A fast drag jumps over rows: walk the line between the two points.
      const steps = Math.ceil(Math.hypot(m.clientX - x, m.clientY - y) / 16);
      for (let s = 1; s <= steps; s++) at(x + ((m.clientX - x) * s) / steps, y + ((m.clientY - y) * s) / steps);
      x = m.clientX; y = m.clientY;
    };
    const roll = () => {
      const by = y > bottom() - EDGE && y > e.clientY ? SPEED : y < top() + EDGE && y < e.clientY ? -SPEED : 0;
      if (by) { scrollBy({ top: by, behavior: "instant" }); at(x, y); }
      frame = requestAnimationFrame(roll);
    };
    const end = (m: PointerEvent) => { if (m.pointerId === e.pointerId) stop.current(); };
    stop.current = () => { cancelAnimationFrame(frame); removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); stop.current = () => {}; };
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end);
    frame = requestAnimationFrame(roll);
    mark(row);
  }
  /** True when the press already ticked its row, so the click that follows must not. A key press (detail 0) never did. */
  return { onPointerDown, handled: (e: { detail: number }) => e.detail > 0 && brushed.current };
}
