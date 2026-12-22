// Finds skin and hair in game sprites drawn in the default look. The sprites have no layers,
// so warm red-brown is hair and bright peach is skin, then a 7x7 majority vote cleans
// hair highlights and hand outlines.
const hsv = (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max / 255];
};

// Integral images of skin (1) and hair (2) counts, for 7x7 majority votes.
function counts(raw: Uint8Array, w: number, h: number) {
  const W = w + 1, sum = [new Int32Array(W * (h + 1)), new Int32Array(W * (h + 1))];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (const k of [0, 1]) {
        const at = (y + 1) * W + x + 1;
        sum[k][at] = (raw[y * w + x] === k + 1 ? 1 : 0) + sum[k][at - 1] + sum[k][at - W] - sum[k][at - W - 1];
      }
  return (k: number, x: number, y: number) => {
    const x0 = Math.max(0, x - 3), y0 = Math.max(0, y - 3), x1 = Math.min(w, x + 4), y1 = Math.min(h, y + 4);
    return sum[k][y1 * W + x1] - sum[k][y0 * W + x1] - sum[k][y1 * W + x0] + sum[k][y0 * W + x0];
  };
}

/** 0 = other, 1 = skin, 2 = hair, per pixel of RGBA data. */
export function classify(data: Uint8ClampedArray, w: number, h: number) {
  // 1 skin, 2 hair, 3 unsure: a hair highlight or a skin shadow, settled by its neighbors.
  const raw = new Uint8Array(w * h), pink: number[] = [];
  let warm = 0;
  for (let p = 0; p < raw.length; p++) {
    const i = p * 4;
    if (data[i + 3] < 128) continue;
    const [hu, s, v] = hsv(data[i], data[i + 1], data[i + 2]);
    if (!((hu >= 285 || hu <= 40) && s > 0.22 && v > 0.12)) continue;
    warm++;
    if (v > 0.72 && data[i + 2] >= data[i + 1]) pink.push(p);
    const peach = hu >= 4 && hu <= 40 && s < 0.62;
    raw[p] = peach && v > 0.84 ? 1 : peach && v > 0.62 ? 3 : 2;
  }
  // A lot of light pink is the woman's hoodie, not hair; a few such pixels are only hair highlights.
  if (pink.length > warm / 10) for (const p of pink) raw[p] = 0;
  let n = counts(raw, w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (raw[y * w + x] === 3) raw[y * w + x] = n(0, x, y) > n(1, x, y) ? 1 : 2;
  n = counts(raw, w, h);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!raw[p]) continue;
      const skin = n(0, x, y), hair = n(1, x, y);
      // Thin dark lines (outlines of the coat) are not hair: hair comes in masses.
      out[p] = skin > hair ? 1 : hair >= 15 ? 2 : 0;
    }
  // Hair is a head-sized mass; small hair-colored patches are shaded hands or ears.
  const seen = new Uint8Array(w * h), blobs: number[][] = [];
  for (let p = 0; p < out.length; p++) {
    if (out[p] !== 2 || seen[p]) continue;
    const blob = [p];
    seen[p] = 1;
    for (let j = 0; j < blob.length; j++) {
      const q = blob[j], x = q % w, y = (q - x) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy, r = Y * w + X;
          if (X >= 0 && Y >= 0 && X < w && Y < h && out[r] === 2 && !seen[r]) { seen[r] = 1; blob.push(r); }
        }
    }
    blobs.push(blob);
  }
  const biggest = Math.max(0, ...blobs.map((b) => b.length));
  for (const b of blobs) if (b.length < biggest / 4) for (const q of b) out[q] = n(0, q % w, Math.floor(q / w)) ? 1 : 0;
  return out;
}
