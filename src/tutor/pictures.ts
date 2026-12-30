// Where a page's own pictures sit, so a tap can lift one. A scanned page is one big picture, so it has none to offer.
export type PicRect = { x: number; y: number; w: number; h: number }; // shares of the page
type M = number[];
const times = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

/** Follows the page's drawing steps; every picture is a unit square under the matrix of its moment. */
export function picturesIn(list: { fnArray: number[]; argsArray: unknown[] }, OPS: Record<string, number>, view: M, width: number, height: number): PicRect[] {
  const images = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject], kept: M[] = [], out: PicRect[] = [];
  let m = view;
  list.fnArray.forEach((fn, i) => {
    const args = list.argsArray[i] as unknown[];
    if (fn === OPS.save) kept.push(m);
    else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) m = kept.pop() ?? view;
    else if (fn === OPS.transform) m = times(m, args as M);
    else if (fn === OPS.paintFormXObjectBegin) { kept.push(m); if (args?.[0]) m = times(m, Array.from(args[0] as ArrayLike<number>)); }
    else if (images.includes(fn)) {
      const xs = [m[4], m[0] + m[4], m[2] + m[4], m[0] + m[2] + m[4]].map(v => v / width), ys = [m[5], m[1] + m[5], m[3] + m[5], m[1] + m[3] + m[5]].map(v => v / height);
      const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys)), w = Math.min(1, Math.max(...xs)) - x, h = Math.min(1, Math.max(...ys)) - y;
      if (w > 0.08 && h > 0.05 && w * h < 0.8) out.push({ x, y, w, h }); // not a bullet, not the whole page
    }
  });
  return out;
}
