import { useContext, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { X } from "lucide-react";
import { CardContext } from "../cloud/card";
import { applyLang, getLang, tr, useLang } from "../i18n";
import { openBook, readShelf } from "../library/shelf";
import { CARDS_EVENT, readCards } from "../practice/cards";
import { href } from "../navigation";
import { warm, warmHospital } from "../hospital/Views";
import type { Say } from "./tips";
import { HomeSteps } from "./HomeScreen";
import { LESSON_EVENT, place, READER_EVENT, readTour, saveTour, steps, TOUR_EVENT, type Box, type Step } from "./tour";
import "./guide.css";

export function LangPick() {
  const lang = useLang();
  return (
    <div className="row tour-lang" role="radiogroup" aria-label={tr("Language")}>
      {([["ar", "العربية"], ["en", "English"]] as const).map(([l, name]) => <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => applyLang(l)}>{name}</button>)}
    </div>
  );
}

/** On screen, and not the view the hospital camera is leaving. */
const shown = (el: Element) => { if (el.closest(".hs-gone")) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth; };
function targets(step: Step) {
  for (const s of (innerWidth <= 740 && step.phone) || step.at || []) { const found = [...document.querySelectorAll<HTMLElement>(s)].filter(shown); if (found.length) return found; }
  return [];
}
/** The box around every target, cut to the screen. */
function frame(els: Element[]): Box | null {
  if (!els.length) return null;
  const rs = els.map((e) => e.getBoundingClientRect()), pad = 6;
  const bar = document.querySelector(".body > header"), top = !bar || els.some((e) => e.closest("aside, header, .rush")) ? 4 : bar.getBoundingClientRect().bottom + 4; // pages scroll under the header
  const x = Math.max(4, Math.min(...rs.map((r) => r.left)) - pad), y = Math.max(top, Math.min(...rs.map((r) => r.top)) - pad),
    right = Math.min(innerWidth - 4, Math.max(...rs.map((r) => r.right)) + pad), bottom = Math.min(innerHeight - 4, Math.max(...rs.map((r) => r.bottom)) + pad);
  return right - x > 8 && bottom - y > 8 ? { x, y, w: right - x, h: bottom - y } : null;
}
const books = () => Object.entries(readShelf(localStorage));

const hospitalAt = steps.findIndex((s) => s.page === "My Hospital");

const GLIDE = 460, WAIT = 900, FADE = 160, STEP_IN = 850; // ms: the light's move between steps, and how long it holds still for the next page, that page's fade, the pause between two doors
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
type View = { hole: Box | null; x: number; y: number };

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
  // One section explained, started from the Guide. It runs once and is not kept over a reload.
  const [lesson, setLesson] = useState<{ list: Step[]; at: number } | null>(null);
  useEffect(() => {
    const start = (e: Event) => setLesson({ list: (e as CustomEvent<Step[]>).detail, at: 0 });
    addEventListener(LESSON_EVENT, start);
    return () => removeEventListener(LESSON_EVENT, start);
  }, []);
  if (lesson) return <Card key="lesson" list={lesson.list} at={lesson.at} go={(n) => setLesson(n === null || n >= lesson.list.length ? null : { ...lesson, at: n })} />;
  return at === null ? null : <Card list={steps} at={at} go={(n) => saveTour(localStorage, no, n)} />;
}
const say = (s: Say) => s[getLang() === "ar" ? 1 : 0];

