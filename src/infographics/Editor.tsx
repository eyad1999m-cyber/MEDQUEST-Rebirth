import { useEffect, useRef, useState } from "react";
import { Highlighter, ImagePlus, Trash2, Type } from "lucide-react";
import { MAX_BYTES } from "./store";

/** Everything on the board. x, y, w are fractions of the board width; ratio is height / width. */
type Base = { id: number; x: number; y: number; w: number };
type Img = Base & { kind: "image"; url: string; ratio: number };
type Mark = Base & { kind: "mark"; color: string; ratio: number };
type Txt = Base & { kind: "text"; text: string; color: string; size: number };
export type Item = Img | Mark | Txt;
const W = 1200, H = 1600; // exported size, 3:4 like the prompts ask for
const FONT = "system-ui, sans-serif", MARK_ALPHA = 0.4, LINE = 1.25;
export const markColors = ["#ffeb3b", "#69f0ae", "#ff80ab", "#40c4ff"], textColors = ["#111111", "#d32f2f", "#1565c0", "#2e7d32"];

/** Draws the board as a PNG: white page with everything in place (later items on top). */
export async function render(items: Item[]): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  for (const it of items) {
    if (it.kind === "image") {
      const img = new Image();
      img.src = it.url;
      await img.decode();
      g.drawImage(img, it.x * W, it.y * W, it.w * W, it.w * it.ratio * W);
    } else if (it.kind === "mark") {
      g.globalAlpha = MARK_ALPHA;
      g.fillStyle = it.color;
      g.fillRect(it.x * W, it.y * W, it.w * W, it.w * it.ratio * W);
      g.globalAlpha = 1;
    } else {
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
export default function Editor({ done, load }: { done: (f: File) => void; load: { file: File } | null }) {
  const [items, setItems] = useState<Item[]>([]),
    [sel, setSel] = useState<number | null>(null),
    [notice, setNotice] = useState("");
  const board = useRef<HTMLDivElement>(null), serial = useRef(0), list = useRef(items), typing = useRef<HTMLTextAreaElement>(null);
  list.current = items;
  useEffect(() => () => list.current.forEach(i => i.kind === "image" && URL.revokeObjectURL(i.url)), []);
  const picked = items.find(i => i.id === sel);
  const put = (it: Omit<Img, "id"> | Omit<Mark, "id"> | Omit<Txt, "id">) => { const id = ++serial.current; setItems(xs => [...xs, { ...it, id } as Item]); setSel(id); };
  const patch = (id: number, p: Record<string, unknown>) => setItems(xs => xs.map(i => (i.id === id ? ({ ...i, ...p } as Item) : i)));
  const spot = () => 0.1 + (list.current.length % 5) * 0.04;

  async function add(files: File[]) {
    for (const f of files) {
      if (!f.type.startsWith("image/") || f.size > MAX_BYTES) { setNotice(`Skipped ${f.name}: images up to 15 MB only.`); continue; }
      const url = URL.createObjectURL(f), img = new Image();
      img.src = url;
      try { await img.decode(); } catch { URL.revokeObjectURL(url); setNotice(`Could not open ${f.name}.`); continue; }
      put({ kind: "image", url, x: spot(), y: spot(), w: 0.5, ratio: img.naturalHeight / img.naturalWidth });
    }
  }
  // A saved infographic sent here from the gallery to be marked up.
  useEffect(() => { if (load) add([load.file]); }, [load]);
  useEffect(() => { if (picked?.kind === "text" && picked.text === "Your text") typing.current?.select(); }, [sel]);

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
        if (!resize) return { ...i, x: Math.min(Math.max(-it.w / 2, it.x + dx), 1 - it.w / 2), y: Math.min(Math.max(-0.1, it.y + dy), H / W - 0.1) };
        const w = Math.min(Math.max(0.05, it.w + dx), 1 - it.x);
        // Highlights stretch freely; pictures keep their shape; text only gets wider.
        return it.kind === "mark" ? { ...i, w, ratio: Math.max(0.02, it.w * it.ratio + dy) / w } : { ...i, w };
      }));
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  async function use() {
    try {
      done(new File([await render(items)], "my-infographic.png", { type: "image/png" }));
      setNotice("Added to step 5: choose its topic and save.");
    } catch { setNotice("Could not make the image."); }
  }
  const swatches = (colors: string[], now: string) => (
    <span className="ig-colors" role="radiogroup" aria-label="Colour">
      {colors.map(c => <button key={c} type="button" role="radio" aria-checked={c === now} aria-label={c} style={{ background: c }} onClick={() => patch(sel!, { color: c })} />)}
    </span>
  );

  return (
    <section className="ig-step ig-editor">
      <h3><span>4</span> Or make your own: pictures, highlights and text</h3>
      <div className="ig-actions">
        <label className="ig-pick"><ImagePlus /> Add pictures
          <input type="file" accept="image/*" multiple onChange={e => { add([...e.target.files ?? []]); e.target.value = ""; }} />
        </label>
        <button onClick={() => put({ kind: "mark", color: markColors[0], x: spot(), y: spot(), w: 0.4, ratio: 0.08 })}><Highlighter /> Highlight</button>
        <button onClick={() => put({ kind: "text", text: "Your text", color: textColors[0], size: 0.04, x: spot(), y: spot(), w: 0.5 })}><Type /> Text</button>
        <button disabled={sel === null} onClick={() => sel !== null && remove(sel)}><Trash2 /> Delete</button>
        <button className="ig-copy" disabled={!items.length} onClick={use}>Use this infographic</button>
      </div>
      {picked?.kind === "text" && (
        <div className="ig-tools">
          <textarea ref={typing} aria-label="Text" rows={2} value={picked.text} onChange={e => patch(picked.id, { text: e.target.value })} />
          {swatches(textColors, picked.color)}
          <label>Size <input type="range" min={0.02} max={0.12} step={0.005} value={picked.size} onChange={e => patch(picked.id, { size: +e.target.value })} /></label>
        </div>
      )}
      {picked?.kind === "mark" && <div className="ig-tools">{swatches(markColors, picked.color)}</div>}
      <div ref={board} className="ig-board" tabIndex={0} aria-label="Infographic board"
        onPointerDown={() => setSel(null)} onKeyDown={e => { if ((e.key === "Delete" || e.key === "Backspace") && sel !== null) remove(sel); }}>
        {!items.length && <p>Add pictures, then drag to move them and pull the corner to resize. Use Highlight and Text to mark them up.</p>}
        {items.map(it => (
          <div key={it.id} className={"ig-item ig-" + it.kind + (it.id === sel ? " sel" : "")} onPointerDown={e => drag(e, it, false)}
            style={{ left: it.x * 100 + "%", top: it.y * 100 + "cqw", width: it.w * 100 + "%",
              ...(it.kind === "mark" && { height: it.w * it.ratio * 100 + "cqw" }),
              ...(it.kind === "text" && { fontSize: it.size * 100 + "cqw", color: it.color }) }}>
            {it.kind === "image" && <img src={it.url} alt="" draggable={false} />}
            {it.kind === "mark" && <i style={{ background: it.color }} />}
            {it.kind === "text" && it.text}
            {it.id === sel && <span className="ig-handle" aria-hidden onPointerDown={e => drag(e, it, true)} />}
          </div>
        ))}
      </div>
      <p role="status" className="ig-muted">{notice}</p>
    </section>
  );
}
