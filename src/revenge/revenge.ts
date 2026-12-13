// Revenge Mode, Memory Fragments: every right answer flies one glass shard into the memory picture.
// A wrong answer cracks the mirror and costs a heart; losing every heart shatters what was placed.
export const shardCount = 15, hearts = 3;
export type Run = { placed: number; hearts: number; right: number; wrong: number; result: null | "restored" | "shattered" };
export const begin = (): Run => ({ placed: 0, hearts, right: 0, wrong: 0, result: null });
export function answer(run: Run, ok: boolean): Run {
  if (run.result) return run;
  if (ok) {
    const placed = run.placed + 1;
    return { ...run, placed, right: run.right + 1, result: placed >= shardCount ? "restored" : null };
  }
  const left = run.hearts - 1;
  return { ...run, hearts: left, wrong: run.wrong + 1, result: left <= 0 ? "shattered" : null };
}

// Shard outlines in % of the memory square (a circle of radius 50 at its centre): 3 rings of 3, 5 and 7
// cells. Every cell samples the shared arcs at the same 15° steps, so neighbours meet without gaps.
const steps = 24, radii = [0, 18, 33, 50], cuts = [[0, 8, 16], [1, 6, 11, 15, 20], [0, 3, 7, 10, 14, 17, 21]];
const noise = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x) - 0.5; };
const at = (r: number, deg: number): [number, number] => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)];
const arc = (b: number, k: number) => // vertex on ring boundary b at step k; the outer rim stays round
  b === 0 ? at(noise(7) * 6, noise(8) * 360) : b === 3 ? at(50, k * 15) : at(radii[b] + noise(b * 100 + k) * 6, k * 15 + noise(b * 300 + k) * 8);
const edge = (b: number, k: number) => at((radii[b] + radii[b + 1]) / 2 + noise(b * 500 + k) * 5, k * 15 + noise(b * 700 + k) * 9);
export type Shard = { points: [number, number][]; center: [number, number] };
export const shards: Shard[] = cuts.flatMap((ring, b) => ring.map((s, i) => {
  const e = ring[(i + 1) % ring.length], span = (e - s + steps) % steps || steps, ks = Array.from({ length: span + 1 }, (_, j) => (s + j) % steps);
  const points = [...(b === 0 ? [arc(0, 0)] : ks.map((k) => arc(b, k))), edge(b, e), ...ks.reverse().map((k) => arc(b + 1, k)), edge(b, s)];
  const center = points.reduce<[number, number]>((c, p) => [c[0] + p[0] / points.length, c[1] + p[1] / points.length], [0, 0]);
  return { points, center };
}));

// The frame breaks into 10 jagged wedges (in % of the frame square) when the memory shatters.
const wedges = 10, rim = (w: number, j: number) => at(24 + j * 16 + noise(900 + w * 7 + j) * 4, (w * 360) / wedges + (j ? noise(950 + w * 5 + j) * 10 : 0));
export const frameShards: Shard[] = Array.from({ length: wedges }, (_, w) => {
  const a = (w * 360) / wedges, b = ((w + 1) * 360) / wedges, edge = (k: number) => [0, 1, 2, 3].map((j) => rim(k % wedges, j));
  const points = [...edge(w), at(75, a + 12), at(75, b - 12), ...edge(w + 1).reverse()];
  return { points, center: at(42, (a + b) / 2) };
});
