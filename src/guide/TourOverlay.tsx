import { useContext, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { CardContext } from "../cloud/card";
import { applyLang, tr, useLang } from "../i18n";
import { openBook, readShelf } from "../library/shelf";
import { CARDS_EVENT, readCards } from "../practice/cards";
import { href } from "../navigation";
import { place, READER_EVENT, readTour, saveTour, steps, TOUR_EVENT, type Box, type Step } from "./tour";
import "./guide.css";

export function LangPick() {
  const lang = useLang();
  return (
    <div className="row tour-lang" role="radiogroup" aria-label={tr("Language")}>
      {([["ar", "العربية"], ["en", "English"]] as const).map(([l, name]) => <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => applyLang(l)}>{name}</button>)}
    </div>
  );
}

const shown = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth; };
function targets(step: Step) {
  for (const s of (innerWidth <= 740 && step.phone) || step.at || []) { const found = [...document.querySelectorAll<HTMLElement>(s)].filter(shown); if (found.length) return found; }
  return [];
}
/** The box around every target, cut to the screen. */
function frame(els: Element[]): Box | null {
  if (!els.length) return null;
  const rs = els.map((e) => e.getBoundingClientRect()), pad = 6;
  const bar = document.querySelector(".body > header"), top = !bar || els.some((e) => e.closest("aside, header")) ? 4 : bar.getBoundingClientRect().bottom + 4; // pages scroll under the header
  const x = Math.max(4, Math.min(...rs.map((r) => r.left)) - pad), y = Math.max(top, Math.min(...rs.map((r) => r.top)) - pad),
    right = Math.min(innerWidth - 4, Math.max(...rs.map((r) => r.right)) + pad), bottom = Math.min(innerHeight - 4, Math.max(...rs.map((r) => r.bottom)) + pad);
  return right - x > 8 && bottom - y > 8 ? { x, y, w: right - x, h: bottom - y } : null;
}
const books = () => Object.entries(readShelf(localStorage));

/** Dims the app and lights up one thing at a time. Runs after the student card is created, or from the Guide page. */
export function Tour() {
  const no = useContext(CardContext)?.card.student_no ?? null;
  const [at, setAt] = useState(() => readTour(localStorage, no));
  useEffect(() => {
    const sync = () => setAt(readTour(localStorage, no));
    sync();
    addEventListener(TOUR_EVENT, sync);
    return () => removeEventListener(TOUR_EVENT, sync);
  }, [no]);
  return at === null ? null : <Card key={at} at={at} go={(n) => saveTour(localStorage, no, n)} />;
}

function Card({ at, go }: { at: number; go: (n: number | null) => void }) {
  const step = steps[at], card = useRef<HTMLDivElement>(null), next = () => go(at + 1);
  const [view, setView] = useState<{ hole: Box | null; x: number; y: number } | null>(null);
  useEffect(() => {
    if (step.page && location.hash !== href(step.page)) location.hash = href(step.page);
    card.current?.focus({ preventScroll: true });
    if (!step.at) scrollTo(0, 0);
    const had = new Set(books().map(([id]) => id)), added = () => books().find(([id]) => !had.has(id));
    dispatchEvent(new CustomEvent(READER_EVENT, { detail: step.reader ?? {} }));
    // The flashcard step waits for the card itself, told by the reader's save.
    let made = false;
    const had_cards = readCards(localStorage).length, saved = () => { made = readCards(localStorage).length > had_cards; };
    addEventListener(CARDS_EVENT, saved);
    // "tap" steps move on once the student presses the glowing button.
    const tapped = (e: Event) => { if (step.done === "tap" && (e.target as Element).closest(step.point!)) made = true; };
    addEventListener("click", tapped, true);
    let glow: Element | null = null;
    const done = () => step.done === "card" || step.done === "tap" ? made : step.done === "editor" ? !!document.querySelector(".profile-editor") : step.done === "library" ? location.hash === "#library" : step.done === "book" && !!added();
    let raf = 0, last = "", scrolled: Element | null = null;
    // Pages open, pictures load and the menu slides, so the light follows its target every frame.
    const tick = () => {
      if (done()) {
        const book = step.done === "book" && added();
        if (book && book[1].shelf === "study") openBook(book[0]); // the next step shows it in Professor AI
        return next();
      }
      const point = step.point ? document.querySelector(step.point) : null;
      if (point !== glow) { glow?.classList.remove("tour-point"); point?.classList.add("tour-point"); glow = point; }
      const els = targets(step), hole = frame(els), box = card.current!;
      const main = els.at(-1); // the last target is the one the student uses
      if (main && main !== scrolled) {
        scrolled = main;
        const tall = main.offsetHeight > innerHeight * 0.6;
        main.scrollIntoView({ block: tall ? "start" : "center" });
        if (tall) scrollBy(0, -90); // clear the sticky header
      }
      const r = main?.getBoundingClientRect(),
        pos = place(hole, { w: box.offsetWidth, h: box.offsetHeight }, { w: innerWidth, h: innerHeight }, r && r.left + r.width / 2), now = JSON.stringify([hole, pos]);
      if (now !== last) { last = now; setView({ hole, ...pos }); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) go(null); };
    addEventListener("keydown", esc);
    return () => {
      cancelAnimationFrame(raf); removeEventListener("keydown", esc); removeEventListener(CARDS_EVENT, saved); removeEventListener("click", tapped, true);
      glow?.classList.remove("tour-point");
      if (step.reader) dispatchEvent(new CustomEvent(READER_EVENT, { detail: {} }));
    };
  }, []);
  const h = view?.hole;
  return (
    <div className="tour">
      {h ? <>
        <i style={{ inset: `0 0 auto 0`, height: h.y }} /><i style={{ inset: `${h.y + h.h}px 0 0 0` }} />
        <i style={{ left: 0, top: h.y, width: h.x, height: h.h }} /><i style={{ left: h.x + h.w, right: 0, top: h.y, height: h.h }} />
        <b className="tour-light" style={{ left: h.x, top: h.y, width: h.w, height: h.h }} />
      </> : <i className="tour-dim" style={{ inset: 0 }} />}
      <div ref={card} className="tour-card" role="dialog" aria-labelledby="tour-title" aria-describedby="tour-body" tabIndex={-1} style={view ? { left: view.x, top: view.y } : { visibility: "hidden" }}>
        <div className="split">
          <small>{tr("Step")} {at + 1} / {steps.length}</small>
          <button className="tour-x" aria-label={tr("Skip the tour")} title={tr("Skip the tour")} onClick={() => go(null)}><X /></button>
        </div>
        <progress value={at + 1} max={steps.length} aria-hidden />
        <h2 id="tour-title">{tr(step.title[0])}</h2>
        <p id="tour-body">{tr(step.body[0])}</p>
        {at === 0 && <LangPick />}
        <div className="split">
          {at + 1 < steps.length ? <button className="tour-skip" onClick={() => go(null)}>{tr("Skip the tour")}</button> : <span />}
          <button className="tour-next" onClick={() => { const el = step.press && targets(step)[0]; if (el) el.click(); else next(); }}>{tr((step.next ?? ["Next"])[0])}</button>
        </div>
      </div>
    </div>
  );
}
