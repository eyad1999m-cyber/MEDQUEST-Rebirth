// Finds red and yellow highlighter behind text on a PDF page, by drawing the page and looking at its colours.
// Drawing covers every way a file can hold a highlight: a filled box, a highlight note, or a scanned marker.
import type { PDFPageProxy } from "pdfjs-dist";
import type { Level } from "./parse.ts";
import type { Box } from "./bank.ts";

/** The highlighter colour of one pixel; undefined for white, grey, dark ink and other colours. */
export function tint(r: number, g: number, b: number): Level | undefined {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (max < 190 || d / max < 0.14) return;
  const hue = (((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60) + 360) % 360;
  return hue < 25 || hue > 325 ? "red" : hue > 38 && hue < 70 ? "yellow" : undefined;
}
/** The colour covering at least a quarter of these RGBA pixels (coloured letters alone cover less). */
export function mostly(data: ArrayLike<number>): Level | undefined {
  const n = { red: 0, yellow: 0 };
  for (let i = 0; i < data.length; i += 4) { const t = tint(data[i], data[i + 1], data[i + 2]); if (t) n[t]++; }
  const top: Level = n.red > n.yellow ? "red" : "yellow";
  return n[top] >= data.length / 16 && n[top] > 0 ? top : undefined;
}

/** Draws the page on the given canvas and returns a reader of the highlight inside a box (PDF units). */
export async function pageColours(page: PDFPageProxy, canvas: HTMLCanvasElement) {
  const viewport = page.getViewport({ scale: 1 });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  const paper = mostly(ctx.getImageData(2, 2, 8, 8).data); // a page that is yellow all over is not highlighted
  return (box: Box) => {
    const [ax, ay] = viewport.convertToViewportPoint(box[0], box[1]), [bx, by] = viewport.convertToViewportPoint(box[2], box[3]);
    const w = Math.round(Math.abs(ax - bx)), h = Math.round(Math.abs(ay - by));
    if (!w || !h) return;
    const level = mostly(ctx.getImageData(Math.round(Math.min(ax, bx)), Math.round(Math.min(ay, by)), w, h).data);
    return level === paper ? undefined : level;
  };
}
