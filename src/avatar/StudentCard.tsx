import { useEffect, useRef, useState, type FormEvent } from "react";
import { drawDoctor } from "./Profile";
import type { Look } from "./colors";
import { code39 } from "../focus/samples";
import { playerId, type Card, type CardDetails as Details } from "../cloud/card";
import { level, readWallet } from "../wallet";
import { backgroundArt, sharedBackground, nameStyle, titles, useCosmetics } from "../shop/cosmetics";
import "../shop/fonts.css";
import { gateLevel } from "../levels";
import "./card.css";
import { tr } from "../i18n";

// Card looks from the owner's three designs; the better ones unlock with level.
const tiers = { standard: { label: tr("Standard"), level: 1 }, plus: { label: tr("Plus"), level: gateLevel("card", "plus") }, premium: { label: tr("Premium"), level: gateLevel("card", "premium") } } as const;
export type Tier = keyof typeof tiers;
const tierKey = "medquest.card.v1";
const savedTier = (lvl: number): Tier => {
  try { const t = localStorage.getItem(tierKey) as Tier; return t in tiers && lvl >= tiers[t].level ? t : "standard"; } catch { return "standard"; }
};

// Bust crop of the 1024px front art (eyes sit near y 307).
const bust = [272, 100, 480, 560] as const;

// Suggestions only: students can type any specialization.
const specializations = ["Internal Medicine", "General Surgery", "Pediatrics", "Obstetrics & Gynecology", "Cardiology", "Neurology", "Orthopedics", "Dermatology", "Ophthalmology", "ENT", "Psychiatry", "Radiology", "Anesthesia", "Emergency Medicine", "Family Medicine"];

// Draws the doctor's bust for a look into the returned canvas ref (student card, friends list).
export function useBust(look: Look, box: readonly [number, number, number, number] = bust) {
  const portrait = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const full = document.createElement("canvas");
    drawDoctor(full, look, "front", () => live).then(() => {
      const c = portrait.current;
      if (!live || !c) return;
      const [x, y, w, h] = box, s = full.width / 1024;
      c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(full, x * s, y * s, w * s, h * s, 0, 0, w, h);
    }, () => {});
    return () => { live = false; };
  }, [look, box]);
  return portrait;
}

