import { useEffect, useRef, useState, type FormEvent } from "react";
import { drawDoctor } from "./Profile";
import type { Look } from "./colors";
import { code39 } from "../focus/samples";
import { playerId, type Card, type CardDetails as Details } from "../cloud/card";
import "./card.css";

// Bust crop of the 1024px front art (eyes sit near y 307).
const bust = [272, 100, 480, 560] as const;

// Student ID card from the owner's "standard id card" design. Plus and Premium looks come with levels.
export function StudentCard({ card, look, onEdit }: { card: Card | null; look: Look; onEdit: () => void }) {
  const portrait = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const full = document.createElement("canvas");
    drawDoctor(full, look, "front", () => live).then(() => {
      const c = portrait.current;
      if (!live || !c) return;
      const [x, y, w, h] = bust, s = full.width / 1024;
      c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(full, x * s, y * s, w * s, h * s, 0, 0, w, h);
    }, () => {});
    return () => { live = false; };
  }, [look]);
  const id = card ? playerId(card.student_no) : null,
    bars = id && code39(id);
  const field = (label: string, value: string, wide = false) => (
    <div className={wide ? "card-field wide" : "card-field"}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
  return (
    <section className="student-card" aria-label="Student ID card">
      <div className="card-top">
        <div>
          <strong>MEDQUEST</strong>
          <small>Medical student identity card</small>
        </div>
        <div className="card-kind">
          <strong>Student ID / Access card</strong>
          <small>Official member card</small>
        </div>
      </div>
      <div className="card-body">
        <figure>
          <figcaption>Student ID portrait</figcaption>
          <button className="card-portrait" onClick={onEdit} title="Customize your doctor">
            <canvas ref={portrait} role="img" aria-label="Your doctor. Opens the doctor editor." />
          </button>
          <p>
            Member since <b>{card ? new Date(card.created_at).getFullYear() : "—"}</b>
            <br />
            Knowledge is your power
          </p>
        </figure>
        <div className="card-fields">
          {field("Full name", card?.full_name ?? "Not signed in", true)}
          <div className="card-field wide">
            <span>Player ID</span>
            <b className="card-id">{id ?? "Sign in to get yours"}</b>
          </div>
          {field("Academic year", card ? `Year ${card.academic_year}` : "—")}
          {field("Rank", "—")}
          {field("Level", "—")}
          {field("Specialization", card?.specialization ?? "Not selected", true)}
          {field("University", card?.university ?? "Not specified", true)}
          {bars && (
            <svg className="card-barcode" viewBox={`0 0 ${bars.width + 20} 10`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={`Code 39 barcode ${id}`}>
              {bars.bars.map(([x, w]) => <rect key={x} x={x + 10} width={w} height="10" />)}
            </svg>
          )}
        </div>
      </div>
      <div className="card-foot">MEDQUEST medical RPG · Official student identity card</div>
    </section>
  );
}

// Suggestions only: students can type any specialization or university.
const specializations = ["Internal Medicine", "General Surgery", "Pediatrics", "Obstetrics & Gynecology", "Cardiology", "Neurology", "Orthopedics", "Dermatology", "Ophthalmology", "ENT", "Psychiatry", "Radiology", "Anesthesia", "Emergency Medicine", "Family Medicine"];

/** Editable optional card fields, beside the card. */
export function CardDetails({ card, save }: { card: Card; save: (details: Details) => Promise<string | null> }) {
  const [busy, setBusy] = useState(false), [note, setNote] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget), text = (n: string) => String(form.get(n) ?? "").trim() || null;
    setBusy(true);
    setNote("");
    const error = await save({ academic_year: Number(form.get("academic_year")), specialization: text("specialization"), university: text("university") });
    setBusy(false);
    setNote(error ?? "Saved to your card.");
  }
  return (
    <form className="card-details" onSubmit={submit}>
      <h2>Card details</h2>
      <label>
        Academic year
        <select name="academic_year" defaultValue={card.academic_year}>
          {[1, 2, 3, 4, 5, 6, 7].map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
      </label>
      <label>
        Specialization (optional)
        <input name="specialization" list="specializations" maxLength={80} defaultValue={card.specialization ?? ""} placeholder="Pick or type your own" />
        <datalist id="specializations">{specializations.map((s) => <option key={s} value={s} />)}</datalist>
      </label>
      <label>
        University (optional)
        <input name="university" maxLength={120} defaultValue={card.university ?? ""} placeholder="Type your university" />
      </label>
      <button className="account-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      {note && <p className="avatar-note" role="status">{note}</p>}
    </form>
  );
}
