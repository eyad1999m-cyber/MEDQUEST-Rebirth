// Small looping scenes in the settings sheets that show how a tool works. Pictures only: the words are next to them.
import type { LucideIcon } from "lucide-react";
import { Eraser, Hand, Highlighter, MousePointer2, PaintBucket, PenLine } from "lucide-react";

/** Grey bars that stand for lines of a book. */
const lines = (ys: number[]) => ys.map((y, i) => <rect key={y} className="demo-line" x="22" y={y} width={i % 2 ? 92 : 116} height="5" rx="2.5" />);
const tool = (Icon: LucideIcon, cls: string) => <g className={"demo-tool " + cls}><Icon x={0} y={-20} width={20} height={20} /></g>;

export function ToolDemo({ kind, color }: { kind: "words" | "marker" | "text" | "cover" | "image" | "fill"; color: string }) {
  return (
    <svg className={"tool-demo " + kind} viewBox="0 0 160 64" aria-hidden="true" style={{ color }}>
      {kind === "words" && <>{lines([12, 29, 46])}<rect className="demo-sweep" x="20" y="24" width="98" height="15" rx="2" fill={color} opacity=".45" />{tool(PenLine, "along")}</>}
      {kind === "marker" && <>{lines([12, 29, 46])}<rect className="demo-sweep" x="20" y="24" width="98" height="15" rx="2" fill={color} opacity=".55" />{tool(Highlighter, "along")}</>}
      {kind === "cover" && <>{lines([12, 29, 46])}<rect className="demo-sweep hide" x="20" y="24" width="98" height="15" rx="3" fill={color} />{tool(MousePointer2, "press")}</>}
      {kind === "text" && <><rect className="demo-box" x="26" y="14" width="108" height="36" rx="6" />{["M", "E", "D", "I", "C"].map((c, i) => <text key={c} className="demo-key" x={42 + i * 17} y="39" fill={color} style={{ animationDelay: i * 0.25 + "s" }}>{c}</text>)}<rect className="demo-caret" x="36" y="21" width="2" height="22" /></>}
      {kind === "fill" && <><clipPath id="demo-round"><circle cx="58" cy="34" r="22" /></clipPath><g clipPath="url(#demo-round)"><rect className="demo-pour" x="34" y="10" width="26" height="48" fill={color} /></g><g className="demo-outline"><circle cx="58" cy="34" r="22" /><path d="M56 10C66 24 48 40 62 58" /></g><path className="demo-star" d="M116 14L121 27H135L124 35L128 49L116 41L104 49L108 35L97 27H111Z" fill={color} />{tool(PaintBucket, "pour")}</>}
      {kind === "image" && <><rect className="demo-paper" x="22" y="4" width="116" height="56" rx="4" /><g className="demo-pic"><rect x="58" y="16" width="44" height="32" rx="3" fill="#8bc4ff" /><path d="M60 46L74 30L84 39L91 33L100 46Z" fill="#2e9d4f" /><circle cx="91" cy="24" r="4" fill="#ffd84a" /></g></>}
    </svg>
  );
}

/** Writing that is scribbled over and disappears. */
export const ScribbleDemo = () => (
  <svg className="row-demo wide" viewBox="0 0 72 40" aria-hidden="true">
    <path className="demo-word" d="M8 28C14 20 17 8 13 9S11 24 11 30C13 20 20 18 20 25S20 30 24 28C30 24 31 18 27 19S25 30 31 29C37 24 39 8 35 9S33 28 38 29C43 25 46 8 42 9S40 28 45 29C49 29 50 19 54 19S57 29 53 29S50 21 56 20C59 20 61 21 64 19" />
    <path className="demo-scrub" pathLength={1} d="M8 24L20 10L18 32L32 9L30 33L44 9L42 32L56 12L54 32L66 14" />
  </svg>
);

