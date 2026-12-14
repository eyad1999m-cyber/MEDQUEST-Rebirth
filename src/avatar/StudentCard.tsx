import { useEffect, useRef } from "react";
import { drawDoctor } from "./Profile";
import type { Look } from "./colors";
import { code39 } from "../focus/samples";
import { playerId, type Card } from "../cloud/card";
import "./card.css";

// Bust crop of the 1024px front art (eyes sit near y 307).
const bust = [272, 100, 480, 560] as const;

// Draws the doctor's bust for a look into the returned canvas ref (student card, friends list).
export function useBust(look: Look) {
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
  return portrait;
}

// Student ID card from the owner's "standard id card" design. Plus and Premium looks come with levels.
export function StudentCard({ card, look, onEdit }: { card: Card | null; look: Look; onEdit?: () => void }) {
  const portrait = useBust(look);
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
          <button className="card-portrait" onClick={onEdit} disabled={!onEdit} title={onEdit && "Customize your doctor"}>
            <canvas ref={portrait} role="img" aria-label={onEdit ? "Your doctor. Opens the doctor editor." : "Their doctor"} />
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
