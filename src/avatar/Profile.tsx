import { useEffect, useRef, useState } from "react";
import { parts, styles, views, beards, frontOnly, original, originalSwatch, gradientMap, loadLook, saveLook, type Part, type Look, type Ramp, type Style, type View, type Beard } from "./colors";
import "./profile.css";

const order = ["base", "skin", "eyes", "iris", "hair"] as const;
const cache = new Map<string, Promise<HTMLImageElement>>();
function sheet(name: string) {
  if (!cache.has(name)) {
    const im = new Image();
    im.src = `./avatar/${name}.png`;
    cache.set(name, im.decode().then(() => im).catch((e) => { cache.delete(name); throw e; }));
  }
  return cache.get(name)!;
}

export function Profile() {
  const [look, setLook] = useState<Look>(() => loadLook(localStorage)),
    [view, setView] = useState<View>("front"),
    [saved, setSaved] = useState(true),
    [failed, setFailed] = useState(false),
    canvas = useRef<HTMLCanvasElement>(null);
  // Views the chosen hairstyle has no art for fall back to the front.
  const shown: View = frontOnly.includes(look.style) ? "front" : view;
  const beard = shown === "front" && look.beard !== "none" ? look.beard : null;
  useEffect(() => {
    let live = true;
    Promise.all([sheet(`${look.style}-${shown}`), beard && sheet(`beard-${beard}`)]).then(([im, bim]) => {
      const c = canvas.current;
      if (!live || !c) return;
      setFailed(false);
      const w = im.naturalWidth / order.length, h = im.naturalHeight;
      c.width = w; c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      const layer = document.createElement("canvas");
      const lctx = layer.getContext("2d", { willReadFrequently: true })!;
      // Draw one cell of a layer sheet at (x, y), gradient-mapped when a ramp is picked.
      const draw = (src: HTMLImageElement, i: number, cw: number, ramp: Ramp | null | undefined, x = 0, y = 0) => {
        const ch = src.naturalHeight;
        if (!ramp) return ctx.drawImage(src, i * cw, 0, cw, ch, x, y, cw, ch);
        layer.width = cw; layer.height = ch;
        lctx.drawImage(src, i * cw, 0, cw, ch, 0, 0, cw, ch);
        const px = lctx.getImageData(0, 0, cw, ch);
        gradientMap(px.data, ramp);
        lctx.putImageData(px, 0, 0);
        ctx.drawImage(layer, x, y);
      };
      const ramp = (p: string) => (parts[p as Part]?.options as Record<string, Ramp | null> | undefined)?.[look[p as Part]];
      order.forEach((name, i) => draw(im, i, w, ramp(name)));
      if (bim && beard) {
        const [x, y] = beards[beard].at, bw = bim.naturalWidth / 3;
        ["base", "skin", "hair"].forEach((name, i) => draw(bim, i, bw, ramp(name), x, y));
      }
    }, () => live && setFailed(true));
    return () => { live = false; };
  }, [look, shown, beard]);
  const update = (next: Look) => { setLook(next); setSaved(saveLook(localStorage, next)); };
  const row = (legend: string, entries: [string, string, string?][], current: string, pick: (id: string) => void, note?: string) => (
    <fieldset>
      <legend>{legend}</legend>
      {entries.map(([id, label, color]) => (
        <button key={id} className={current === id ? "swatch on" : "swatch"} aria-pressed={current === id} onClick={() => pick(id)}>
          {color && <i style={{ background: color }} />}
          {label}
        </button>
      ))}
      {note && <p className="avatar-note">{note}</p>}
    </fieldset>
  );
  return (
    <section className="profile-editor">
      <div>
        <div className="avatar-stage">
          <canvas ref={canvas} role="img" aria-label={`Your doctor, ${views[shown].toLowerCase()} view`} />
          {failed && <p className="avatar-note" style={{ position: "absolute", bottom: 8, left: 12 }}>Could not load this view. Check your connection and pick it again.</p>}
        </div>
        <div className="avatar-views">{row("View", Object.entries(views), shown, (v) => setView(v as View), frontOnly.includes(look.style) ? "Only the front view is drawn for this hairstyle so far." : look.beard !== "none" && shown !== "front" ? "Facial hair shows in the front view for now." : undefined)}</div>
      </div>
      <div className="avatar-options">
        <h2>Customize your doctor</h2>
        {row("Hairstyle", Object.entries(styles), look.style, (s) => update({ ...look, style: s as Style }))}
        {row("Facial hair", Object.entries(beards).map(([id, b]) => [id, b.label]), look.beard, (b) => update({ ...look, beard: b as Beard }))}
        {(Object.keys(parts) as Part[]).map((p) =>
          <div key={p}>{row(parts[p].label, Object.entries(parts[p].options).map(([name, ramp]) => [name, name, ramp ? ramp[1] : originalSwatch[p]]), look[p], (name) => update({ ...look, [p]: name }))}</div>,
        )}
        <button className="swatch reset" onClick={() => update(original)}>Reset to original</button>
        <p className="avatar-note">{saved ? "Saved in this browser. Account sync comes with sign-in." : "This browser blocks storage, so changes last until you reload."}</p>
      </div>
    </section>
  );
}
