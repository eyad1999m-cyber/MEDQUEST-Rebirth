import { decks as cardDecks, findDeck, newCardId, putCard, readCards, readDeckNames } from "../practice/cards";
import { LectureDock, readLectureLayout, readLectureSize, useLectureVideos } from "./LectureVideos";
import { HomeSteps } from "../guide/HomeScreen";
import { LESSON_EVENT, READER_EVENT, type ReaderShow } from "../guide/tour";
import { readerLesson } from "../guide/readerLesson";
import { Confetti } from "../Confetti";
import { finishLecture, headingAt, lectureMarks, pagesLeft, type LectureMark, type PageLine } from "../planner/lectureMarks";
import { studentFiles } from "../library/ourBooks";
import { practise, questionsOnly } from "../qbook/open";
import { bookRequest, OPEN_BOOK, readShelf, shelve, type OpenBook } from "../library/shelf";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  ArrowLeftRight, Bookmark, BookmarkPlus, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Eraser, Eye, ImagePlus, Move, EyeOff, FileText, FolderOpen, Lasso, PanelLeftClose, PanelLeftOpen, Redo2, PaintBucket, Mic, Play, Settings, Shapes, Type, TextSelect, Palette, CircleHelp, Wand2, Upload,
  Clapperboard, Highlighter, Languages, Layers, ListTree, Maximize2, MessageSquare, Minimize2, Pin, PinOff, Square, CornerDownLeft, MessageSquarePlus, NotebookPen, PenLine, Scan, Volume2, Search, SquareStack, Star, Sparkles, StickyNote, Trash2, Undo2, X, ZoomIn, ZoomOut,
  Flag, FlagTriangleRight, Trophy } from "lucide-react";
import { openPdf, outlineEntries, pageTexts, pdfjs } from "./pdf";
import { cachedWords, cacheWords, cleanWords, columnOrder, looksScanned, onlyPicture, ocrCanvas, ocrText, pictureOf, readAhead, readFront, readPicture, warmOcr, type OcrWord } from "./ocr";
import { languages, translateArea } from "./service";
import { shrinkImage } from "../practice/cardImage";
import { picturesIn } from "./pictures";
import { linkTo, newId as infoId, putSaved } from "../infographics/store";
import { loadPiper, piperReady, piperSay } from "./piper";
import { closedArea, curvePath, inside, levelled, nibPath, pressed, ruled, shapePoints, shapes, smoothing, steady, type Pt } from "./inkPath";
import { effect, writing } from "./penSound";
import { grain, light, markerEl, markStyles, palette, penStyles, straight, strokeEl, wave } from "./strokes";
import { RowDemo, ScribbleDemo, ToolDemo, VoiceDemo } from "./ToolDemo";
import { NotePaper, Notebook } from "./Notebook";
import { Twice } from "../Twice";
import { markGone } from "../cloud/syncGone";
import { clock, deleteClips, useVoice } from "./voice";
import "./reader.css";
import {
  annotationId, categories, label, normalizeRects, searchPages, sortForList, surrounding, textOffsets, tools,
  type Annotation, type Category, type Drawing, type Highlight, type Kind, type Level, type Note, type Quote, type ReaderContext,
  type Rect, type Tool,
} from "./annotations";
import {
  deleteAnnotation, deleteFile, listAnnotations, checkPdf, loadFile, putAnnotation, readState, saveFile,
  writeState, type FileInfo,
} from "./readerStore";
import {
  addPageTime, readPageTimes, findIndexPages, indexEntries, markRead, pagesRead, readBook, READ_AFTER_MS, topicAt, topicId, topicPages, topicsFromIndexes, topicsFromOutline,
  writeBook, indexGroups, indexName, type Book, type BookIndex, type BookTopic,
} from "../bookTopics";
import { tr as i18n } from "../i18n";
import { trf } from "../hospital/words";

