// Paints the player's skin tone and hair color onto game sprites drawn in the default look.
import { classify } from "./classify";
import { gradientMap, parts, type Look, type Ramp } from "./colors";

/** Recolor one part's pixels in place, keeping each pixel's lightness. */
function paint(data: Uint8ClampedArray, mask: Uint8Array, part: number, ramp: Ramp) {
  const only = new Uint8ClampedArray(data.length);
  for (let p = 0; p < mask.length; p++) if (mask[p] === part) only.set(data.subarray(p * 4, p * 4 + 4), p * 4);
  gradientMap(only, ramp);
  for (let p = 0; p < mask.length; p++) if (mask[p] === part) data.set(only.subarray(p * 4, p * 4 + 3), p * 4);
}

const ramp = (look: Look, p: "skin" | "hair") => (parts[p].options as Record<string, Ramp | null>)[look[p]] ?? null;
/** True when the look changes the default sprites at all. */
export const changes = (look: Look) => !!(ramp(look, "skin") || ramp(look, "hair"));

const cache = new Map<string, Promise<string>>();
/** URL of the image recolored for the look; the original URL when the look keeps the default colors. */
export function recolored(url: string, look: Look): Promise<string> {
  const skin = ramp(look, "skin"), hair = ramp(look, "hair");
  if (!skin && !hair) return Promise.resolve(url);
  const key = `${url}|${look.skin}|${look.hair}`;
  if (!cache.has(key)) {
    const im = new Image();
    im.src = url;
    cache.set(key, im.decode().then(() => {
      const c = document.createElement("canvas");
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(im, 0, 0);
      const px = ctx.getImageData(0, 0, c.width, c.height), mask = classify(px.data, c.width, c.height);
      if (skin) paint(px.data, mask, 1, skin);
      if (hair) paint(px.data, mask, 2, hair);
      ctx.putImageData(px, 0, 0);
      return new Promise<string>((ok, fail) => c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : fail(new Error("recolor failed")))));
    }).catch(() => url)); // the default art beats no art
  }
  return cache.get(key)!;
}
