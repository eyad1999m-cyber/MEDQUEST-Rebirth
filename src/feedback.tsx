import { useContext, useState } from "react";
import { ChevronDown, ChevronUp, MessageCircle, Star } from "lucide-react";
import { CardContext } from "./cloud/card";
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
