// The pen and highlighter of the book reader, shared with the infographic editor.
import { curvePath, nibPath, type Pt } from "./inkPath";

export const penStyles: [string, string][] = [["ball", "Ball pen"], ["dashed", "Dashed"], ["fountain", "Fountain pen"], ["dotted", "Dotted"], ["calligraphy", "Calligraphy"], ["outline", "Outline"], ["tape", "Patterned tape"], ["shadow", "Shadow"], ["felt", "Felt tip"], ["pencil", "Writing pencil"], ["sketch", "Sketch pencil"], ["water", "Water brush"], ["glow", "Glow"], ["gold", "Golden"], ["rainbow", "Rainbow"], ["peach", "Peach"]]; // shown in two rows, column by column
export const metals: Record<string, string[]> = { gold: ["#8a5a00", "#ffd54a", "#fff3b0", "#e0a100", "#8a5a00"], rainbow: ["#ff3b5c", "#ffb020", "#ffe94a", "#33d17a", "#2f8cff", "#a04bff", "#ff3b5c"], peach: ["#e2475f", "#ff9a86", "#ffd9c2", "#ff7d8a", "#e2475f"] }; // these carry their own colours
/** Highlighter types: two drawn freely, two always a straight line. */
export const markStyles: [string, string][] = [["free", "Freehand"], ["real", "Real marker"], ["round", "Round line"], ["square", "Square line"]];
export const straight = (style?: string) => style === "round" || style === "square";
/** Four shades to a column. */
export const palette = ("111111 444444 9aa3b2 ffffff 7f1d1d e8321f ff5d73 fda4af 9a3412 f2590d ff9f43 fdc58b 7a5200 c9a227 f5c518 ffd84a 3f6212 65a30d a3e635 ffff3d 1f6b3a 2e9d4f 4be6a0 a7f3d0 0f766e 14b8a6 38dfef a5f3fc "
  + "12385c 2563eb 38a4ff a9d5ff 1e2a8a 4338ca 7c5cff c4b5fd 4a0e78 7e22ce a855f7 dcb8ff 7a0b52 c2187a ec4899 f9a8d4 5b3a1a 8b5a2b b98a5c ead3b5 0b1f3a 334e68 6b8aa8 c9d6e2").split(" ").map(c => "#" + c);