function Card({ list, at, go }: { list: Step[]; at: number; go: (n: number | null) => void }) {
  const tour = list === steps, close = tr(tour ? "Skip the tour" : "Close");
  const step = list[at], card = useRef<HTMLDivElement>(null), turnTo = (by: 1 | -1) => {
    let n = at + by;
    while (list[n]?.book && !books().some(([, b]) => b.shelf === "study")) n += by;
    go(n);
  }, next = () => turnTo(1);
  const [view, setView] = useState<View | null>(null), now = useRef<(View & { h: number }) | null>(null), way = useRef({ at, back: false });
  const [host, setHost] = useState<Element | null>(null); // an open book covers the page and blocks it, so the tour moves inside the book
  if (way.current.at !== at) way.current = { at, back: at < way.current.at };
  useEffect(() => {
    const turned = !!step.page && location.hash !== href(step.page), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const body = document.querySelector(".body");
    // A book left open by the last step closes first; the tour goes on once it is shut.
    const openBookDialog = () => document.querySelector(".tome-dialog[open]");
    let shutting = !!openBookDialog() && !step.at?.[0].includes(".tome-dialog");
    if (shutting) document.querySelector<HTMLElement>(".tome-dialog[open] .tome-x")?.click();
    if (!step.at?.[0].startsWith(".rush")) { // Desk Rush's setup, opened by a lesson: the card steps out as it closes
      const setup = document.querySelector<HTMLElement>(".rush.config[open] .setup-head > button");
      if (setup) { setHost(null); setup.click(); }
    }
    let there = false, turn = 0;
    // The old page fades out, and the new one fades in once its pictures are in (see `start` below).
    const arrive = () => { there = true; opened = performance.now(); if (turned) location.hash = href(step.page!); };
    const leave = () => { if (!turned || still) return arrive(); body?.classList.add("tour-turn"); turn = window.setTimeout(arrive, FADE); };
    if (tour ? at >= hospitalAt - 4 && at <= hospitalAt : step.page === "My Hospital") { warm(["/books/bestiary-front.webp", "/books/open-burgundy.webp"]); warmHospital(); } // in before the tour opens them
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
    let raf = 0, last = "", scrolled: HTMLElement | null = null, from = now.current, start = 0, aim: number | null = null;
    let opened = performance.now(), pressed = 0, presses = 0;
    // Pages open, pictures load and the menu slides, so the light follows its target every frame.
    const tick = () => {
      if (shutting && !openBookDialog()) { shutting = false; setHost(null); leave(); }
      if (!there) { raf = requestAnimationFrame(tick); return; }
      if (done()) {
        const book = step.done === "book" && added();
        if (book && book[1].shelf === "study") openBook(book[0]); // the next step shows it in Professor AI
        return next();
      }
      const point = step.point ? document.querySelector(step.point) : null;
      if (point !== glow) { glow?.classList.remove("tour-point"); point?.classList.add("tour-point"); glow = point; }
      const els = targets(step), hole = frame(els), box = card.current;
      if (!box) return; // the tour has just closed
      setHost(els[0]?.closest("dialog[open]") ?? null);
      const main = els.at(-1); // the last target is the one the student uses
      if (main && main !== scrolled) {
        const jump = still || !from || (turned && !scrolled);
        if (scrolled) scrolled.style.scrollMarginTop = "";
        from = now.current; start = 0; opened = performance.now(); // the page loaded, or the target itself changed: glide to it
        scrolled = main;
        main.style.scrollMarginTop = "90px"; // clear the sticky header
        main.scrollIntoView({ block: main.offsetHeight > innerHeight * 0.6 ? "start" : "center", behavior: jump ? "auto" : "smooth" });
      }
      const t = performance.now();
      // A camera move in the page: let it finish first, but while the page is still dark only wait for its pictures.
      const moving = !!document.querySelector(body?.classList.contains("tour-turn") ? ".hs-views.wait" : ".hs-views:not(.still), .uv.moving");
      if (step.enter && [...document.querySelectorAll(step.at![0])].some(shown)) presses = 6; // arrived: from here on the student decides
      if (step.enter && !(moving && start) && presses < 6 && t - pressed > STEP_IN) {
        const door = step.enter.map((s) => document.querySelector(s)).find((d) => d && shown(d));
        if (door) { door.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); pressed = t; presses++; }
      }
      if (!start) {
        const loading = !hole || moving || [...main!.querySelectorAll("img")].some((i) => !i.complete && i.loading !== "lazy");
        if (from && step.at && loading && t - opened < (moving ? 4 * WAIT : WAIT)) { raf = requestAnimationFrame(tick); return; }
        start = t;
        body?.classList.remove("tour-turn");
      }
      box.style.height = "auto";
      const tall = box.offsetHeight;
      const r = main?.getBoundingClientRect(),
        open = step.reader && frame([...document.querySelectorAll(".pen-sheet, .side-pick, .reader-panel")].filter(shown)), // what the step opened in the reader: the card stands beside it
        pos = place(open ? (step.reader!.side ? open : { ...open, y: 0, h: open.y + open.h }) : hole, /* not above a sheet: its button is there */ { w: box.offsetWidth, h: tall }, { w: innerWidth, h: innerHeight }, main?.closest("dialog") ? innerWidth : r && r.left + r.width / 2);
      // The card can change sides while the page scrolls, or a late picture can push the target away: glide there as well.
      if (aim !== null && Math.abs(pos.y - aim) > 60) { from = now.current; start = t; }
      aim = pos.y;
      const k = still || !from ? 1 : ease(Math.min(1, (t - start) / GLIDE)), mix = (a: number, b: number) => a + (b - a) * k, h = from ? mix(from.h, tall) : tall;
      box.style.height = k < 1 ? h + "px" : "";
      box.style.overflow = k < 1 ? "hidden" : "";
      // With nothing lit before, the light opens from the middle of its target.
      const a = hole && (from?.hole ?? { x: hole.x + hole.w / 2, y: hole.y + hole.h / 2, w: 0, h: 0 });
      const v: View = { hole: hole && a && { x: mix(a.x, hole.x), y: mix(a.y, hole.y), w: mix(a.w, hole.w), h: mix(a.h, hole.h) }, x: from ? mix(from.x, pos.x) : pos.x, y: from ? mix(from.y, pos.y) : pos.y };
      now.current = { ...v, h };
      const key = JSON.stringify(v);
      if (key !== last) { last = key; setView(v); }
      raf = requestAnimationFrame(tick);
    };
    if (!shutting) leave();
    raf = requestAnimationFrame(tick);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) go(null); };
    addEventListener("keydown", esc);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(turn); body?.classList.remove("tour-turn"); removeEventListener("keydown", esc); removeEventListener(CARDS_EVENT, saved); removeEventListener("click", tapped, true);
      glow?.classList.remove("tour-point");
      if (scrolled) scrolled.style.scrollMarginTop = "";
      if (step.reader) dispatchEvent(new CustomEvent(READER_EVENT, { detail: {} }));
    };
  }, [at]);
  useEffect(() => { // step out the moment the book shuts, or the card would blink for a frame
    if (!host) return;
    const shut = new MutationObserver(() => { if (!host.hasAttribute("open")) flushSync(() => setHost(null)); });
    shut.observe(host, { attributes: true, attributeFilter: ["open"] });
    return () => shut.disconnect();
  }, [host]);
  const goBack = () => { document.querySelector<HTMLElement>('[data-tour="close-editor"]')?.click(); turnTo(-1); }; // an open editor would send "This is your student card" forward again
  const h = view?.hole;
  const all = (
    <div className="tour">
      {h ? <>
        <i style={{ inset: `0 0 auto 0`, height: h.y }} /><i style={{ inset: `${h.y + h.h}px 0 0 0` }} />
        <i style={{ left: 0, top: h.y, width: h.x, height: h.h }} /><i style={{ left: h.x + h.w, right: 0, top: h.y, height: h.h }} />
        <b className="tour-light" style={{ left: h.x, top: h.y, width: h.w, height: h.h }} />
      </> : <i className="tour-dim" style={{ inset: 0 }} />}
      <div ref={card} className={"tour-card" + (step.home ? " wide" : "")} role="dialog" aria-labelledby="tour-title" aria-describedby="tour-body" tabIndex={-1} style={view ? { left: view.x, top: view.y } : { visibility: "hidden" }}>
        <div className="split">
          <small>{tr("Step")} {at + 1} / {list.length}</small>
          <button className="tour-x" aria-label={close} title={close} onClick={() => go(null)}><X /></button>
        </div>
        <progress value={at + 1} max={list.length} aria-hidden />
        <div key={at} className={"tour-say" + (way.current.back ? " back" : "")}>
          <h2 id="tour-title">{say(step.title)}</h2>
          <p id="tour-body">{say(step.body)}</p>
          {step.home && <HomeSteps />}
          {tour && at === 0 && <LangPick />}
        </div>
        <div className="split">
          {at + 1 < list.length ? <button className="tour-skip" onClick={() => go(null)}>{close}</button> : <span />}
          {at > 0 && <button className="tour-back" onClick={goBack}>{tr("Back")}</button>}
          <button className="tour-next" onClick={() => { const el = step.press && targets(step)[0]; if (el) el.click(); else next(); }}>{step.next ? say(step.next) : tr(at + 1 < list.length ? "Next" : "Done")}</button>
        </div>
      </div>
    </div>
  );
  return host ? createPortal(all, host) : all;
}
