import { useEffect, useRef } from "react";

type Zoom = { onOut?: () => void; onIn?: () => void; pinchOnly?: boolean };

/** Zooming over the element, like a game map: wheel down or fingers together is out, the reverse is in.
 *  pinchOnly leaves the plain wheel to the page, for views taller than the screen. */
export function useZoom(zoom: Zoom) {
  const ref = useRef<HTMLDivElement>(null), latest = useRef(zoom);
  latest.current = zoom;
  useEffect(() => {
    const el = ref.current!, opened = Date.now();
    let scrolled = 0, start = 0;
    const gap = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const wheel = (e: WheelEvent) => {
      const { onOut, onIn, pinchOnly } = latest.current, go = e.deltaY > 0 ? onOut : onIn;
      if (!go || (pinchOnly && !e.ctrlKey)) { scrolled = 0; return; }
      e.preventDefault();
      if (Date.now() - opened < 700) return; // the rest of the gesture that opened this view
      // A pinch on a trackpad arrives as ctrl + wheel with small steps; Firefox can report lines, not pixels.
      scrolled += Math.abs(e.deltaY) * (e.ctrlKey ? 5 : e.deltaMode ? 30 : 1);
      if (scrolled >= 60) { scrolled = 0; go(); }
    };
    const down = (e: TouchEvent) => { start = e.touches.length === 2 ? gap(e) : 0; };
    const move = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const ratio = gap(e) / start, { onOut, onIn } = latest.current, go = ratio < .75 ? onOut : ratio > 1.33 ? onIn : undefined;
      if (go) { start = 0; go(); }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); el.removeEventListener("touchstart", down); el.removeEventListener("touchmove", move); };
  }, []);
  return ref;
}
