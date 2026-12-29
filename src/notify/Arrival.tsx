import { useContext, useEffect, useRef, useState } from "react";
import { Bell, CalendarDays, CalendarX, Layers, Users } from "lucide-react";
import { CardContext } from "../cloud/card";
import { readTour } from "../guide/tour";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import type { PlanDue } from "./plan";

const GREETED = "medquest.arrival"; // session storage: once per visit
const SOON = 15_000; // what turns up later than this is left to the bell, so it never lands in the middle of work

/** A big card when the site opens with something waiting. The page has no sound before the first press, and pressing this card gives it. */
export function Arrival({ cards, decks, plans, social, open }: { cards: number; decks: number; plans: PlanDue[]; social: number; open: () => void }) {
  const no = useContext(CardContext)?.card.student_no ?? null, [born] = useState(Date.now),
    [show, setShow] = useState(false), done = useRef(!!sessionStorage.getItem(GREETED) || readTour(localStorage, no) !== null), go = useRef<HTMLButtonElement>(null);
  const today = plans.reduce((n, p) => n + p.minutes, 0), missed = plans.reduce((n, p) => n + p.missed, 0), any = cards + today + missed + social > 0;
  useEffect(() => {
    if (!any || done.current || Date.now() - born > SOON) return;
    done.current = true; sessionStorage.setItem(GREETED, "1"); setShow(true);
  }, [any, born]);
  // The browser tab blinks too, for a student who opened the site and looked away.
  useEffect(() => {
    if (!show) return;
    go.current?.focus({ preventScroll: true });
    const title = document.title, text = "🔔 " + tr("Something is waiting for you");
    const id = setInterval(() => { document.title = document.title === text ? title : text; }, 900);
    return () => { clearInterval(id); document.title = title; };
  }, [show]);
  if (!show || !any) return null;
  const close = () => setShow(false);
  return (
    <div className="arrival" onClick={close} onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="arrival-title" onClick={(e) => e.stopPropagation()}>
        <span className="arrival-bell"><Bell /></span>
        <h2 id="arrival-title">{tr("Something is waiting for you")}</h2>
        <ul>
          {cards > 0 && <li className="notice cards"><Layers /><b>{trf("{n} cards to review", { n: cards })}</b><small>{trf("Decks: {n}", { n: decks })}</small></li>}
          {missed > 0 && <li className="notice missed"><CalendarX /><b>{trf("Unfinished tasks from past days: {n}", { n: missed })}</b></li>}
          {today > 0 && <li className="notice plan"><CalendarDays /><b>{trf("Your plan today: {n} min", { n: today })}</b></li>}
          {social > 0 && <li className="notice request"><Users /><b>{trf("From your friends: {n}", { n: social })}</b></li>}
        </ul>
        <button ref={go} className="action" onClick={() => { close(); open(); }}>{tr("Show me")}</button>
        <button className="arrival-later" onClick={close}>{tr("Not now")}</button>
      </section>
    </div>
  );
}