const OLD_SAMPLE = "sample:cardiac-cycle"; // the built-in lecture of older versions; may still be remembered as the last file
const widths: [string, number][] = [["Thin", 0.002], ["Medium", 0.004], ["Thick", 0.009]];
const COVER_INK = "#ff5d73";
type PenHelp = { smooth: number; steady: number; guides: "" | "lines" | "grid"; gap: number; ruler: boolean; partial: boolean; size: number; back: boolean; scribble: boolean; style: string; opacity: number; finger: boolean; v: number; seen: boolean; direct: boolean; hl: string; hlW: number; hlStyle: string; hlOp: number; sound: boolean; fx: boolean; pop: boolean; feel: number; laser: string; laserW: number; paint: string; paintOp: number; loop: "box" | "free"; takePen: boolean; takeMark: boolean; takeBox: boolean; shapeInk: string; shapeOp: number; shape: string; fill: boolean; txt: number }; // finger: the Finger button (off unless the student turns it on); v: 2 once that is so; seen: a stylus was used on this device; direct: a stylus writes without opening the pen first
/** Pens a shape can be drawn with: not the ones whose width follows the hand. */
const shapeInks = penStyles.filter(([k]) => !["felt", "fountain", "calligraphy"].includes(k));
/** What each tool does, in words under its moving picture. */
const howTo: Record<string, [string, string]> = {
  words: ["Drag the pen over the words to select them", "Then explain, translate, highlight or make a flashcard. A tap takes one word."],
  marker: ["Drag over the words to highlight them", "A nearly level line straightens itself."],
  cover: ["Drag over the words to hide them", "Tap a cover to open it and check your answer. Tap it again to close it."],
  text: ["Tap the page and type", "Tap your text again to edit it."],
  image: ["Add a picture on top of the page", "Then move it and change its size as you like."],
  shape: ["Drag on the page to draw the shape", "Its size follows your finger or pen."],
  lasso: ["Draw around what you wrote to pick it up", "Then move it, copy it or delete it."],
  laser: ["Point at something while you explain", "The line fades by itself and is not saved."],
  fill: ["Tap inside a closed area to paint it", "Tap a painted area again to change its colour."],
};
const explain = (k: string) => <p className="sheet-say"><b>{i18n(howTo[k][0])}</b><small>{i18n(howTo[k][1])}</small></p>;
/** A pen or highlighter kept for one-tap use, in every book. */
type Fav = { tool: "pen" | "marker"; style: string; color: string; width: number; opacity: number };
/** Highlight colours the student added or named: colour to name. */
const tintKey = "medquest.reader.colours.v1";
const readTints = (): Record<string, string> => { try { const o = JSON.parse(localStorage.getItem(tintKey) ?? "{}"); return Object.fromEntries(Object.entries(o ?? {}).filter((e): e is [string, string] => /^#[0-9a-f]{6}$/.test(e[0]) && typeof e[1] === "string")); } catch { return {}; } };
const fixed = Object.keys(categories) as Category[], tintColor = (c: string) => categories[c as keyof typeof categories] ?? c;
const favKey = "medquest.reader.favourites.v1", sameFav = (a: Fav, b: Fav) => a.tool === b.tool && a.style === b.style && a.color === b.color && a.width === b.width && a.opacity === b.opacity;
const readFavs = (): Fav[] => { try { const l = JSON.parse(localStorage.getItem(favKey) ?? "[]"); return Array.isArray(l) ? l.filter(f => f && (f.tool === "pen" || f.tool === "marker") && typeof f.color === "string") : []; } catch { return []; } };
/** Lines a settings sheet up under the button that opened it (the pressed one in its strip), on either side of the screen, without leaving the strip; what does not fit above the bottom of the reader scrolls. */
function underButton(el: HTMLElement | null) {
  const strip = el?.parentElement, btn = strip?.querySelector('.tool-bar button[aria-pressed="true"]');
  if (!el || !strip || !btn) return;
  const s = strip.getBoundingClientRect(), b = btn.getBoundingClientRect(), rtl = getComputedStyle(strip).direction === "rtl", w = el.offsetWidth;
  el.style.left = Math.max(8, Math.min((rtl ? b.right - w : b.left) - s.left, s.width - w - 8)) + "px";
  el.style.maxHeight = Math.max(160, Math.min(innerHeight, strip.closest(".reader")!.getBoundingClientRect().bottom) - s.bottom - 20) + "px";
}
/** A line of the study notebook: pen or highlighter. */
const noteLine = (key: string, pts: Pt[], color: string, sw: number, style?: string, opacity?: number, sharp?: string, press?: number[], tool?: "marker") =>
  tool === "marker" ? markerEl(key, pts, color, sw, style, opacity) : strokeEl(key, pts, color, sw, style, opacity, sharp, press);
const px = (pts: Pt[], w: number, h: number) => pts.map(([x, y]): Pt => [x * w, y * h]);
const path = (pts: [number, number][], w: number, h: number) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x * w} ${y * h}`).join(" ");
const shapeEl = (key: string, a: Pick<Drawing, "color" | "width" | "style" | "fill" | "ink" | "opacity">, [p, q]: Pt[], w: number, h: number) => {
  const pts = shapePoints(a.style ?? "line", [p[0], (p[1] * h) / w], [q[0], (q[1] * h) / w]), d = path(pts, w, w);
  return <g key={key}>{a.fill && !/line|arrow/.test(a.style ?? "line") && <path d={d} stroke="none" opacity={a.opacity} style={{ fill: a.color + "55" }} />}{strokeEl(key, px(pts, w, w), a.color, a.width * w, a.ink, a.opacity, d)}</g>;
};
/** One saved drawing. Remembered, so a page full of handwriting is not drawn again for every new stroke. */
const Ink = memo(function Ink({ a, w, h, onMark }: { a: Drawing; w: number; h: number; onMark: (e: React.MouseEvent<SVGPathElement>, a: Drawing) => void }) {
  return a.tool === "fill" ? <path className="painted" d={path(a.points, w, h) + "Z"} stroke={a.color} strokeWidth={a.width * w} style={{ fill: a.color, opacity: a.opacity }} />
    : a.tool === "marker" ? markerEl(a.id, px(levelled(a.points, a.width, h / w) ?? a.points, w, h), a.color, a.width * w, a.style, a.opacity, e => onMark(e, a)) // older strokes get the same straight line, on screen only
    : a.tool === "shape" ? shapeEl(a.id, a, a.points, w, h)
    : strokeEl(a.id, px(a.points, w, h), a.color, a.width * w, a.style, a.opacity, undefined, a.press);
});
/** The stroke being drawn. It redraws itself alone, so the line keeps up with the pen on a full page. */
type Live = { st: Drawing; pts: Pt[]; press?: number[] };
function LiveInk({ from, w, h }: { from: React.RefObject<{ now: Live | null; draw: () => void }>; w: number; h: number }) {
  const [, again] = useState(0);
  useLayoutEffect(() => { const f = from.current; f.draw = () => again(n => n + 1); again(n => n + 1); return () => { f.draw = () => {}; }; }, [from]);
  const live = from.current.now;
  if (!live || live.pts.length < 2) return null;
  const { st, pts, press } = live;
  return st.tool === "pen" ? strokeEl("live", px(pts, w, h), st.color, st.width * w, st.style, st.opacity, undefined, press)
    : st.tool === "shape" ? shapeEl("live", st, pts, w, h)
    : st.tool === "marker" ? markerEl("live", px(pts, w, h), st.color, st.width * w, st.style, st.opacity)
    : <path className="cover-live" d={path([pts[0], [pts.at(-1)![0], pts[0][1]]], w, h)} stroke={st.color} strokeWidth={MARKER * w} />;
}
/** The preview lines of the pen sheet: a letter-like wave, and the same wave written by a shaky hand. */
const shaky: Pt[] = Array.from({ length: 137 }, (_, i) => [12 + i, 32 - Math.sin(i / 21) * 15 + Math.sin(i * 1.3) * 3.2 + Math.sin(i * 0.42) * 0.9]);
/** An iPad calls itself a Mac; no Mac has a touch screen. */
const isApplePad = () => /iPad|iPhone|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0;
const homeKey = "medquest.reader.home-tip"; // set once the student has read how to hide Safari's bars
const toldKey = "medquest.reader.list-seen"; // set once the student has opened the list with something in it: the red number showed the way
const isPhone = () => innerWidth <= 899; // the width where book and chat become tabs (reader.css)
type Trans = { free: boolean; from: string; to: string; read: "off" | "from" | "to"; secs: number; voice: string; rate: number };
const trKey = "medquest.reader.translate.v1", defaultTr: Trans = { free: false, from: "en", to: "ar-EG", read: "off", secs: 7, voice: i18n("auto"), rate: 1 };
const readTr = (): Trans => { try { return { ...defaultTr, ...JSON.parse(localStorage.getItem(trKey) ?? "{}") }; } catch { return defaultTr; } };
const defaultPen: PenHelp = { smooth: 1, steady: 0, guides: "", gap: 0.045, ruler: false, partial: false, size: 0.012, back: true, scribble: true, style: "ball", opacity: 1, finger: false, v: 2, seen: false, direct: true, hl: "#ffd84a", hlW: 0.022, hlStyle: "free", hlOp: 0.5, sound: false, fx: true, pop: true, feel: 1, laser: "#ff2d3f", laserW: 0.005, paint: "#38a4ff", paintOp: 0.5, loop: "free", takePen: true, takeMark: true, takeBox: true, shapeInk: "ball", shapeOp: 1, shape: "rect", fill: false, txt: 0.022 };
const railKey = "medquest.reader.rail.v1";
const readRail = () => { try { return localStorage.getItem(railKey) ?? (innerWidth > 899 ? "open" : "closed"); } catch { return "open"; } };
type PageTool = "pen" | "marker" | "erase" | "lasso" | "text" | "cover" | "image" | "shape" | "fill" | "laser";
/** The tools of the top bar, in order. "translate" is the area box; with none of them on ("hand") the page is only read. */
const bar: [PageTool | "hand" | "words" | "translate", string, typeof PenLine][] = [["words", "Select text", TextSelect], ["pen", "Pen", PenLine], ["marker", "Highlighter", Highlighter], ["erase", "Eraser", Eraser], ["translate", "Translate", Languages], ["lasso", "Lasso", Lasso], ["text", "Text", Type], ["cover", "Cover", EyeOff], ["image", "Picture", ImagePlus], ["shape", "Shapes", Shapes], ["fill", "Fill", PaintBucket], ["laser", "Laser", Wand2]];
const lookKey = "medquest.reader.look.v1"; // what follows the student's account (src/cloud/studySync.ts)
const readLook = (): { ink?: string; penW?: number; coverInk?: string } => { try { return JSON.parse(localStorage.getItem(lookKey) ?? "{}") ?? {}; } catch { return {}; } };
// This device's own last pen colour and width: nothing from the account may replace them.
const inkKey = "medquest.reader.ink.v1";
const readInk = (): { ink?: string; penW?: number; coverInk?: string } => { try { return { ...readLook(), ...JSON.parse(localStorage.getItem(inkKey) ?? "{}") }; } catch { return readLook(); } };
const penKey = "medquest.reader.pen.v1";
// Before v 2 "fingers draw" was on without being asked for, and a finger could then not move the page: it starts off again.
const readPen = (): PenHelp => { try { const s = JSON.parse(localStorage.getItem(penKey) ?? "{}"); return { ...defaultPen, ...s, ...(s.v === 2 ? {} : { finger: false, v: 2 }) }; } catch { return defaultPen; } };
/** Distance from p to the segment a-b (units of page width; y is scaled by the page's height/width). */
function segDist(p: [number, number], a: [number, number], b: [number, number], k: number) {
  const [px, py, ax, ay, bx, by] = [p[0], p[1] * k, a[0], a[1] * k, b[0], b[1] * k], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
/** A quick back-and-forth scribble: five or more direction changes in a small area. */
function isScribble(pts: [number, number][]) {
  let turns = 0, dir = 0, len = 0, from = pts[0][0];
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const dx = pts[i][0] - from; // since the last counted spot: points can be closer together than a counted move
    if (Math.abs(dx) < 0.002) continue;
    from = pts[i][0];
    if (dir && Math.sign(dx) !== dir) turns++;
    dir = Math.sign(dx);
  }
  const xs = pts.map(q => q[0]), wide = Math.max(...xs) - Math.min(...xs);
  return turns >= 5 && wide < 0.3 && len > 3 * wide;
}
const MARKER = 0.022; // bar height, as a share of the page width
const FingerInk = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 14V7.5a1.5 1.5 0 0 1 3 0V12l5 1.200c1.300.4 2 1.500 1.700 2.800L17 20a2 2 0 0 1-2 1.600h-3.5a3 3 0 0 1-2.300-1.100L5.500 16c-.9-1.100.7-2.600 1.800-1.600Z" />
    <path stroke="#ff5d73" d="M9.500 3.500c2-2 3.500 1.500 5.500.5s2.500-2 5-1" />
  </svg>
);
/** Writes to the clipboard while the text or picture is still being made: Safari only allows the write inside the press itself. */
const copyLater = (type: string, data: Promise<Blob>) => navigator.clipboard.write([new ClipboardItem({ [type]: data })]);
/** The list's sections: covers are drawings with their own section, and highlighter strokes belong with the highlights. */
type Chip = Kind | "cover";
const chipOf = (a: Annotation): Chip => (a.kind !== "drawing" ? a.kind : a.tool === "cover" ? "cover" : a.tool === "marker" ? "highlight" : "drawing");
/** The specks a dissolving finish line breaks into, swept left to right with it. */
const dust = Array.from({ length: 90 }, (_, i) => { const x = i / 90, r = (i * 37 % 17) / 17, q = (i * 53 % 23) / 23; return <i key={i} style={{ left: 8 + x * 84 + "%", top: `calc(50% + ${(q - 0.5) * 24}px)`, width: 2 + r * 4, height: 2 + r * 4, background: ["#f5d77a", "#2dd4bf", "#a78bfa", "#0c1424"][i % 4], animationDelay: x * 1.1 + r * 0.15 + "s", "--dx": 10 + q * 40 + "px", "--dy": -(14 + r * 46) + "px" } as React.CSSProperties} />; });
const markKey = (end: "s" | "f", l: LectureMark) => `${end}${l.from}-${l.to}|${l.title}`;
const CROSSED = "medquest.finish.crossed.v1";
const kinds: [Chip, string][] = [["highlight", "Highlights"], ["note", "Notes"], ["bookmark", "Bookmarks"], ["drawing", "Drawings"], ["cover", "Covers"]];

type Open = { id: string; name: string; doc: PDFDocumentProxy };
type Part = { page: number; rect: Rect };
type Selection = { text: string; rects: Rect[]; page: number; x: number; y: number; image?: string; more?: Part[] /* an area box that began on an earlier page */; picture?: boolean /* a tapped picture of the page */ };
type TopicDraft = { title: string; from: string; to: string };
const noDraft: TopicDraft = { title: "", from: "", to: "" };
const round4 = (n: number) => Math.round(n * 10000) / 10000;
/** Page-relative rect of a dragged box, whichever corner it was dragged from. */
const areaRect = (b: { x0: number; y0: number; x1: number; y1: number }): Rect => ({
  x: round4(Math.max(0, Math.min(b.x0, b.x1))), y: round4(Math.max(0, Math.min(b.y0, b.y1))),
  w: round4(Math.min(1, Math.abs(b.x1 - b.x0))), h: round4(Math.min(1, Math.abs(b.y1 - b.y0))),
});


/** Invisible words over a scanned page, so it can be selected like a normal PDF. Drawings misread as words are left out, and each word's box reaches
 *  the next word and the lines around it, so a drag that passes between words keeps selecting instead of jumping or selecting a big block. */
function paintWords(layer: HTMLElement, all: OcrWord[], w: number, h: number) {
  layer.replaceChildren();
  const words = columnOrder(cleanWords(all.filter(x => x.h < 0.06)), h / w); // stray tall marks read from pictures (also in pages read before this rule) are not words
  const spans = words.map(x => {
    const s = document.createElement("span"), line = x.h * h;
    s.textContent = x.t;
    s.className = "ocr-word";
    s.style.cssText = `left:${x.x * w}px;top:${x.y * h - line * 0.15}px;font-size:${line * 0.85}px;line-height:${line * 1.3}px`;
    layer.append(s, " ");
    return [s, x.w * w] as const;
  });
  const fits = spans.map(([s, target]) => target / Math.max(1, s.getBoundingClientRect().width)); // read widths first
  spans.forEach(([s], i) => {
    const x = words[i], next = words[i + 1], gap = next && next.l === x.l ? (next.x - (x.x + x.w)) * w : 0;
    s.style.transform = `scaleX(${fits[i]})`;
    if (gap > 0 && gap < 3 * x.h * h) s.style.paddingRight = gap / fits[i] + "px"; // in unscaled px: the scale shrinks it to the real gap
  });
}

/** The text position nearest to a point of the page: the spot under the pointer, or the closest word when the pointer is on white space. */
function textPointAt(layer: HTMLElement, x: number, y: number): { node: Node; offset: number } | null {
  const hit = document.caretRangeFromPoint?.(x, y);
  if (hit && layer.contains(hit.startContainer) && hit.startContainer.nodeType === Node.TEXT_NODE) return { node: hit.startContainer, offset: hit.startOffset };
  let best: { node: Node; offset: number } | null = null, near = Infinity;
  for (const sp of layer.querySelectorAll<HTMLElement>("span")) {
    const t = sp.firstChild;
    if (t?.nodeType !== Node.TEXT_NODE) continue;
    const r = sp.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = dx * dx + 4 * dy * dy; // lines matter more than columns
    if (d < near) { near = d; best = { node: t, offset: x < r.left + r.width / 2 ? 0 : (t.textContent ?? "").length }; }
  }
  return best;
}

/** The word on the same line as the pointer (it may be past the end of the line), or null between lines or outside the text. */
function textOnLine(layer: HTMLElement, x: number, y: number): { node: Node; offset: number } | null {
  let best: { node: Node; offset: number } | null = null, near = Infinity;
  for (const sp of layer.querySelectorAll<HTMLElement>("span")) {
    const t = sp.firstChild, r = sp.getBoundingClientRect();
    if (t?.nodeType !== Node.TEXT_NODE || y < r.top || y > r.bottom) continue;
    const dx = Math.max(r.left - x, 0, x - r.right);
    if (dx < near) { near = dx; best = { node: t, offset: x < r.left + r.width / 2 ? 0 : (t.textContent ?? "").length }; }
  }
  return best;
}

/** The characters of a page whose middle lies in a box of the screen; whole: complete words, those with half their letters or more in it. */
function wordsIn(sheet: Element, box: { left: number; right: number; top: number; bottom: number }, whole = false, lines = false) {
  const range = document.createRange();
  let text = "", low = -Infinity; // lines: keep the page's line breaks
  sheet.querySelectorAll<HTMLElement>(".textLayer span").forEach(sp => {
    const t = sp.firstChild, r = sp.getBoundingClientRect();
    if (t?.nodeType !== Node.TEXT_NODE || r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) return;
    const s = t.textContent ?? "", before = text.length;
    // A line wholly inside the box needs no letter-by-letter measuring, which stalls an iPad on a big box.
    const all = r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
    const isIn = (i: number) => {
      range.setStart(t, i); range.setEnd(t, i + 1);
      const c = range.getBoundingClientRect(), cx = (c.left + c.right) / 2, cy = (c.top + c.bottom) / 2;
      return cx >= box.left && cx <= box.right && cy >= box.top && cy <= box.bottom;
    };
    if (all) text += whole ? s + " " : s;
    else if (whole) for (const w of s.matchAll(/\S+/g)) { if ([...w[0]].filter((_, i) => isIn(w.index + i)).length * 2 >= w[0].length) text += w[0] + " "; }
    else for (let i = 0; i < s.length; i++) if (isIn(i)) text += s[i];
    if (lines && text.length > before) {
      if (before && r.top + r.height / 2 > low) text = text.slice(0, before) + "\n" + text.slice(before);
      low = r.bottom;
    }
    text += " ";
  });
  return (lines ? text.replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n") : text.replace(/\s+/g, " ")).trim();
}

/** A mouse or pen drag selects text up to the last word it reached: over white space the selection stays where it was until the button is released.
 *  Starting on white space anchors at the nearest word, not at the top of the page. A stylus takes whole words, and a tap of it takes one.
 *  With the "Select text" tool and the Finger button on, a finger does the same, and the page stays where it is. Otherwise touch, and double or triple clicks, keep the system behaviour. */
function startSelect(e: React.PointerEvent, layer = e.currentTarget as HTMLElement) {
  const finger = e.pointerType === "touch", stylus = e.pointerType === "pen" || finger, x0 = e.clientX, y0 = e.clientY; // a finger takes whole words, as a stylus does
  const root = layer.closest<HTMLElement>(".reader-scroll");
  if (finger && (!e.isPrimary || !root?.dataset.words || !root.dataset.finger)) return void layer.classList.add("selecting");
  layer.classList.add("selecting");
  addEventListener("pointerup", () => layer.classList.remove("selecting", "dragging"), { once: true });
  if (e.detail > 1) return;
  layer.classList.add("dragging"); // highlighter strokes over the words let the pointer through
  const from = textPointAt(layer, x0, y0), onWord = document.elementFromPoint(x0, y0) instanceof HTMLSpanElement;
  layer.classList.remove("dragging");
  if (!from) return;
  e.preventDefault();
  e.target.addEventListener("mousedown", m => m.preventDefault(), { once: true }); // the browser's own drag-selection would fight ours
  type Spot = NonNullable<ReturnType<typeof textPointAt>>;
  const wordEnd = ({ node, offset }: Spot, d: 1 | -1) => { const t = node.textContent ?? ""; while (stylus && /\S/.test(t[d > 0 ? offset : offset - 1] ?? " ")) offset += d; return offset; };
  const take = (to: Spot) => {
    const back = to.node === from.node ? to.offset < from.offset : !!(from.node.compareDocumentPosition(to.node) & Node.DOCUMENT_POSITION_PRECEDING);
    getSelection()?.setBaseAndExtent(from.node, wordEnd(from, back ? 1 : -1), to.node, wordEnd(to, back ? -1 : 1));
  };
  if (stylus && onWord) take(from); else getSelection()?.setBaseAndExtent(from.node, from.offset, from.node, from.offset);
  let focus: HTMLElement | null = from.node.parentElement;
  const move = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId || (!layer.classList.contains("dragging") && Math.hypot(m.clientX - x0, m.clientY - y0) < 4)) return; // a tap that shakes a little is still a tap
    layer.classList.add("dragging");
    const over = document.elementFromPoint(m.clientX, m.clientY), hit = over instanceof HTMLSpanElement && layer.contains(over) ? document.caretRangeFromPoint?.(m.clientX, m.clientY) : null; // the browser also reports the nearest text over white space
    const to = hit && layer.contains(hit.startContainer) && hit.startContainer.nodeType === Node.TEXT_NODE ? { node: hit.startContainer, offset: hit.startOffset } : (() => { const r = focus?.getBoundingClientRect(); return r && m.clientY >= r.top && m.clientY <= r.bottom ? textOnLine(layer, m.clientX, m.clientY) : null; })(); // past the end of the line being selected still counts
    // Safari may scroll to follow a selection made by the page itself: the page stays where the student has it.
    if (to) { const at = root?.scrollTop; focus = to.node.parentElement; take(to); if (root && root.scrollTop !== at) root.scrollTop = at!; } // no word under the pointer: keep the last selection
  };
  addEventListener("pointermove", move);
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, () => removeEventListener("pointermove", move), { once: true });
}

// Measuring a page's words for its text layer stalls a phone for a moment, so it waits until the book stops moving.
let scrolledAt = -1000;
const calm = async () => { while (performance.now() - scrolledAt < 200) await new Promise(r => setTimeout(r, 100)); };

/** One page's picture and text, drawn only while it is near the screen. */
function PageCanvas({ doc, n, hold, zoom, drawn, failed, ocrKey, found }: { doc: PDFDocumentProxy; n: number; hold: boolean; zoom: number; drawn: () => void; failed: () => void; ocrKey: string; found: (n: number, text: string) => void }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), text = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false), [reading, setReading] = useState<"" | "now" | "failed">(""), cb = useRef({ drawn, failed, found });
  cb.current = { drawn, failed, found };
  useEffect(() => {
    const el = box.current!;
    const root = el.closest<HTMLElement>(".reader-scroll")!;
    let seen = false;
    // While two fingers stretch the pages they seem to move in and out of reach: drawing then would stall the fingers, so it waits for the lift.
    const apply = () => { if (!root.dataset.pinching) setNear(seen); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; apply(); }, { root, rootMargin: "100% 0px" });
    io.observe(el);
    root.addEventListener("pinchend", apply);
    return () => { io.disconnect(); root.removeEventListener("pinchend", apply); };
  }, []);
  const shownNow = near || hold;
  useEffect(() => {
    const c = canvas.current!, t = text.current!;
    if (!shownNow) { c.width = c.height = 0; t.replaceChildren(); return; } // free the memory of pages far away
    let cancelled = false, task: RenderTask | undefined, layer: { cancel(): void } | undefined;
    (async () => {
      const pdf = await pdfjs();
      const p = await doc.getPage(n);
      if (cancelled) return;
      const viewport = p.getViewport({ scale: zoom }), ratio = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6 / (viewport.width * viewport.height))); // an iPad draws nothing on a larger canvas
      // Drawn aside, then shown at once: until then the page keeps its old picture, stretched, instead of flashing white.
      const fresh = document.createElement("canvas");
      fresh.width = Math.floor(viewport.width * ratio);
      fresh.height = Math.floor(viewport.height * ratio);
      task = p.render({ canvas: fresh, viewport, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined });
      t.replaceChildren();
      await task.promise;
      if (!cancelled) { c.width = fresh.width; c.height = fresh.height; c.getContext("2d")!.drawImage(fresh, 0, 0); }
      fresh.width = fresh.height = 0;
      await calm();
      if (cancelled) return;
      const tl = new pdf.TextLayer({ textContentSource: p.streamTextContent(), container: t, viewport });
      layer = tl;
      await tl.render();
      if (!cancelled) cb.current.drawn();
      // A scanned page has no text: read it on this device (once, then it is kept) and lay invisible words over the picture.
      const own = (t.textContent ?? "").trim();
      if (!cancelled && onlyPicture(own)) {
        setReading("now");
        try {
          let words = await cachedWords(ocrKey, n);
          if (!words) {
            words = (await readPicture(() => pictureOf(p), () => !cancelled)) ?? undefined;
            if (words?.length) cacheWords(ocrKey, n, words); // an empty answer may be a page that failed to draw: try again next time
          }
          setReading("");
          if (words && !cancelled && ocrText(words).length > own.length) { paintWords(t, words, viewport.width, viewport.height); cb.current.found(n, ocrText(words)); }
        } catch (e) { console.warn("ocr", e); setReading("failed"); } // the page stays a picture: Select an area still works
      }
    })().catch(e => { if (!cancelled && e?.name !== "RenderingCancelledException") cb.current.failed(); });
    return () => { cancelled = true; task?.cancel(); layer?.cancel(); };
  }, [shownNow, doc, n, zoom, ocrKey]);
  return <div ref={box} className="page-fill"><canvas ref={canvas} /><div className="textLayer" ref={text} onPointerDown={e => startSelect(e)} />{reading && <small className="ocr-badge">{i18n(reading === "now" ? "Reading the text…" : "The text of this page could not be read. Use Select an area.")}</small>}</div>;
}

export default function Reader({
  side, swap, ask, level, jump, initialFile, initialPage, remember, chat, toggleChat, active = true, children,
}: {
  /** False while the Professor AI page is hidden: the first book is opened (and pdf.js downloaded) only once it is shown. */
  active?: boolean;
  side: "left" | "right";
  swap: () => void;
  ask: (c: ReaderContext) => void;
  level: Level;
  jump?: { page: number; n: number };
  initialFile?: string;
  initialPage?: number;
  remember: (fileId: string, name: string) => void;
  /** Whether the chat column is shown beside the book. */
  chat: boolean;
  toggleChat: () => void;
  /** Floating Professor AI card drawn over the page. */
  children?: React.ReactNode;
}) {
  const [file, setFile] = useState<Open | null>(null),
    [files, setFiles] = useState<FileInfo[]>([]),
    [page, setPage] = useState(1),
    [zoom, setZoom] = useState(1),
    [error, setError] = useState(""),
    [notes, setNotes] = useState<Annotation[]>([]),
    [inkPage, setInkPage] = useState<Note | null>(null), // the notebook is open, starting at this page
    [shown, setShown] = useState<Set<Chip>>(() => new Set(kinds.map(k => k[0]))),
    [panel, setPanel] = useState<"" | "files" | "search" | "list" | "topics" | "voice">(""),
    [query, setQuery] = useState(""),
    [texts, setTexts] = useState<string[]>([]),
    [hit, setHit] = useState(0),
    [selection, setSelection] = useState<Selection | null>(null),
    [queue, setQueue] = useState<Quote[]>([]),
    [draw, setDraw] = useState(false),
    [area, setArea] = useState(false),
    [full, setFull] = useState(false), // book fills the screen (browser fullscreen where allowed) // "Select an area": drag a box, for scanned pages with no text layer
    [box, setBox] = useState<{ n: number; x0: number; y0: number; x1: number; y1: number } | null>(null),
    [ink, setInk] = useState(() => readInk().ink ?? "#ff5d73"),
    [tool, setTool] = useState<PageTool>("pen"),
    [rail, setRail] = useState(() => readRail() === "open"), // the left bar with topics, highlights and search
    [coverInk, setCoverInk] = useState(() => readInk().coverInk ?? COVER_INK),
    [favs, setFavs] = useState(readFavs), // pens and highlighters kept for one tap
    [favsOpen, setFavsOpen] = useState(innerWidth > 600),
    [popped, setPopped] = useState<{ tool: PageTool; k: number } | null>(null), // the tool that came back by itself, shown for a moment
    [picking, setPicking] = useState(false), // the stylus selects words, as a mouse does, instead of writing
    [picked, setPicked] = useState<{ n: number; ids: Set<string> } | null>(null), // what the lasso caught
    [moveBy, setMoveBy] = useState<Pt>([0, 0]),
    [typing, setTyping] = useState<Drawing | null>(null), // the text box being written
    [beams, setBeams] = useState<{ id: string; n: number; pts: Pt[]; color: string; width: number }[]>([]),
    [pic, setPic] = useState<string | null>(null), // the uploaded picture being moved or resized
    [picLive, setPicLive] = useState<{ id: string; points: [[number, number], [number, number]] } | null>(null),
    [sheet, setSheet] = useState<"" | "words" | "pen" | "erase" | "tr" | "marker" | "shape" | "text" | "cover" | "image" | "lasso" | "laser" | "fill">(""),
    [penTab, setPenTab] = useState<"basic" | "adv">("basic"),
    [voicePct, setVoicePct] = useState<number | null>(null),
    [tr, setTr] = useState(readTr), // page translator settings
    [lasso, setLasso] = useState<{ n: number; pts: [number, number][] } | null>(null),
    [result, setResult] = useState<{ n: number; r: Rect; text?: string; source?: string; error?: string; showSource?: boolean } | null>(null),
    [areaTr, setAreaTr] = useState(false), // the area box translates instead of opening the selection menu // settings sheet under the draw strip
    [pen, setPen] = useState(readPen), // pen helper: smoothing level, eraser mode and size, auto switch back, scribble to erase

    [penW, setPenW] = useState(() => readInk().penW ?? 0.004),
    [revealed, setRevealed] = useState<Set<string>>(new Set()), // covers the student has opened while studying (not saved: they close again on reload)
    [openChapters, setOpenChapters] = useState<Set<string>>(new Set()), // contents chapters unfolded in the Book topics panel
    [closedChapters, setClosedChapters] = useState<Set<string>>(new Set()), // ... and ones folded by hand even though the current page is inside
    [openGroups, setOpenGroups] = useState<Set<string>>(new Set()), // folded topics and pages of the Covers list
    [mark, setMark] = useState<{ id: string; n: number; x: number; y: number; text: string } | null>(null), // what a clicked marker covers
    [editing, setEditing] = useState<{ id: string; value: string } | null>(null),
    [filter, setFilter] = useState<Chip | "all">("all"),
    [ownTints, setOwnTints] = useState(readTints), [tintEdit, setTintEdit] = useState(false), [newTint, setNewTint] = useState({ color: "#ff8a3d", name: "" }),
    [colors, setColors] = useState<Set<string>>(new Set()), // empty: every highlight colour
    [dragging, setDragging] = useState(false),
    [dims, setDims] = useState<[number, number][]>([]), // every page's size at zoom 1, read in the background
    [notice, setNotice] = useState(""),
    [pending, setPending] = useState<{ side: "front" | "back"; text: string; page: number; image?: string } | null>(null), // half-made flashcard
    [pasteBox, setPasteBox] = useState(false),
    [nbDrop, setNbDrop] = useState<File | null>(null), // a lifted picture on its way to the notebook
    [cardPick, setCardPick] = useState(false), // the popup's Flashcard button is open (Front / Back)
    [newDeck, setNewDeck] = useState(false), // typing a new deck name instead of picking one
    [homeTip, setHomeTip] = useState(false),
    [barOff, setBarOff] = useState(false), // full screen with the top bar hidden
    [cardMeta, setCardMeta] = useState({ subject: "", lecture: "" }), // which subject and lecture the new card belongs to (filled in from the book, editable)
    [book, setBook] = useState<Book | null>(null),
    [outline, setOutline] = useState<{ title: string; page: number }[]>([]),
    [topicDraft, setTopicDraft] = useState<TopicDraft>(noDraft),
    [shownIndex, setShownIndex] = useState(0); // 0: all topics, otherwise an index page
  const scroller = useRef<HTMLDivElement>(null),
    stroke = useRef<Drawing | null>(null),
    pendingGo = useRef<number | null>(null), // page to scroll to once every page's size is known
    anchor = useRef({ page: 1, frac: 0 }), // where we are in the page, to stay put when the zoom changes
    current = useRef<PDFDocumentProxy | null>(null),
    needsFit = useRef(false);
  const [liveN, setLiveN] = useState(0), liveInk = useRef<{ now: Live | null; draw: () => void }>({ now: null, draw: () => {} });
  function setLive(pts: Pt[], press?: number[]) { liveInk.current.now = stroke.current && pts.length ? { st: stroke.current, pts, press } : null; liveInk.current.draw(); }


  // ---- files ----
  async function refreshFiles() {
    try { setFiles((await studentFiles()).filter(f => !questionsOnly(f.id))); } catch { setFiles([]); }
  }
  async function show(id: string, name: string, bytes: ArrayBuffer, at?: number) {
    started.current = true;
    setError("");
    try {
      const doc = await openPdf(bytes);
      current.current?.loadingTask.destroy();
      current.current = doc;
      const state = readState(id);
      setFile({ id, name, doc });
      const start = Math.min(at ?? state?.page ?? 1, doc.numPages);
      setPage(start);
      setZoom(state?.zoom ?? 1);
      setDims([]);
      pendingGo.current = start;
      if (scroller.current) scroller.current.scrollTop = 0;
      needsFit.current = !state;
      setSelection(null);
      setQueue([]);
      setPanel("");
      remember(id, name);
      pageTexts(doc).then(async t0 => {
        let t = t0;
        setTexts(t);
        // A scanned book has no text to find its contents in: read its first pages on this device.
        if (looksScanned(t) && !readBook(id)?.indexes) {
          setNotice("This book is scanned. Reading its first pages to find the contents…");
          t = await readFront(doc, id, t).catch(() => t0);
          setTexts(t);
          setNotice("");
        }
        // No topics yet (or only ones read automatically before indexes were named): use every index page in the book.
        const b = readBook(id), found = findIndexPages(t);
        const groups = indexGroups(found);
        // indexes saved by an older version (one per page, never renamed) are grouped again
        const stale = !!b?.indexes && b.indexes.length > groups.length && b.indexes.every(i => /^Index \d+$/.test(i.name));
        if (found.length && (stale || (!b?.indexes && (b?.topics ?? []).every(x => x.id.startsWith("T-outline-")))))
          saveBook({ fileId: id, fileName: name, read: b?.read ?? [], indexes: groups.map((g, n) => ({ page: g[0], name: indexName(t, g[0], `Index ${n + 1}`) })),
            topics: [...(stale ? b!.topics.filter(x => !x.index && !x.id.startsWith("T-outline-")) : []), ...topicsFromIndexes(found, t)].sort((x, y) => x.from - y.from) });
      }, () => setTexts([]));
      const saved = readBook(id);
      setBook(saved);
      setTopicDraft(noDraft);
      setShownIndex(0);
      outlineEntries(doc).then(entries => {
        setOutline(entries);
        // First open of a book with its own contents: list them as topics straight away.
        if (!readBook(id)?.topics.length && entries.length) saveBook({ fileId: id, fileName: name, read: saved?.read ?? [], topics: topicsFromOutline(entries, doc.numPages) });
      }, () => setOutline([]));
      setInkPage(null);
      setNotes(await listAnnotations(id).catch(() => { setNotice("Could not read what is saved on this device. Close the app fully and open it again."); return []; }));
    } catch (e) {
      console.error("Reader: PDF open failed", e);
      setError("This file could not be opened as a PDF." + (e instanceof Error && e.message ? ` (${e.message})` : ""));
    }
  }
  async function openStored(id: string, at?: number) {
    if (questionsOnly(id)) return;
    const f = await loadFile(id).catch(() => undefined);
    if (f) await show(f.id, f.name, f.bytes, at);
    else setError("That file is no longer saved in this browser.");
  }
  async function upload(f: File) {
    if (f.type && f.type !== "application/pdf") { setError("Choose a PDF file."); return; }
    try { await checkPdf(f); } catch (e) { setError((e as Error).message); return; }
    try {
      const saved = await saveFile(f);
      // Every saved book is in the Library too (and so in Study Plan); the student can move it to a subject there.
      try { if (!readShelf(localStorage)[saved.id]) shelve(localStorage, [saved.id], { subject: "Unsorted", shelf: "study" }); } catch { /* storage blocked */ }
      await show(saved.id, saved.name, saved.bytes);
      refreshFiles();
    } catch {
      // Storage can be full or blocked; still open it for this session.
      await show(`${f.name}:${f.size}:${f.lastModified}`, f.name, await f.arrayBuffer());
      setNotice("Opened for this session only: the browser refused to save it.");
    }
  }
  const [ticked, setTicked] = useState(0), lectures = useMemo(() => lectureMarks(file?.id), [file?.id, active, ticked]); // re-read when the student comes back to this page after editing a plan
  // A lecture starts at its own heading, and ends where another lecture's heading begins; without one, at the page's edge.
  // The headings win over the typed page numbers when they are a page out.
  const [lineAt, setLineAt] = useState<Record<string, { n: number; y: number }>>({});
  useEffect(() => {
    let live = true;
    setLineAt({});
    if (!file) return;
    void (async () => {
      const out: Record<string, { n: number; y: number }> = {}, read = new Map<number, PageLine[]>();
      const linesOf = async (n: number) => {
        if (n < 1 || n > file.doc.numPages) return [];
        if (!read.has(n)) {
          const p = await file.doc.getPage(n), view = p.getViewport({ scale: 1 }), rows = new Map<number, PageLine>();
          for (const i of (await p.getTextContent()).items) if ("str" in i && i.str.trim()) {
            const key = Math.round(i.transform[5]), y = (view.convertToViewportPoint(i.transform[4], i.transform[5])[1] - i.height) / view.height;
            rows.set(key, { text: (rows.get(key)?.text ?? "") + i.str, y });
          }
          read.set(n, [...rows.values()]);
        }
        return read.get(n)!;
      };
      for (const l of lectures) {
        for (const n of [l.from, l.from + 1, l.from - 1]) {
          const y = headingAt(await linesOf(n), l.title);
          if (y !== undefined) { out[markKey("s", l)] = { n, y }; break; }
        }
        // It ends where another lecture's heading begins, on its last page or the one after.
        for (const n of [l.to, l.to + 1]) {
          const lines = await linesOf(n);
          const y = lectures.filter(o => o.title !== l.title).map(o => headingAt(lines, o.title)).filter(y => y !== undefined && y > 0.12).sort((a, b) => a! - b!)[0];
          if (y !== undefined) { out[markKey("f", l)] = { n, y }; break; }
        }
      }
      if (live) setLineAt(out);
    })().catch(() => {});
    return () => { live = false; };
  }, [file, lectures]);
  const markPage = (end: "s" | "f", l: LectureMark) => lineAt[markKey(end, l)]?.n ?? (end === "s" ? l.from : l.to);
  const atLine = (key: string, up = 19) => (key in lineAt ? { top: `max(2px, calc(${(lineAt[key].y * 100).toFixed(2)}% - ${up}px * var(--k)))`, bottom: "auto" } : undefined);
  // A finish that shares its spot with the next lecture's start moves up, so both pills show.
  const clash = (key: string) => key in lineAt && lectures.some(o => { const s = lineAt[markKey("s", o)]; return s && s.n === lineAt[key].n && Math.abs(s.y - lineAt[key].y) < 0.03; });
  // A tapped finish line is celebrated once, then stays away on this device.
  const [crossed, setCrossed] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(CROSSED) || "[]"); } catch { return []; } });
  const [party, setParty] = useState<{ key: string; title: string }>();
  // Where the finished page ends: the decorations come to rest there, and move with the page.
  const floor = useRef<Pick<HTMLElement, "getBoundingClientRect">>(null);
  const [falling, setFalling] = useState(false); // the line fades away first, then the decorations fall
  useEffect(() => {
    setFalling(false);
    if (!party) return;
    const fall = setTimeout(() => { setFalling(true); setCrossed(c => { const next = [...c, party.key]; try { localStorage.setItem(CROSSED, JSON.stringify(next)); } catch { /* storage full or blocked: it returns next visit */ } return next; }); }, 2100);
    const end = setTimeout(() => setParty(undefined), 12100);
    return () => { clearTimeout(fall); clearTimeout(end); };
  }, [party]);
  const started = useRef(false);
  useEffect(() => {
    refreshFiles();
    return () => { current.current?.loadingTask.destroy(); };
  }, []);
  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    if (initialFile && initialFile !== OLD_SAMPLE) openStored(initialFile, initialPage);
  }, [active]);
  useEffect(() => {
    const open = (e: Event) => { const r = bookRequest((e as CustomEvent<OpenBook>).detail); if (questionsOnly(r.id)) { setTimeout(() => practise(r.id)); return; } openStored(r.id, r.page); refreshFiles(); }; // after the sender has set the page
    window.addEventListener(OPEN_BOOK, open);
    return () => window.removeEventListener(OPEN_BOOK, open);
  });

  // ---- pages ----
  // Every page is laid out in one scrolling column. Sizes are read first so the scrollbar is right; pages are drawn only near the screen.
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    const out: [number, number][] = [];
    (async () => {
      for (let i = 1; i <= file.doc.numPages; i++) {
        const v = (await file.doc.getPage(i)).getViewport({ scale: 1 });
        if (cancelled) return;
        out.push([v.width, v.height]);
        if (i === 1 && needsFit.current) { needsFit.current = false; fit(); }
        if (i === 1 || i % 40 === 0 || i === file.doc.numPages) setDims([...out]);
      }
    })().catch(() => { if (!cancelled) setError("This book's pages could not be read."); });
    return () => { cancelled = true; };
  }, [file]);
  const sheetAt = (n: number) => scroller.current?.querySelector<HTMLElement>(`.sheet[data-page="${n}"]`);
  function scrollToPage(n: number) {
    const el = sheetAt(n);
    if (el && scroller.current) scroller.current.scrollTop = el.offsetTop - 8;
  }
  useEffect(() => {
    if (pendingGo.current === null || !file || dims.length < file.doc.numPages) return;
    const n = pendingGo.current;
    pendingGo.current = null;
    requestAnimationFrame(() => scrollToPage(n));
  }, [dims, file]);
  // The page at the top of the screen is the current page.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !file) return;
    let raf = 0;
    const onScroll = () => {
      scrolledAt = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        // A hidden reader measures every page at 0: that read as "at the end" and lost the place.
        if (pendingGo.current !== null || !el.clientHeight) return;
        const sheets = el.querySelectorAll<HTMLElement>(".sheet");
        if (!sheets.length) return;
        const y = el.scrollTop + el.clientHeight * 0.3;
        let lo = 0, hi = sheets.length - 1;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (sheets[mid].offsetTop <= y) lo = mid; else hi = mid - 1; }
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) lo = sheets.length - 1;
        anchor.current = { page: lo + 1, frac: (el.scrollTop - sheets[lo].offsetTop) / Math.max(1, sheets[lo].offsetHeight) };
        setPage(lo + 1);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    // Shown again after being hidden: go back to the same spot, some browsers forget it.
    let gone = false;
    const shown = new ResizeObserver(() => {
      if (!el.clientHeight) { gone = true; return; }
      if (!gone) return;
      gone = false;
      const s = el.querySelector<HTMLElement>(`.sheet[data-page="${anchor.current.page}"]`);
      if (s) el.scrollTop = s.offsetTop + anchor.current.frac * s.offsetHeight;
    });
    shown.observe(el);
    return () => { cancelAnimationFrame(raf); shown.disconnect(); el.removeEventListener("scroll", onScroll); };
  }, [file]);
  // Zoom changes every page's height: stay at the same place on the same page.
  useLayoutEffect(() => {
    if (pinched.current) { holdSpot(pinched.current); pinched.current = null; return; }
    const el = sheetAt(anchor.current.page);
    if (el && scroller.current && pendingGo.current === null) scroller.current.scrollTop = el.offsetTop - 8 + anchor.current.frac * el.offsetHeight;
  }, [zoom]);

  // Two fingers zoom the page around the spot between them. While they move, the pages near it are only stretched; they are drawn again on the lift.
  type Spot = { n: number; u: number; v: number; x: number; y: number }; // a point of page n (shares of its size) and where it is on the screen
  const pinched = useRef<Spot | null>(null), zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  /** Scrolls so that the point of the page is at its place on the screen. */
  function holdSpot(p: Spot) {
    const r = sheetAt(p.n)?.getBoundingClientRect(), el = scroller.current;
    if (r && el) { el.scrollLeft += r.left + p.u * r.width - p.x; el.scrollTop += r.top + p.v * r.height - p.y; }
  }
  useEffect(() => {
    const el = scroller.current!;
    let from: { gap: number; spot: Spot; sheets: HTMLElement[]; on: boolean; f: number } | null = null;
    // After a pinch a finger left on the glass must not scroll: a scroll that began at the old size lands hundreds of pages away.
    let held = false;
    const look = ([a, b]: TouchList | Touch[]) => ({ gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) { end(); return; }
      if (hand.current?.type === "pen" || [...e.touches].some(t => (t as Touch & { touchType?: string }).touchType === "stylus" || !el.contains(t.target as Node))) return;
      const { gap, x, y } = look(e.touches), all = [...el.querySelectorAll<HTMLElement>(".sheet")];
      const i = all.findIndex(s => s.getBoundingClientRect().bottom + 12 > y);
      if (i < 0 || !gap) return;
      const r = all[i].getBoundingClientRect();
      from = { gap, spot: { n: i + 1, u: (x - r.left) / r.width, v: (y - r.top) / r.height, x, y }, sheets: all.slice(Math.max(0, i - 4), i + 5), on: false, f: 1 };
    };
    const move = (e: TouchEvent) => {
      if (held && e.cancelable) e.preventDefault();
      if (!from || e.touches.length !== 2) return;
      if (hand.current?.type === "pen") { end(); return; } // the pen came down: those were a palm
      if (e.cancelable) e.preventDefault();
      const { gap, x, y } = look(e.touches), { spot, sheets } = from;
      if (!from.on) { if (Math.abs(gap - from.gap) < 16) return; from.on = true; from.gap = gap; held = true; el.style.overflow = "hidden"; /* also stops a glide already under way */ if (hand.current) { hand.current = null; dropStroke(); } /* the first finger was starting a line: it is a pinch */ setSelection(null); getSelection()?.removeAllRanges(); el.dataset.pinching = "1"; for (const s of sheets) s.style.willChange = "transform"; } // a resting hand is no pinch
      const f = from.f = Math.min(4 / zoomNow.current, Math.max(0.4 / zoomNow.current, gap / from.gap)), box = el.getBoundingClientRect();
      Object.assign(spot, { x, y });
      const left = (s: HTMLElement) => box.left + s.offsetLeft - el.scrollLeft, top = (s: HTMLElement) => box.top + s.offsetTop - el.scrollTop, on = sheetAt(spot.n)!;
      const X = left(on) + spot.u * on.offsetWidth, Y = top(on) + spot.v * on.offsetHeight;
      for (const s of sheets) { s.style.transformOrigin = "0 0"; s.style.transform = `translate(${x + f * (left(s) - X) - left(s)}px, ${y + f * (top(s) - Y) - top(s)}px) scale(${f})`; }
    };
    const end = () => {
      const p = from; from = null;
      if (!p?.on) return;
      for (const s of p.sheets) s.style.transform = s.style.transformOrigin = s.style.willChange = "";
      const z = Math.min(4, Math.max(0.4, Math.round(zoomNow.current * p.f * 100) / 100));
      if (z === zoomNow.current) holdSpot(p.spot); else { pinched.current = p.spot; setZoom(z); }
      // two frames: the pages have their new size and place by then
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.overflow = "";
        holdSpot(p.spot); // again, in case the browser moved the page meanwhile
        delete el.dataset.pinching; el.dispatchEvent(new Event("pinchend"));
      }));
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    const lift = (e: TouchEvent) => { end(); if (!e.touches.length) held = false; };
    el.addEventListener("touchend", lift); el.addEventListener("touchcancel", lift);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", lift); el.removeEventListener("touchcancel", lift); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember page and zoom per file.
  useEffect(() => {
    if (file && !needsFit.current) writeState(file.id, { page, zoom, scroll: 0 }); // before the first fit there is no zoom to keep: saving it made a book opened twice in a row skip the fit
  }, [file, page, zoom]);

  useEffect(() => { if (jump && file) go(jump.page); }, [jump]);

  // ---- navigation ----
  const pages = file?.doc.numPages ?? 0;
  function go(n: number) {
    if (!file) return;
    const next = Math.min(Math.max(1, n), pages);
    setSelection(null);
    if (dims.length < pages) { pendingGo.current = next; setPage(next); return; } // sizes still loading: scroll when they are known
    setPage(next);
    anchor.current = { page: next, frac: 0 };
    scrollToPage(next);
  }
  function zoomBy(f: number) { setZoom(z => Math.min(4, Math.max(0.4, Math.round(z * f * 100) / 100))); }
  async function fit() {
    if (!file || !scroller.current) return;
    const p = await file.doc.getPage(page);
    const w = p.getViewport({ scale: 1 }).width;
    setZoom(Math.max(0.4, Math.min(4, Math.floor(((scroller.current.clientWidth - 32) / w) * 100) / 100)));
  }

  // ---- fullscreen ----
  const section = useRef<HTMLElement>(null);
  function toggleFull() {
    if (full) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setFull(false); return; }
    setFull(true);
    // On an iPad a swipe down leaves the browser's own full screen, so scrolling up threw the student out of the book. No page can switch that off:
    // there, as on an iPhone (which has none), the CSS class alone fills the window and only the button leaves it.
    if (!isApplePad()) { section.current?.requestFullscreen?.().catch(() => {}); return; }
    // Safari's own bars go only when the site is opened from the Home Screen.
    if (!matchMedia("(display-mode: standalone)").matches) try { setHomeTip(!localStorage.getItem(homeKey)); } catch { /* storage blocked: no tip on every press */ }
  }
  useEffect(() => { if (!full) { setBarOff(false); setHomeTip(false); } }, [full]);
  useEffect(() => { // Safari can cut the top of a fixed layer while the page behind it is scrolled
    if (!full) return;
    const y = scrollY;
    scrollTo(0, 0);
    return () => scrollTo(0, y);
  }, [full]);
  // On a phone the pen and the area tools take the whole window, so nothing around the page moves under the finger.
  useEffect(() => { if ((draw || area) && isPhone() && !document.querySelector(".tour")) setFull(true); } /* the tour's card would be behind it */, [draw, area]);
  useEffect(() => {
    if (!full) return;
    const onChange = () => { if (!document.fullscreenElement) setFull(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    document.addEventListener("fullscreenchange", onChange);
    addEventListener("keydown", onKey);
    return () => { document.removeEventListener("fullscreenchange", onChange); removeEventListener("keydown", onKey); };
  }, [full]);
  const fullOnce = useRef(false);
  useEffect(() => {
    if (!fullOnce.current) { fullOnce.current = true; return; } // keep the remembered zoom on first render
    if (isPhone()) return; // the width hardly changes there: keep the student's zoom
    const t = setTimeout(fit, 150); // refit the page to the new width
    return () => clearTimeout(t);
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- topics ----
  function saveBook(b: Book) { setBook(b); writeBook(b); }
  // A page that stays open READ_AFTER_MS counts as read (Focus Laboratory counts it for the session).
  useEffect(() => {
    if (!file || !active) return;
    const t = setTimeout(() => {
      if (document.visibilityState !== "visible" || !active) return;
      markRead(file.id, file.name, page);
      setBook(readBook(file.id));
    }, READ_AFTER_MS);
    return () => clearTimeout(t);
  }, [file, page, active]);
  const visit = useRef<() => [number, number]>(() => [0, 0]);
  /** Pages of a lecture still short of their reading time; 0 also when its study sessions are already ticked. */
  function unread(l: LectureMark, fresh = lectures) {
    if (!file || (l.done && l.planned)) return 0;
    const seen = readPageTimes(file.id), [on, secs] = visit.current();
    seen[on] = (seen[on] ?? 0) + secs;
    return pagesLeft(fresh.filter(o => o.title === l.title), seen);
  }
  const activeRef = useRef(active), [timing, setTiming] = useState(false);
  activeRef.current = active;
  // Time on each page (while the tab is visible) feeds the Study Plan's pace.
  useEffect(() => {
    if (!file) return;
    // The clock stops the moment the student leaves Professor AI (another page of the site) and resumes on return; away more than 3 minutes drops that unfinished visit.
    // A hidden tab or an app beside the site does not stop it by itself: only stillness does.
    // It also counts only while the student does something (move, touch, pen, highlight, scroll, key): 4 minutes without any and this visit's time is wiped.
    let secs = 0, away = 0, last = Date.now();
    visit.current = () => [page, secs]; // the page still open is not saved yet
    const seen = () => { last = Date.now(); }, evs = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"];
    evs.forEach(e => document.addEventListener(e, seen, { capture: true, passive: true }));
    let prev = Date.now();
    const t = setInterval(() => {
      const now = Date.now(), dt = Math.min(now - prev, 70000) / 1000, idle = now - last;
      prev = now;
      // The page may sit beside another app or tab (chat, notes): then it is not focused and the student gets 10 minutes of stillness instead of 4.
      const limit = document.visibilityState === "visible" && document.hasFocus() ? 240000 : 600000, counting = activeRef.current && idle < limit;
      setTiming(counting);
      if (idle >= limit) secs = 0; // too long without any movement: this unfinished visit is wiped
      if (activeRef.current) { away = 0; if (counting) secs += dt; } else if ((away += dt) > 180) secs = 0;
    }, 1000);
    return () => { clearInterval(t); evs.forEach(e => document.removeEventListener(e, seen, true)); addPageTime(file.id, page, secs); };
  }, [file, page]);
  const topics = book?.topics ?? [];
  const lecture = (n: number) => topicAt(topics, n)?.title;
  /** Where in the book a page is, from the contents: i18n("Chapter › Topic"), or "Front pages" before the first topic. */
  const whereIs = (n: number) => { const t = topicAt(topics, n); return t ? (t.chapter ? `${t.chapter} › ${t.title}` : t.title) : topics.length && n < Math.min(...topics.map(x => x.from)) ? i18n("Front pages") : ""; };
  useEffect(() => { try { localStorage.setItem(penKey, JSON.stringify(pen)); } catch { /* storage blocked */ } }, [pen]);
  const indexes = book?.indexes ?? [];
  /** Saves the book's indexes and rebuilds their topics; topics added by hand stay. */
  function saveIndexes(list: BookIndex[], pages = texts) {
    if (!file) return;
    list = [...list].sort((a, b) => a.page - b.page);
    const own = topics.filter(t => !t.index && !t.id.startsWith("T-outline-"));
    saveBook({ fileId: file.id, fileName: file.name, read: book?.read ?? [], indexes: list,
      topics: [...own, ...topicsFromIndexes(list.flatMap(i => { if (i.pages) return i.pages; const all = findIndexPages(pages), run = [i.page]; for (let n = all.find(p => p > run.at(-1)! && p - run.at(-1)! <= 3); n; n = all.find(p => p > run.at(-1)! && p - run.at(-1)! <= 3)) run.push(n); return run; }), pages)].sort((a, b) => a.from - b.from) });
  }
  /** Adds this page as one more index of the book, and shows its topics. */
  async function readIndexPage(at: number) {
    let t = texts;
    if (file && looksScanned(t)) {
      setNotice("Reading the pages after the index…");
      t = await readAhead(file.doc, file.id, t, at).catch(() => texts);
      setTexts(t);
      setNotice("");
    }
    if (!indexes.some(i => i.page === at)) saveIndexes([...indexes, { page: at, name: indexName(t, at, `Index ${indexes.length + 1}`) }], t);
    setShownIndex(at);
  }
  const [range, setRange] = useState({ from: "", to: "" });
  /** The student names the pages of an index (one or more): they are read (OCR for a scanned book) and become one index. */
  async function readRange() {
    const total = file?.doc.numPages ?? 0, from = Number(range.from) || page, to = Math.min(Number(range.to) || from, from + 7, total);
    if (!file || !from || from > total || to < from) return;
    let t = texts;
    if (looksScanned(t)) {
      setNotice("Reading the index pages carefully… this takes a moment.");
      t = await readAhead(file.doc, file.id, t, from - 1, to - from + 1, true).catch(() => texts);
      setTexts(t);
      setNotice("");
    }
    const pages = Array.from({ length: to - from + 1 }, (_, k) => from + k);
    saveIndexes([...indexes.filter(i => !pages.includes(i.page)), { page: from, pages, name: indexName(t, from, `Index ${indexes.length + 1}`) }], t);
    setShownIndex(from); setRange({ from: "", to: "" });
  }
  // index pages read so far (OCR reads scanned pages as they are seen) that are not saved yet: stay offered while scrolling
  const newIndexes = indexGroups(findIndexPages(texts)).filter(g => !g.some(p => indexes.some(i => Math.abs(i.page - p) <= 3)));
  const [topicQuery, setTopicQuery] = useState(""), [sureDel, setSureDel] = useState("");
  const q = topicQuery.trim().toLowerCase();
  const shownTopics = (shownIndex ? topics.filter(t => t.index === shownIndex) : topics)
    .filter(t => !q || t.title.toLowerCase().includes(q) || (t.chapter ?? "").toLowerCase().includes(q));
  const chosenIndex = indexes.find(i => i.page === shownIndex);
  function addTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    const title = topicDraft.title.trim(), from = Math.min(pages, Math.max(1, +topicDraft.from || 0));
    if (!title || !from) return;
    // No end page given: run until the next topic starts, or to the end of the book.
    const next = topics.map(t => t.from).filter(p => p > from).sort((a, b) => a - b)[0];
    const to = Math.min(pages, Math.max(from, +topicDraft.to || (next ? next - 1 : pages)));
    const b = book ?? { fileId: file.id, fileName: file.name, topics: [], read: [] };
    saveBook({ ...b, topics: [...b.topics, { id: topicId(), title, from, to }].sort((x, y) => x.from - y.from) });
    setTopicDraft(noDraft);
  }

  // The panel width changes when the chat opens or closes: fit the page again.
  const firstChat = useRef(true);
  useEffect(() => {
    if (firstChat.current) { firstChat.current = false; return; }
    fit();
  }, [chat]);

  // ---- search ----
  const matches = useMemo(() => searchPages(texts, query), [texts, query]);
  function markHits() {
    const q = query.trim().toLowerCase();
    scroller.current?.querySelectorAll(".textLayer span").forEach(s => s.classList.toggle("search-hit", q.length > 1 && !!s.textContent?.toLowerCase().includes(q)));
  }
  useEffect(markHits, [query]);
  function step(d: number) {
    if (!matches.length) return;
    const i = (hit + d + matches.length) % matches.length;
    setHit(i);
    go(matches[i].page);
  }

  /** A scanned page was read: its text joins search and the AI's page context. */
  function foundText(n: number, text: string) { setTexts(l => (!onlyPicture(l[n - 1] ?? "") ? l : Object.assign([...l], { [n - 1]: text }))); }

  // ---- selection ----
  function captureSelection() {
    const sel = getSelection();
    if (draw || area || !sel || sel.isCollapsed || !sel.rangeCount) return;
    if (scroller.current?.querySelector(".textLayer.dragging")) return; // the menu waits for the lift, or it lands under the pencil
    const range = sel.getRangeAt(0), node = range.commonAncestorContainer;
    const t = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(".textLayer"), s = t?.closest<HTMLElement>(".sheet");
    if (!t || !s) return; // not inside one page's text
    const n = +s.dataset.page!;
    // Words read from a scan are placed one by one, and the browser drops the spaces between them: take the text itself.
    const text = (t.querySelector(".ocr-word") ? range.cloneContents().textContent ?? "" : sel.toString()).replace(/\s+/g, " ").trim();
    if (!text) return;
    const box = s.getBoundingClientRect(), rects = [...range.getClientRects()];
    const last = rects.filter(r => r.width > 0.5).at(-1); // a triple click ends in an empty rect at the next block: skip it
    if (selection?.text !== text) setCardPick(false); // the same selection firing again must not close the Flashcard choice
    setSelection({
      text, page: n,
      rects: normalizeRects(rects, box),
      x: Math.max(8, Math.min((last?.right ?? box.left) - box.left - 140, box.width - 290)),
      y: (last?.bottom ?? box.top) - box.top + 8,
    });
  }
  function clearSelection() { setSelection(null); setCardPick(false); getSelection()?.removeAllRanges(); }
  // Touch screens select by long-press and drag handles, with no pointerup at the end: follow selectionchange.
  const capture = useRef(captureSelection);
  capture.current = captureSelection;
  useEffect(() => {
    let timer = 0;
    const onChange = () => { clearTimeout(timer); timer = window.setTimeout(() => capture.current(), 400); };
    document.addEventListener("selectionchange", onChange);
    return () => { clearTimeout(timer); document.removeEventListener("selectionchange", onChange); };
  }, []);

  // The first-run tour opens the panel or tool it is talking about.
  useEffect(() => {
    const show = (e: Event) => {
      const { panel = "", tool, sheet, side } = (e as CustomEvent<ReaderShow>).detail, draws = tool !== "words" && tool !== "translate" && tool;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setFull(false); // the tour is drawn over the app, not over a reader that fills the window
      setPanel(panel); setDraw(!!draws); setPicking(tool === "words"); setArea(tool === "translate"); setAreaTr(tool === "translate"); setPicked(null); setSidePick(!!side);
      setSheet(!sheet || !tool ? "" : tool === "translate" ? "tr" : tool);
      if (panel || side) setRail(true); // the buttons it points at are there
      if (draws) setTool(draws);
    };
    addEventListener(READER_EVENT, show);
    return () => removeEventListener(READER_EVENT, show);
  }, []);

  // ---- annotations ----
  type Change = { was?: Annotation; now?: Annotation };
  const noted = useRef(notes), done = useRef<Change[][]>([]), undone = useRef<Change[][]>([]), oneStep = useRef(false);
  noted.current = notes;
  useEffect(() => { done.current = []; undone.current = []; setPicked(null); setTyping(null); }, [file?.id]);
  /** Several changes that undo together: one eraser drag, one move of the lasso. */
  function group(run: () => void) { done.current.push([]); oneStep.current = true; run(); oneStep.current = false; if (!done.current.at(-1)?.length) done.current.pop(); }
  function record(c: Change) {
    const a = c.now ?? c.was;
    if (a?.kind !== "drawing" && a?.kind !== "highlight" && !(a?.kind === "note" && a.ink)) return; // typed notes and bookmarks are edited in their own list
    if (oneStep.current && done.current.length) done.current.at(-1)!.push(c); else done.current.push([c]);
    if (done.current.length > 200) done.current.shift();
    undone.current = [];
  }
  function stepBack(from: Change[][], to: Change[][], back: boolean) {
    const step = from.pop();
    if (!step) return;
    to.push(step);
    setPicked(null);
    for (const c of back ? [...step].reverse() : step) { const want = back ? c.was : c.now; if (want) save(want, false); else remove((c.was ?? c.now)!.id, false); }
    const at = (step[0].now ?? step[0].was)!.page;
    if (at !== page) go(at);
  }
  /** The words under a highlighter stroke are its text in the list; read again whenever it is moved or cut. */
  function withWords(a: Annotation): Annotation {
    const s = a.kind === "drawing" && a.tool === "marker" ? sheetAt(a.page) : null;
    if (!s?.querySelector(".textLayer span")) return a;
    const r = s.getBoundingClientRect(), d = a as Drawing, xs = d.points.map(q => q[0]), ys = d.points.map(q => q[1]), half = (d.width * r.width) / 2;
    return { ...d, text: wordsIn(s, { left: r.left + Math.min(...xs) * r.width, right: r.left + Math.max(...xs) * r.width, top: r.top + Math.min(...ys) * r.height - half, bottom: r.top + Math.max(...ys) * r.height + half }, true).slice(0, 3000) };
  }
  async function save(given: Annotation, track = true) {
    const a = withWords(given);
    if (track) record({ was: noted.current.find(x => x.id === a.id), now: a });
    noted.current = [...noted.current.filter(x => x.id !== a.id), a];
    setNotes(list => [...list.filter(x => x.id !== a.id), a]);
    try { await putAnnotation(a); } catch { setNotice("Could not save to this browser. It will disappear on reload."); }
  }
  async function remove(id: string, track = true) {
    const was = noted.current.find(x => x.id === id);
    if (track && was) record({ was });
    noted.current = noted.current.filter(x => x.id !== id);
    setNotes(list => list.filter(x => x.id !== id));
    markGone(localStorage, "note", [id]); // the account is told only of what the student deleted
    try { await deleteAnnotation(id); } catch { /* already gone */ }
  }
  function base(pg = page) { return { id: annotationId(), fileId: file!.id, page: pg, created: Date.now() }; }
  function highlight(category: Category) {
    if (!selection || !file) return;
    const { start, end } = textOffsets(texts[selection.page - 1] ?? "", selection.text);
    save({ ...base(), page: selection.page, kind: "highlight", text: selection.text, category, rects: selection.rects, start, end, image: selection.image } as Highlight);
    clearSelection();
  }
  function addNote(quote: Selection) {
    if (!file) return;
    const a = { ...base(quote.page), kind: "note" as const, body: "", quote: quote.text, rects: quote.rects };
    save(a);
    setEditing({ id: a.id, value: "" });
    setPanel("list");
    setFilter("note");
    clearSelection();
  }
  function addBookmark() {
    if (!file) return;
    const a = { ...base(), kind: "bookmark" as const, title: i18n("Start studying from here") };
    save(a);
    setEditing({ id: a.id, value: a.title });
    setPanel("list");
    setFilter("bookmark");
  }
  function commitEdit() {
    if (!editing) return;
    const a = notes.find(x => x.id === editing.id);
    if (a?.kind === "note") save({ ...a, body: editing.value.trim() });
    if (a?.kind === "bookmark") save({ ...a, title: editing.value.trim() || "Bookmark" });
    setEditing(null);
  }
  // Pages under an area box stay drawn, however far the page scrolls: its picture and words are read from them.
  const boxed = box && !areaTr ? partsOf(box) : null;
  const held = new Set(boxed ? [box!.n, ...boxed.map(p => p.page)] : selection?.image ? [selection.page, ...(selection.more ?? []).map(p => p.page)] : []);
  const onSheet = (n: number) => notes.filter(a => a.page === n && shown.has(chipOf(a)));
  /** The colours of the highlights in this book: the four named ones, then every highlighter colour used. */
  const tint = (a: Annotation) => (a.kind === "highlight" ? a.category : a.kind === "drawing" ? a.color.toLowerCase() : "");
  const marks = notes.filter(a => chipOf(a) === "highlight"), tints = [...new Set([...fixed, ...Object.keys(ownTints), ...sortForList(marks).map(tint)])];
  const listable = notes.filter(a => chipOf(a) !== "drawing"); // pen strokes, shapes and pictures stay on the page only: a line each would bury the rest
  const [told, setTold] = useState(() => { try { return !!localStorage.getItem(toldKey); } catch { return false; } });
  useEffect(() => { if (panel !== "list" || told || !listable.length) return; setTold(true); try { localStorage.setItem(toldKey, "1"); } catch { /* storage blocked */ } }, [panel, listable.length, told]);
  const tintName = (c: string) => (c in categories ? c : ownTints[c] || "");
  useEffect(() => { try { localStorage.setItem(tintKey, JSON.stringify(ownTints)); } catch { /* storage blocked */ } }, [ownTints]);
  const chosen = tints.filter(c => colors.has(c)); // a colour that is gone no longer filters
  const listed = sortForList(listable.filter(a => (filter === "all" || chipOf(a) === filter) && !(chipOf(a) === "highlight" && chosen.length && !chosen.includes(tint(a)))));

  // ---- drawing ----
  function point(e: React.PointerEvent, on: Element = e.currentTarget): [number, number] {
    const r = on.closest(".sheet")!.getBoundingClientRect();
    return spot(e, r);
  }
  const spot = (e: { clientX: number; clientY: number }, r: DOMRect): Pt => [round4((e.clientX - r.left) / r.width), round4((e.clientY - r.top) / r.height)];
  /** The width a stylus asks for: from its pressure, and for the sketch pencil from its tilt. */
  function force(e: PointerEvent) {
    const up = (e as PointerEvent & { altitudeAngle?: number }).altitudeAngle ?? Math.PI / 2 - (Math.hypot(e.tiltX, e.tiltY) * Math.PI) / 180;
    return pressed(e.pressure, pen.feel, pen.style === "sketch" ? Math.max(0, Math.min(1, (0.85 - up) / 0.5)) : 0);
  }
  const steadied = (pts: Pt[], r: DOMRect) => steady(pts, ((smoothing[pen.smooth]?.[1] ?? 0) + pen.steady) / r.width, r.height / r.width);
  const hand = useRef<{ id: number; type: string } | null>(null); // the one pointer that is drawing: a palm or a second finger must not touch its line
  const lifted = (e: React.PointerEvent) => { if (hand.current?.id !== e.pointerId) return false; hand.current = null; return true; };
  /** A stylus on the page writes at once, as in a notes app, even when the pen is not open. Fingers keep scrolling and selecting. */
  function stylusDown(e: React.PointerEvent) {
    if (e.pointerType !== "pen" || e.button > 0 || draw || area || picking || !file || !pen.direct) return;
    const sheet = (e.target as Element).closest(".page-fill")?.closest<HTMLElement>(".sheet"), svg = sheet?.querySelector(".ink-layer");
    if (!sheet || !svg) return;
    e.preventDefault(); e.stopPropagation(); // no text selection under the pen
    getSelection()?.removeAllRanges();
    setSelection(null);
    startStroke(e, +sheet.dataset.page!, svg);
  }
  // A finger on the page scrolls it. A stylus must not, nor a palm that comes down while something is being drawn.
  useEffect(() => {
    const el = scroller.current!;
    let stylus = false, penDown = false;
    const down = (e: PointerEvent) => { stylus = e.pointerType === "pen"; if (stylus) penDown = true; };
    const up = (e: PointerEvent) => { if (e.pointerType === "pen") penDown = false; };
    const touch = (e: TouchEvent) => {
      const pencil = [...e.changedTouches].some(t => (t as Touch & { touchType?: string }).touchType === "stylus"); // touchType: Safari only
      // "Select text": with Finger on, one finger selects, so the page must not scroll. With it off the finger scrolls, except while
      // the pencil is down: a resting palm would drag the page up and down under it. Two fingers still move and zoom (the pinch above).
      if (e.cancelable && el.dataset.words && (penDown || (el.dataset.finger && e.touches.length === 1)) && (e.target as Element).closest(".page-fill")) e.preventDefault();
      if (e.cancelable && (stylus || pencil || hand.current) && (e.target as Element).closest(".page-fill, .sheet.drawing .ink-layer, path.marker") && !(e.target as Element).closest(".cover-x")) e.preventDefault();
    };
    el.addEventListener("pointerdown", down, true);
    addEventListener("pointerup", up, true); addEventListener("pointercancel", up, true);
    // The move and the lift too: Safari can take a short stroke for a tap, then wait for a second tap and swallow the next stroke.
    const kinds = ["touchstart", "touchmove", "touchend"] as const;
    kinds.forEach(k => el.addEventListener(k, touch, { passive: false }));
    return () => { el.removeEventListener("pointerdown", down, true); removeEventListener("pointerup", up, true); removeEventListener("pointercancel", up, true); kinds.forEach(k => el.removeEventListener(k, touch)); };
  }, []);
  function startStroke(e: React.PointerEvent, n: number, svg: Element = e.currentTarget) {
    if (!file || (!draw && !area && svg === e.currentTarget)) return;
    idle.current = false;
    const stylus = e.pointerType === "pen";
    if (e.pointerType === "touch" && (((!area || (areaTr && pen.seen)) && !pen.finger) || (hand.current && !(hand.current.type === "touch" && e.isPrimary)))) { idle.current = !hand.current; if (draw && !pen.finger && !pen.seen) setNotice("To write with your finger, press Finger."); return; } // a first finger while one is still noted: that one's lift was missed
    if (hand.current?.type === "pen") endStroke(); // the pen is back but its last lift was missed: keep what it wrote
    else if (hand.current) dropStroke(); // the palm came down before the pen: drop what it drew
    if (stylus && !pen.seen) { setPen({ ...pen, seen: true, finger: false }); setNotice("Stylus found: it writes, and your fingers only scroll. You can change this in the pen settings."); }
    hand.current = { id: e.pointerId, type: e.pointerType };
    svg.setPointerCapture(e.pointerId);
    if (area) {
      const [x, y] = point(e);
      setSelection(null);
      setResult(null);
      if (areaTr && tr.free) { setLasso({ n, pts: [[x, y]] }); return; }
      setBox({ n, x0: x, y0: y, x1: x, y1: y });
      return;
    }
    const kind = draw ? tool : "pen", at = point(e, svg);
    setMark(null);
    if (kind === "image") { setPic(null); return; }
    if (kind === "erase") { erasing.current = new Set(); done.current.push([]); oneStep.current = true; eraseAt(n, at); return; }
    if (kind === "fill") { hand.current = null; paintAt(n, at); return; }
    if (kind === "text") { if (!typing) tapped.current = { n, at }; return; } // a tap outside an open text box only closes it
    if (kind === "lasso") {
      const b = picked?.n === n && pickedBox();
      if (b && at[0] > b.x && at[0] < b.x + b.w && at[1] > b.y && at[1] < b.y + b.h) { moving.current = { from: at, box: b, by: [0, 0] }; return; }
      setPicked(null);
      setLasso({ n, pts: [at] });
      return;
    }
    stroke.current = { ...base(n), kind: "drawing", points: [at], ...(stylus && pen.feel && (kind === "pen") ? { press: [force(e.nativeEvent)] } : {}), ...(kind === "laser" ? { tool: "pen", color: pen.laser, width: pen.laserW, style: "glow" }
      : kind === "marker" ? { tool: kind, color: pen.hl, width: pen.hlW, style: pen.hlStyle, opacity: pen.hlOp } : kind === "cover" ? { tool: kind, color: coverInk, width: MARKER }
      : kind === "shape" ? { tool: kind, color: ink, width: penW, style: pen.shape, fill: pen.fill, ink: pen.shapeInk, opacity: pen.shapeOp } : { tool: "pen", color: ink, width: penW, style: pen.style, opacity: pen.opacity }) };
    setLiveN(n);
    setLive([at]);
  }
  /** Paints the closed area under a tap: between drawn lines, or the lines printed on the page. A painted area only changes its colour. */
  function paintAt(n: number, at: Pt) {
    setNotice("");
    const old = drawings(n).filter(a => a.tool === "fill" && inside(at, a.points)).at(-1);
    if (old) { group(() => save({ ...old, color: pen.paint, opacity: pen.paintOp })); return; }
    const w = 700, k = aspect(n), h = Math.round(w * k), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true })!;
    c.width = w; c.height = h;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    const printed = sheetAt(n)?.querySelector("canvas");
    if (printed?.width) g.drawImage(printed, 0, 0, w, h);
    g.strokeStyle = "#000"; g.lineCap = g.lineJoin = "round";
    for (const a of drawings(n)) {
      if (a.tool && a.tool !== "pen" && a.tool !== "shape") continue;
      g.lineWidth = Math.max(2, a.width * w);
      g.beginPath();
      trail(a, k).forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
      g.stroke();
    }
    const dots = g.getImageData(0, 0, w, h).data, wall = new Uint8Array(w * h);
    for (let i = 0; i < wall.length; i++) wall[i] = dots[i * 4] * 0.3 + dots[i * 4 + 1] * 0.59 + dots[i * 4 + 2] * 0.11 < 185 ? 1 : 0;
    const x = Math.min(w - 1, Math.floor(at[0] * w)), y = Math.min(h - 1, Math.floor(at[1] * h)), edge = closedArea(wall, w, h, x, y);
    if (!edge) { setNotice(wall[y * w + x] ? "Tap the empty space, not the line." : "This area is open. Close its line, then tap inside again."); return; }
    save({ ...base(n), kind: "drawing", tool: "fill", color: pen.paint, opacity: pen.paintOp, width: 0.003, points: edge.map(([px, py]): Pt => [round4(px / w), round4(py / h)]) });
    if (pen.fx) effect("pop");
  }
  const tapped = useRef<{ n: number; at: Pt } | null>(null), moving = useRef<{ from: Pt; box: Rect; by: Pt } | null>(null);
  function dropStroke() { stroke.current = null; erasing.current = null; oneStep.current = false; tapped.current = null; moving.current = null; setMoveBy([0, 0]); setLive([]); setBox(null); setLasso(null); } // also when the system says a touch was a palm
  function moveStroke(e: React.PointerEvent) {
    if (hand.current?.id !== e.pointerId) return;
    if (lasso) { const q = point(e), a = lasso.pts[0]; setLasso({ ...lasso, pts: draw && pen.loop === "box" ? [a, [q[0], a[1]], q, [a[0], q[1]], a] : [...lasso.pts, q] }); return; }
    if (moving.current) {
      const m = moving.current, q = point(e), keep = (d: number, from: number, size: number) => Math.max(-from, Math.min(1 - from - size, d)); // stays on the page
      setMoveBy(m.by = [keep(q[0] - m.from[0], m.box.x, m.box.w), keep(q[1] - m.from[1], m.box.y, m.box.h)]);
      return;
    }
    if (box) { const [x, y] = point(e); finger.current = { x: e.clientX, y: e.clientY, svg: e.currentTarget }; setBox({ ...box, x1: x, y1: y }); return; }
    if (erasing.current) { const n = +(e.currentTarget.closest(".sheet") as HTMLElement).dataset.page!; eraseAt(n, point(e)); return; }
    if (!stroke.current) return;
    if (stroke.current.tool === "shape") { stroke.current.points = [stroke.current.points[0], point(e)]; setLive(stroke.current.points); return; }
    if (stroke.current.tool === "marker" && straight(stroke.current.style)) {
      const a = stroke.current.points[0], q = point(e), k = aspect(stroke.current.page);
      if (Math.abs(q[1] - a[1]) * k < Math.abs(q[0] - a[0]) * 0.12) q[1] = a[1]; // nearly level comes out level, along the words
      stroke.current.points = [a, q]; setLive(stroke.current.points); return;
    }
    const pts = stroke.current.points, before = pts[pts.length - 1], sheet = (e.currentTarget as Element).closest(".sheet")!.getBoundingClientRect(), near = 1.2 / sheet.width;
    const seen = e.nativeEvent.getCoalescedEvents?.() ?? []; // every spot the screen felt since the last frame, not only the last one
    for (const c of seen.length ? seen : [e.nativeEvent]) {
      const q = spot(c, sheet), z = pts[pts.length - 1];
      if (Math.hypot(q[0] - z[0], ((q[1] - z[1]) * sheet.height) / sheet.width) >= near) { pts.push(q); stroke.current.press?.push(force(c)); }
    }
    if (pen.sound && tool !== "laser" && stroke.current.tool !== "cover") { const z = pts[pts.length - 1]; writing(Math.hypot(z[0] - before[0], z[1] - before[1]) * sheet.width); }
    if (stroke.current.tool === "cover") { setLive([...pts]); return; }
    // Where the browser guesses the pen will be when the screen is painted: shown, never saved.
    const ahead = e.pointerType === "pen" ? (e.nativeEvent.getPredictedEvents?.() ?? []).slice(0, 2).map(c => spot(c, sheet)) : [], press = stroke.current.press;
    const smooth = steadied(pts, sheet);
    setLive(ahead.length ? [...smooth, ...ahead] : smooth, press && [...press, ...ahead.map(() => press[press.length - 1])]);
  }
  // The page scrolls along while an area box is held at the top or bottom edge, so it can cover two pages.
  const finger = useRef<{ x: number; y: number; svg: Element } | null>(null), boxing = !!box && !areaTr;
  useEffect(() => {
    if (!boxing) { finger.current = null; return; }
    const tick = setInterval(() => {
      const el = scroller.current, f = finger.current;
      if (!el || !f) return;
      const v = el.getBoundingClientRect(), push = f.y > Math.min(v.bottom, innerHeight) - 56 ? 20 : f.y < v.top + 56 ? -20 : 0;
      if (!push) return;
      el.scrollTop += push;
      const [x, y] = spot({ clientX: f.x, clientY: f.y }, f.svg.closest(".sheet")!.getBoundingClientRect());
      setBox(b => b && { ...b, x1: x, y1: y });
    }, 30);
    return () => clearInterval(tick);
  }, [boxing]);
  const idle = useRef(false); // the last finger only touched the page: it drew nothing
  const flip = (id: string) => setRevealed(r => { const s = new Set(r); if (!s.delete(id)) s.add(id); return s; });
  /** Opens or closes the cover under a tap while a tool is open. */
  function tapCover(n: number, [x, y]: Pt): boolean {
    const hit = drawings(n).filter(a => { if (a.tool !== "cover") return false; const b = boxOf([a])!; return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; }).at(-1);
    if (hit) flip(hit.id);
    return !!hit;
  }
  function endStroke() {
    if (lasso && draw) { pickInside(lasso.n, lasso.pts); setLasso(null); return; }
    if (lasso) { const xs = lasso.pts.map(q => q[0]), ys = lasso.pts.map(q => q[1]); pickArea({ n: lasso.n, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }); setLasso(null); return; }
    if (box) { pickArea(box); setBox(null); return; }
    if (erasing.current) { erasing.current = null; oneStep.current = false; if (!done.current.at(-1)?.length) done.current.pop(); if (pen.back) { setTool(before.current); if (pen.pop) setPopped({ tool: before.current, k: Date.now() }); } return; }
    if (moving.current) {
      const by = moving.current.by;
      moving.current = null;
      setMoveBy([0, 0]);
      if (by[0] || by[1]) group(() => pickedOnes().forEach(a => save(shifted(a, by))));
      return;
    }
    if (tapped.current) { const { n, at } = tapped.current; tapped.current = null; if (!tapCover(n, at)) setTyping({ ...base(n), kind: "drawing", tool: "text", color: ink, width: pen.txt, text: "", points: [at, at] }); return; }
    const st = stroke.current;
    stroke.current = null;
    setLive([]);
    if (!st) return;
    const r = sheetAt(st.page)?.getBoundingClientRect(), z = st.points.at(-1)!, a = st.points[0];
    if (draw && tool === "laser") { if (r && st.points.length > 1) setBeams(b => [...b, { id: st.id, n: st.page, pts: steadied(st.points, r), color: st.color, width: st.width }]); return; }
    if (st.tool === "pen" && pen.scribble && st.points.length > 8 && isScribble(st.points)) { let hit = false; group(() => { hit = scribbleOut(st); }); if (hit) { if (pen.fx) effect("rub"); return; } }
    // With any tool that writes, a tap on a cover opens or closes it. In screen pixels: a finger or a pencil wobbles a few on every tap.
    if (r && st.points.every(q => Math.hypot((q[0] - a[0]) * r.width, (q[1] - a[1]) * r.height) < 8) && (tapCover(st.page, a) || st.tool === "cover")) return;
    if (st.tool === "cover" && st.points.length > 1) {
      st.points = [a, [z[0], a[1]]]; // a cover is one flat bar, left to right
      snapToLine(st);
    }
    if (st.tool === "marker" && r && st.points.length > 1) {
      st.points = levelled(st.points, st.width, r.height / r.width) ?? steadied(st.points, r);
    }
    if (st.tool === "shape" && r && Math.hypot(z[0] - a[0], ((z[1] - a[1]) * r.height) / r.width) < 0.01) return;
    if (st.tool === "pen") {
      if (st.points.length === 1) { st.points = [a, a]; if (st.press) st.press = [st.press[0], st.press[0]]; } // a tap leaves a dot, as over ي or i
      else if (r) st.points = (pen.ruler && ruled(st.points, r.width, r.height)) || steadied(st.points, r);
      if (st.press && st.press.length !== st.points.length) st.press = st.points.map(() => st.press![0]);
    }
    if (st.points.length > 1) save(st);
    if (st.tool === "shape" && pen.fx) effect("pop");
  }
  // ---- lasso and typed text ----
  type Item = Drawing;
  /** Points along a drawing, in shares of the page: what the eraser and the lasso feel. */
  function trail(a: Item, k = aspect(a.page)): Pt[] {
    const [p, q] = a.points;
    if (a.tool === "shape") return shapePoints(a.style ?? "line", [p[0], p[1] * k], [q[0], q[1] * k]).map(([x, y]): Pt => [x, y / k]);
    if (a.tool === "image" || a.tool === "text") return [p, [q[0], p[1]], q, [p[0], q[1]], p];
    return a.points;
  }
  function boxOf(list: Item[]): Rect | null {
    if (!list.length) return null;
    const k = aspect(list[0].page); let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const a of list) { const m = a.tool === "image" || a.tool === "text" ? 0 : a.width / 2; for (const [x, y] of trail(a, k)) { x0 = Math.min(x0, x - m); x1 = Math.max(x1, x + m); y0 = Math.min(y0, y - m / k); y1 = Math.max(y1, y + m / k); } }
    const pad = 0.008;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(1, x1 + pad); y1 = Math.min(1, y1 + pad);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const drawings = (n: number) => onSheet(n).filter((a): a is Drawing => a.kind === "drawing");
  const pickedOnes = () => (picked ? drawings(picked.n).filter(a => picked.ids.has(a.id)) : []);
  const pickedBox = () => boxOf(pickedOnes());
  const shifted = (a: Item, [dx, dy]: Pt): Item => ({ ...a, points: a.points.map(([x, y]): Pt => [round4(x + dx), round4(y + dy)]) });
  /** The lasso takes what lies mostly inside its loop; a tap takes the top thing under it. */
  function pickInside(n: number, loop: Pt[]) {
    const xs = loop.map(q => q[0]), ys = loop.map(q => q[1]), tap = Math.max(...xs) - Math.min(...xs) < 0.015 && Math.max(...ys) - Math.min(...ys) < 0.015, [x, y] = loop[0];
    const can = drawings(n).filter(a => a.tool === "text" || a.tool === "image" ? pen.takeBox : a.tool === "marker" || a.tool === "cover" || a.tool === "fill" ? pen.takeMark : pen.takePen);
    const hit = tap
      ? can.sort((a, b) => a.created - b.created).filter(a => { const b = boxOf([a])!; return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; }).slice(-1)
      : can.filter(a => { const t = trail(a), dots = t.length > 2 ? t : [t[0], [(t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2] as Pt, t[1]]; return dots.filter(q => inside(q, loop)).length >= dots.length * 0.6; });
    setPicked(hit.length ? { n, ids: new Set(hit.map(a => a.id)) } : null);
  }
  function dupPicked() {
    const by: Pt = [0.02, 0.02], copies = pickedOnes().map((a, i) => ({ ...shifted(a, by), id: annotationId(), created: Date.now() + i }));
    group(() => copies.forEach(c => save(c)));
    if (picked) setPicked({ n: picked.n, ids: new Set(copies.map(c => c.id)) });
  }
  const writer = useRef<HTMLDivElement>(null);
  function endTyping() {
    const el = writer.current;
    if (!typing || !el) return;
    const text = el.innerText.replace(/\s+$/, ""), s = el.closest(".sheet")!.getBoundingClientRect(), b = el.getBoundingClientRect(), [x, y] = typing.points[0];
    setTyping(null);
    if (text) save({ ...typing, text, points: [[x, y], [round4(Math.min(1, x + b.width / s.width)), round4(Math.min(1, y + b.height / s.height))]] });
    else if (notes.some(a => a.id === typing.id)) remove(typing.id);
  }
  const stopTyping = useRef(endTyping);
  stopTyping.current = endTyping;
  useEffect(() => {
    if (!typing) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest(".page-text.edit, .reader-top")) stopTyping.current(); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [typing?.id]);

  /** The tool that is on, as the top bar shows it. */
  const taken = area ? (areaTr ? "translate" : "") : draw ? tool : picking ? "words" : "hand";
  const sheets: Partial<Record<string, typeof sheet>> = { words: "words", pen: "pen", marker: "marker", erase: "erase", translate: "tr", text: "text", cover: "cover", image: "image", shape: "shape", lasso: "lasso", laser: "laser", fill: "fill" };
  const voiceNotes = useVoice(file?.id, page, setNotice);
  /** While a recording plays, what was written after that moment of it waits, faint. */
  const later = (a: Annotation) => { const p = voiceNotes.playing; return !!p && a.created > p.clip.start + p.at && a.created <= p.clip.start + p.clip.ms; };
  const [sidePick, setSidePick] = useState(false);
  const videos = useLectureVideos(active), [vidOpen, setVidOpen] = useState(false);
  // The video takes room from the book: fit the page to what is left, and give the old zoom back after.
  const zoomBefore = useRef(1);
  useEffect(() => {
    if (!vidOpen) return;
    const before = zoomBefore.current = zoomNow.current;
    return () => setZoom(before);
  }, [vidOpen]);
  const [vidSize, setVidSize] = useState(readLectureSize);
  const [vidLayout, setVidLayout] = useState(readLectureLayout);
  useEffect(() => {
    if (!vidOpen || vidLayout === "only") return;
    if (vidLayout === "audio") { setZoom(zoomBefore.current); return; }
    if (vidLayout === "float") setZoom(zoomBefore.current); else void fit(); // a floating video takes no room from the book
  }, [vidOpen, vidSize, vidLayout]);
  useEffect(() => { if (panel) { setSheet(""); setSidePick(false); } }, [panel]); // one open list or settings sheet at a time
  const inkSheet = sheet === "pen" || sheet === "marker";
  /** Top bar: the first press takes the tool, the next one opens its settings. */
  function take(t: PageTool | "hand" | "words" | "translate") {
    if (t !== "text" || taken !== "text") endTyping();
    if (t === taken) { setSheet(sheet ? "" : sheets[t] ?? ""); return; }
    if (t === "erase") before.current = draw && tool !== "erase" ? tool : "pen";
    if (taken === "translate") { hush(); setResult(null); }
    setPicked(null); setPic(null); clearSelection();
    setSheet(t === "shape" || t === "image" ? t : "");
    setArea(t === "translate"); setAreaTr(t === "translate");
    if (t === "translate") warmOcr();
    setPicking(t === "words");
    const draws = t !== "hand" && t !== "words" && t !== "translate";
    setDraw(draws);
    if (draws) setTool(t);
  }
  useEffect(() => { try { localStorage.setItem(favKey, JSON.stringify(favs)); } catch { /* storage blocked */ } }, [favs]);
  const nowFav = (t: "pen" | "marker"): Fav => t === "pen" ? { tool: t, style: pen.style, color: ink, width: penW, opacity: pen.opacity } : { tool: t, style: pen.hlStyle, color: pen.hl, width: pen.hlW, opacity: pen.hlOp };
  function takeFav(f: Fav) {
    if (taken !== f.tool) take(f.tool);
    setSheet("");
    if (f.tool === "pen") { setInk(f.color); setPenW(f.width); setPen({ ...pen, style: f.style, opacity: f.opacity }); }
    else setPen({ ...pen, hl: f.color, hlW: f.width, hlStyle: f.style, hlOp: f.opacity });
  }
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.querySelector('.tool-bar [aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [taken]);
  useEffect(() => { try { localStorage.setItem(railKey, rail ? "open" : "closed"); } catch { /* storage blocked */ } }, [rail]);
  /** Says the text aloud. Same voice on every device: Google's translate voice, played from the student's own browser (no server cost);
   *  if that is blocked or fails it falls back to the voices installed on the device. shortcut: unofficial endpoint, 180 characters per piece, swap for a licensed TTS if it ever stops working. */
  const voice = useRef<HTMLAudioElement | null>(null), stopVoice = useRef<() => void>(() => {});
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    load(); speechSynthesis.addEventListener("voiceschanged", load);
    return () => speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  const voicesFor = (lang: string) => voices.filter(v => v.lang.toLowerCase().replace("_", "-").startsWith((lang === "auto" ? "en" : lang).split("-")[0].toLowerCase()));
  /** Natural / online neural voices (Edge, Windows, Android) sound far better than the old robotic ones. */
  const nice = (v: SpeechSynthesisVoice) => /natural|neural|online/i.test(v.name) ? 2 : /google/i.test(v.name) ? 1 : 0;
  const talk = useRef(0), [talking, setTalking] = useState(false);
  function hush() { talk.current++; stopVoice.current(); voice.current?.pause(); window.speechSynthesis?.cancel(); setTalking(false); }
  useEffect(() => () => { talk.current++; stopVoice.current(); voice.current?.pause(); window.speechSynthesis?.cancel(); }, []);
  // iOS plays a sound only from an element that a tap has already started, and ours is made seconds after the tap.
  const player = useRef<HTMLAudioElement | null>(null);
  function sound(url: string) {
    const a = player.current ??= new Audio();
    a.onended = a.onerror = null;
    a.src = url;
    return a;
  }
  useEffect(() => {
    // Only a real tap counts for iOS (not the end of a scroll), so keep trying until a sound has played once.
    const stop = () => { removeEventListener("touchend", unlock, true); removeEventListener("click", unlock, true); };
    const unlock = () => {
      if (voice.current && !voice.current.paused) return;
      if ("speechSynthesis" in window && !speechSynthesis.speaking) speechSynthesis.speak(new SpeechSynthesisUtterance(""));
      sound("data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==").play().then(stop, () => {});
    };
    addEventListener("touchend", unlock, true); addEventListener("click", unlock, true);
    return stop;
  }, []);
  function speak(text: string, lang: string, noNatural = false, chosen = tr.voice) {
    hush();
    const run = talk.current, mine = () => run === talk.current, over = () => { if (mine()) setTalking(false); }; // a stopped reading must not start the next piece or the fallback voice
    const utter = (v?: SpeechSynthesisVoice) => {
      const u = new SpeechSynthesisUtterance(text.slice(0, 2000)); if (v) u.voice = v;
      u.lang = v?.lang ?? (lang === "auto" ? "en-US" : lang); u.rate = tr.rate; u.onend = u.onerror = over; speechSynthesis.speak(u);
    };
    setTalking(true);
    if (!noNatural && (chosen === "piper" || (chosen === "auto" && piperReady())) && (lang === "auto" || lang.startsWith("en"))) {
      setNotice("Preparing the voice…");
      // Speak sentence by sentence: the next one is made while the current one plays, so it starts sooner.
      // short pieces (at most ~80 characters, cut at commas) so the first sound arrives as early as possible
      const parts = (text.replace(/\s+/g, " ").trim().slice(0, 1500).match(/[^.!?]+[.!?]*\s*/g) ?? [text]).flatMap(t => t.match(/.{1,80}(?:[,;:]\s|\s|$)/g) ?? [t]).map(t => t.trim()).filter(t => /\w/.test(t));
      let alive = true; stopVoice.current = () => { alive = false; };
      // a piece that takes too long (blocked download, slow device) gives up, and the Google voice takes over
      const late = <T,>(p: Promise<T>, s: number) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error("timeout")), s * 1000))]);
      const make = (i: number) => i < parts.length ? late(piperSay(parts[i]), i ? 30 : 60) : Promise.resolve("");
      (async () => {
        if (!piperReady()) await late(loadPiper(p => setNotice(`Downloading the voice… ${p}%`)), 180);
        setNotice("Preparing the voice…");
        let ready = make(0);
        for (let i = 0; i < parts.length && alive; i++) {
          const url = await ready; ready = make(i + 1);
          if (!alive) return;
          setNotice("");
          const a = voice.current = sound(url);
          await new Promise<void>((done, fail) => { a.onended = () => done(); a.onerror = () => fail(new Error("audio")); a.play().catch(fail); });
          URL.revokeObjectURL(url);
        }
        over();
      })().catch(() => { if (!alive) return; setNotice("The natural voice did not respond, so the Google voice is used."); speak(text, lang, true); });
      return;
    }
    const pick = chosen === "google" ? undefined : voicesFor(lang).find(v => v.name === chosen) ?? (chosen === "auto" ? [...voicesFor(lang)].sort((a, b) => nice(b) - nice(a)).find(v => nice(v) === 2) : undefined);
    const code = lang === "auto" ? "en" : lang.split("-")[0];
    const pieces = (text.replace(/\s+/g, " ").trim().slice(0, 1500).match(/[^.!?؟۔:;\n]+[.!?؟۔:;]?\s*/g) ?? []).flatMap(t => t.match(/.{1,180}(\s|$)/g) ?? []).map(t => t.trim()).filter(Boolean);
    const device = () => {
      if (!mine()) return;
      if (!("speechSynthesis" in window)) { setNotice("This browser cannot read aloud."); over(); return; }
      utter();
    };
    if (pick) { try { utter(pick); return; } catch { /* voice gone: use the Google voice */ } }
    const next = (i: number) => {
      if (!mine()) return;
      if (i >= pieces.length) return over();
      const a = voice.current = sound(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${code}&q=${encodeURIComponent(pieces[i])}`);
      a.playbackRate = tr.rate;
      a.onended = () => next(i + 1);
      let failed = false; // a blocked sound reports twice
      const fail = () => { if (failed) return; failed = true; if (i === 0) device(); else over(); };
      a.onerror = fail;
      a.play().catch(fail);
    };
    next(0);
  }
  /** A short sentence in the voice's own language (the natural voice is English only). */
  function sample(voice: string) {
    const lang = voice === "piper" ? "en" : voices.find(v => v.name === voice)?.lang ?? tr.to;
    speak(lang.startsWith("ar") ? "مرحبا، هذا هو الصوت" : "Hello, this is the voice. At a resting heart rate of seventy five beats per minute.", lang, false, voice);
  }
  const trAbort = useRef<AbortController | null>(null);
  /** Translates the picture of a box and shows the result over the page for a while; can read it aloud. */
  async function translateBox(n: number, r: Rect, image?: string, text?: string) {
    trAbort.current?.abort();
    const ctl = trAbort.current = new AbortController();
    setResult({ n, r });
    try {
      const out = await translateArea(image, tr.from, tr.to, ctl.signal, text);
      if (ctl.signal.aborted) return;
      if (!out) { setResult({ n, r, error: i18n("The translator is not available right now.") }); return; }
      setResult({ n, r, ...out });
      if (tr.read !== "off") tr.read === "to" ? speak(out.text, tr.to) : speak(out.source || out.text, tr.from);
    } catch { if (!ctl.signal.aborted) setResult({ n, r, error: i18n("The translation did not finish. Try again.") }); }
  }
  useEffect(() => {
    if (!result?.text || !tr.secs || talking) return; // it stays while it is read aloud
    const t = window.setTimeout(() => setResult(null), tr.secs * 1000);
    return () => clearTimeout(t);
  }, [result?.text, tr.secs, talking]);
  useEffect(() => { try { localStorage.setItem(trKey, JSON.stringify(tr)); } catch { /* storage blocked */ } }, [tr]);
  useEffect(() => {
    try { if (localStorage.getItem(inkKey) || ink !== "#ff5d73" || penW !== 0.004 || coverInk !== COVER_INK) localStorage.setItem(inkKey, JSON.stringify({ ink, penW, coverInk })); }
    catch { setNotice("Could not save: this browser's storage is full or blocked."); }
  }, [ink, penW, coverInk]);
  useEffect(() => {
    const look = (p: PenHelp, t: Trans, tints: Record<string, string>, f: Fav[], i: string, w: number, c: string) => JSON.stringify({ pen: { ...p, seen: undefined, finger: undefined }, tr: t, tints, favs: f, ink: i, penW: w, coverInk: c });
    const now = look(pen, tr, ownTints, favs, ink, penW, coverInk);
    // A device where nothing was ever changed shares nothing, so it cannot undo the choices made on another one.
    try { if (localStorage.getItem(lookKey) || now !== look(defaultPen, defaultTr, {}, [], "#ff5d73", 0.004, COVER_INK)) localStorage.setItem(lookKey, now); } catch { /* storage blocked */ }
  }, [pen, tr, ownTints, favs, ink, penW, coverInk]);
  useEffect(() => {
    const wear = () => { const l = readInk(); setPen(readPen()); setTr(readTr()); setOwnTints(readTints()); setFavs(readFavs()); if (l.ink) setInk(l.ink); if (l.penW) setPenW(l.penW); if (l.coverInk) setCoverInk(l.coverInk); };
    addEventListener("medquest.reader.look", wear);
    return () => removeEventListener("medquest.reader.look", wear);
  }, []);
  // The selection menu opens under the words or the box, but never off the screen.
  useLayoutEffect(() => {
    const box = scroller.current, pop = box?.querySelector<HTMLElement>(".sel-pop:not(.mark-pop)");
    if (!box || !pop) return;
    const view = box.getBoundingClientRect();
    pop.style.translate = "";
    pop.style.maxHeight = view.height - 16 + "px";
    const r = pop.getBoundingClientRect();
    pop.style.translate = `0 ${Math.max(view.top + 8 - r.top, Math.min(0, view.bottom - 8 - r.bottom))}px`;
  }, [selection, cardPick]);
  /** Crops the rendered page to the box and opens the selection menu for it. */
  /** An area box may run on over the pages after it (or back over those before): its share of each page, top page first. */
  // shortcut: ten pages each way, every covered page stays drawn and an iPad's memory is small
  function partsOf(b: { n: number; x0: number; y0: number; x1: number; y1: number }): Part[] {
    const base = sheetAt(b.n), { x, w } = areaRect(b), top = Math.min(b.y0, b.y1), bottom = Math.max(b.y0, b.y1);
    if (!base) return [];
    return Array.from({ length: 21 }, (_, i) => b.n - 10 + i).flatMap(page => {
      const s = sheetAt(page);
      if (!s) return [];
      const off = (s.offsetTop - base.offsetTop) / base.clientHeight, high = s.clientHeight / base.clientHeight;
      const from = Math.max(top, off), to = Math.min(bottom, off + high);
      return to - from > 0.005 ? [{ page, rect: { x, y: round4((from - off) / high), w, h: round4((to - from) / high) } }] : [];
    });
  }
  function pickArea(b: { n: number; x0: number; y0: number; x1: number; y1: number }) {
    const parts = areaTr ? [{ page: b.n, rect: areaRect(b) }] : partsOf(b);
    const cuts = parts.flatMap(p => { const c = sheetAt(p.page)?.querySelector("canvas"); return c ? [{ c, rect: p.rect, sw: p.rect.w * c.width, sh: p.rect.h * c.height }] : []; });
    const last = parts.at(-1);
    if (!last || cuts.length !== parts.length || last.rect.w < 0.02 || parts.reduce((t, p) => t + p.rect.h, 0) < 0.01) return; // a tap, not a box
    const s = sheetAt(last.page)!, r = last.rect;
    const wide = Math.max(...cuts.map(c => c.sw)), tall = cuts.reduce((t, c) => t + c.sh, 0), scale = Math.min(1, 1400 / wide, Math.sqrt(8e6 / (wide * tall))); // readable over many pages, and within a phone's canvas limit
    const out = document.createElement("canvas");
    out.width = Math.round(wide * scale);
    out.height = Math.round(tall * scale);
    let at = 0;
    for (const { c, rect, sw, sh } of cuts) { out.getContext("2d")!.drawImage(c, rect.x * c.width, rect.y * c.height, sw, sh, 0, at, sw * scale, sh * scale); at += sh * scale; }
    const w = s.clientWidth, h = s.clientHeight;
    setCardPick(false);
    if (areaTr) {
      const image = out.toDataURL("image/jpeg", 0.85).split(",")[1], box = s.getBoundingClientRect();
      setResult({ n: b.n, r });
      // The page's own words are instant; only a box with none waits for the picture to be read.
      const words = wordsIn(s, { left: box.left + r.x * box.width, right: box.left + (r.x + r.w) * box.width, top: box.top + r.y * box.height, bottom: box.top + (r.y + r.h) * box.height }, true, true).trim();
      if (words) void translateBox(b.n, r, image, words); else ocrCanvas(out).catch(() => "").then(t => translateBox(b.n, r, image, t));
      return;
    }
    setSelection({
      text: parts.length > 1 ? `Area on pages ${parts.map(p => p.page).join(", ")}` : `Area on page ${b.n}`, page: last.page, rects: [r], more: parts.slice(0, -1), image: out.toDataURL("image/jpeg", 0.85).split(",")[1],
      x: Math.max(8, Math.min((r.x + r.w) * w - 140, w - 290)),
      y: parts.length > 1 ? r.y * h + 8 : (r.y + r.h) * h + 8, // over two pages the end is at the screen's edge: the menu sits at the top of the last part
    });
  }
  /** The words of a whole page, or of a marked box of it. A box of a scanned picture with no words yet is read first. */
  async function textOf(n: number, area?: { rect: Rect; image: string; more?: Part[] }) {
    const found = [...(area?.more ?? []), { page: n, rect: area?.rect ?? { x: 0, y: 0, w: 1, h: 1 } }].map(({ page, rect: a }) => {
      const sheet = sheetAt(page);
      if (!sheet) return "";
      const s = sheet.getBoundingClientRect();
      return wordsIn(sheet, { left: s.left + a.x * s.width, right: s.left + (a.x + a.w) * s.width, top: s.top + a.y * s.height, bottom: s.top + (a.y + a.h) * s.height }, !!area, true);
    }).filter(Boolean).join("\n");
    return found || (area ? await ocrCanvas(await canvasOf(area.image)) : "");
  }
  function copyText(n: number, area?: { rect: Rect; image: string; more?: Part[] }) {
    const text = textOf(n, area).then(t => {
      if (!t) throw new Error("no text");
      return new Blob([t], { type: "text/plain" });
    });
    copyLater("text/plain", text).then(() => setNotice("Copied."), () => setNotice("No text could be copied here."));
  }
  async function canvasOf(jpeg: string) {
    const img = new Image();
    img.src = "data:image/jpeg;base64," + jpeg;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return c;
  }
  const copyPicture = (jpeg: string) => copyLater("image/png", canvasOf(jpeg).then(c => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("no picture"))), "image/png"))))
    .then(() => setNotice("Copied."), () => setNotice("This browser could not copy the picture."));
  /** Fits a cover to the text line where it was started: its height follows that line, and each end grows to the edge of the letter it touches, so no letter peeks out. */
  function snapToLine(st: Drawing) {
    const sheet = sheetAt(st.page);
    if (!sheet) return;
    const r = sheet.getBoundingClientRect(), x0 = r.left + st.points[0][0] * r.width, x1 = r.left + st.points[1][0] * r.width, y = r.top + st.points[0][1] * r.height;
    // A text box can hold several lines: use its per-line rectangles, and take the line whose middle is nearest the pen.
    let sp: HTMLElement | null = null, b: DOMRect | null = null, gap = Infinity;
    const range = document.createRange();
    sheet.querySelectorAll<HTMLElement>(".textLayer span").forEach(el => {
      if (el.firstChild?.nodeType !== 3) return;
      range.selectNodeContents(el);
      for (const c of range.getClientRects()) {
        if (c.height < 2 || y < c.top || y > c.bottom) continue;
        if ((x0 < c.left ? c.left - x0 : x0 > c.right ? x0 - c.right : 0) > 60) continue;
        const off = Math.abs((c.top + c.bottom) / 2 - y);
        if (off < gap) { gap = off; sp = el; b = c; }
      }
    });
    if (!sp || !b) return; // no text here (a scanned page without OCR yet): keep the drawn height
    const t = (sp as HTMLElement).firstChild, line = b as DOMRect;
    // The letter's edge under a point: its left edge for the start, its right edge for the end.
    const edge = (x: number, side: "left" | "right") => {
      if (t?.nodeType !== 3) return x;
      const n = (t.textContent ?? "").length;
      for (let i = 0; i < n; i++) {
        range.setStart(t, i); range.setEnd(t, i + 1);
        const c = range.getBoundingClientRect();
        if (x >= c.left && x <= c.right && y >= c.top && y <= c.bottom) return c[side];
      }
      return x;
    };
    const pad = 2, left = Math.min(edge(Math.min(x0, x1), "left"), Math.min(x0, x1)) - pad, right = Math.max(edge(Math.max(x0, x1), "right"), Math.max(x0, x1)) + pad;
    const lh = line.bottom - line.top, yc = (line.top + line.bottom) / 2 + lh * 0.06, h = lh * 1.32; // letters sit a little low in their box, and some hang below it
    const fy = Math.round(((yc - r.top) / r.height) * 10000) / 10000;
    st.points = [[Math.round(((left - r.left) / r.width) * 10000) / 10000, fy], [Math.round(((right - r.left) / r.width) * 10000) / 10000, fy]];
    st.width = Math.round((h / r.width) * 10000) / 10000;
    // The words under the bar become its title in the list.
    const hidden = wordsIn(sheet, { left, right, top: line.top, bottom: line.bottom }).slice(0, 160);
    if (hidden) st.text = hidden;
  }
  /** Click on a marker: show the words under it. */
  function showMarker(e: React.MouseEvent<SVGPathElement>, a: Drawing, n: number) {
    e.stopPropagation();
    const sheet = e.currentTarget.closest<HTMLElement>(".sheet")!, sr = sheet.getBoundingClientRect(), box = e.currentTarget.getBoundingClientRect(), half = (a.width * sr.width) / 2;
    const bar = { left: box.left, right: box.right, top: box.top - half, bottom: box.bottom + half }; // a flat path has no height of its own
    setMark({ id: a.id, n, x: Math.max(8, Math.min(e.clientX - sr.left - 130, sr.width - 280)), y: bar.bottom - sr.top + 8, text: wordsIn(sheet, bar) });
  }
  const marking = useRef<(e: React.MouseEvent<SVGPathElement>, a: Drawing) => void>(() => {});
  marking.current = (e, a) => { if (!draw && !area && (e.nativeEvent as PointerEvent).pointerType !== "pen") showMarker(e, a, a.page); };
  const [onMark] = useState(() => (e: React.MouseEvent<SVGPathElement>, a: Drawing) => marking.current(e, a)); // the same function for good, so Ink stays remembered
  const erasing = useRef<Set<string> | null>(null), before = useRef<PageTool>("pen");
  /** Pen strokes of a page: only these are scribbled out. */
  const penStrokes = (n: number) => notes.filter((a): a is Drawing => a.kind === "drawing" && a.page === n && (!a.tool || a.tool === "pen"));
  const aspect = (n: number) => { const s = sheetAt(n); return s ? s.clientHeight / s.clientWidth : 1.4; };
  /** Eraser at point p: Whole removes every stroke it touches, Partial cuts out just the touched part. */
  function eraseAt(n: number, p: [number, number]) {
    const k = aspect(n);
    for (const a of notes.filter((a): a is Drawing => a.kind === "drawing" && a.page === n && a.tool !== "cover" && a.tool !== "image")) {
      if (erasing.current?.has(a.id)) continue;
      const r = pen.size + a.width / 2;
      const t = trail(a, k);
      if (!t.some((q, i) => segDist(p, q, t[i + 1] ?? q, k) < r) && !(a.tool === "text" && inside(p, t))) continue;
      erasing.current?.add(a.id);
      remove(a.id);
      if (pen.fx) effect("rub");
      if (!pen.partial || a.tool === "shape" || a.tool === "text" || a.tool === "fill" || a.points.length < 3) continue;
      const pieces: number[][] = [[]];
      a.points.forEach((q, i) => { if (segDist(p, q, q, k) < r) pieces.push([]); else pieces.at(-1)!.push(i); });
      for (const piece of pieces) if (piece.length > 1) save({ ...a, id: annotationId(), points: piece.map(i => a.points[i]), press: a.press && piece.map(i => a.press![i]) });
    }
  }
  /** A scribble over earlier strokes erases them (and is not kept). Returns false when it touched nothing. */
  function scribbleOut(st: Drawing) {
    const xs = st.points.map(q => q[0]), ys = st.points.map(q => q[1]), m = 0.01;
    const hit = penStrokes(st.page).filter(a => a.points.some(q => q[0] > Math.min(...xs) - m && q[0] < Math.max(...xs) + m && q[1] > Math.min(...ys) - m && q[1] < Math.max(...ys) + m));
    hit.forEach(a => remove(a.id));
    return hit.length > 0;
  }
  const picDrag = useRef<{ id: string; mode: "move" | "size"; from: [number, number]; orig: [[number, number], [number, number]]; n: number; moved: boolean } | null>(null);
  /** Puts an uploaded picture in the middle of the current page, ready to move and resize. */
  /** A tap on one of the page's own pictures lifts it, with what can be done with it underneath. */
  async function liftPicture(e: React.MouseEvent) {
    const el = e.target as Element, s = el.closest<HTMLElement>(".sheet");
    if (!file || !s || draw || area || picking || selection || el.closest("button, a, input, .sel-pop, .textLayer span, path.marker, .cover-x") || getSelection()?.toString()) return;
    const n = Number(s.dataset.page), b = s.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    const pdf = await file.doc.getPage(n), view = pdf.getViewport({ scale: 1 }), { OPS } = await pdfjs();
    const r = picturesIn(await pdf.getOperatorList(), OPS, view.transform, view.width, view.height).filter(p => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    const c = s.querySelector("canvas");
    if (!r || !c) return;
    const out = document.createElement("canvas");
    out.width = Math.round(r.w * c.width); out.height = Math.round(r.h * c.height);
    out.getContext("2d")!.drawImage(c, r.x * c.width, r.y * c.height, out.width, out.height, 0, 0, out.width, out.height);
    const w = s.clientWidth, h = s.clientHeight;
    setCardPick(false);
    setSelection({ text: `Picture on page ${n}`, page: n, rects: [r], picture: true, image: out.toDataURL("image/jpeg", 0.9).split(",")[1], x: Math.max(8, Math.min((r.x + r.w / 2) * w - 145, w - 290)), y: (r.y + r.h) * h + 8 });
  }
  const pictureBlob = async (jpeg: string) => (await fetch("data:image/jpeg;base64," + jpeg)).blob();
  async function toNotebook(jpeg: string) {
    setNbDrop(new File([await pictureBlob(jpeg)], "picture.jpg", { type: "image/jpeg" }));
    clearSelection(); openBook();
  }
  async function toInfographic(jpeg: string, n: number) {
    const topic = topicAt(topics, n), title = topic?.title ?? `Page ${n}`;
    try {
      await putSaved({ id: infoId(), title: title.slice(0, 120), image: await pictureBlob(jpeg), added: Date.now(), link: book && topic ? linkTo(book, topic) : undefined });
      setNotice(`${i18n("Saved in Infographics:")} ${title}`);
    } catch { setNotice("Could not save: the browser storage may be full or blocked."); }
    clearSelection();
  }
  /** A picture dragged in from another app lands where it was let go. */
  function dropPicture(e: React.DragEvent) {
    const d = e.dataTransfer, f = [...d.files].find(f => f.type.startsWith("image/")), s = (e.target as Element).closest<HTMLElement>(".sheet");
    if (!file || (!f && !d.types.includes("text/uri-list"))) return;
    e.preventDefault();
    if (!f) return setNotice(i18n("That page gave only a link. Copy the picture, then press Paste a picture."));
    if (!s) return;
    const b = s.getBoundingClientRect();
    if (taken !== "image") take("image");
    void addPicture(f, { n: Number(s.dataset.page), x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height });
  }
  /** The button reads the clipboard itself; where iPad will not let it, a box appears to paste into by hand, which it always allows. */
  async function pastePicture() {
    let why = "";
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(t => t.startsWith("image/"));
        if (type) return void addPicture(new File([await item.getType(type)], "pasted", { type }));
        why = item.types.join(", ");
      }
    } catch (e) { why = (e as Error)?.name ?? ""; }
    setPasteBox(true);
    setNotice(`${i18n("Hold inside the box below, then choose Paste.")}${why ? ` (${why})` : ""}`);
  }
  async function onPastePicture(e: React.ClipboardEvent) {
    e.preventDefault();
    const d = e.clipboardData, file = [...d.files].find(f => f.type.startsWith("image/"));
    // some apps hand over the picture inside a piece of web page
    const inline = /src="(data:image\/[^"]+)"/.exec(d.getData("text/html"))?.[1];
    const pic = file ?? (inline ? new File([await (await fetch(inline)).blob()], "pasted", { type: inline.slice(5, inline.indexOf(";")) }) : null);
    if (!pic) return setNotice(`${i18n("No picture to paste. Copy one first.")} (${[...d.types].join(", ")})`);
    setPasteBox(false); setNotice("");
    void addPicture(pic);
  }
  async function addPicture(file: File, at?: { n: number; x: number; y: number }) {
    if (!file || !file.type.startsWith("image/") || !file.size || !fileRef()) return;
    try {
      const src = await shrinkImage(file, 1000, 0.75), img = new Image();
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error("Not a picture")); img.src = src; });
      const n = at?.n ?? page, k = aspect(n), w = 0.4, h = Math.min(0.6 / k, (w * img.height) / img.width / k); // as page shares
      // centre it in the part of the page that is on screen
      const sh = sheetAt(n)?.getBoundingClientRect(), sr = scroller.current?.getBoundingClientRect();
      const cy = sh && sr ? Math.min(1 - h / 2, Math.max(h / 2, ((Math.max(sh.top, sr.top) + Math.min(sh.bottom, sr.bottom)) / 2 - sh.top) / sh.height)) : 0.5;
      const cx = at ? Math.min(1 - w / 2, Math.max(w / 2, at.x)) : 0.5, my = at ? Math.min(1 - h / 2, Math.max(h / 2, at.y)) : cy;
      const a: Drawing = { ...base(), page: n, kind: "drawing", tool: "image", color: "#fff", width: 0, src, points: [[cx - w / 2, my - h / 2], [cx + w / 2, my + h / 2]] };
      save(a); setPic(a.id); setTool("image"); setSheet("");
    } catch { setNotice("That file is not a picture the browser can open."); }
  }
  const fileRef = () => file;
  const pictures = (n: number) => notes.filter((a): a is Drawing => a.kind === "drawing" && a.tool === "image" && a.page === n);
  function picDown(e: React.PointerEvent, a: Drawing, mode: "move" | "size", n: number) {
    e.stopPropagation(); e.preventDefault();
    if (hand.current) return;
    hand.current = { id: e.pointerId, type: e.pointerType };
    (e.currentTarget as Element).closest("svg")!.setPointerCapture(e.pointerId);
    setPic(a.id); picDrag.current = { id: a.id, mode, from: point(e), orig: a.points as [[number, number], [number, number]], n, moved: false };
  }
  function picMove(e: React.PointerEvent) {
    const d = picDrag.current; if (!d || hand.current?.id !== e.pointerId) return false;
    const [x, y] = point(e), dx = x - d.from[0], dy = y - d.from[1]; d.moved = true;
    const [p0, p1] = d.orig;
    setPicLive({ id: d.id, points: d.mode === "move" ? [[p0[0] + dx, p0[1] + dy], [p1[0] + dx, p1[1] + dy]] : [p0, [Math.max(p0[0] + 0.03, p1[0] + dx), Math.max(p0[1] + 0.03, p1[1] + dy)]] });
    return true;
  }
  function picUp() {
    const d = picDrag.current; picDrag.current = null;
    const a = notes.find(x => x.id === d?.id);
    if (d && picLive && a?.kind === "drawing") save({ ...a, points: picLive.points });
    setPicLive(null);
  }
  function dupPicture(a: Drawing) { const c: Drawing = { ...a, id: annotationId(), created: Date.now(), points: [[a.points[0][0] + 0.03, a.points[0][1] + 0.03], [a.points[1][0] + 0.03, a.points[1][1] + 0.03]] }; save(c); setPic(c.id); }
  /** Reads the words in a picture on the device and shows them in the result card. */
  async function readPicture2(a: Drawing, n: number) {
    const [p0, p1] = a.points, r: Rect = { x: p0[0], y: p0[1], w: p1[0] - p0[0], h: p1[1] - p0[1] };
    setResult({ n, r });
    try {
      const img = new Image(); await new Promise<void>(ok => { img.onload = () => ok(); img.src = a.src!; });
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d")!.drawImage(img, 0, 0);
      const text = await ocrCanvas(c);
      setResult({ n, r, text: text || "No text found in this picture.", source: text });
    } catch { setResult({ n, r, error: "The picture could not be read." }); }
  }
  // ---- flashcards ----
  /** Select text and press Card front or Card back, in either order; the second half completes the card. */
  async function cardSide(side: "front" | "back") {
    if (!selection || !file) return;
    // An area goes on the card as its words, so they can be highlighted and edited. Its picture only when it holds none (a diagram).
    const words = selection.picture ? "" : selection.image ? await textOf(selection.page, { rect: selection.rects[0], image: selection.image, more: selection.more }).catch(() => "") : selection.text;
    const half = { side, text: words, page: selection.page, image: words || !selection.image ? undefined : await shrinkImage("data:image/jpeg;base64," + selection.image) };
    if (!pending || pending.side === side) {
      if (!pending) setNewDeck(false);
      if (!pending) setCardMeta({ subject: localStorage.getItem("medquest.flashcards.lastdeck") || findDeck(localStorage, readShelf(localStorage)[file.id]?.subject ?? i18n("Unsorted")), lecture: lecture(half.page) ?? "" });
      setPending(half); clearSelection(); return;
    }
    const [front, back] = side === "back" ? [pending, half] : [half, pending];
    const subject = cardMeta.subject.trim() || "Unsorted";
    const ok = putCard(localStorage, { id: newCardId(), subject, lecture: cardMeta.lecture, front: front.image ? "" : front.text, back: back.image ? "" : back.text, frontImage: front.image, backImage: back.image, file: file.name, page: front.page });
    if (ok) localStorage.setItem("medquest.flashcards.lastdeck", subject); // the next card starts in the same deck
    setNotice(ok ? `Flashcard saved to Practice › Flashcards (${subject}${cardMeta.lecture ? " · " + cardMeta.lecture : ""}).` : i18n("Could not save the card in this browser."));
    setPending(null);
    clearSelection();
  }

  // ---- AI ----
  function send(tool: Tool, scope: ReaderContext["scope"], quotes: Quote[]) {
    if (!file) return;
    const pageText = texts[page - 1] ?? "";
    ask({
      fileName: file.name, scope, page: quotes[0]?.page ?? page, quotes, tool, level, lecture: lecture(quotes[0]?.page ?? page),
      pageText: scope === "page" ? pageText.slice(0, 12000) : quotes[0] && !quotes[0].image ? surrounding(texts[quotes[0].page - 1] ?? "", quotes[0].text) : undefined,
    });
    clearSelection();
  }

  /** Jumps to a page from the list; on a phone the list covers the page, so it closes. */
  const jumpTo = (n: number) => { go(n); if (isPhone()) setPanel(""); };
  /** The notebook of a book page: opens at the last sheet written there, or a new one. A sheet opened from the list brings the book to its page. */
  const inkNotes = sortForList(notes).filter((a): a is Note => a.kind === "note" && !!a.ink), freshInk = (): Note => ({ ...base(), kind: "note", body: "", ink: [] });
  const hereInk = () => inkNotes.filter(x => x.page === page).at(-1) ?? freshInk();
  const openBook = (a?: Note) => { if (!file) return; endTyping(); clearSelection(); setPanel(""); setInkPage(a ?? hereInk()); if (a && a.page !== page) go(a.page); };
  useEffect(() => { setInkPage(p => p && p.page !== page ? hereInk() : p); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps -- turning the book turns to that page's notebook
  const annItem = (a: Annotation) => (
        <li key={a.id} className={a.kind}>
          <div className="row">
            {a.kind === "highlight" ? <i className="dot" style={{ background: tintColor(a.category) }} /> : a.kind === "drawing" && a.tool === "marker" ? <i className="dot" style={{ background: a.color }} /> : a.kind === "note" ? <StickyNote /> : a.kind === "bookmark" ? <Bookmark /> : chipOf(a) === "cover" ? <EyeOff /> : <PenLine />}
            <button className="go" onClick={() => jumpTo(a.page)} title={whereIs(a.page)}><CornerDownLeft /> {trf("Page {n}", { n: a.page })}</button>
            <span className="reader-spacer" />
            {a.kind === "drawing" && a.tool === "marker" && a.text && <>
              <button title="Add to a multi-passage question" onClick={() => setQueue(q => [...q, { text: a.text!, page: a.page, category: tintName(tint(a)) }])}><MessageSquarePlus /></button>
              <button title={i18n("Explain this highlight")} onClick={() => send("Explain", "selection", [{ text: a.text!, page: a.page, category: tintName(tint(a)) }])}><Sparkles /></button>
            </>}
            {a.kind === "highlight" && (
              <>
                <select aria-label={i18n("Category")} value={a.category} onChange={e => save({ ...a, category: e.target.value as Category })}>
                  {[...new Set([...fixed, ...Object.keys(ownTints), a.category])].map(c => <option key={c} value={c} data-own="">{tintName(c) || c}</option>)}
                </select>
                <button title="Add to a multi-passage question" onClick={() => setQueue(q => [...q, { text: a.text, page: a.page, category: tintName(a.category) }])}><MessageSquarePlus /></button>
                <button title={i18n("Explain this highlight")} onClick={() => send("Explain", "selection", [{ text: a.text, page: a.page, category: tintName(a.category), image: a.image }])}><Sparkles /></button>
              </>
            )}
            <button title={i18n("Delete")} onClick={() => remove(a.id)}><Trash2 /></button>
          </div>
          {whereIs(a.page) && <small className="ann-where" dir="auto"><ListTree /> {whereIs(a.page)}</small>}
          {a.kind === "note" && a.quote && <blockquote>{a.quote}</blockquote>}
          {editing?.id === a.id ? (
            <form onSubmit={e => { e.preventDefault(); commitEdit(); }}>
              {a.kind === "note"
                ? <textarea autoFocus rows={3} aria-label={i18n("Note")} value={editing.value} onChange={e => setEditing({ id: a.id, value: e.target.value })} />
                : <input autoFocus aria-label={i18n("Bookmark title")} value={editing.value} onChange={e => setEditing({ id: a.id, value: e.target.value })} />}
              <div className="row"><button className="primary">{i18n("Save")}</button><button type="button" onClick={() => setEditing(null)}>{i18n("Cancel")}</button></div>
            </form>
          ) : (
            a.kind === "note" && a.ink ? <button className="nb-thumb" title={i18n("Open the notebook")} onClick={() => openBook(a)}>
              <svg viewBox="0 0 1000 1400" aria-hidden="true"><NotePaper ink={a.ink} pics={a.pics} draw={noteLine} id={"th" + a.id} /></svg><span dir="auto" data-own={a.body ? "" : undefined}>{a.body || i18n("Notebook page")}</span></button> :
            <p dir="auto" data-own={a.kind === "drawing" && !a.text ? undefined : ""} onClick={() => (a.kind === "note" || a.kind === "bookmark") && setEditing({ id: a.id, value: label(a) })}>
              {label(a) || <em>{i18n("Empty note. Click to write.")}</em>}
            </p>
          )}
        </li>
  );
  /** Everything in the list by topic (closed: how many highlights, covers… it holds), then by page (closed: how many on that page), then the items themselves. */
  function groupedList() {
    const groups = new Map<string, { name: string; range: string; pages: Map<number, Annotation[]>; all: Annotation[] }>();
    for (const a of listed) {
      const t = topicAt(topics, a.page), key = t?.id ?? "front", g = groups.get(key) ?? { name: t?.title ?? (topics.length && a.page < Math.min(...topics.map(x => x.from)) ? i18n("Front pages") : i18n("Other pages")), range: t ? trf("p. {from}–{to}", { from: t.from, to: t.to }) : "", pages: new Map(), all: [] as Annotation[] };
      g.pages.set(a.page, [...(g.pages.get(a.page) ?? []), a]); g.all.push(a); groups.set(key, g);
    }
    const flip = (k: string) => setOpenGroups(o => { const n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
    const count = (items: Annotation[]) => kinds.map(([k, name]) => [i18n(name), items.filter(a => chipOf(a) === k).length] as const).filter(x => x[1]).map(([name, n]) => `${name} ${n}`).join(" · ");
    return [...groups].map(([key, g]) => (
      <li key={key} className="cgroup">
        <button className="cgroup-head" aria-expanded={openGroups.has(key)} onClick={() => flip(key)}>
          {openGroups.has(key) ? <ChevronDown /> : <ChevronRight />}<b dir="auto">{g.name}</b><small>{g.range && g.range + " · "}{count(g.all)}</small>
        </button>
        {openGroups.has(key) && (
          <ul className="notes cgroup-pages">
            {[...g.pages].sort((x, y) => x[0] - y[0]).map(([pg, items]) => (
              <li key={pg} className="cpage">
                <div className="cpage-head">
                  <button className="cgroup-head" aria-expanded={openGroups.has(key + pg)} title={i18n("Show what is on this page")} aria-label={`${i18n("Show what is on this page")}: ${pg}`} onClick={() => flip(key + pg)}>{openGroups.has(key + pg) ? <ChevronDown /> : <ChevronRight />}</button>
                  <button className="cpage-go" onClick={() => jumpTo(pg)}><span><b>{trf("Page {n}", { n: pg })}</b><small>{count(items)}</small></span><i><CornerDownLeft /> {i18n("Go")}</i></button>
                </div>
                {openGroups.has(key + pg) && <ul className="notes">{items.map(annItem)}</ul>}
              </li>
            ))}
          </ul>
        )}
      </li>
    ));
  }

  const swatches = (value: string, choose: (c: string) => void) => (
    <div className="pen-colors">
      {palette.map(c => <button key={c} className="ink-swatch" style={{ background: c }} aria-label={"Colour " + c} aria-pressed={value === c} onClick={() => choose(c)} />)}
      <input type="color" className="ink-custom" aria-label={i18n("Pick another colour")} value={value} onChange={e => choose(e.target.value)} />
    </div>
  );
  /** What moves with the lasso while it is dragged. */
  const drag = (id: string, w: number, h: number) => (picked?.ids.has(id) && (moveBy[0] || moveBy[1]) ? `translate(${moveBy[0] * w} ${moveBy[1] * h})` : undefined);
  return (
    <section ref={section} className={"reader " + side + (rail ? " rail-on" : "") + (full ? " full" : "") + (full && barOff ? " bar-off" : "")} aria-label={i18n("Book reader")}>
      {full && homeTip && <div className="home-tip" role="dialog" aria-label={i18n("Hide Safari's bars")}>
        <b>{i18n("Hide Safari's bars")}</b>
        <HomeSteps />
        <button className="pen-done" onClick={() => { setHomeTip(false); try { localStorage.setItem(homeKey, "seen"); } catch { /* storage blocked */ } }}>{i18n("Got it")}</button>
      </div>}
      {full && barOff && <button className="bar-peek" title={i18n("Show the top bar")} onClick={() => setBarOff(false)}><ChevronDown /></button>}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><path id="ink-grain" d={grain} /></defs></svg>
      <div className="reader-top" ref={top}>
      <div className="reader-bar">
        <div className="bar-group">
          <button title={i18n("Files")} aria-expanded={panel === "files"} onClick={() => setPanel(panel === "files" ? "" : "files")}><FolderOpen /></button>
          <button className="undo" title={i18n("Undo")} disabled={!done.current.length} onClick={() => stepBack(done.current, undone.current, true)}><Undo2 /></button>
          <button className="redo" title={i18n("Redo")} disabled={!undone.current.length} onClick={() => stepBack(undone.current, done.current, false)}><Redo2 /></button>
        </div>
        {file && <i className={"time-dot" + (timing ? " on" : "")} role="status" title={timing ? i18n("Timing this page for your Study Plan") : i18n("Page timer paused: move, scroll or write to resume")} />}
        <b className="reader-name" title={file?.name}>{file?.name ?? i18n("No book open")}</b>
        <div className="tool-bar" role="toolbar" aria-label={i18n("Page tools")}>
          {/* for a student with no stylus: one press and a finger writes and highlights */}
          <button className="finger-write" aria-pressed={pen.finger} disabled={!file} title={i18n("Write with a finger too")} onClick={() => {
            setPen({ ...pen, finger: !pen.finger });
            if (!pen.finger && !draw && !picking && !(area && areaTr)) take("pen");
          }}><FingerInk /><small>{i18n("Finger")}</small></button>
          {bar.map(([t, l, Icon]) => (
            <button key={t} data-tour={t} aria-pressed={taken === t} disabled={!file} title={taken === t && sheets[t] ? i18n("Settings") : i18n(l)} onClick={() => take(t)}>
              <Icon style={t === "marker" ? { color: pen.hl } : undefined} /><small>{i18n(l)}</small>{taken === t && sheets[t] && <ChevronDown className="caret" />}
            </button>
          ))}
        </div>
        <div className="bar-end">
        <div className="bar-group">
          <button className="page-turn" title={i18n("Previous page")} disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft /></button>
          <label className="page-box">
            <input aria-label={i18n("Page")} inputMode="numeric" value={page} onChange={e => /^\d+$/.test(e.target.value) && go(+e.target.value)} />
            <span>/ {pages || "–"}</span>
          </label>
          <button className="page-turn" title={i18n("Next page")} disabled={page >= pages} onClick={() => go(page + 1)}><ChevronRight /></button>
        </div>
        <div className="bar-group">
          <button title={i18n("Zoom out")} onClick={() => zoomBy(1 / 1.2)}><ZoomOut /></button>
          <button className="zoom-label" title={i18n("Fit width")} onClick={fit}>{Math.round(zoom * 100)}%</button>
          <button title={i18n("Zoom in")} onClick={() => zoomBy(1.2)}><ZoomIn /></button>
        </div>
        <div className="bar-group">
          <button className="ai-btn" title={i18n("Ask Professor AI about this page")} onClick={() => send("Explain", "page", [])}><Sparkles /></button>
          <button data-tour="chat" title={chat ? i18n("Hide chat") : i18n("Show chat beside the book")} aria-pressed={chat} onClick={toggleChat}><MessageSquare /></button>
          <button title={full ? i18n("Exit full screen (Esc)") : i18n("Full screen")} data-tour="full" aria-pressed={full} onClick={toggleFull}>{full ? <Minimize2 /> : <Maximize2 />}</button>
          {full && <button title={i18n("Hide this bar")} onClick={() => setBarOff(true)}><ChevronUp /></button>}
        </div>
        </div>
      </div>
          {sheet && sheet !== "tr" && (
            <div key={sheet} ref={underButton} className="pen-sheet" role="dialog" aria-label={i18n("Settings")}>
              {sheet === "words" && <><ToolDemo kind="words" color="#5b8cff" />{explain("words")}</>}
              {(sheet === "cover" || sheet === "text" || sheet === "image") && <><ToolDemo kind={sheet} color={sheet === "cover" ? coverInk : ink} />{explain(sheet)}</>}
              {sheet === "cover" && swatches(coverInk, setCoverInk)}
              {sheet === "text" && <>{swatches(typing?.color ?? ink, c => { setInk(c); if (typing) setTyping({ ...typing, color: c }); })}
                <label className="pen-row"><span>{i18n("Size")}</span><input type="range" min={0.012} max={0.07} step={0.002} value={typing?.width ?? pen.txt} onChange={e => { const v = +e.target.value; setPen({ ...pen, txt: v }); if (typing) setTyping({ ...typing, width: v }); }} /></label></>}
              {sheet === "shape" && <>{explain("shape")}
                <div className="shape-pick">{shapes.map(([k, l]) => <button key={k} aria-pressed={pen.shape === k} title={i18n(l)} onClick={() => setPen({ ...pen, shape: k })}>
                  <svg viewBox="0 0 60 44" aria-hidden="true"><path pathLength={1} d={path(shapePoints(k, [0.12, 0.1], [0.88, 0.63]), 60, 60)} style={{ fill: pen.fill && !/line|arrow/.test(k) ? ink + "55" : "none" }} stroke={ink} strokeWidth={3.5} /></svg><small>{i18n(l)}</small></button>)}</div>
                <div className="pen-types many">{shapeInks.map(([k, l]) => (
                  <button key={k} className="pen-type" aria-pressed={pen.shapeInk === k} onClick={() => setPen({ ...pen, shapeInk: k })}>
                    <svg viewBox="0 0 160 60" className={light(ink) > 190 ? "on-dark" : undefined} aria-hidden="true">{strokeEl(k, wave, ink, 8, k, pen.shapeOp)}</svg><b>{i18n(k === "ball" ? "Plain" : l)}</b>
                  </button>))}</div>
                {swatches(ink, setInk)}
                <label className="pen-row"><span>{i18n("Paint the inside")}</span><input type="checkbox" className="switch" checked={pen.fill} onChange={() => setPen({ ...pen, fill: !pen.fill })} /></label>
                <label className="pen-row"><span>{i18n("Width")}</span><input type="range" min={0.001} max={0.014} step={0.0005} value={penW} onChange={e => setPenW(+e.target.value)} /></label>
                <label className="pen-row"><span>{i18n("Opacity")}</span><input type="range" min={0.15} max={1} step={0.05} value={pen.shapeOp} onChange={e => setPen({ ...pen, shapeOp: +e.target.value })} /></label></>}
              {sheet === "fill" && <><ToolDemo kind="fill" color={pen.paint} />
                {explain("fill")}
                {swatches(pen.paint, c => setPen({ ...pen, paint: c }))}
                <label className="pen-row"><span>{i18n("Opacity")}</span><input type="range" min={0.15} max={1} step={0.05} value={pen.paintOp} onChange={e => setPen({ ...pen, paintOp: +e.target.value })} /></label></>}
              {sheet === "laser" && <>
                <svg className="laser-show" viewBox="0 0 160 60" aria-hidden="true">{strokeEl("laser", wave, pen.laser, pen.laserW * 700, "glow")}</svg>{explain("laser")}
                {swatches(pen.laser, c => setPen({ ...pen, laser: c }))}
                <label className="pen-row"><span>{i18n("Width")}</span><input type="range" min={0.002} max={0.014} step={0.001} value={pen.laserW} onChange={e => setPen({ ...pen, laserW: +e.target.value })} /></label></>}
              {sheet === "lasso" && <>
                <div className="pen-modes">{([["Rectangle", "box"], ["Freehand", "free"]] as const).map(([l, k]) => (
                  <button key={k} className="pen-mode" aria-pressed={pen.loop === k} onClick={() => setPen({ ...pen, loop: k })}>
                    <svg viewBox="0 0 120 56" className="pen-demo carry" aria-hidden="true"><g className="carried"><path className="carry-ink" d="M30 30C38 14 46 44 54 28S68 20 72 28" />{k === "box" ? <rect className="carry-loop" pathLength={1} x="20" y="10" width="62" height="36" rx="3" /> : <path className="carry-loop" pathLength={1} d="M22 32C14 12 36 4 50 10C64 16 82 6 86 24C90 44 68 40 56 46C40 52 28 46 22 32Z" />}</g></svg><b>{i18n(l)}</b>
                  </button>))}</div>{explain("lasso")}
                {([["takePen", "Pick up pen strokes", "Pens and shapes"], ["takeMark", "Pick up highlighter strokes", "Highlighter and covers"], ["takeBox", "Pick up boxes", "Typed text and pictures"]] as const).map(([k, l, tip]) => (
                  <label key={k} className="pen-row"><RowDemo kind="grab" icon={{ takePen: PenLine, takeMark: Highlighter, takeBox: Type }[k]} /><span>{i18n(l)}<small>{i18n(tip)}</small></span><input type="checkbox" className={"switch " + k} checked={pen[k]} onChange={() => setPen({ ...pen, [k]: !pen[k] })} /></label>))}</>}
              {sheet === "image" && <label className="upload-pic"><ImagePlus /> {i18n("Add a picture to the page")}<input type="file" accept="image/*" aria-label={i18n("Add a picture to the page")} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) addPicture(f); }} /></label>}
              {sheet === "image" && <button className="upload-pic" onClick={() => void pastePicture()}><Copy /> {i18n("Paste a picture")}</button>}
              {sheet === "image" && pasteBox && <div className="paste-box" contentEditable suppressContentEditableWarning inputMode="none" role="textbox" aria-label={i18n("Paste a picture")} onPaste={e => void onPastePicture(e)} onBeforeInput={e => e.preventDefault()} />}
              {sheet === "erase" && (
                <div className="pen-modes">
                  {([["Whole", false, "Removes the whole stroke you touch"], ["Partial", true, "Cuts out only the part you touch"]] as const).map(([l, part, tip]) => (
                    <button key={l} className="pen-mode" aria-pressed={pen.partial === part} title={tip} onClick={() => setPen({ ...pen, partial: part })}>
                      <svg viewBox="0 0 120 56" className={"pen-demo " + (part ? "partial" : "whole")} aria-hidden="true">
                        <path pathLength="100" d="M8 34 C 30 4, 50 4, 64 28 S 100 50, 112 20" />
                        <circle className="pen-demo-eraser" cx="8" cy="30" r="8" />
                      </svg>
                      <b>{i18n(l)}</b><small>{i18n(tip)}</small>
                    </button>
                  ))}
                </div>
              )}
              {sheet === "erase" && <label className="pen-row"><span>{i18n("Size")}</span><input type="range" min={0.004} max={0.04} step={0.002} value={pen.size} onChange={e => setPen({ ...pen, size: +e.target.value })} /><output>{Math.round(pen.size * 1000)}</output></label>}
              {inkSheet && <div className="pen-tabs"><button aria-pressed={penTab === "basic"} onClick={() => setPenTab("basic")}>{i18n("Basic")}</button><button aria-pressed={penTab === "adv"} onClick={() => setPenTab("adv")}>{i18n("Advanced settings")}</button></div>}
              {sheet === "pen" && penTab === "basic" && <>
                <div className="pen-types many">{penStyles.map(([k, l]) => (
                  <button key={k} className="pen-type" aria-pressed={pen.style === k} onClick={() => setPen({ ...pen, style: k })}>
                    <svg viewBox="0 0 160 60" className={light(ink) > 190 ? "on-dark" : undefined} aria-hidden="true">{strokeEl(k, wave, ink, 8, k)}</svg><b>{i18n(l)}</b>
                  </button>))}</div>
                {swatches(ink, setInk)}
                <label className="pen-row"><span>{i18n("Width")}</span><input type="range" min={0.001} max={0.014} step={0.0005} value={penW} onChange={e => setPenW(+e.target.value)} /></label>
                <label className="pen-row"><span>{i18n("Opacity")}</span><input type="range" min={0.15} max={1} step={0.05} value={pen.opacity} onChange={e => setPen({ ...pen, opacity: +e.target.value })} /></label>
              </>}
              {sheet === "marker" && penTab === "basic" && <>
                <ToolDemo kind="marker" color={pen.hl} />{explain("marker")}
                <div className="pen-types marks">{markStyles.map(([k, l]) => (
                  <button key={k} className="pen-type" aria-pressed={pen.hlStyle === k} onClick={() => setPen({ ...pen, hlStyle: k })}>
                    <svg viewBox="0 0 160 60" aria-hidden="true">{markerEl("show-" + k, straight(k) ? [[22, 30], [138, 30]] : wave, pen.hl, 18, k, pen.hlOp)}</svg><b>{i18n(l)}</b>
                  </button>))}</div>
                {swatches(pen.hl, c => setPen({ ...pen, hl: c }))}
                <label className="pen-row"><span>{i18n("Width")}</span><input type="range" min={0.008} max={0.05} step={0.002} value={pen.hlW} onChange={e => setPen({ ...pen, hlW: +e.target.value })} /></label>
                <label className="pen-row"><span>{i18n("Opacity")}</span><input type="range" min={0.15} max={0.8} step={0.05} value={pen.hlOp} onChange={e => setPen({ ...pen, hlOp: +e.target.value })} /></label>
              </>}
              {inkSheet && penTab === "basic" && (() => { const f = nowFav(sheet as "pen" | "marker"), kept = favs.some(x => sameFav(x, f)); return (
                <button className="fav-add" aria-pressed={kept} disabled={!kept && favs.length >= 8} onClick={() => { setFavs(kept ? favs.filter(x => !sameFav(x, f)) : [...favs, f]); setFavsOpen(true); }}>
                  <Star /> {i18n(kept ? "Remove from favourites" : "Add to favourites")}{!kept && favs.length >= 8 && <small>{i18n("Eight at most")}</small>}</button>); })()}
              {sheet === "pen" && penTab === "adv" && <label className="pen-row"><span>{i18n("Pen pressure")}<small>{i18n("Press lightly for a thin line, harder for a thick one. For a stylus only")}</small></span>
                <input type="range" className="pen-feel" min={0} max={1.5} step={0.1} value={pen.feel} onChange={e => setPen({ ...pen, feel: +e.target.value })} /></label>}
              {inkSheet && penTab === "adv" && <div className="pen-row col"><span>{i18n("Smooth my writing")}<small>{i18n("Steadies a shaky hand or a finger")}</small></span>
                <div className="pen-types">{smoothing.map(([l, r, tip], i) => (
                  <button key={l} className="pen-type" aria-pressed={pen.smooth === i} onClick={() => setPen({ ...pen, smooth: i })}>
                    <svg viewBox="0 0 160 60" className={light(ink) > 190 ? "on-dark" : undefined} aria-hidden="true">{strokeEl(l, steady(shaky, r, 1), ink, 6)}</svg><b>{i18n(l)}<small>{i18n(tip)}</small></b>
                  </button>))}</div></div>}
              {inkSheet && penTab === "adv" && <>
                <label className="pen-row"><span>{i18n("Extra steadiness")}<small>{i18n("More help for messy handwriting. Lower it if small letters lose their shape")}</small></span>
                  <input type="range" className="pen-steady" min={0} max={30} step={3} value={pen.steady} onChange={e => setPen({ ...pen, steady: +e.target.value })} /></label>
                <div className="pen-row col"><span>{i18n("Writing lines")}<small>{i18n("Faint lines on the page to keep your writing straight. They are not saved")}</small></span>
                  <div className="pen-tabs">{([["", "None"], ["lines", "Ruled"], ["grid", "Squares"]] as const).map(([k, l]) => <button key={l} className={"pen-guides-" + l} aria-pressed={pen.guides === k} onClick={() => setPen({ ...pen, guides: k })}>{i18n(l)}</button>)}</div></div>
                {pen.guides && <label className="pen-row"><span>{i18n("Line spacing")}</span><input type="range" min={0.025} max={0.08} step={0.005} value={pen.gap} onChange={e => setPen({ ...pen, gap: +e.target.value })} /></label>}
                <label className="pen-row"><span>{i18n("Straighten lines")}<small>{i18n("A nearly straight long line comes out straight, for underlining and tables")}</small></span>
                  <input type="checkbox" className="switch pen-ruler" checked={pen.ruler} onChange={() => setPen({ ...pen, ruler: !pen.ruler })} /></label></>}
              {(sheet === "erase" || (inkSheet && penTab === "adv")) && <>{inkSheet && ([["sound", "Writing sound", "The sound of a pen on paper while you write"], ["fx", "Sound effects", "A short sound for shapes and for the eraser"], ["pop", "Show the tool that comes back", "Its icon appears when the app changes the tool by itself"]] as const).map(([k, l, tip]) => (
                <label key={k} className="pen-row"><RowDemo kind="pulse" icon={{ sound: Volume2, fx: Shapes, pop: PenLine }[k]} /><span>{i18n(l)}<small>{i18n(tip)}</small></span><input type="checkbox" className={"switch pen-" + k} checked={pen[k]} onChange={() => setPen({ ...pen, [k]: !pen[k] })} /></label>))}
              <label className="pen-row"><RowDemo kind="back" /><span>{i18n("Auto switch back")}<small>{i18n("When the eraser lifts, the pen comes back by itself")}</small></span>
                <input type="checkbox" className="switch" checked={pen.back} onChange={() => setPen({ ...pen, back: !pen.back })} /></label>
              <label className="pen-row"><RowDemo kind="finger" /><span>{i18n("Write with a finger too")}<small>{i18n("Off: only the stylus writes. Your hand never draws, and a finger scrolls the page")}</small></span>
                <input type="checkbox" className="switch pen-finger" checked={pen.finger} onChange={() => setPen({ ...pen, finger: !pen.finger })} /></label>
              <label className="pen-row"><RowDemo kind="direct" /><span>{i18n("The stylus writes at once")}<small>{i18n("It writes as soon as it touches the page, without opening the pen. Off: it selects text")}</small></span>
                <input type="checkbox" className="switch pen-direct" checked={pen.direct} onChange={() => setPen({ ...pen, direct: !pen.direct })} /></label>
              <label className="pen-row"><ScribbleDemo /><span>{i18n("Scribble out to erase")}<small>{i18n("Scribble over your writing with the pen to erase it")}</small></span>
                <input type="checkbox" className="switch" checked={pen.scribble} onChange={() => setPen({ ...pen, scribble: !pen.scribble })} /></label></>}
              <button className="pen-done" onClick={() => setSheet("")}>{i18n("Done")}</button>
            </div>
          )}
          {sheet === "tr" && (
            <div key={sheet} ref={underButton} className="pen-sheet" role="dialog" aria-label={i18n("Translate settings")}>
              <div className="pen-modes">
                {([["Rectangle", false], ["Freehand", true]] as const).map(([l, free]) => (
                  <button key={l} className="pen-mode" aria-pressed={tr.free === free} onClick={() => setTr({ ...tr, free })}>
                    <svg viewBox="0 0 120 56" className={"pen-demo sel " + (free ? "free" : "rect")} aria-hidden="true">
                      {free ? <path d="M30 34 C 20 14, 60 6, 84 18 S 96 46, 62 44 S 36 48, 30 34 Z" /> : <rect x="26" y="10" width="68" height="36" rx="3" />}
                      <circle className="pen-demo-eraser" cx="26" cy="10" r="6" />
                    </svg>
                    <b>{i18n(l)}</b>
                  </button>
                ))}
              </div>
              <div className="tr-langs">
                <label><small>{i18n("From")}</small>
                  <select aria-label={i18n("Translate from")} value={tr.from} onChange={e => setTr({ ...tr, from: e.target.value })}>
                    <option value="auto">🌐 Detect</option>{languages.map(([c, n, f]) => <option key={c} value={c}>{f} {n}</option>)}
                  </select></label>
                <button className="tr-swap" title={i18n("Swap languages")} disabled={tr.from === "auto"} onClick={() => setTr({ ...tr, from: tr.to, to: tr.from })}><ArrowLeftRight /></button>
                <label><small>{i18n("To")}</small>
                  <select aria-label={i18n("Translate to")} value={tr.to} onChange={e => setTr({ ...tr, to: e.target.value })}>
                    {languages.map(([c, n, f]) => <option key={c} value={c}>{f} {n}</option>)}
                  </select></label>
              </div>
              <div className="pen-row col"><span>{i18n("Read aloud")}<small>{i18n(tr.read === "off" ? "Nothing is read aloud after a translation." : tr.read === "to" ? "The translation is read aloud." : "The original text is read aloud.")}</small></span>
                <div className="seg">{([["off", "🔇 Off"], ["from", "Original"], ["to", "Translation"]] as const).map(([k, l]) => <button key={k} aria-pressed={tr.read === k} onClick={() => setTr({ ...tr, read: k })}>{i18n(l)}</button>)}</div></div>
              <div className="pen-row col"><span>{i18n("Voice")}<small>{i18n(voicesFor(tr.to).some(v => nice(v) === 2) ? "A natural voice was found on this device." : "No natural voice on this device: the Google voice is used.")}</small></span>
                <select aria-label={i18n("Voice")} value={tr.voice} onChange={e => {
                  // picking a voice lets the student hear it; the natural voice has its own button until it is downloaded
                  const voice = e.target.value; setTr({ ...tr, voice }); hush();
                  if (voice !== "piper" || piperReady()) sample(voice);
                }}>
                  <option value="auto">{i18n("Best available")}</option><option value="piper">{i18n("Natural English (fast)")}</option><option value="google">{i18n("Google voice")}</option>
                  {[...new Set([...voicesFor(tr.from), ...voicesFor(tr.to)])].map(v => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft /, "")}</option>)}
                </select>
                {!piperReady() && <button className="primary" disabled={voicePct !== null} onClick={() => { setVoicePct(0); loadPiper(setVoicePct).then(() => { setVoicePct(null); setTr(t => ({ ...t, voice: "piper" })); }).catch(e => { setVoicePct(null); setNotice(`The natural voice could not be downloaded. Close the app, open it and try again. (${String((e as Error)?.message ?? e).slice(0, 140)})`); }); }}>
                  {voicePct === null ? i18n("Download natural English voice (about 60 MB, once)") : voicePct >= 99 ? "Starting the voice…" : `Downloading… ${voicePct}%`}</button>}
                <input type="range" min={0.7} max={1.4} step={0.1} value={tr.rate} aria-label={i18n("Speaking speed")} onChange={e => setTr({ ...tr, rate: +e.target.value })} />
                <div className="row"><small>{trf("Speed {n}×", { n: tr.rate.toFixed(1) })}</small><button onClick={() => {
                  if (talking) return hush();
                  sample(tr.voice);
                }}>{talking ? <><Square /> {i18n("Stop the voice")}</> : <><Volume2 /> {i18n("Try")}</>}</button></div></div>
              <label className="pen-row"><span>{i18n("Keep the translation on the screen")}<small>{i18n(tr.secs ? "The translation closes on its own." : "Close it with the × button.")}</small></span>
                <input type="checkbox" className="switch" checked={!tr.secs} onChange={() => setTr({ ...tr, secs: tr.secs ? 0 : defaultTr.secs })} /></label>
              {tr.secs > 0 && <label className="pen-row"><span>{trf("It stays {n} seconds", { n: tr.secs })}</span>
                <input type="range" min={3} max={60} step={1} value={tr.secs} aria-label={i18n("Seconds on screen")} onChange={e => setTr({ ...tr, secs: +e.target.value })} /></label>}
              <button className="pen-done" onClick={() => setSheet("")}>{i18n("Done")}</button>
            </div>
          )}
      </div>
      {area && !areaTr && (
        <div className="reader-strip">
          <span><Scan /> {i18n("Drag a box around the part you want")}</span>
          {selection?.image && <button className="primary copy-box" onClick={() => copyText(selection.page, { rect: selection.rects[0], image: selection.image!, more: selection.more })}><Copy /> {i18n("Copy text")}</button>}
          <button className="copy-page" onClick={() => copyText(page)}><Copy /> {i18n("Copy page text")}</button>
          <button onClick={() => { setArea(false); setSelection(null); }}><X /> {i18n("Done")}</button>
        </div>
      )}
      {pending && (
        <div className="reader-strip">
          <span><SquareStack /> Card {pending.side}: “{pending.text.length > 40 ? pending.text.slice(0, 37) + "…" : pending.text}”. Now select the {pending.side === "front" ? "back" : "front"}.</span>
          {newDeck ? (
            <input aria-label={i18n("New deck name")} autoFocus className="card-meta" value={cardMeta.subject} onChange={e => setCardMeta({ ...cardMeta, subject: e.target.value })} placeholder={i18n("Name the new deck")} />
          ) : (
            <select aria-label={i18n("Card deck")} className="card-meta" value={cardMeta.subject}
              onChange={e => { if (e.target.value === "\u0000new") { setNewDeck(true); setCardMeta({ ...cardMeta, subject: "" }); } else setCardMeta({ ...cardMeta, subject: e.target.value }); }}>
              {[...new Set([cardMeta.subject, ...cardDecks(readCards(localStorage), Date.now(), readDeckNames(localStorage)).map(d => d.subject)].filter(Boolean))].map(d => <option key={d}>{d}</option>)}
              <option value={"\u0000new"}>{i18n("+ New deck…")}</option>
            </select>
          )}
          <select aria-label={i18n("Card lecture")} className="card-meta" value={cardMeta.lecture} onChange={e => setCardMeta({ ...cardMeta, lecture: e.target.value })}>
            <option value="">{i18n("No lecture")}</option>
            {[...new Set([...(cardMeta.lecture ? [cardMeta.lecture] : []), ...topics.map(t => t.title)])].map(t => <option key={t}>{t}</option>)}
          </select>
          <button onClick={() => setPending(null)}><X /> {i18n("Cancel")}</button>
        </div>
      )}
      {queue.length > 0 && (
        <div className="reader-strip queue">
          <span>{queue.length} selected</span>
          <button className="primary" onClick={() => { send("Explain", "selection", queue); setQueue([]); }}><Sparkles /> {i18n("Explain together")}</button>
          <select aria-label={i18n("Tool for selected passages")} value="" onChange={e => { send(e.target.value as Tool, "selection", queue); setQueue([]); }}>
            <option value="" disabled>{i18n("Other tool…")}</option>
            {tools.slice(1).map(t => <option key={t}>{t}</option>)}
          </select>
          <button onClick={() => setQueue([])}><X /> {i18n("Clear")}</button>
        </div>
      )}

      <div className="reader-split">
      {vidOpen && videos.length > 0 && <LectureDock names={videos} close={() => setVidOpen(false)} size={vidSize} resize={setVidSize} layout={vidLayout} arrange={setVidLayout} />}
      <div className="reader-body">
        {rail ? (
          <div className="reader-rail" role="toolbar" aria-label={i18n("Book bar")}>
            <button data-tour="topics" title={i18n("Book topics")} aria-expanded={panel === "topics"} onClick={() => setPanel(panel === "topics" ? "" : "topics")}><ListTree /><small>{i18n("Topics")}</small></button>
            <button data-tour="layers" title={i18n("Annotations")} aria-expanded={panel === "list"} onClick={() => setPanel(panel === "list" ? "" : "list")}><Layers /><small>{i18n("Highlights")}</small>{!told && listable.length > 0 && <i className="rail-count">{listable.length}</i>}</button>
            <button title={i18n("Search in file")} aria-expanded={panel === "search"} onClick={() => setPanel(panel === "search" ? "" : "search")}><Search /><small>{i18n("Search")}</small></button>
            <hr />
            <button title={i18n("Bookmark this page")} disabled={!file} onClick={addBookmark}><BookmarkPlus /><small>{i18n("Bookmark")}</small></button>
            <button data-tour="notebook" title={i18n("Study notebook: write with the pen")} disabled={!file} aria-pressed={!!inkPage} onClick={() => inkPage ? setInkPage(null) : openBook()}><NotebookPen /><small>{i18n("Notebook")}</small></button>
            <button title={i18n("Select an area (scanned books)")} disabled={!file} aria-pressed={area && !areaTr} onClick={() => { endTyping(); setArea(!(area && !areaTr)); setAreaTr(false); setDraw(false); setSheet(""); clearSelection(); }}><Scan /><small>{i18n("Area")}</small></button>
            <button className={voiceNotes.recording ? "on-air" : undefined} data-tour="voice" title={i18n("Voice recordings")} disabled={!file} aria-expanded={panel === "voice"} onClick={() => setPanel(panel === "voice" ? "" : "voice")}><Mic /><small>{voiceNotes.recording ? clock(voiceNotes.ms) : i18n("Record")}</small></button>
            {videos.length > 0 && <button title={i18n("Lecture videos")} aria-pressed={vidOpen} onClick={() => setVidOpen(!vidOpen)}><Clapperboard /><small>{i18n("Video")}</small></button>}
            <button className="rail-help" title={i18n("The tools of the reader, one by one")} disabled={!file} onClick={() => dispatchEvent(new CustomEvent(LESSON_EVENT, { detail: readerLesson }))}><CircleHelp /><small>{i18n("How to use")}</small></button>
            <button className="rail-set" data-tour="side" title={i18n("Bar settings")} aria-expanded={sidePick} onClick={() => setSidePick(!sidePick)}><Settings /><small>{i18n("Settings")}</small></button>
            <button className="rail-close" title={i18n("Close this bar")} onClick={() => { setRail(false); setPanel(""); setSidePick(false); }}><PanelLeftClose /></button>
          </div>
        ) : <button className="rail-open" title={i18n("Topics and highlights")} onClick={() => setRail(true)}><PanelLeftOpen /></button>}
        {rail && sidePick && <div className="side-pick" role="dialog" aria-label={i18n("Where should this bar be?")}>
          <b>{i18n("Where should this bar be?")}</b><small>{i18n("Professor AI always opens on the other side.")}</small>
          <div>{(["left", "right"] as const).map(s => (
            <button key={s} aria-pressed={side === s} onClick={() => { if (side !== s) swap(); }}>
              <svg viewBox="0 0 96 72" className={s} aria-hidden="true"><rect className="bit" x="4" y="4" width="88" height="10" rx="3" /><g className="moves"><rect className="its-bar" x="4" y="18" width="10" height="50" rx="3" /><rect className="bit" x="18" y="18" width="42" height="50" rx="3" /><rect className="prof" x="64" y="18" width="28" height="50" rx="3" /></g></svg>
              {i18n(s === "left" ? "On the left" : "On the right")}
            </button>))}</div>
          <button className="pen-done" onClick={() => setSidePick(false)}>{i18n("Done")}</button>
        </div>}
        {!!favs.length && <div className="fav-dock" role="toolbar" aria-label={i18n("Favourite tools")}>
          <button title={i18n("Favourite tools")} aria-expanded={favsOpen} onClick={() => setFavsOpen(!favsOpen)}><Star /></button>
          {favsOpen && favs.map((f, i) => { const on = taken === f.tool && sameFav(f, nowFav(f.tool)); return (
            <button key={i} className="fav" aria-pressed={on} title={i18n((f.tool === "pen" ? penStyles : markStyles).find(([k]) => k === f.style)?.[1] ?? "Pen")} onClick={() => takeFav(f)}>
              <svg viewBox="0 0 160 160" className={light(f.color) > 190 && f.tool === "pen" ? "on-dark" : undefined} aria-hidden="true"><g transform="translate(0 50)">{f.tool === "pen" ? strokeEl("fav" + i, wave, f.color, 8 + f.width * 1200, f.style, f.opacity) : markerEl("fav" + i, straight(f.style) ? [[22, 30], [138, 30]] : wave, f.color, 14 + f.width * 700, f.style, f.opacity)}</g></svg>
            </button>); })}
        </div>}
        {popped && (() => { const Icon = bar.find(([t]) => t === popped.tool)![2]; return <span key={popped.k} className="tool-pop" aria-hidden="true" onAnimationEnd={() => setPopped(null)}><Icon /></span>; })()}
        <div className="reader-scroll" ref={scroller} data-words={picking || undefined} data-finger={pen.finger || undefined} onPointerUp={() => setTimeout(captureSelection)} onKeyUp={captureSelection}
          onClick={e => void liftPicture(e)} onDragOver={e => e.preventDefault()} onDrop={dropPicture}
          onPointerDownCapture={stylusDown} onPointerDown={e => { if (selection && !(e.target as HTMLElement).closest(".sel-pop")) setSelection(null);
            const words = !draw && !area && (e.target as Element).matches("path.marker") && (e.target as Element).closest(".sheet")?.querySelector<HTMLElement>(".textLayer");
            if (words) startSelect(e, words); }}>
          {error && <p role="alert" className="reader-error">{error}</p>}
          {!file && (
            <div className="reader-empty">
              <FolderOpen aria-hidden="true" />
              <h3>{i18n("No book open")}</h3>
              <p>{i18n("Open a PDF here, or add your books in the Library. Then select any words to explain or translate them.")}</p>
              <div className="row">
                <button className="primary" onClick={() => setPanel("files")}>{i18n("Open a PDF")}</button>
                <a href="#library">{i18n("Go to the Library")}</a>
              </div>
            </div>
          )}
          {party && falling && <>
            <Confetti key={party.key} target={floor} count={220} race />
            <div className="race-done" role="status">
              <svg className="garland" viewBox="0 0 400 60" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
                <path d="M0 4 Q100 34 200 6 T400 4" />
                {Array.from({ length: 16 }, (_, i) => { const t = (i % 8 + 0.5) / 8, y = i < 8 ? 4 * (1 - t) ** 2 + 68 * t * (1 - t) + 6 * t * t : 6 * (1 - t) ** 2 - 44 * t * (1 - t) + 4 * t * t; return <polygon key={i} points="-9,0 9,0 0,22" transform={`translate(${(i < 8 ? 0 : 200) + t * 200} ${y})`} style={{ animationDelay: -i * 0.13 + "s" }} />; })}
              </svg>
              <div><span><Trophy aria-hidden="true" /></span><strong>{i18n("Finish line crossed!")}</strong><b dir="auto">{party.title}</b></div>
            </div>
          </>}
          {Array.from({ length: pages }, (_, i) => i + 1).map(n => {
            const [w0, h0] = dims[n - 1] ?? dims[0] ?? [612, 792], w = w0 * zoom, h = h0 * zoom;
            const sheet = { "data-page": n, className: "sheet" + (draw || area ? " drawing" : "") + (area ? " area" : "") + ((area ? areaTr && pen.seen : draw) && !pen.finger ? " stylus" : ""), style: { width: w, height: h, "--total-scale-factor": zoom } as React.CSSProperties };
            // A long book has hundreds of sheets: far ones stay empty boxes, or every page change would redraw them all and the scroll would stutter.
            if (Math.abs(n - page) > 8 && typing?.page !== n && !held.has(n)) return <div {...sheet} key={n} />;
            const here = onSheet(n);
            return (
              <div {...sheet} key={n}>
                {selection?.picture && selection.page === n && <div className="pic-frame" style={{ left: `${selection.rects[0].x * 100}%`, top: `${selection.rects[0].y * 100}%`, width: `${selection.rects[0].w * 100}%`, height: `${selection.rects[0].h * 100}%` }} aria-hidden="true" />}
                {lectures.map((l, k) => markPage("s", l) === n && <div key={"s" + k} className="race-line start" style={atLine(markKey("s", l))} aria-hidden="true"><span><FlagTriangleRight /><small>{i18n("Start")}</small><b dir="auto">{l.title}</b></span></div>)}
                {lectures.map((l, k) => { const key = `${file?.id}|${l.to}|${l.title}`; return markPage("f", l) === n && !(l.done && crossed.includes(key)) && <div key={"f" + k} className={"race-line finish" + (party?.key === key ? " crossed" : "") + (unread(l) ? " locked" : "")} style={atLine(markKey("f", l), clash(markKey("f", l)) ? 40 : 19)}><button type="button" onClick={e => {
                  const fresh = lectureMarks(file?.id), now = fresh.find(o => o.title === l.title && o.to === l.to) ?? l, left = unread(now, fresh);
                  if (left) { setNotice(`${i18n("Read each page of this lecture for 2 minutes first. Pages left:")} ${left}`); return; }
                  if (!file || !finishLecture(file.id, l.title)) { setNotice("Could not save: this browser's storage is full or blocked."); return; }
                  const sheet = e.currentTarget.closest<HTMLElement>(".sheet")!, a = e.currentTarget.getBoundingClientRect(), b = sheet.getBoundingClientRect(), down = (a.bottom - b.top) / b.height;
                  floor.current = { getBoundingClientRect: () => { const r = sheet.getBoundingClientRect(); return new DOMRect(r.left, r.top + down * r.height, r.width, 0); } };
                  setTicked(t => t + 1); setParty({ key, title: l.title });
                }}><Flag /><small>{i18n("Finish")}</small><b dir="auto">{l.title}</b></button>{party?.key === key && dust}</div>; })}
                {file && <PageCanvas doc={file.doc} n={n} hold={held.has(n)} zoom={zoom} ocrKey={file.id} found={foundText} drawn={markHits} failed={() => setError("This page could not be drawn.")} />}
                <div className="hl-layer" aria-hidden="true">
                  {here.flatMap(a => a.kind === "highlight"
                    ? a.rects.map((r, i) => <i key={a.id + i} title={tintName(a.category)} style={{ left: r.x * 100 + "%", top: r.y * 100 + "%", width: r.w * 100 + "%", height: r.h * 100 + "%", background: tintColor(a.category) }} />)
                    : [])}
                </div>
                {pen.guides && <i className={"guides " + pen.guides} aria-hidden="true" style={{ backgroundSize: `${pen.guides === "grid" ? Math.round(w * pen.gap) + "px" : "100%"} ${Math.round(w * pen.gap)}px` }} />}
                {/* highlighter has its own layer: only the layer itself can multiply with the printed page, so the words stay black */}
                <svg className="mark-layer" width={w} height={h}>
                  {here.map(a => a.kind === "drawing" && a.tool === "marker" && <g key={a.id} transform={drag(a.id, w, h)} opacity={later(a) ? 0.12 : undefined}><Ink a={a} w={w} h={h} onMark={onMark} /></g>)}
                  {liveN === n && tool === "marker" && draw && <LiveInk from={liveInk} w={w} h={h} />}
                </svg>
                <svg className="ink-layer" width={w} height={h} onClick={e => { if (draw && idle.current) tapCover(n, spot(e, e.currentTarget.getBoundingClientRect())); }} onPointerDown={e => startStroke(e, n)} onPointerMove={e => { if (!picMove(e)) moveStroke(e); }} onPointerUp={e => { if (!lifted(e)) return; if (picDrag.current) picUp(); else endStroke(); }} onPointerCancel={e => { if (!lifted(e)) return; if (picDrag.current) picUp(); else if (e.pointerType === "touch") dropStroke(); else endStroke(); }}>
                  {pictures(n).map(a => {
                    const [p0, p1] = (picLive?.id === a.id ? picLive.points : a.points), x = p0[0] * w, y = p0[1] * h, bw = (p1[0] - p0[0]) * w, bh = (p1[1] - p0[1]) * h, on = pic === a.id && draw && tool === "image";
                    return (
                      <g key={a.id} transform={drag(a.id, w, h)}>
                        <image href={a.src} x={x} y={y} width={bw} height={bh} preserveAspectRatio="none" className={"pic" + (draw && tool === "image" ? " editable" : "")} onPointerDown={e => draw && tool === "image" && picDown(e, a, "move", n)} />
                        {on && <>
                          <rect className="pic-frame" x={x} y={y} width={bw} height={bh} />
                          <circle className="pic-handle" cx={x + bw} cy={y + bh} r={9} onPointerDown={e => picDown(e, a, "size", n)} />
                        </>}
                      </g>
                    );
                  })}
                  {here.map(a => a.kind === "drawing" && a.tool !== "image" && a.tool !== "text" && a.tool !== "marker" && <g key={a.id} transform={drag(a.id, w, h)} opacity={later(a) ? 0.12 : undefined}>{a.tool === "cover" ? (() => {
                      const [p0, p1] = a.points, x = Math.min(p0[0], p1[0]) * w, bw = Math.abs(p1[0] - p0[0]) * w, bh = a.width * w, y = p0[1] * h - bh / 2, open = revealed.has(a.id);
                      return (
                        <g key={a.id}>
                          <pattern id={"cg" + a.id} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="12" height="12" fill="#fff" /><rect width="6" height="12" fill={a.color} /></pattern>
                          <rect className={"cover" + (open ? " open" : "")} x={x} y={y} width={bw} height={bh} rx={Math.min(5, bh / 4)} fill={open ? "transparent" : `url(#cg${a.id})`} style={{ "--cover": a.color } as React.CSSProperties}
                            onClick={() => !draw && !area && flip(a.id)} />
                          {open && <g className="cover-x" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); remove(a.id); }}><circle cx={x + bw} cy={y} r={9} /><text x={x + bw} y={y + 4} textAnchor="middle">×</text></g>}
                        </g>
                      );
                    })()
                    : <Ink a={a} w={w} h={h} onMark={onMark} />}</g>)}
                  {beams.filter(b => b.n === n).map(b => <g key={b.id} className="beam" onAnimationEnd={() => setBeams(l => l.filter(x => x.id !== b.id))}>{strokeEl(b.id, px(b.pts, w, h), b.color, b.width * w, "glow")}</g>)}
                  {picked?.n === n && (() => { const b = pickedBox(); return b && <rect className="area-box picked" transform={`translate(${moveBy[0] * w} ${moveBy[1] * h})`} x={b.x * w} y={b.y * h} width={b.w * w} height={b.h * h} />; })()}
                  {liveN === n && !(tool === "marker" && draw) && <LiveInk from={liveInk} w={w} h={h} />}
                  {lasso?.n === n && lasso.pts.length > 1 && <path className="area-box" d={path(lasso.pts, w, h) + " Z"} />}
                  {(boxed ?? (box?.n === n ? [{ page: n, rect: areaRect(box) }] : [])).filter(p => p.page === n).map(({ rect: r }) => <rect key="box" className="area-box" x={r.x * w} y={r.y * h} width={r.w * w} height={r.h * h} />)}
                  {selection?.image && selection.more?.filter(p => p.page === n).map(({ rect: r }) => <rect key="more" className="area-box" x={r.x * w} y={r.y * h} width={r.w * w} height={r.h * h} />)}
                  {selection?.image && selection.page === n && <rect className="area-box" x={selection.rects[0].x * w} y={selection.rects[0].y * h} width={selection.rects[0].w * w} height={selection.rects[0].h * h} />}
                </svg>
                {here.map(a => a.kind === "drawing" && a.tool === "text" && a.id !== typing?.id && (
                  <div key={a.id} className={"page-text" + (draw && tool === "text" ? " live" : "")} dir="auto" onClick={() => draw && tool === "text" && !typing && setTyping(a)}
                    style={{ left: a.points[0][0] * w, top: a.points[0][1] * h, maxWidth: (1 - a.points[0][0]) * w, fontSize: a.width * w, color: a.color, translate: picked?.ids.has(a.id) ? `${moveBy[0] * w}px ${moveBy[1] * h}px` : undefined }}>{a.text}</div>
                ))}
                {typing?.page === n && (
                  <div key={typing.id + "edit"} ref={el => { writer.current = el; if (el && !el.dataset.ready) { el.dataset.ready = "1"; el.textContent = typing.text ?? ""; el.focus(); getSelection()?.selectAllChildren(el); getSelection()?.collapseToEnd(); } }}
                    className="page-text edit" dir="auto" contentEditable="plaintext-only" role="textbox" aria-multiline="true" aria-label={i18n("Write here")} data-hint={i18n("Write here")} onKeyDown={e => { e.stopPropagation(); if (e.key === "Escape") endTyping(); }}
                    style={{ left: typing.points[0][0] * w, top: typing.points[0][1] * h, maxWidth: (1 - typing.points[0][0]) * w, fontSize: typing.width * w, color: typing.color }} />
                )}
                {picked?.n === n && !moveBy[0] && !moveBy[1] && (() => { const b = pickedBox(); return b && (
                  <div className="pic-bar" style={{ left: Math.max(0, Math.min(b.x, 0.55)) * 100 + "%", top: b.y * h > 44 ? b.y * h - 42 : (b.y + b.h) * h + 6 }}>
                    <button onClick={() => { group(() => pickedOnes().forEach(a => remove(a.id))); setPicked(null); }}><Trash2 /> {i18n("Delete")}</button>
                    <button onClick={dupPicked}><SquareStack /> {i18n("Duplicate")}</button>
                  </div>
                ); })()}
                {draw && tool === "image" && pictures(n).filter(a => a.id === pic).map(a => {
                  const [p0, p1] = picLive?.id === a.id ? picLive.points : a.points;
                  return (
                    <div key={a.id} className="pic-bar" style={{ left: Math.max(0, Math.min(p0[0], 0.55)) * 100 + "%", top: `calc(${Math.max(0, p0[1]) * 100}% - 40px)` }}>
                      <button title={i18n("Remove this picture")} onClick={() => { remove(a.id); setPic(null); }}><Trash2 /> {i18n("Delete")}</button>
                      <button onClick={() => dupPicture(a)}><SquareStack /> {i18n("Duplicate")}</button>
                      <button title="Read the words in this picture" onClick={() => readPicture2(a, n)}><Scan /> {i18n("Read text")}</button>
                    </div>
                  );
                })}
                {result?.n === n && (
                  <div className="tr-result" style={{ left: Math.max(0, Math.min(result.r.x, 0.5)) * 100 + "%", top: (result.r.y + result.r.h) * 100 + "%", maxWidth: "92%" }} dir="auto" role="status">
                    <button className="tr-x" aria-label={i18n("Close translation")} onClick={() => { trAbort.current?.abort(); hush(); setResult(null); }}><X /></button>
                    {result.text ? <>
                      <p>{result.showSource ? result.source : result.text}</p>
                      {talking ? <button className="tr-src stop" onClick={hush}><Square /> {i18n("Stop the voice")}</button>
                        : <button className="tr-src" onClick={() => speak(result.showSource ? result.source ?? "" : result.text!, result.showSource ? tr.from : tr.to)}><Volume2 /> {i18n("Listen")}</button>}
                      <button className="tr-src" aria-pressed={!tr.secs} title={i18n("Keep translations on the screen until you close them")} onClick={() => setTr({ ...tr, secs: tr.secs ? 0 : defaultTr.secs })}>{tr.secs ? <Pin /> : <PinOff />} {i18n(tr.secs ? "Keep it" : "Kept")}</button>
                      {result.source && <button className="tr-src" onClick={() => setResult({ ...result, showSource: !result.showSource })}>{i18n(result.showSource ? "Show translation" : "Show original")}</button>}
                      {tr.secs > 0 && !talking && <i className="tr-timer" style={{ animationDuration: tr.secs + "s" }} key={result.text} />}
                    </> : result.error ? <p>{result.error}</p> : <p className="tr-wait">{i18n("Translating…")}</p>}
                  </div>
                )}
                {here.map((a, i) => a.kind === "note" || a.kind === "bookmark" ? (
                  <button key={a.id} className={"pin " + a.kind} title={label(a) || "Empty note"}
                    style={a.kind === "note" && a.rects?.[0] ? { left: `calc(${(a.rects[0].x + a.rects[0].w) * 100}% + 2px)`, top: a.rects[0].y * 100 + "%" } : { right: 6, top: 6 + i * 30 }}
                    onClick={() => { if (a.kind === "note" && a.ink) { openBook(a); return; } setPanel("list"); setFilter(a.kind); setEditing({ id: a.id, value: label(a) }); }}>
                    {a.kind === "note" ? <StickyNote /> : <Bookmark />}
                  </button>
                ) : null)}
            {mark?.n === n && (
              <div className="sel-pop mark-pop" style={{ left: mark.x, top: mark.y }} role="dialog" aria-label={i18n("Marked text")}>
                <small className="sel-lecture">{i18n("Marked text")}</small>
                <p dir="auto">{mark.text || "No text under this marker (a scanned page?)."}</p>
                <div className="row">
                  <button className="primary" onClick={() => { remove(mark.id); setMark(null); }}><Trash2 /> {i18n("Delete marker")}</button>
                  <button onClick={() => setMark(null)}><X /> {i18n("Close")}</button>
                </div>
              </div>
            )}
            {selection?.page === n && (
              <div className="sel-pop" style={{ left: selection.x, top: selection.y }} role="dialog" aria-label={i18n("Selected text")}>
                {lecture(selection.page) && <small className="sel-lecture" dir="auto"><ListTree /> {lecture(selection.page)}</small>}
                {selection.picture ? <div className="row">
                  <button className="cat" onClick={() => void toNotebook(selection.image!)}><NotebookPen /> {i18n("Notebook")}</button>
                  <button className="cat" onClick={() => void toInfographic(selection.image!, selection.page)}><ImagePlus /> {i18n("Infographic")}</button>
                  {pending ? <button className="cat card-go" onClick={() => cardSide(pending.side === "front" ? "back" : "front")}><SquareStack /> Save as card {pending.side === "front" ? "back" : "front"}</button>
                    : cardPick ? <><button className="cat card-go" onClick={() => cardSide("front")}><SquareStack /> {i18n("Front")}</button><button className="cat card-go" onClick={() => cardSide("back")}><SquareStack /> {i18n("Back")}</button></>
                    : <button className="cat" onClick={() => setCardPick(true)}><SquareStack /> {i18n("Flashcard")}</button>}
                  <button className="cat" onClick={() => copyPicture(selection.image!)}><Copy /> {i18n("Copy picture")}</button>
                  <button className="primary" onClick={() => send("Explain", "selection", [{ text: selection.text, page: selection.page, image: selection.image }])}><Sparkles /> {i18n("Explain")}</button>
                </div> : <>
                <div className="row">
                  <button className="primary" onClick={() => send("Explain", "selection", [{ text: selection.text, page: selection.page, image: selection.image }])}><Sparkles /> {i18n("Explain")}</button>
                  <button title={selection.image ? "Select text to translate it (an area has no text)" : "Translate here, over the page"} disabled={!!selection.image}
                    onClick={() => { const r = selection.rects.at(-1)!; translateBox(selection.page, r, undefined, selection.text.slice(0, 3000)); clearSelection(); }}><Languages /> {i18n("Translate")}</button>
                  <button title={selection.image ? "An area has no text to read" : "Read the selected text aloud"} disabled={!!selection.image} onClick={() => talking ? hush() : speak(selection.text, tr.from)}>{talking ? <><Square /> {i18n("Stop the voice")}</> : <><Volume2 /> {i18n("Listen")}</>}</button>
                  <button title="Open Google Translate in a small window" disabled={!!selection.image}
                    onClick={() => window.open(`https://translate.google.com/?sl=auto&tl=ar&op=translate&text=${encodeURIComponent(selection.text.slice(0, 1500))}`, "medquest-translate", "popup,width=460,height=640")}>Google</button>
                  <select aria-label={i18n("Other AI tool")} value="" onChange={e => send(e.target.value as Tool, "selection", [{ text: selection.text, page: selection.page, image: selection.image }])}>
                    <option value="" disabled>{i18n("Tools…")}</option>
                    {tools.slice(1).map(t => <option key={t}>{t}</option>)}
                  </select>
                  <button title="Add to a multi-passage question" onClick={() => { setQueue(q => [...q, { text: selection.text, page: selection.page, image: selection.image }]); clearSelection(); }}><MessageSquarePlus /></button>
                </div>
                <div className={"row" + (selection.image ? " copy-first" : "")}>
                  <button className="cat copy-text" onClick={() => selection.image ? copyText(selection.page, { rect: selection.rects[0], image: selection.image, more: selection.more }) : void copyLater("text/plain", Promise.resolve(new Blob([selection.text], { type: "text/plain" }))).then(() => setNotice("Copied."), () => setNotice("No text could be copied here."))}><Copy /> {i18n("Copy text")}</button>
                  {selection.image && <button className="cat copy-picture" onClick={() => copyPicture(selection.image!)}><ImagePlus /> {i18n("Copy picture")}</button>}
                  <button className="cat copy-page" onClick={() => copyText(selection.page)}><Copy /> {i18n("Copy page text")}</button>
                </div>
                <div className="row">
                  {[...fixed, ...Object.keys(ownTints) as Category[]].map(c => (
                    <button key={c} className="cat" aria-label={tintName(c) || trf("Highlighter colour {c}", { c })} onClick={() => highlight(c)}><i style={{ background: tintColor(c) }} /><span data-own="">{tintName(c)}</span></button>
                  ))}
                  <button className="cat" onClick={() => { setPanel("list"); setFilter("highlight"); setTintEdit(true); }}><Palette /> {i18n("Customise colours")}</button>
                  <button className="cat" onClick={() => addNote(selection)}><StickyNote /> {i18n("Note")}</button>
                  {pending ? (
                    <button className="cat card-go" onClick={() => cardSide(pending.side === "front" ? "back" : "front")}><SquareStack /> Save as card {pending.side === "front" ? "back" : "front"}</button>
                  ) : cardPick ? (
                    <>
                      <button className="cat card-go" onClick={() => cardSide("front")}><SquareStack /> {i18n("Front")}</button>
                      <button className="cat card-go" onClick={() => cardSide("back")}><SquareStack /> {i18n("Back")}</button>
                    </>
                  ) : (
                    <button className="cat" onClick={() => setCardPick(true)}><SquareStack /> {i18n("Flashcard")}</button>
                  )}
                  <button className="cat" onClick={() => { setTopicDraft({ title: selection.text.slice(0, 120), from: String(selection.page), to: "" }); setPanel("topics"); clearSelection(); }}><ListTree /> {i18n("Topic")}</button>
                </div>
                </>}
              </div>
            )}
              </div>
            );
          })}
        </div>

        {panel === "files" && (
          <aside className="reader-panel files-panel">
            <div className="split"><h3>{i18n("Library files")}</h3><button title={i18n("Close")} onClick={() => setPanel("")}><X /></button></div>
            <label className={"drop-zone" + (dragging ? " over" : "")}
              onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}>
              <span className="drop-icon"><Upload /></span>
              <b>{i18n("Open a PDF")}</b>
              <small>{i18n("Click or drop a file here")}</small>
              <input type="file" accept="application/pdf,.pdf" onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </label>
            <small className="private-note">{i18n("Files stay in this browser. Nothing is uploaded.")}</small>
            {files.length > 0 && <h4>{i18n("Your books")}</h4>}
            {files.map(f => {
              const read = readBook(f.id)?.read.length ?? 0;
              return (
                <div key={f.id} className={"file-card" + (file?.id === f.id ? " chosen" : "")}>
                  <button className="file-open" onClick={() => openStored(f.id)}>
                    <span className="file-icon"><FileText /></span>
                    <span className="file-info">
                      <b title={f.name}>{f.name.replace(/\.pdf$/i, "")}</b>
                      <small>{(f.size / 1048576).toFixed(1)} MB{read ? ` · ${read} page${read > 1 ? "s" : ""} read` : ""}</small>
                    </span>
                  </button>
                  <Twice className="file-remove" title={"Remove " + f.name} onSure={async () => { await deleteFile(f.id).catch(() => {}); await deleteClips(f.id).catch(() => {}); refreshFiles(); }}><Trash2 /></Twice>
                </div>
              );
            })}
          </aside>
        )}
        {panel === "voice" && (
          <aside className="reader-panel voice-panel">
            <div className="split"><h3>{i18n("Voice recordings")}</h3><button title={i18n("Close")} onClick={() => setPanel("")}><X /></button></div>
            <button className={"mic-button" + (voiceNotes.recording ? " on" : "")} onClick={() => (voiceNotes.recording ? voiceNotes.stop() : voiceNotes.start())}>
              <span>{voiceNotes.recording ? <Square /> : <Mic />}</span><b>{voiceNotes.recording ? clock(voiceNotes.ms) : i18n("Record")}</b></button>
            <VoiceDemo />
            <small className="voice-say">{i18n(voiceNotes.recording ? "Keep writing. Press again to stop." : "Record while you write. When you play it, your writing comes back with the voice. It stays on this device.")}</small>
            <ol className="clips">{voiceNotes.clips.map(c => { const on = voiceNotes.playing?.clip.id === c.id ? voiceNotes.playing : null; return (
              <li key={c.id}><button className="clip-play" aria-label={i18n(on ? "Stop" : "Play")} onClick={() => { if (!on && c.page !== page) go(c.page); voiceNotes.play(c); }}>{on ? <Square /> : <Play />}</button>
                <span><b>{i18n("Page")} {c.page}</b><small>{new Date(c.start).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · {on ? clock(on.at) + " / " : ""}{clock(c.ms)}</small><i style={{ width: on ? Math.min(100, (on.at / Math.max(1, c.ms)) * 100) + "%" : 0 }} /></span>
                <button title={i18n("Delete")} onClick={() => { if (confirm(i18n("Delete this recording? This can't be undone."))) void voiceNotes.remove(c); }}><Trash2 /></button></li>); })}</ol>
          </aside>
        )}
        {panel === "search" && (
          <aside className="reader-panel">
            <div className="split"><h3>{i18n("Search")}</h3><button title={i18n("Close")} onClick={() => setPanel("")}><X /></button></div>
            <input type="search" autoFocus placeholder={i18n("Search this file")} aria-label={i18n("Search this file")} value={query}
              onChange={e => { setQuery(e.target.value); setHit(0); }} onKeyDown={e => e.key === "Enter" && step(e.shiftKey ? -1 : 1)} />
            <div className="row">
              <small>{query.trim().length < 2 ? i18n("Type two letters or more") : `${matches.length} result${matches.length === 1 ? "" : "s"}`}</small>
              <span className="reader-spacer" />
              <button title={i18n("Previous result")} disabled={!matches.length} onClick={() => step(-1)}><ChevronLeft /></button>
              <button title={i18n("Next result")} disabled={!matches.length} onClick={() => step(1)}><ChevronRight /></button>
            </div>
            {query.trim().length < 2 && <div className="search-show"><FileText /><Search /><small>{i18n("Finds words in the text of this book.")}</small></div>}
            <ol className="results">
              {matches.map((m, i) => (
                <li key={i}><button className={i === hit ? "chosen" : ""} onClick={() => { setHit(i); go(m.page); }}><b>p. {m.page}</b> {m.snippet}</button></li>
              ))}
            </ol>
          </aside>
        )}
        {panel === "topics" && (
          <aside className="reader-panel">
            <div className="split"><h3>{i18n("Book topics")}</h3><button title={i18n("Close")} onClick={() => setPanel("")}><X /></button></div>
            <div className="row" title="Choose which pages hold a contents list">
              <label>Index pages from p.<input inputMode="numeric" value={range.from} placeholder={String(page)} onChange={e => /^\d*$/.test(e.target.value) && setRange({ ...range, from: e.target.value })} /></label>
              <label>to p.<input inputMode="numeric" value={range.to} placeholder="same" onChange={e => /^\d*$/.test(e.target.value) && setRange({ ...range, to: e.target.value })} /></label>
              <button className="primary" onClick={readRange}>Read these pages</button>
            </div>
            {newIndexes.map(g => (
              <button key={g[0]} className="primary" onClick={() => readIndexPage(g[0])}>Add index on p. {g[0]} ({indexEntries(texts[g[0] - 1]).length} topics)</button>
            ))}
            {indexes.length > 0 && (
              <div className="row index-pick">
                <select aria-label={i18n("Index")} value={shownIndex} onChange={e => setShownIndex(+e.target.value)}>
                  <option value={0}>All indexes ({topics.length})</option>
                  {indexes.map(i => <option key={i.page} value={i.page}>{i.name} ({topics.filter(t => t.index === i.page).length})</option>)}
                </select>
                {chosenIndex && <>
                  <input aria-label={i18n("Index name")} maxLength={40} value={chosenIndex.name}
                    onChange={e => book && saveBook({ ...book, indexes: indexes.map(i => i.page === chosenIndex.page ? { ...i, name: e.target.value } : i) })} />
                  <button title={i18n("Go to this index page")} onClick={() => go(chosenIndex.page)}><ListTree /></button>
                  <button title={"Remove " + chosenIndex.name} onClick={() => { saveIndexes(indexes.filter(i => i.page !== chosenIndex.page)); setShownIndex(0); }}><Trash2 /></button>
                </>}
              </div>
            )}
            {outline.length > 0 && (
              <button onClick={() => file && saveBook({ fileId: file.id, fileName: file.name, read: book?.read ?? [], topics: topicsFromOutline(outline, pages) })}>
                Use this PDF's contents ({outline.length})
              </button>
            )}
            <form className="topic-form" onSubmit={addTopic}>
              <input aria-label={i18n("Topic name")} placeholder={i18n("Topic name (or select it on the page)")} maxLength={120} value={topicDraft.title}
                onChange={e => setTopicDraft({ ...topicDraft, title: e.target.value })} />
              <div className="row">
                <label>{i18n("From p.")}<input inputMode="numeric" required value={topicDraft.from} placeholder={String(page)} onChange={e => /^\d*$/.test(e.target.value) && setTopicDraft({ ...topicDraft, from: e.target.value })} /></label>
                <label>{i18n("To p.")}<input inputMode="numeric" value={topicDraft.to} placeholder={i18n("auto")} onChange={e => /^\d*$/.test(e.target.value) && setTopicDraft({ ...topicDraft, to: e.target.value })} /></label>
                <button className="primary" disabled={!topicDraft.title.trim() || !topicDraft.from}>{i18n("Add")}</button>
              </div>
            </form>
            <small>{topics.length ? `Pages count as read after ${READ_AFTER_MS / 1000} seconds open.` : "No topics yet. On the contents page, select a topic name and press Topic, then type its first page."}</small>
            {topics.length > 0 && <input className="topic-search" type="search" aria-label={i18n("Search topics")} placeholder={i18n("Search topics…")} value={topicQuery} onChange={e => setTopicQuery(e.target.value)} />}
            {q && !shownTopics.length && <small>No topic matches "{topicQuery}".</small>}
            <ul className="topics">
              {(() => {
                // Chapters (the blue headings of the contents) fold their lectures away; lectures without a chapter stay in the list.
                const rows: ({ chapter: string; items: BookTopic[] } | { part: string } | BookTopic)[] = [];
                let partOf: number | undefined = -1;
                for (const t of shownTopics) {
                  // a title line where a new index (part of the book) begins, when several indexes are shown together
                  if (indexes.length > 1 && !shownIndex && t.index !== partOf) { partOf = t.index; const nm = indexes.find(i => i.page === t.index)?.name; if (nm) rows.push({ part: nm }); }
                  const last = rows.at(-1);
                  if (!t.chapter) rows.push(t);
                  else if (last && "items" in last && last.chapter === t.chapter) last.items.push(t);
                  else rows.push({ chapter: t.chapter, items: [t] });
                }
                const item = (t: BookTopic) => {
                  const done = pagesRead(t, book?.read ?? []), total = topicPages(t);
                  return (
                    <li key={t.id} className={page >= t.from && page <= t.to ? "chosen" : ""}>
                      <button className="go" onClick={() => go(t.from)}>
                        <b dir="auto">{t.title}</b>
                        <small>p. {t.from}–{t.to} · {done}/{total} pages read</small>
                        <progress value={done} max={total} />
                      </button>
                      <button title={"Remove " + t.title} onClick={() => book && saveBook({ ...book, topics: book.topics.filter(x => x.id !== t.id) })}><Trash2 /></button>
                    </li>
                  );
                };
                return rows.map(r => {
                  if ("part" in r) return <li key={"p-" + r.part} className="part-head"><b dir="auto">{r.part}</b></li>;
                  if (!("items" in r)) return item(r);
                  const here = r.items.some(t => page >= t.from && page <= t.to), isOpen = !!q || openChapters.has(r.chapter) || (here && !closedChapters.has(r.chapter));
                  const read = r.items.reduce((n, t) => n + pagesRead(t, book?.read ?? []), 0), all = r.items.reduce((n, t) => n + topicPages(t), 0);
                  return (
                    <li key={"c-" + r.items[0].id} className="chapter">
                      <button className="chapter-head" aria-expanded={isOpen} onClick={() => {
                        const flip = (s: Set<string>) => { const n = new Set(s); n.has(r.chapter) ? n.delete(r.chapter) : n.add(r.chapter); return n; };
                        if (isOpen) { setOpenChapters(s => { const n = new Set(s); n.delete(r.chapter); return n; }); setClosedChapters(s => new Set(s).add(r.chapter)); }
                        else { setOpenChapters(flip); setClosedChapters(s => { const n = new Set(s); n.delete(r.chapter); return n; }); }
                      }}>
                        {isOpen ? <ChevronDown /> : <ChevronRight />}
                        <b dir="auto">{r.chapter}</b>
                        <small>{r.items.length} topics · {read}/{all} pages read</small>
                      </button>
                      <button className={"chapter-del" + (sureDel === r.chapter ? " sure" : "")} title={"Remove " + r.chapter + " and its topics"} onClick={() => {
                        if (sureDel !== r.chapter) { setSureDel(r.chapter); setTimeout(() => setSureDel(c => (c === r.chapter ? "" : c)), 3000); return; }
                        const ids = new Set(r.items.map(t => t.id)); book && saveBook({ ...book, topics: book.topics.filter(x => !ids.has(x.id)) }); setSureDel("");
                      }}>{sureDel === r.chapter ? "Tap again to delete" : <Trash2 />}</button>
                      {isOpen && <ul className="chapter-items">{r.items.map(item)}</ul>}
                    </li>
                  );
                });
              })()}
            </ul>
          </aside>
        )}
        {inkPage && file && <Notebook key={inkPage.id} pages={inkNotes.filter(x => x.page === inkPage.page)} start={inkPage} fresh={freshInk} save={a => save(a, false)} remove={id => { remove(id); setNotice(i18n("Notebook page deleted. Undo at the top brings it back.")); }}
          close={() => setInkPage(null)} draw={noteLine} pen={pen} using={{ tool: draw ? tool : "pen", color: ink, width: penW }} take={take} incoming={nbDrop} taken={() => setNbDrop(null)} />}
        {panel === "list" && (
          <aside className="reader-panel">
            <div className="split"><h3>{i18n("Annotations")}</h3><button title={i18n("Close")} onClick={() => setPanel("")}><X /></button></div>
            <div className="chips">
              <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>{i18n("All")}</button>
              {kinds.map(([k, name]) => (
                <span key={k} className="kind-chip">
                  {k === "drawing" ? <span>{i18n(name)}</span> : <button aria-pressed={filter === k} onClick={() => setFilter(k)}>
                    {i18n(name)}
                  </button>}
                  <button title={(shown.has(k) ? "Hide " : "Show ") + name.toLowerCase()} aria-pressed={!shown.has(k)}
                    onClick={() => setShown(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; })}>
                    {shown.has(k) ? <Eye /> : <EyeOff />}
                  </button>
                </span>
              ))}
            </div>
            {(filter === "all" || filter === "highlight") && <><div className="chips tints" role="group" aria-label={i18n("Filter by colour")}>
              {tints.map(c => (
                <button key={c} aria-pressed={chosen.includes(c)} aria-label={tintName(c) ? undefined : trf("Highlighter colour {c}", { c })}
                  onClick={() => { setColors(new Set(chosen.includes(c) ? chosen.filter(x => x !== c) : [...chosen, c])); setFilter("highlight"); }}>
                  <i className="dot" style={{ background: tintColor(c) }} /><span data-own="">{tintName(c)}</span> <small>{marks.filter(a => tint(a) === c).length}</small>
                </button>
              ))}
              {!!chosen.length && <button onClick={() => setColors(new Set())}><X /> {i18n("Show every colour")}</button>}
              <button className="tint-set" aria-expanded={tintEdit} onClick={() => setTintEdit(!tintEdit)}><Palette /> {i18n("Customise colours")}</button>
            </div>
            {tintEdit && <form className="tint-edit" onSubmit={e => { e.preventDefault(); setOwnTints({ ...ownTints, [newTint.color.toLowerCase()]: newTint.name.trim() }); setNewTint({ ...newTint, name: "" }); }}>
              {tints.filter(c => !(c in categories)).map(c => { const used = marks.some(a => tint(a) === c); return (
                <div key={c} className="row"><i className="dot" style={{ background: c }} />
                  <input aria-label={trf("Highlighter colour {c}", { c })} maxLength={30} placeholder={i18n("Name this colour")} value={ownTints[c] ?? ""} onChange={e => setOwnTints({ ...ownTints, [c]: e.target.value })} />
                  {c in ownTints && <button type="button" title={i18n(used ? "Remove the name (your highlights stay)" : "Delete")} onClick={() => setOwnTints(Object.fromEntries(Object.entries(ownTints).filter(([k]) => k !== c)))}><Trash2 /></button>}</div>); })}
              <div className="row"><input type="color" className="ink-custom" aria-label={i18n("Pick another colour")} value={newTint.color} onChange={e => setNewTint({ ...newTint, color: e.target.value })} />
                <input aria-label={i18n("Name of the new colour")} maxLength={30} required placeholder={i18n("Name of the new colour")} value={newTint.name} onChange={e => setNewTint({ ...newTint, name: e.target.value })} />
                <button className="primary">{i18n("Add")}</button></div>
            </form>}</>}
            {!listed.length && <small>{i18n("Nothing yet. Select text on the page to highlight it or add a note.")}</small>}
            <ul className="notes">
              {groupedList()}
            </ul>
          </aside>
        )}
      </div>
      </div>
      {notice && <p className="reader-notice" role="status" onClick={() => setNotice("")}>{notice}</p>}
      {children}
    </section>
  );
}
