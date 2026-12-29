// Holds a decoded copy of every image the app has shown, so returning to a page paints at once instead of re-downloading and re-decoding.
const kept = new Map<string, HTMLImageElement>();
export function keep(src: string) {
  if (!src || kept.has(src)) return;
  const image = new Image();
  image.src = src;
  kept.set(src, image);
  image.decode().catch(() => kept.delete(src));
}
document.addEventListener("load", (event) => {
  if (event.target instanceof HTMLImageElement) keep(event.target.currentSrc || event.target.src);
}, true);
// CSS backgrounds fire no load event; keep the large ones up front.
// campus.webp is on the dashboard; the game backgrounds are below the fold, so they wait until the page is idle and loaded.
keep("./campus.webp");
const gameArt = () => ["./defuse/bomb.webp", "./defuse/boom.webp", "./battle/bg-staph.webp", "./revenge/card.webp"].forEach(keep);
addEventListener("load", () => setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(gameArt) : gameArt()), 3000));
