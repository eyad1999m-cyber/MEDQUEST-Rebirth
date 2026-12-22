import { useContext, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, MessageCircle, Star } from "lucide-react";
import { CardContext, playerId } from "./cloud/card";
import { supabase } from "./cloud/client";
import { tr } from "./i18n";

export const whatsapp = "https://wa.me/201558260043";
const sentKey = "medquest.feedback.sent", minKey = "medquest.feedback.min", dayMs = 86_400_000;

// Small rating box under the sidebar menu: tap a star, add a note if you like, send. One a day per device.
export function SidebarFeedback() {
  const account = useContext(CardContext);
  const [stars, setStars] = useState(0), [note, setNote] = useState(""), [state, setState] = useState<"idle" | "sending" | "sent" | "error">(
    () => (localStorage.getItem(sentKey) === new Date().toDateString() ? "sent" : "idle"));
  const [min, setMin] = useState(() => localStorage.getItem(minKey) === "1");
  const toggle = () => { const m = !min; setMin(m); try { localStorage.setItem(minKey, m ? "1" : "0"); } catch { /* storage blocked */ } };
  // Stars open one day after the student card was created, so people rate after they have really used the app.
  const old = account ? Date.now() - new Date(account.card.created_at).getTime() >= dayMs : false;
  async function send() {
    if (!supabase || !account || !stars) return;
    setState("sending");
    const { error } = await supabase.from("feedback").insert({ stars, message: note.trim().slice(0, 1000), student_no: account.card.student_no });
    if (error) return setState("error");
    try { localStorage.setItem(sentKey, new Date().toDateString()); } catch { /* storage blocked */ }
    setState("sent");
  }
  return (
    <div className={"side-feedback" + (min ? " min" : "")}>
      <button className="fb-min" onClick={toggle} aria-expanded={!min} aria-label={min ? tr("Open") : tr("Minimize")}>{min ? <ChevronUp /> : <ChevronDown />}</button>
      {min ? <b>{tr("Rate MEDQUEST")}</b> : state === "sent" ? <p className="fb-thanks">{tr("Thank you! We read every message.")}</p> : !old ? <>
        <b>{tr("Rate MEDQUEST")}</b>
        <small>{account ? tr("Rating opens a day after you join.") : tr("Sign in to send your rating.")}</small>
      </> : <>
        <b>{tr("Rate MEDQUEST")}</b>
        <div className="fb-stars" role="radiogroup" aria-label={tr("Your rating")}>
          {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} className={n <= stars ? "on" : ""} onClick={() => setStars(n)}><Star /></button>)}
        </div>
        {stars > 0 && (account ? <>
          <textarea value={note} maxLength={1000} rows={2} placeholder={tr("Tell us more (optional)")} onChange={(e) => setNote(e.target.value)} />
          <button className="fb-send" disabled={state === "sending"} onClick={send}>{state === "sending" ? "Sending…" : "Send"}</button>
          {state === "error" && <small role="alert">{tr("Could not send. Try again later.")}</small>}
        </> : <small>{tr("Sign in to send your rating.")}</small>)}
      </>}
      {!min && <a className="fb-contact" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle /> {tr("Contact us on WhatsApp")}</a>}
    </div>
  );
}

type Row = { id: number; student_no: number | null; stars: number; message: string; created_at: string };
// Admin only (RLS returns nothing for other students): the latest feedback, for the Settings page.
export function FeedbackInbox() {
  const isAdmin = !!useContext(CardContext)?.card.is_admin;
  const [rows, setRows] = useState<Row[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isAdmin || !supabase) return;
    supabase.from("feedback").select("id, student_no, stars, message, created_at").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50)
      .then(({ data, error }) => (error ? setFailed(true) : setRows((data ?? []) as Row[])));
  }, [isAdmin]);
  if (!isAdmin) return null;
  const avg = rows?.length ? (rows.reduce((s, r) => s + r.stars, 0) / rows.length).toFixed(1) : "–";
  return (
    <article className="settings-sound feedback-inbox">
      <h3 className="row"><Star /> Feedback {rows && <small>{rows.length} latest · average {avg} / 5</small>}</h3>
      {failed && <p className="avatar-note">Could not load feedback (is migration 0024 applied?).</p>}
      {rows?.length === 0 && <p className="avatar-note">{tr("No feedback yet.")}</p>}
      {rows?.map((r) => (
        <div key={r.id} className="fb-row">
          <b aria-label={`${r.stars} of 5 stars`}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</b>
          <small>{r.student_no ? `${playerId(r.student_no)} · ` : ""}{new Date(r.created_at).toLocaleString()}</small>
          {r.message && <p dir="auto">{r.message}</p>}
        </div>
      ))}
    </article>
  );
}