// Student ID card from the owner's "standard id card" design. Plus and Premium looks come with levels.
// With save (signed in), an Edit button under the card makes specialization and university editable in place.
// Without onEdit it is someone else's card (Friends): no tier buttons, and level/tier come from props, not this browser.
export function StudentCard({ card, look, onEdit, save, level: shownLevel, tier: shownTier }: {
  card: Card | null; look: Look; onEdit?: () => void; save?: (details: Details) => Promise<string | null>; level?: number; tier?: Tier;
}) {
  const portrait = useBust(look),
    own = !!onEdit, worn_ = useCosmetics(), worn = worn_.background,
    lvl = own ? level(readWallet(localStorage).xp) : shownLevel ?? null,
    [tier, setTier] = useState<Tier>(() => (own ? savedTier(lvl!) : shownTier ?? "standard")), [preview, setPreview] = useState<Tier | null>(null),
    [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget), text = (n: string) => String(form.get(n) ?? "").trim() || null;
    setBusy(true);
    setNote("");
    const error = await save!({ specialization: text("specialization"), university: text("university") });
    setBusy(false);
    if (error) setNote(error);
    else setEditing(false);
  }
  const id = card ? playerId(card.student_no) : null,
    bars = id && code39(id);
  const field = (label: string, value: string, wide = false) => (
    <div className={wide ? "card-field wide" : "card-field"}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
  return (
    <section className={`student-card ${preview ?? tier}`} aria-label={tr("Student ID card")}>
      <div className="card-top">
        <div>
          <strong>{tr("MEDQUEST")}</strong>
          <small>{tr("Medical student identity card")}</small>
        </div>
        <div className="card-kind">
          <strong>{tr("Student ID / Access card")}</strong>
          <small>Official member card{(preview ?? tier) !== "standard" && ` // ${tiers[preview ?? tier].label} access`}</small>
        </div>
      </div>
      <div className="card-body">
        <figure>
          <figcaption>{tr("Student ID portrait")}</figcaption>
          <button className="card-portrait" onClick={onEdit} disabled={!own} title={own ? "Customize your doctor" : undefined} style={own ? (worn ? { background: `url(${backgroundArt(worn)}) center / cover` } : undefined) : sharedBackground(card?.avatar)}>
            <canvas ref={portrait} role="img" aria-label={own ? tr("Your doctor. Opens the doctor editor.") : tr("Student portrait")} />
          </button>
          <p>
            {tr("Member since")} <b>{card ? new Date(card.created_at).getFullYear() : "—"}</b>
            <br />
            {tr("Knowledge is your power")}
          </p>
        </figure>
        <div className="card-fields">
          {own && (worn_.title || worn_.color || worn_.font)
            ? <div className="card-field wide"><span>{tr("Full name")}</span><b className="name-styled" style={nameStyle(worn_)}>{card?.full_name ?? "Not signed in"}</b>{worn_.title && <em className="card-title">{titles[worn_.title].name}</em>}</div>
            : field("Full name", card?.full_name ?? tr("Not signed in"), true)}
          <div className="card-field wide">
            <span>{tr("Player ID")}</span>
            <b className="card-id">{id ?? "Sign in to get yours"}</b>
          </div>
          {field("Academic year", card ? `Year ${card.academic_year}` : "—")}
          {field("Rank", "—")}
          {field("Level", lvl === null ? "—" : String(lvl))}
          {editing && card ? (
            <>
              <label className="card-field wide">
                <span>{tr("Specialization")}</span>
                <input form="card-edit" name="specialization" list="specializations" maxLength={80} defaultValue={card.specialization ?? ""} placeholder={tr("Pick or type your own")} autoFocus />
                <datalist id="specializations">{specializations.map((o) => <option key={o} value={o} />)}</datalist>
              </label>
              <label className="card-field wide">
                <span>{tr("University")}</span>
                <input form="card-edit" name="university" maxLength={120} defaultValue={card.university ?? ""} placeholder={tr("Type your university")} />
              </label>
            </>
          ) : (
            <>
              {field("Specialization", card?.specialization ?? tr("Not selected"), true)}
              {field("University", card?.university ?? tr("Not specified"), true)}
            </>
          )}
          {bars && (
            <svg className="card-barcode" viewBox={`0 0 ${bars.width + 20} 10`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={`Code 39 barcode ${id}`}>
              {bars.bars.map(([x, w]) => <rect key={x} x={x + 10} width={w} height="10" />)}
            </svg>
          )}
        </div>
      </div>
      {own && <form id="card-edit" className="card-actions" onSubmit={submit}>
        {note && <p role="alert">{note}</p>}
        {!editing && (Object.entries(tiers) as [Tier, (typeof tiers)[Tier]][]).map(([id, t]) => {
          const locked = lvl! < t.level;
          return (
            <button key={id} type="button" className={(preview ?? tier) === id ? "on" : ""} aria-pressed={(preview ?? tier) === id}
              title={locked ? `Unlocks at level ${t.level}` : undefined}
              onClick={() => {
                setNote(locked ? `${t.label} unlocks at level ${t.level}. Preview only.` : "");
                if (locked) return setPreview(id);
                setPreview(null);
                setTier(id);
                try { localStorage.setItem(tierKey, id); } catch { /* storage blocked: lasts until reload */ }
              }}>
              {t.label}{locked && " 🔒"}
            </button>
          );
        })}
        {card && save && (editing ? (
          <>
            <button type="button" onClick={() => { setEditing(false); setNote(""); }}>{tr("Cancel")}</button>
            <button className="on" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          </>
        ) : (
          <button type="button" onClick={() => { setEditing(true); setPreview(null); setNote(""); }}>{tr("Edit")}</button>
        ))}
      </form>}
      <div className="card-foot">{tr("MEDQUEST medical RPG · Official student identity card")}</div>
    </section>
  );
}

