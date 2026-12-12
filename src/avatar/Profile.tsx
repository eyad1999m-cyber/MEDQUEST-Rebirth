import { useEffect, useRef, useState } from "react";
import { parts, original, originalSwatch, gradientMap, loadLook, saveLook, type Part, type Look, type Ramp } from "./colors";
import "./profile.css";

const order = ["base", "skin", "eyes", "iris", "hair"] as const;
const images = Promise.all(
  order.map((n) => { const im = new Image(); im.src = `/avatar/${n}.png`; return im.decode().then(() => im); }),
);

export function Profile() {
  const [look, setLook] = useState<Look>(() => loadLook(localStorage)),
    [saved, setSaved] = useState(true),
    canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    images.then((ims) => {
      const c = canvas.current;
      if (!live || !c) return;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.clearRect(0, 0, c.width, c.height);
      const layer = document.createElement("canvas");
      layer.width = c.width; layer.height = c.height;
      const lctx = layer.getContext("2d", { willReadFrequently: true })!;
      ims.forEach((im, i) => {
        const part = order[i] as Part, ramp = (parts[part]?.options as Record<string, Ramp | null> | undefined)?.[look[part]];
        if (!ramp) return ctx.drawImage(im, 0, 0);
        lctx.clearRect(0, 0, layer.width, layer.height);
        lctx.drawImage(im, 0, 0);
        const px = lctx.getImageData(0, 0, layer.width, layer.height);
        gradientMap(px.data, ramp);
        lctx.putImageData(px, 0, 0);
        ctx.drawImage(layer, 0, 0);
      });
    });
    return () => { live = false; };
  }, [look]);
  const pick = (p: Part, name: string) => {
    const next = { ...look, [p]: name };
    setLook(next);
    setSaved(saveLook(localStorage, next));
  };
  return (
    <section className="profile-editor">
      <div className="avatar-stage">
        <canvas ref={canvas} width={1024} height={1024} role="img" aria-label="Your doctor" />
      </div>
      <div className="avatar-options">
        <h2>Customize your doctor</h2>
        {(Object.keys(parts) as Part[]).map((p) => (
          <fieldset key={p}>
            <legend>{parts[p].label}</legend>
            {Object.entries(parts[p].options).map(([name, ramp]) => (
              <button key={name} className={look[p] === name ? "swatch on" : "swatch"} aria-pressed={look[p] === name} onClick={() => pick(p, name)}>
                <i style={{ background: ramp ? ramp[1] : originalSwatch[p] }} />
                {name}
              </button>
            ))}
          </fieldset>
        ))}
        <button className="swatch reset" onClick={() => { setLook(original); setSaved(saveLook(localStorage, original)); }}>Reset to original</button>
        <p className="avatar-note">{saved ? "Saved in this browser. Account sync comes with sign-in." : "This browser blocks storage, so changes last until you reload."}</p>
      </div>
    </section>
  );
}
