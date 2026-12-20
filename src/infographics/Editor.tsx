import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { MAX_BYTES } from "./store";

/** A picture on the board. x, y, w are fractions of the board width; ratio is height / width. */
export type Item = { id: number; url: string; x: number; y: number; w: number; ratio: number };
const W = 1200, H = 1600; // exported size, 3:4 like the prompts ask for

/** Draws the board as a PNG: white page with each picture in place (later ones on top). */
export async function render(items: Item[]): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  for (const it of items) {
    const img = new Image();
    img.src = it.url;
    await img.decode();
    g.drawImage(img, it.x * W, it.y * W, it.w * W, it.w * it.ratio * W);
  }
  return new Promise((ok, fail) => c.toBlob(b => (b ? ok(b) : fail(new Error("Export failed"))), "image/png"));
}

/** Step 4: compose an infographic from the student's own pictures, then hand it to the save form. */
export default function Editor({ done }: { done: (f: File) => void }) {
  const [items, setItems] = useState<Item[]>([]),
    [sel, setSel] = useState<number | null>(null),
    [notice, setNotice] = useState("");
  const board = useRef<HTMLDivElement>(null), serial = useRef(0), list = useRef(items);
  list.current = items;
  useEffect(() => () => list.current.forEach(i => URL.revokeObjectURL(i.url)), []);

  async function add(files: FileList | null) {
    for (const f of [...files ?? []]) {
      if (!f.type.startsWith("image/") || f.size > MAX_BYTES) { setNotice(`Skipped ${f.name}: images up to 15 MB only.`); continue; }
      const url = URL.createObjectURL(f), img = new Image();
      img.src = url;
      try { await img.decode(); } catch { URL.revokeObjectURL(url); setNotice(`Could not open ${f.name}.`); continue; }
      const id = ++serial.current, n = list.current.length;
      setItems(xs => [...xs, { id, url, x: 0.1 + (n % 5) * 0.04, y: 0.1 + (n % 5) * 0.04, w: 0.5, ratio: img.naturalHeight / img.naturalWidth }]);
      setSel(id);
    }
  }
  function remove(id: number) {
    const it = items.find(i => i.id === id);
    if (it) URL.revokeObjectURL(it.url);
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
      setItems(xs => xs.map(i => i.id !== it.id ? i : resize
        ? { ...i, w: Math.min(Math.max(0.05, it.w + dx), 1 - it.x) }
        : { ...i, x: Math.min(Math.max(-it.w / 2, it.x + dx), 1 - it.w / 2), y: Math.min(Math.max(-0.1, it.y + dy), H / W - 0.1) }));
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

  return (
    <section className="ig-step ig-editor">
      <h3><span>4</span> Or make your own from your pictures</h3>
      <div className="ig-actions">
        <label className="ig-pick"><ImagePlus /> Add pictures
          <input type="file" accept="image/*" multiple onChange={e => { add(e.target.files); e.target.value = ""; }} />
        </label>
        <button disabled={sel === null} onClick={() => sel !== null && remove(sel)}><Trash2 /> Delete picture</button>
        <button className="ig-copy" disabled={!items.length} onClick={use}>Use this infographic</button>
      </div>
      <div ref={board} className="ig-board" tabIndex={0} aria-label="Infographic board"
        onPointerDown={() => setSel(null)} onKeyDown={e => { if ((e.key === "Delete" || e.key === "Backspace") && sel !== null) remove(sel); }}>
        {!items.length && <p>Add pictures, then drag to move them and pull the corner to resize.</p>}
        {items.map(it => (
          <div key={it.id} className={"ig-item" + (it.id === sel ? " sel" : "")} onPointerDown={e => drag(e, it, false)}
            style={{ left: it.x * 100 + "%", top: it.y * 100 + "cqw", width: it.w * 100 + "%" }}>
            <img src={it.url} alt="" draggable={false} />
            {it.id === sel && <span className="ig-handle" aria-hidden onPointerDown={e => drag(e, it, true)} />}
          </div>
        ))}
      </div>
      <p role="status" className="ig-muted">{notice}</p>
    </section>
  );
}