export const light = (c: string) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11; // 0 black, 255 white
/** One pen stroke in its pen type, points in pixels (also used for the previews in the pen sheet). */
export function strokeEl(key: string, pts: Pt[], color: string, sw: number, style = "ball", opacity = 1, sharp?: string, press?: number[]) { // sharp: the exact path of a shape, corners kept
  const d = sharp ?? curvePath(pts), line = (w: number, more?: React.SVGProps<SVGPathElement>) => <path d={d} stroke={color} strokeWidth={w} {...more} />;
  const long = pts.some(q => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) > sw); // a tap is a dot in every pen
  const pencil = style === "pencil" || style === "sketch", thin = press?.length ? Math.min(...press) : 1;
  if (!long && press?.length) sw *= [...press].sort((a, b) => a - b)[press.length >> 1];
  const nib = !long || sharp ? "" : style === "ball" || style === "felt" || style === "fountain" || style === "calligraphy" ? nibPath(pts, sw * 0.8, style, press) : pencil && press ? nibPath(pts, sw * (style === "sketch" ? 1.8 : 1), "ball", press) : "";
  const inked = "ink-" + key, pattern = (size: number, inside: React.ReactNode) => <pattern id={inked} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform={`scale(${sw / 8})`}>{inside}</pattern>;
  const body = nib && pencil ? <>{pattern(36, <use href="#ink-grain" fill={color} />)}<path d={nib} stroke="none" style={{ fill: `url(#${inked})` }} /><path d={nib} stroke="none" fillOpacity={style === "sketch" ? 0.18 : 0.5} style={{ fill: color }} /></>
    : nib ? <>{line(sw * thin * (style === "calligraphy" ? 0.12 : style === "fountain" ? 0.3 : 0.5))}<path d={nib} stroke={color} strokeWidth={sw * (style === "calligraphy" ? 0.08 : 0.2)} style={{ fill: color }} /></> // the thin line under the shape closes the gaps a sharp turn leaves
    : !long ? line(sw)
    : style === "dashed" ? line(sw, { strokeDasharray: `${sw * 3} ${sw * 2.6}` })
    : style === "dotted" ? line(sw * 1.25, { strokeDasharray: `0 ${sw * 2.4}` })
    : style === "outline" ? (light(color) < 60 ? <>{line(sw * 1.9 + 1)}{line(sw * 1.5 + 0.6, { stroke: "#fff" })}{line(sw)}</> : <>{line(sw * 1.6 + 1, { stroke: "#111" })}{line(sw)}</>) // a dark ink needs a white gap to show its border
    : style === "tape" ? <>{pattern(5, <path d="M0 0L5 5M5 0L0 5" stroke={color} strokeWidth={0.9} />)}{line(sw * 2)}{line(sw * 1.8, { stroke: "#fff" })}{line(sw * 1.8, { stroke: `url(#${inked})` })}</>
    : style === "sketch" || style === "pencil" ? <>{pattern(36, <use href="#ink-grain" fill={color} />)}{line(sw * (style === "sketch" ? 1.8 : 1), { stroke: `url(#${inked})` })}{line(sw * (style === "sketch" ? 1.2 : 0.7), { strokeOpacity: style === "sketch" ? 0.18 : 0.5 })}</>
    : style === "water" ? <>{line(sw * 3.2, { strokeOpacity: 0.08 })}{line(sw * 2.7, { strokeOpacity: 0.1 })}{line(sw * 2.2, { strokeOpacity: 0.12 })}{line(sw * 1.6, { strokeOpacity: 0.12 })}</>
    : metals[style] ? <><linearGradient id={inked} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={sw * 14} y2={sw * 14} spreadMethod="repeat">{metals[style].map((c, i, all) => <stop key={i} offset={i / (all.length - 1)} stopColor={c} />)}</linearGradient>
      <g transform={`translate(${sw * 0.12} ${sw * 0.22})`}>{line(sw * 1.1, { stroke: "#000", strokeOpacity: 0.3 })}</g>{line(sw * 1.1, { stroke: `url(#${inked})` })}<g transform={`translate(${-sw * 0.12} ${-sw * 0.2})`}>{line(sw * 0.22, { stroke: "#fff", strokeOpacity: 0.7 })}</g></>
    : style === "shadow" ? <><g transform={`translate(${sw * 0.35} ${sw * 0.55})`}>{line(sw * 1.5, { stroke: "#000", strokeOpacity: 0.12 })}{line(sw, { stroke: "#000", strokeOpacity: 0.25 })}</g>{line(sw)}</>
    : style === "glow" ? <>{line(sw * 3.4, { strokeOpacity: 0.13 })}{line(sw * 2.3, { strokeOpacity: 0.2 })}{line(sw * 1.5, { strokeOpacity: 0.45 })}{line(sw)}{line(sw * 0.4, { stroke: "#fff", strokeOpacity: 0.85 })}</>
    : line(sw);
  return <g key={key} opacity={opacity * (style === "felt" ? 0.85 : 1)}>{body}</g>;
}
/** One highlighter stroke, points in pixels. */
export function markerEl(key: string, pts: Pt[], color: string, sw: number, style = "free", opacity = 0.5, onClick?: React.MouseEventHandler<SVGPathElement>) {
  const d = curvePath(pts), cap = style === "round" || style === "real" ? "round" : "butt", own = { className: "marker", d, strokeWidth: sw };
  return <g key={key}><path {...own} stroke={color} style={{ opacity: opacity * (style === "real" ? 0.75 : 1), strokeLinecap: cap }} onClick={onClick} />
    {style === "real" && <><pattern id={"ink-" + key} width={36} height={36} patternUnits="userSpaceOnUse" patternTransform={`scale(${sw / 26} ${sw / 60})`}><use href="#ink-grain" fill={color} /></pattern>
      <path {...own} stroke={`url(#ink-${key})`} style={{ opacity: opacity * 0.6, strokeLinecap: cap, pointerEvents: "none" }} /></>}</g>;
}
/** The grain of pencils and of the real marker: about half the cells of a small tile, always the same ones. */
export const grain = (() => { let seed = 7, d = ""; for (let i = 0; i < 24 * 24; i++) { seed = (seed * 16807) % 2147483647; if (seed % 100 < 48) d += `M${(i % 24) * 1.5} ${Math.floor(i / 24) * 1.5}h1.5v1.5h-1.5z`; } return d; })();
export const wave: Pt[] = Array.from({ length: 41 }, (_, i) => [12 + i * 3.4, 32 - Math.sin(i / 4.2) * 17 * (1 - i / 75)]);
