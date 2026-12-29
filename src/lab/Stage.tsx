import { useLayoutEffect, useRef, useState } from "react";
import { paint, type Clip } from "../sprites/engine";
import { tr } from "../i18n";
export function Stage({
  clip: c,
  index,
  scale,
  guides,
}: {
  clip: Clip;
  index: number;
  scale: number;
  guides: boolean;
}) {
  const [pan, move] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!,
      ctx = el.getContext("2d")!;
    function draw() {
      const box = el.getBoundingClientRect(),
        d = devicePixelRatio,
        w = Math.round(box.width * d),
        h = Math.round(box.height * d),
        s = Math.max(1, Math.round(scale * d));
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const x = Math.floor(w / 2 + pan.x * d + (c.anchor.x - c.width / 2) * s),
        y = Math.floor(h / 2 + pan.y * d + (c.anchor.y - c.height / 2) * s);
      paint(ctx, c, index, { x, y }, s);
      if (!guides) return;
      const f = c.frames[index].offset;
      ctx.strokeStyle = "#54ddf693";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(
        x + (f.x - c.anchor.x) * s + 0.5,
        y + (f.y - c.anchor.y) * s + 0.5,
        c.width * s,
        c.height * s,
      );
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#ffcb58";
      ctx.lineWidth = 2 * d;
      ctx.beginPath();
      ctx.arc(x, y, 7 * d, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = "#ffcb58";
      ctx.fillRect(x - 2 * d, y - 2 * d, 4 * d, 4 * d);
    }
    draw();
    const resize = new ResizeObserver(draw);
    resize.observe(el);
    window.addEventListener("resize", draw);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [c, index, scale, guides, pan]);
  return (
    <canvas
      onDoubleClick={() => move({ x: 0, y: 0 })}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          move((p) => ({ x: p.x + e.movementX, y: p.y + e.movementY }));
      }}
      ref={ref}
      aria-label={tr("Character preview")}
    />
  );
}
