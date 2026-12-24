import { useEffect, useRef, useState } from "react";
import { EyeOff, Hand, Highlighter, ImagePlus, Maximize, Minimize, ScanText, TextCursorInput, Trash2, Type, Volume2, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { cleanWords, ocrText, readPicture, type OcrWord } from "../tutor/ocr";
import { pan } from "./pan";
import { MAX_BYTES, type Cover } from "./store";
import { tr } from "../i18n";

/** Everything on the board (the picture is fixed, highlights and text can be moved). x, y, w are fractions of the board width; ratio is height / width. */
type Base = { id: number; x: number; y: number; w: number };
/** A highlight on a picture's text: a box as shares of the picture's width and height. */
type Box = { x: number; y: number; w: number; h: number; color: string };
type Img = Base & { kind: "image"; url: string; ratio: number; words?: OcrWord[]; hl?: Box[] };
type Mark = Base & { kind: "mark"; color: string; ratio: number };
type Txt = Base & { kind: "text"; text: string; color: string; size: number };
/** A bar that hides what is under it. It is not drawn into the exported picture: it is saved beside it, so the student can peek. */
type Cov = Base & { kind: "cover"; ratio: number };
export type Item = Img | Mark | Txt | Cov;
/** What the editor hands to the save form. */
export type Made = { file: File; covers: Cover[] };
const W = 1200, DEFAULT_PAGE = 4 / 3; // export width; the page is 3:4 until a picture sets its own shape
const ZOOMS = [1, 1.5, 2, 3, 4];
const FONT = "system-ui, sans-serif", MARK_ALPHA = 0.85, LINE = 1.25;
export const markColors = ["#ffe566", "#8dffb8", "#ffa6d1", "#7fdcff"], textColors = ["#111111", "#d32f2f", "#1565c0", "#2e7d32"];

/** The picture on a canvas big enough for reading its small print. */
async function pictureOf(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(3, Math.max(1, 1400 / img.naturalWidth)), c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** The boxes that highlight words: one per run of neighbours on a line, so a wide gap (another column, a drawing) is never covered. aspect is the picture's height / width. */
function boxesOf(words: OcrWord[], color: string, aspect: number): Box[] {
  const lines = new Map<number, OcrWord[]>();
  for (const w of words) lines.set(w.l ?? 0, [...(lines.get(w.l ?? 0) ?? []), w]);
  const runs: OcrWord[][] = [];
  for (const l of lines.values()) {
    l.sort((a, b) => a.x - b.x);
    for (const w of l) {
      const run = runs[runs.length - 1], last = run?.[run.length - 1];
      if (last && l.includes(last) && w.x - (last.x + last.w) <= 1.2 * w.h * aspect) run.push(w); else runs.push([w]);
    }
  }
  return runs.map(r => {
    // One odd tall box (a bracket, a bit of drawing) must not stretch the whole stroke: use the typical height of the run.
    const mid = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1];
    const x0 = Math.min(...r.map(w => w.x)), x1 = Math.max(...r.map(w => w.x + w.w)), y = mid(r.map(w => w.y)), h = mid(r.map(w => w.h));
    return { x: x0 - 0.002, y: y - 0.001, w: x1 - x0 + 0.004, h: h + 0.002, color };
  });
}
const inside = (m: Box, w: OcrWord) => w.x + w.w / 2 >= m.x && w.x + w.w / 2 <= m.x + m.w && w.y + w.h / 2 >= m.y && w.y + w.h / 2 <= m.y + m.h;

/** Words as boxes on the picture: drag a rectangle (or click a word) to choose the words inside it. Dragging a box does not follow the reading order, so it works on columns and drawings too. */
function Picker({ words, chosen, choose }: { words: OcrWord[]; chosen: number[]; choose: (i: number[]) => void }) {
  const box = useRef<HTMLDivElement>(null), [drag, setDrag] = useState<{ id: number; x0: number; y0: number; x1: number; y1: number } | null>(null); // id: the pointer that drags, so a resting palm does not change the box
  const at = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const pick = (d: { x0: number; y0: number; x1: number; y1: number }) => {
    const click = Math.abs(d.x1 - d.x0) < 0.004 && Math.abs(d.y1 - d.y0) < 0.004, pad = click ? 0.004 : 0;
    const x0 = Math.min(d.x0, d.x1) - pad, x1 = Math.max(d.x0, d.x1) + pad, y0 = Math.min(d.y0, d.y1) - pad, y1 = Math.max(d.y0, d.y1) + pad;
    // A word is chosen when a third of its box lies inside the rectangle.
    return words.flatMap((w, i) => {
      const iw = Math.max(0, Math.min(x1, w.x + w.w) - Math.max(x0, w.x)), ih = Math.max(0, Math.min(y1, w.y + w.h) - Math.max(y0, w.y));
      return iw * ih >= (w.w * w.h) / 3 ? [i] : [];
    });
  };
  return (
    <div ref={box} className="ig-picker"
      onPointerDown={e => { if (drag && e.pointerType === "touch") return; e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); setDrag({ id: e.pointerId, x0: p.x, y0: p.y, x1: p.x, y1: p.y }); }}
      onPointerMove={e => { if (drag?.id === e.pointerId) { const p = at(e); setDrag({ ...drag, x1: p.x, y1: p.y }); } }}
      onPointerUp={e => { if (drag?.id === e.pointerId) { const p = at(e); choose(pick({ ...drag, x1: p.x, y1: p.y })); setDrag(null); } }}
      onPointerCancel={e => { if (drag?.id === e.pointerId) setDrag(null); }}>
      {chosen.map(i => <i key={i} className="ig-chosen" style={{ left: words[i].x * 100 + "%", top: words[i].y * 100 + "%", width: words[i].w * 100 + "%", height: words[i].h * 100 + "%" }} />)}
      {drag && <i className="ig-marquee" style={{ left: Math.min(drag.x0, drag.x1) * 100 + "%", top: Math.min(drag.y0, drag.y1) * 100 + "%", width: Math.abs(drag.x1 - drag.x0) * 100 + "%", height: Math.abs(drag.y1 - drag.y0) * 100 + "%" }} />}
    </div>
  );
}

