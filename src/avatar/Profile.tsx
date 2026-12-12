import { useEffect, useRef, useState } from "react";
import { parts, styles, views, original, originalSwatch, gradientMap, loadLook, saveLook, type Part, type Look, type Ramp, type Style, type View } from "./colors";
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
  useEffect(() => {
    let live = true;
    sheet(`${look.style}-${view}`).then((im) => {
      const c = canvas.current;
      if (!live || !c) return;
      setFailed(false);
      const w = im.naturalWidth / order.length, h = im.naturalHeight;
      c.width = w; c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      const layer = document.createElement("canvas");
      layer.width = w; layer.height = h;
      const lctx = layer.getContext("2d", { willReadFrequently: true })!;
      order.forEach((name, i) => {
        const part = name as Part, ramp = (parts[part]?.options as Record<string, Ramp | null> | undefined)?.[look[part]];
        if (!ramp) return ctx.drawImage(im, i * w, 0, w, h, 0, 0, w, h);
        lctx.clearRect(0, 0, w, h);
        lctx.drawImage(im, i * w, 0, w, h, 0, 0, w, h);
        const px = lctx.getImageData(0, 0, w, h);
        gradientMap(px.data, ramp);
        lctx.putImageData(px, 0, 0);
        ctx.drawImage(layer, 0, 0);
      });
    }, () => live && setFailed(true));
    return () => { live = false; };
  }, [look, view]);
  const update = (next: Look) => { setLook(next); setSaved(saveLook(localStorage, next)); };
  const row = (legend: string, entries: [string, string, string?][], current: string, pick: (id: string) => void) => (
    <fieldset>
      <legend>{legend}</legend>
      {entries.map(([id, label, color]) => (
        <button key={id} className={current === id ? "swatch on" : "swatch"} aria-pressed={current === id} onClick={() => pick(id)}>
          {color && <i style={{ background: color }} />}
          {label}
        </button>
      ))}
    </fieldset>
  );
  return (
    <section className="profile-editor">
      <div>
        <div className="avatar-stage">
          <canvas ref={canvas} role="img" aria-label={`Your doctor, ${views[view].toLowerCase()} view`} />
          {failed && <p className="avatar-note" style={{ position: "absolute", bottom: 8, left: 12 }}>Could not load this view. Check your connection and pick it again.</p>}
        </div>
        <div className="avatar-views">{row("View", Object.entries(views), view, (v) => setView(v as View))}</div>
      </div>
      <div className="avatar-options">
        <h2>Customize your doctor</h2>
        {row("Hairstyle", Object.entries(styles), look.style, (s) => update({ ...look, style: s as Style }))}
        {(Object.keys(parts) as Part[]).map((p) =>
          <div key={p}>{row(parts[p].label, Object.entries(parts[p].options).map(([name, ramp]) => [name, name, ramp ? ramp[1] : originalSwatch[p]]), look[p], (name) => update({ ...look, [p]: name }))}</div>,
        )}
        <button className="swatch reset" onClick={() => update(original)}>Reset to original</button>
        <p className="avatar-note">{saved ? "Saved in this browser. Account sync comes with sign-in." : "This browser blocks storage, so changes last until you reload."}</p>
      </div>
    </section>
  );
}
