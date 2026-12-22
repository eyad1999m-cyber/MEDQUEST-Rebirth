import { useContext, useEffect, useRef, useState } from "react";
import { parts, styles, views, beards, mustaches, facialArt, frontOnly, outfits, outfitArt, outfitsFor, bodyMaskAt, outfitUnlocked, comingSoon, girlHair, glasses, makeup, original, originalSwatch, gradientMap, loadLook, saveLook, playerLook, LOOK_EVENT, type Part, type Look, type Ramp, type Style, type View, type Beard, type Mustache, type Outfit, type Gender, type GirlHair } from "./colors";
import { gateLevel } from "../levels";
import { unlocked } from "../wallet";
import { StudentCard } from "./StudentCard";
import { StudyStats } from "./StudyStats";
import { Action } from "../ui";
import { Bestiary } from "../battle/Bestiary";
import { CardContext } from "../cloud/card";
import "./profile.css";
import { tr } from "../i18n";
import { trf } from "../hospital/words";

const tabs = { outfit: tr("Outfit"), hair: tr("Hair"), beard: tr("Beard"), mustache: tr("Mustache"), face: tr("Face style"), skin: tr("Skin tone"), eyes: tr("Eyes") } as const;
type Tab = keyof typeof tabs;
const order = ["base", "skin", "eyes", "iris", "hair"] as const;
const cache = new Map<string, Promise<HTMLImageElement>>();
function sheet(name: string) {
  if (!cache.has(name)) {
    const im = new Image();
    im.src = `./avatar/${name}.webp`;
    cache.set(name, im.decode().then(() => im).catch((e) => { cache.delete(name); throw e; }));
  }
  return cache.get(name)!;
}
// Recolored layers, so switching back to a color, or changing another part, redraws without recoloring again.
// shortcut: grows by one canvas per picked combination for the page's life; fine for a few dozen picks.
const tinted = new Map<string, HTMLCanvasElement>();
function tint(src: HTMLImageElement, i: number, cw: number, ramp: Ramp) {
  const key = `${src.src}|${i}|${ramp}`;
  let layer = tinted.get(key);
  if (!layer) {
    const ch = src.naturalHeight;
    layer = document.createElement("canvas");
    layer.width = cw; layer.height = ch;
    const lctx = layer.getContext("2d", { willReadFrequently: true })!;
    lctx.drawImage(src, i * cw, 0, cw, ch, 0, 0, cw, ch);
    const px = lctx.getImageData(0, 0, cw, ch);
    gradientMap(px.data, ramp);
    lctx.putImageData(px, 0, 0);
    tinted.set(key, layer);
  }
  return layer;
}

/** Floating sparkles and caduceus of the Legendary outfit, animated over the doctor (art cut by scripts/avatar-legendary.py). */
export function Sparkles({ style, gender }: { style?: React.CSSProperties; gender: Gender }) {
  return <i className="legend-fx" aria-hidden style={{ backgroundImage: `url(./avatar/${gender === "female" ? "f-legendary-fx.webp" : "outfit-legendary-fx.png"})`, ...style }} />;
}