/** The moving picture at the start of a settings row; it moves while the setting is on. */
export function RowDemo({ kind, icon: Icon }: { kind: "back" | "finger" | "direct" | "pulse" | "grab"; icon?: LucideIcon }) {
  return (
    <svg className={"row-demo " + kind} viewBox="0 0 40 40" aria-hidden="true">
      {kind === "back" && <><g className="swap-a"><Eraser x={9} y={9} width={22} height={22} /></g><g className="swap-b"><PenLine x={9} y={9} width={22} height={22} /></g></>}
      {kind === "finger" && <><path className="row-ink" pathLength={1} d="M8 31C14 22 20 36 32 27" /><g className="row-hand"><Hand x={10} y={6} width={18} height={18} /></g></>}
      {kind === "direct" && <><path className="row-ink" pathLength={1} d="M8 31C14 22 20 36 32 27" /><g className="row-hand"><PenLine x={10} y={6} width={18} height={18} /></g></>}
      {kind === "pulse" && Icon && <g className="row-pulse"><Icon x={9} y={9} width={22} height={22} /></g>}
      {kind === "grab" && Icon && <g className="row-grab"><rect className="row-loop" x="6" y="6" width="28" height="28" rx="6" /><Icon x={11} y={11} width={18} height={18} /></g>}
    </svg>
  );
}

/** Talking and writing at once: the wave moves, the pen fills the lines one after another, then the speaker plays them back. */
export const VoiceDemo = () => (
  <svg className="voice-demo" viewBox="0 0 240 180" aria-hidden="true">
    <path className="v-cloud" d="M34 104C14 66 34 28 76 24C104 21 112 34 136 22C172 5 206 24 206 62C206 88 226 100 214 130C200 164 150 170 112 164C72 158 48 134 34 104Z" />
    <path className="v-cable" d="M196 128C186 150 206 166 178 164C146 160 188 112 176 84C168 62 176 40 160 42" />
    <path className="v-spark" pathLength={1} d="M196 128C186 150 206 166 178 164C146 160 188 112 176 84C168 62 176 40 160 42" />
    {Array.from({ length: 21 }, (_, i) => { const h = 6 + 18 * Math.abs(Math.sin(i * 0.9)) * (1 - Math.abs(i - 10) / 14); return <rect key={i} className="v-bar" x={72 + i * 4.2} y={44 - h / 2} width="2.2" height={h} rx="1.1" style={{ animationDelay: -((i * 37) % 90) / 100 + "s" }} />; })}
    {[68, 94, 120].map((y, i) => <g key={y}>
      <rect className="v-row" x="78" y={y} width="78" height="19" rx="4" />
      <circle className="v-dot" cx="88" cy={y + 9.5} r="4" style={{ animationDelay: i * 1.2 + "s" }} />
      <path className={"v-ink v" + i} pathLength={1} d={`M98 ${y + 10}c3-7 5 6 8 0s5 5 8 0 5 6 9 0 5 5 8 0 4 4 9 0`} />
    </g>)}
    <g className="v-pen"><path d="M0 0L3-9L22-28L28-22L9-3Z" fill="#4f8bff" /><path d="M0 0L3-9L9-3Z" fill="#ffd84a" /></g>
    <g className="v-mic"><rect x="190" y="88" width="20" height="26" rx="10" fill="#4f8bff" /><path d="M192 97H208M192 104H208" stroke="#cfe2ff" strokeWidth="1.6" /><path d="M194 114H206L203 132H197Z" fill="#2f5fd0" /></g>
    <g className="v-speaker"><path d="M44 126H52L64 116V146L52 136H44Z" fill="#7c5cff" /></g>
    {[0, 1, 2].map(i => <path key={i} className="v-sound" d={`M${36 - i * 7} ${123 - i * 4}Q${30 - i * 9} 131 ${36 - i * 7} ${139 + i * 4}`} style={{ animationDelay: i * 0.15 + "s" }} />)}
  </svg>
);