/** A soft marker stroke: multiplied over the page so the text under it stays sharp and dark. */
function marker(g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  g.save();
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = MARK_ALPHA;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(h * 0.3, 10));
  g.fill();
  g.restore();
}

/** Draws the board as a PNG: white page with everything in place (later items on top). */
export async function render(items: Item[], page: number): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W; c.height = Math.round(W * page);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  for (const it of items) {
    if (it.kind === "image") {
      const img = new Image();
      img.src = it.url;
      await img.decode();
      const ih = it.w * it.ratio * W;
      g.drawImage(img, it.x * W, it.y * W, it.w * W, ih);
      for (const m of it.hl ?? []) marker(g, m.color, it.x * W + m.x * it.w * W, it.y * W + m.y * ih, m.w * it.w * W, m.h * ih);
    } else if (it.kind === "mark") {
      marker(g, it.color, it.x * W, it.y * W, it.w * W, it.w * it.ratio * W);
    } else if (it.kind === "text") {
      const px = it.size * W;
      g.font = `700 ${px}px ${FONT}`;
      g.fillStyle = it.color;
      g.textBaseline = "top";
      let y = it.y * W;
      // shortcut: simple word wrap, may break lines a little differently from the screen on very long words.
      for (const para of it.text.split("\n")) {
        let line = "";
        for (const word of para.split(" ")) {
          const next = line ? line + " " + word : word;
          if (line && g.measureText(next).width > it.w * W) { g.fillText(line, it.x * W, y); y += px * LINE; line = word; } else line = next;
        }
        g.fillText(line, it.x * W, y);
        y += px * LINE;
      }
    }
  }
  return new Promise((ok, fail) => c.toBlob(b => (b ? ok(b) : fail(new Error("Export failed"))), "image/png"));
}