// Draws the doctor for a look into a canvas sized to the art. live() lets a caller drop a stale draw.
export function drawDoctor(c: HTMLCanvasElement, look: Look, shown: View, live = () => true) {
  const outfit = look.outfit, female = look.gender === "female", art: Partial<(typeof outfitArt)[Outfit]> = female ? { noBeard: true } : outfitArt[outfit];
  // Beard first, then the mustache over it; a picked mustache replaces the beard's own (its shaved art).
  const facial: { name: string; at: readonly [number, number]; alpha: number; brown?: Ramp }[] = [];
  if (shown === "front" && !art.noBeard) {
    const b = facialArt[look.beard], m = facialArt[look.mustache];
    const mustache = look.mustache !== "none" && !b.ownMustache, shave = mustache && b.shaved;
    if (look.beard !== "none") facial.push({ ...b, name: shave ? `beard-${look.beard}-shaved` : `beard-${look.beard}`, at: shave || b.at, alpha: b.alpha ?? 1 });
    if (mustache) facial.push({ ...m, name: `beard-${look.mustache}`, alpha: 1 });
  }
  // Her picked hairstyle goes on the outfit without its head; the ponytail is part of the outfit's own drawing.
  const head = female && look.girlHair !== "ponytail" && outfit !== "surgeon";
  const layers: [string, readonly string[]][] = head
    ? [[`f-body-${outfit}`, ["base", "skin"]], [`f-hair-${look.girlHair}`, order], ...(outfit === "researcher" ? [["f-gear-researcher", ["base"]] as [string, string[]]] : [])]
    : [[female ? `f-${outfit}` : art.ownHead ? `outfit-${outfit}-head` : `${look.style}-${shown}`, order]];
  if (female && look.makeup !== "none" && !(outfit === "surgeon" && look.makeup === "lipstick")) layers.push([`f-face-${look.makeup}`, ["base"]]);
  if (female && look.glasses !== "none") layers.push([`f-face-${look.glasses}`, ["base"]]);
  const opt = (on: unknown, name: string) => (on ? sheet(name) : null);
  return Promise.all([
      Promise.all(layers.map(([name]) => sheet(name))),
      opt(art.body, "body-mask"), opt(art.body, `outfit-${outfit}`), opt(art.gear, `outfit-${outfit}-gear`),
      Promise.all(facial.map((f) => sheet(f.name))),
    ]).then(([sheets, mask, body, gear, faces]) => {
      if (!live()) return;
      const w = sheets[0].naturalWidth / layers[0][1].length, h = sheets[0].naturalHeight;
      c.width = w; c.height = h;
      const ctx = c.getContext("2d")!;
      // Draw one cell of a layer sheet at (x, y), gradient-mapped when a ramp is picked.
      const draw = (src: HTMLImageElement, i: number, cw: number, ramp: Ramp | null | undefined, x = 0, y = 0) => {
        if (!ramp) return ctx.drawImage(src, i * cw, 0, cw, src.naturalHeight, x, y, cw, src.naturalHeight);
        ctx.drawImage(tint(src, i, cw, ramp), x, y);
      };
      const ramp = (p: string) => (parts[p as Part]?.options as Record<string, Ramp | null> | undefined)?.[look[p as Part]];
      const cells = (src: HTMLImageElement, names: readonly string[], [x, y]: readonly [number, number]) =>
        names.forEach((name, i) => draw(src, i, src.naturalWidth / names.length, ramp(name), x, y));
      sheets.forEach((src, i) => cells(src, layers[i][1], [0, 0]));
      if (mask && body && art.body) {
        ctx.globalCompositeOperation = "destination-out"; // remove the hairstyle's white coat
        ctx.drawImage(mask, ...bodyMaskAt);
        ctx.globalCompositeOperation = "source-over";
        cells(body, ["base", "skin"], art.body);
      }
      faces.forEach((src, i) => {
        const f = facial[i], w3 = src.naturalWidth / 3;
        ctx.globalAlpha = f.alpha;
        draw(src, 0, w3, null, ...f.at);
        draw(src, 1, w3, ramp("skin"), ...f.at);
        draw(src, 2, w3, ramp("facial") ?? f.brown, ...f.at);
        ctx.globalAlpha = 1;
      });
      if (gear && art.gear) cells(gear, ["base", "skin", "hair"], art.gear);
    });
}

type Entry = [id: string, label: string, color?: string, locked?: boolean, soon?: boolean];

export function Profile() {
  const account = useContext(CardContext),
    // The account's saved doctor wins over this browser's copy.
    [look, setLook] = useState<Look>(() => playerLook(account?.card)),
    [editing, setEditing] = useState(false),
    [view, setView] = useState<View>("front"),
    [saved, setSaved] = useState(true),
    [failed, setFailed] = useState(false),
    [trying, setTrying] = useState<Partial<Look> | null>(null), // a locked outfit or face style, shown but not saved
    [tab, setTab] = useState<Tab>("outfit"),

    canvas = useRef<HTMLCanvasElement>(null);
  const outfit = trying?.outfit ?? look.outfit, art = outfitArt[outfit], female = look.gender === "female";
  // Only the resident's white coat has side and back art; other outfits and front-only hairstyles show the front.
  const shown: View = female || outfit !== "resident" || frontOnly.includes(look.style) ? "front" : view;
  useEffect(() => {
    let live = true;
    const c = canvas.current;
    if (c) drawDoctor(c, { ...look, ...trying }, shown, () => live).then(() => live && setFailed(false), () => live && setFailed(true));
    return () => { live = false; };
  }, [look, shown, trying, editing]);
  // Fetch the other hairstyles and beards for this view in the background, so the first pick of each is instant.
  useEffect(() => {
    // Download only (fetch, no decode): decoding every 5120px sheet up front would cost ~20 MB of memory each.
    const names = female ? [...outfitsFor("female").flatMap((o) => o === "surgeon" ? [`f-${o}`] : [`f-${o}`, `f-body-${o}`]), ...Object.keys(girlHair).filter((s) => s !== "ponytail").map((s) => `f-hair-${s}`), "f-gear-researcher", ...[glasses, makeup].flatMap((g) => Object.keys(g).filter((id) => id !== "none").map((id) => `f-face-${id}`))] : [...Object.keys(styles).filter((s) => shown === "front" || !frontOnly.includes(s as Style)).map((s) => `${s}-${shown}`),
      ...(shown === "front" ? Object.entries(facialArt).flatMap(([id, f]) => id === "none" ? [] : [`beard-${id}`, ...(f.shaved ? [`beard-${id}-shaved`] : [])]) : []),
      ...Object.entries(outfitArt).flatMap(([id, o]) => [o.ownHead && `outfit-${id}-head`, o.body && `outfit-${id}`, o.gear && `outfit-${id}-gear`]).filter((n): n is string => !!n)];
    names.forEach((n) => fetch(`./avatar/${n}.webp`).catch(() => {}));
  }, [shown, female]);
  const update = (next: Look) => { setLook(next); setSaved(saveLook(localStorage, next)); account?.saveAvatar(next); dispatchEvent(new Event(LOOK_EVENT)); };
  const pickOutfit = (id: Outfit) => {
    if (comingSoon.includes(id)) return;
    if (outfitUnlocked(localStorage, id)) { setTrying(null); update({ ...look, outfit: id }); } else setTrying({ outfit: id });
  };
  const faceRow = (legend: string, part: "glasses" | "makeup", list: Record<string, string>) => {
    const open = (id: string) => id === "none" || unlocked(localStorage, "face", id);
    return row(legend, Object.entries(list).map(([id, name]) => [id, open(id) ? name : `${tr(name)} · ${trf("Level {n}", { n: gateLevel("face", id) })}`, undefined, !open(id)]), trying?.[part] ?? look[part],
      (id) => { if (open(id)) { setTrying(null); update({ ...look, [part]: id }); } else setTrying({ [part]: id }); });
  };
  const buttons = (entries: Entry[], current: string, pick: (id: string) => void, disabled?: boolean) =>
    entries.map(([id, label, color, locked, soon]) => (
      <button key={id} title={soon ? tr("For next update") : undefined} aria-disabled={soon || undefined} className={current === id ? "swatch on" : "swatch"} aria-pressed={current === id} disabled={disabled} onClick={() => pick(id)}>
        {color && <i style={{ background: color }} />}
        {label}
        {soon ? <small> · {tr("Soon")}</small> : locked && <span className="lock" aria-label={tr("locked")}> 🔒</span>}
      </button>
    ));
  const row = (legend: string, entries: Entry[], current: string, pick: (id: string) => void, note?: string, disabled?: boolean) => (
    <fieldset>
      <legend>{legend}</legend>
      {buttons(entries, current, pick, disabled)}
      {note && <p className="avatar-note">{note}</p>}
    </fieldset>
  );
  const color = (p: Part, legend = "Color") =>
    row(legend, Object.entries(parts[p].options).map(([name, ramp]) => [name, name, ramp ? ramp[1] : originalSwatch[p]]), look[p], (name) => update({ ...look, [p]: name }));
  if (!editing)
    return (
      <>
        <StudentCard card={account?.card ?? null} look={look} onEdit={() => setEditing(true)} save={account?.saveDetails} />
        <StudyStats><div className="stats-more"><Action to="Statistics">{tr("Streaks, charts and heatmap")}</Action></div></StudyStats>
        <Bestiary />
      </>
    );
  return (
    <section className="profile-editor">
      <div>
        <div className="avatar-stage">
          <canvas ref={canvas} role="img" aria-label={`Your doctor, ${views[shown].toLowerCase()} view`} />
          {outfit === "legendary" && shown === "front" && <Sparkles gender={look.gender} />}
          {failed && <p className="avatar-note" style={{ position: "absolute", bottom: 8, left: 12 }}>{tr("Could not load this view. Check your connection and pick it again.")}</p>}
        </div>
        <div className="avatar-views">{row("View", Object.entries(views), shown, (v) => setView(v as View), female ? "Only the front view is drawn for the female doctor so far." : outfit !== "resident" ? "Only the front view is drawn for this outfit so far." : frontOnly.includes(look.style) ? "Only the front view is drawn for this hairstyle so far." : (look.beard !== "none" || look.mustache !== "none") && shown !== "front" ? "Facial hair shows in the front view for now." : undefined)}</div>
      </div>
      <div className="avatar-options">
        <button className="swatch" onClick={() => { setTrying(null); setEditing(false); }}>{tr("← Back to student card")}</button>
        <h2>{tr("Customize your doctor")}</h2>
        {!account && row(tr("Doctor"), [["male", tr("Male")], ["female", tr("Female")]], look.gender, (g) => { setTrying(null); setTab("outfit"); update({ ...look, gender: g as Gender, outfit: outfitsFor(g as Gender).includes(look.outfit) ? look.outfit : "student" }); })}
        <div className="avatar-tabs" role="tablist">
          {Object.entries(tabs).filter(([id]) => female ? id !== "beard" && id !== "mustache" : id !== "face").map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => { setTrying(null); setTab(id as Tab); }}>{label}</button>
          ))}
        </div>
        <div className="avatar-panel" role="tabpanel">
          {tab === "outfit" && row("Outfit", outfitsFor(look.gender).map((id) => [id, outfits[id].label, undefined, !outfitUnlocked(localStorage, id), comingSoon.includes(id)]), outfit, (o) => pickOutfit(o as Outfit),
            trying?.outfit ? "Preview only: reach the level and buy this outfit in the Shop (Student skins)." : undefined)}
          {tab === "hair" && <>
            {female ? row("Style", Object.entries(girlHair), look.girlHair, (s) => update({ ...look, girlHair: s as GirlHair }), outfit === "surgeon" ? "This outfit has its own head gear, so the hairstyle is hidden." : undefined)
              : row("Style", Object.entries(styles), look.style, (s) => update({ ...look, style: s as Style }), art.ownHead ? "This outfit has its own head gear, so the hairstyle is hidden." : undefined)}
            {color("hair")}
          </>}
          {tab === "beard" && <>
            {row("Style", Object.entries(beards).map(([id, b]) => [id, b.label]), look.beard,
              (b) => update({ ...look, beard: b as Beard, mustache: facialArt[b as Beard].ownMustache ? "none" : look.mustache }),
              art.noBeard ? "This outfit's face has no facial hair art yet." : undefined)}
            {color("facial", "Color (beard and mustache)")}
          </>}
          {tab === "mustache" && <>
            {row("Style", Object.entries(mustaches).map(([id, m]) => [id, m.label]), look.mustache, (m) => update({ ...look, mustache: m as Mustache }),
              facialArt[look.beard].ownMustache ? `${facialArt[look.beard].label} has its own mustache.` : undefined, facialArt[look.beard].ownMustache)}
            {color("facial", "Color (beard and mustache)")}
          </>}
          {tab === "face" && <>
            {faceRow("Glasses", "glasses", glasses)}
            {faceRow("Makeup", "makeup", makeup)}
            <p className="avatar-note">{trying ? "Preview only: it opens at that level, with no coins." : "Face styles open by level, with no coins."}</p>
          </>}
          {tab === "skin" && color("skin", "Skin tone")}
          {tab === "eyes" && color("iris", "Eye color")}
        </div>
        <button className="swatch reset" onClick={() => { setTrying(null); update({ ...original, gender: look.gender }); }}>{tr("Reset to original")}</button>
        <p className="avatar-note">{saved ? account ? "Saved to your account." : "Saved in this browser." : "This browser blocks storage, so changes last until you reload."}</p>
      </div>
    </section>
  );
}