/** Step 4: compose an infographic from the student's pictures, highlights and text, then hand it to the save form. */
/** replace: editing a saved infographic in place (Save changes / Cancel) instead of making a new one. */
export default function Editor({ done, load, replace }: { done: (m: Made) => void | Promise<void>; load: { file: File; covers: Cover[] } | null; replace?: { cancel: () => void } }) {
  const [items, setItems] = useState<Item[]>([]),
    [sel, setSel] = useState<number | null>(null),
    [notice, setNotice] = useState(""),
    [reading, setReading] = useState<number | null>(null), // picture being read for text
    [picking, setPicking] = useState(false), // choosing words on the picture
    [chosen, setChosen] = useState<number[]>([]), // words picked by the last rectangle
    [page, setPage] = useState(DEFAULT_PAGE), // page height / width: follows the first picture
    [zoom, setZoom] = useState(0),
    [full, setFull] = useState(false),
    [hand, setHand] = useState(false), // drag the page around instead of editing it
    [speaking, setSpeaking] = useState(false);
  const scroller = useRef<HTMLDivElement>(null), stage = useRef<HTMLElement>(null), board = useRef<HTMLDivElement>(null), serial = useRef(0), list = useRef(items), typing = useRef<HTMLTextAreaElement>(null);
  list.current = items;
  useEffect(() => () => list.current.forEach(i => i.kind === "image" && URL.revokeObjectURL(i.url)), []);
  const picked = items.find(i => i.id === sel);
  const put = (it: Omit<Img, "id"> | Omit<Mark, "id"> | Omit<Txt, "id"> | Omit<Cov, "id">) => { const id = ++serial.current; setItems(xs => [...xs, { ...it, id } as Item]); setSel(id); };
  const patch = (id: number, p: Record<string, unknown>) => setItems(xs => xs.map(i => (i.id === id ? ({ ...i, ...p } as Item) : i)));
  const spot = () => 0.1 + (list.current.length % 5) * 0.04;

  /** The infographic fills the page and stays put; a new one replaces it (highlights and text on the old one go too). */
  async function add(files: File[], bars: Cover[] = []) {
    const f = files[0];
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > MAX_BYTES) return setNotice(`Skipped ${f.name}: images up to 15 MB only.`);
    const url = URL.createObjectURL(f), img = new Image();
    img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); return setNotice(`Could not open ${f.name}.`); }
    const ratio = img.naturalHeight / img.naturalWidth, id = ++serial.current;
    list.current.forEach(i => i.kind === "image" && URL.revokeObjectURL(i.url));
    const pg = Math.min(5, Math.max(0.3, ratio));
    setPage(pg);
    setItems([{ kind: "image", url, x: 0, y: 0, w: 1, ratio, id }, ...bars.map(c => ({ kind: "cover" as const, x: c.x, y: c.y * pg, w: c.w, ratio: (c.h * pg) / c.w, id: ++serial.current }))]);
    setSel(id);
    setNotice("");
  }
  // A saved infographic sent here from the gallery to be marked up.
  useEffect(() => { if (load) add([load.file], load.covers); }, [load]);
  useEffect(() => { setPicking(false); setChosen([]); }, [sel]);
  useEffect(() => { if (picked?.kind === "text" && picked.text === "Your text") typing.current?.select(); }, [sel]);

  async function readText(it: Img) {
    setReading(it.id);
    setNotice("Reading the text… the first time can take a little while.");
    try {
      const words = cleanWords((await readPicture(() => pictureOf(it.url), () => true, 60)) ?? []);
      patch(it.id, { words });
      setNotice(words.length ? "Done. Drag a rectangle over the words you want (or click one), then pick a colour." : tr("No text found in this picture."));
      if (words.length) setPicking(true);
      return words;
    } catch { setNotice("Could not read the text here."); return []; }
    finally { setReading(null); }
  }
  /** Reads the selected words aloud, or all of the picture's text; again to stop. */
  async function listen(it: Img) {
    if (speaking) { speechSynthesis.cancel(); setSpeaking(false); return; }
    if (!("speechSynthesis" in window)) return setNotice("This browser cannot read aloud.");
    const mine = it.words ? chosen.map(i => it.words![i]) : [], words = mine.length ? mine : it.words ?? (await readText(it));
    if (!words.length) return;
    const say = new SpeechSynthesisUtterance(mine.length ? mine.map(w => w.t).join(" ") : ocrText(words));
    say.lang = "en-US";
    say.rate = 0.95;
    say.onend = say.onerror = () => setSpeaking(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(say);
    setSpeaking(true);
  }
  useEffect(() => { if (speaking) { speechSynthesis.cancel(); setSpeaking(false); } }, [sel]);
  useEffect(() => () => { speechSynthesis?.cancel(); }, []);
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; }, [zoom, full]); // zoom around the middle
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen());
  /** Highlights the words selected on the chosen picture; selecting them again with the same colour removes it. */
  function mark(it: Img, color: string) {
    const hit = chosen.map(i => it.words![i]);
    if (!hit.length) return setNotice("Choose some words first: drag a rectangle over them.");
    const old = it.hl ?? [], same = old.filter(m => m.color === color && hit.some(w => inside(m, w)));
    patch(it.id, { hl: same.length ? old.filter(m => !same.includes(m)) : [...old, ...boxesOf(hit, color, it.ratio)] });
    setChosen([]);
  }
  function remove(id: number) {
    const it = items.find(i => i.id === id);
    if (it?.kind === "image") URL.revokeObjectURL(it.url);
    setItems(xs => xs.filter(i => i.id !== id));
    setSel(null);
  }
  /** Drag to move (or resize from the corner handle); positions stay inside the board. */
  function drag(e: React.PointerEvent, it: Item, resize: boolean) {
    e.preventDefault();
    e.stopPropagation();
    setSel(it.id);
    setItems(xs => [...xs.filter(i => i.id !== it.id), it]); // bring to front
    const size = board.current!.clientWidth, sx = e.clientX, sy = e.clientY;
    const move = (m: PointerEvent) => {
      const dx = (m.clientX - sx) / size, dy = (m.clientY - sy) / size;
      setItems(xs => xs.map(i => {
        if (i.id !== it.id) return i;
        if (!resize) return { ...i, x: Math.min(Math.max(-it.w / 2, it.x + dx), 1 - it.w / 2), y: Math.min(Math.max(-0.1, it.y + dy), page - 0.1) };
        const w = Math.min(Math.max(0.05, it.w + dx), 1 - it.x);
        // Highlights stretch freely; text only gets wider.
        return it.kind === "mark" || it.kind === "cover" ? { ...i, w, ratio: Math.max(0.02, it.w * it.ratio + dy) / w } : { ...i, w };
      }));
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  async function use() {
    try {
      const covers = items.flatMap(i => (i.kind === "cover" ? [{ x: i.x, y: i.y / page, w: i.w, h: (i.w * i.ratio) / page }] : []));
      await done({ file: new File([await render(items, page)], "my-infographic.png", { type: "image/png" }), covers });
      if (!replace) setNotice("Added to step 5: choose its topic and save.");
    } catch { setNotice("Could not make the image."); }
  }
  const swatches = (colors: string[], now: string, pick = (c: string) => patch(sel!, { color: c })) => (
    <span className="ig-colors" role="radiogroup" aria-label={tr("Colour")}>
      {colors.map(c => <button key={c} type="button" role="radio" aria-checked={c === now} aria-label={c} style={{ background: c }} onMouseDown={e => e.preventDefault()} onClick={() => pick(c)} />)}
    </span>
  );

  return (
    <section ref={stage} className={"ig-step ig-editor" + (full ? " full" : "")}>
      <h3>{replace ? tr("Edit infographic") : <><span>4</span> {tr("Or make your own: pictures, highlights and text")}</>}</h3>
      <div className="ig-actions">
        {!replace && <label className="ig-pick"><ImagePlus /> {items.some(i => i.kind === "image") ? "Change picture" : "Add picture"}
          <input type="file" accept="image/*" onChange={e => { add([...e.target.files ?? []]); e.target.value = ""; }} />
        </label>}
        <button onClick={() => put({ kind: "mark", color: markColors[0], x: spot(), y: spot(), w: 0.4, ratio: 0.08 })}><Highlighter /> {tr("Highlight")}</button>
        <button onClick={() => put({ kind: "text", text: tr("Your text"), color: textColors[0], size: 0.04, x: spot(), y: spot(), w: 0.5 })}><Type /> {tr("Text")}</button>
        <button onClick={() => put({ kind: "cover", x: spot(), y: spot(), w: 0.4, ratio: 0.08 })}><EyeOff /> {tr("Cover")}</button>
        <button disabled={sel === null} onClick={() => sel !== null && remove(sel)}><Trash2 /> {tr("Delete")}</button>
        <span className="ig-zoom" role="group" aria-label={tr("Zoom")}>
          <button aria-label={tr("Zoom out")} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><ZoomOut /></button>
          <b>{Math.round(ZOOMS[zoom] * 100)}%</b>
          <button aria-label={tr("Zoom in")} disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}><ZoomIn /></button>
        </span>
        <button aria-pressed={hand} onClick={() => setHand(!hand)}><Hand /> {tr("Move")}</button>
        <button onClick={fullscreen}>{full ? <Minimize /> : <Maximize />} {full ? tr("Exit full screen") : tr("Full screen")}</button>
        <button className="ig-copy" disabled={!items.length} onClick={use}>{replace ? "Save changes" : "Use this infographic"}</button>
        {replace && <button onClick={replace.cancel}>{tr("Cancel")}</button>}
      </div>
      {picked?.kind === "text" && (
        <div className="ig-tools">
          <textarea ref={typing} aria-label={tr("Text")} rows={2} value={picked.text} onChange={e => patch(picked.id, { text: e.target.value })} />
          {swatches(textColors, picked.color)}
          <label>{tr("Size")} <input type="range" min={0.02} max={0.12} step={0.005} value={picked.size} onChange={e => patch(picked.id, { size: +e.target.value })} /></label>
        </div>
      )}
      {picked?.kind === "image" && (
        <div className="ig-tools">
          <button disabled={reading !== null} onClick={() => readText(picked)}><ScanText /> {reading === picked.id ? "Reading…" : picked.words ? "Read text again" : "Read text"}</button>
          <button aria-pressed={speaking} onMouseDown={e => e.preventDefault()} onClick={() => listen(picked)}>{speaking ? <VolumeX /> : <Volume2 />} {speaking ? tr("Stop") : tr("Listen")}</button>
          {!!picked.words?.length && <button aria-pressed={picking} onClick={() => setPicking(!picking)}><TextCursorInput /> {tr("Choose words")}</button>}
          {picking && swatches(markColors, "", c => mark(picked, c))}
          {!!picked.hl?.length && <button onClick={() => patch(picked.id, { hl: [] })}>{tr("Clear highlights")}</button>}
        </div>
      )}
      {picked?.kind === "mark" && <div className="ig-tools">{swatches(markColors, picked.color)}</div>}
      <div ref={scroller} className="ig-scroll" style={{ "--r": page, "--z": ZOOMS[zoom] } as React.CSSProperties}>
      <div ref={board} className="ig-board" tabIndex={0} aria-label="Infographic board"
        onPointerDown={() => setSel(null)} onKeyDown={e => { if ((e.key === "Delete" || e.key === "Backspace") && sel !== null) remove(sel); }}>
        {!items.length && <p>{tr("Add your infographic: it fills the page. Zoom in to read small print, then use Highlight, Text and Cover to mark it up.")}</p>}
        {hand && <div className="ig-hand" onPointerDown={pan(scroller.current)} />}
        {items.map(it => (
          <div key={it.id} className={"ig-item ig-" + it.kind + (it.id === sel ? " sel" : "")} onPointerDown={e => (it.kind === "image" ? (e.stopPropagation(), setSel(it.id)) : drag(e, it, false))}
            style={{ left: it.x * 100 + "%", top: it.y * 100 + "cqw", width: it.w * 100 + "%",
              ...((it.kind === "mark" || it.kind === "cover") && { height: it.w * it.ratio * 100 + "cqw" }),
              ...(it.kind === "text" && { fontSize: it.size * 100 + "cqw", color: it.color }) }}>
            {it.kind === "image" && <img src={it.url} alt="" draggable={false} />}
            {it.kind === "image" && it.hl?.map((m, i) => <i key={i} className="ig-hl" style={{ left: m.x * 100 + "%", top: m.y * 100 + "%", width: m.w * 100 + "%", height: m.h * 100 + "%", background: m.color }} />)}
            {it.kind === "image" && picking && it.id === sel && it.words && <Picker words={it.words} chosen={chosen} choose={setChosen} />}
            {it.kind === "mark" && <i style={{ background: it.color }} />}
            {it.kind === "cover" && <span className="ig-cover-label">{tr("Cover")}</span>}
            {it.kind === "text" && it.text}
            {it.id === sel && it.kind !== "image" && <span className="ig-handle" aria-hidden onPointerDown={e => drag(e, it, true)} />}
          </div>
        ))}
      </div>
      </div>
      <p role="status" className="ig-muted">{notice}</p>
    </section>
  );
}
