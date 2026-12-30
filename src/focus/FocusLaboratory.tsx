import { createPortal } from "react-dom";
import { PetBuddy } from "../shop/Pet";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, CircleHelp, DoorClosed, DoorOpen, FlaskConical, Pause, Play, Square } from "lucide-react";
import { useTimer } from "../demo";
import {
  cabinetSamples,
  formatLabelDate,
  readSamples,
  readUsed,
  moveCabinetSample,
  storeSample,
  holdSample,
  sampleLabel,
  updateSample,
  code39,
  type Sample,
  type StoredSample,
  type StudySession,
} from "./samples";
import { machineLayers } from "./calibration";
import { lessonPage, listBooks, PAGE_READ, readPageSeen, type Book } from "../bookTopics";
import { breakRunKey, LAB_RUN, labRunKey, labStart, labSync, readBreakEnd, readLabRun, type LabStart, type LabSync } from "./labRun";
import { roomStatusKey, SESSION_DONE } from "../cloud/requests";
import { readSound, soundChanged, startAlarm, writeSound } from "../cloud/roomSound";
import { PLAN_FOCUS, type PlanFocus } from "../planner/plan";
import { playNotice } from "../notify/sounds";
import { askNotes, closeNote, showNote } from "../notify/system";
import { openBook } from "../library/shelf";
import "./focus.css";
import { tr } from "../i18n";
import { beforeStudy, breakEnded, breakStarted } from "../noor/Noor";

const art = (name: string) => "/focus/" + name + ".webp";
// Where a sample was studied: in the lab (teal cap), alone in a study room (gold cap) or with friends in one (purple cap).
const origin = (s: Sample) => s.friends ? "friends" : s.id.startsWith("room-") ? "room" : "";
// Rotor speeds in degrees per second: at full speed, and just before it settles with the sample at the front.
const leaveLimit = 120_000; // with the leave-page alarm on: how long a student may stay away before the session is cancelled
const TOP_SPEED = 1080, CREEP = 150;
const bookName = (b: Book) => b.fileName.replace(/\.pdf$/i, "");
const openBlock = 30 * 60000;
export function FocusLaboratory({ target }: { target: HTMLElement | null }) {
  const [subject, subjectSet] = useState(tr("General")),
    [topic, topicSet] = useState(tr("Focus session")),
    [minutes, duration] = useState("90"),
    [breakMinutes, breakSet] = useState("20"),
    [autoBreak, autoBreakSet] = useState(() => localStorage.getItem("medquest.lab.autobreak") === "1"),
    [autoNext, autoNextSet] = useState(() => localStorage.getItem("medquest.lab.autonext") === "1"); // start the next focus session when a break ends
  const [openLesson, openLessonSet] = useState(() => localStorage.getItem("medquest.lab.openlesson") === "1"), // go to the book at the chosen lesson when the timer starts
    [awayNote, awayNoteSet] = useState(() => localStorage.getItem("medquest.lab.awaynote") === "1"),
    [noteHelp, noteHelpSet] = useState(""),
    [leaveAlarm, leaveAlarmSet] = useState(() => readSound().leaveAlarm);
  useEffect(() => {
    const reread = () => leaveAlarmSet(readSound().leaveAlarm);
    addEventListener(soundChanged, reread);
    return () => removeEventListener(soundChanged, reread);
  }, []);
  async function switchAwayNote(on: boolean) {
    const answer = on ? await askNotes() : "granted";
    noteHelpSet(answer === "missing" ? "On an iPad or iPhone: Share, then Add to Home Screen, open MEDQUEST from there and switch this on."
      : answer === "denied" ? "Notifications are blocked. Allow them for MEDQUEST in the device settings." : "");
    if (answer !== "granted") return;
    awayNoteSet(on); localStorage.setItem("medquest.lab.awaynote", on ? "1" : "0");
  }
  // Keep going: the session does not end at the set time but runs on until the student presses Finish (a plan task starts it this way).
  const [keepGoing, keepGoingSet] = useState(false), openRef = useRef(false), openBase = useRef(0);
  const [session, setSession] = useState<StudySession | null>(null),
    [samples, list] = useState<ReturnType<typeof cabinetSamples>>([]),
    [last, completed] = useState<Sample | null>(null),
    [notice, notify] = useState(""),
    [pending, retry] = useState<Sample | null>(null);
  const [stage, stageSet] = useState("idle"),
    [page, pageSet] = useState(0),
    [pageDirection, setPageDirection] = useState<"next" | "previous">("next"),
    [selectedId, select] = useState<string | null>(null),
    [door, doorSet] = useState(false);
  const transition = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const detailDialog = useRef<HTMLDialogElement>(null);
  const rpm = useRef<HTMLOutputElement>(null);
  const chamber = useRef<HTMLDivElement>(null);
  const progressPanel = useRef<HTMLElement>(null), progressOpenHeight = useRef(0);
  const rotor = useRef<HTMLDivElement>(null);
  const speed = useRef(0),
    angle = useRef(180);
  const [preferred, reserve] = useState<{ page: number; shelf: number; slot: number } | null>(null);
  const [activeShelf, setActiveShelf] = useState(0);
  const [moving, move] = useState<string | null>(null);
  const [autoTransfer, autoTransferSet] = useState(true),
    [picked, pick] = useState(false),
    [progressOpen, progressOpenSet] = useState(true);
  const [draft, setDraft] = useState<{ name: string; subject: string; topic: string } | null>(null);
  // Book topic studied in this session ("fileId|topicId"), and the pages read while it runs.
  const [books, setBooks] = useState<Book[]>([]),
    [bookId, setBookId] = useState(""), // "" means a subject typed by hand
    [topicId, setTopicId] = useState(""), // "" means a topic typed by hand
    [note, setNote] = useState(""),
    [pagesDraft, setPagesDraft] = useState("");
  const sessionPages = useRef(new Set<string>()), linked = useRef<{ fileId: string; from: number; to: number } | null>(null),
    counting = useRef(false); // only during a focus period, not breaks
  const [pageMotion, setPageMotion] = useState<{ from: number; to: number; fromShelf: number; toShelf: number; direction: "next" | "previous" | "swap" } | null>(null);
  const pageTransition = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const doorTouched = useRef(false);
  const landing = useRef<HTMLButtonElement>(null);
  function toggleDoor() {
    doorTouched.current = true;
    doorSet(open => !open);
  }
  function shelfCount(pageNumber: number, shelf: number) {
    return samples.filter(s => s.page === pageNumber && s.shelf === shelf).length;
  }
  function refresh() {
    setBooks(listBooks());
    try {
      list(cabinetSamples(localStorage));
    } catch {
      notify("Local sample storage is unavailable.");
    }
  }
  function save(s: Sample) {
    try {
      storeSample(localStorage, s);
      list(cabinetSamples(localStorage, s.id, preferred));
      reserve(null);
      retry(null);
      if (pending) notify("Sample stored.");
    } catch {
      retry(s);
      notify("Local storage unavailable. Retry before closing this tab.");
    }
  }
  // A collapsed panel keeps its open footprint as margin, so the page height, background and machine stay put.
  useLayoutEffect(() => {
    const panel = progressPanel.current;
    if (!panel) return;
    panel.style.marginBottom = progressOpen ? "" : Math.max(0, progressOpenHeight.current - panel.offsetHeight) + "px";
  }, [progressOpen]);
  const breakValid = Number.isInteger(+breakMinutes) && +breakMinutes >= 1 && +breakMinutes <= 120;
  const [petHappy, setPetHappy] = useState(0), [rang, setRang] = useState(false);
  const timer = useTimer((phase, date) => {
    if (!phase) setPetHappy(Date.now());
    setRang(true); setTimeout(() => setRang(false), 6000); // flash the header clock so the student notices it finished
    if (phase === 1 && !document.querySelector("[data-study-room]")) { // the open study room page tells it by itself
      playNotice("break");
      void showNote(tr("Break over"), tr("Time for the next session."), "lab-timer", "#focus-lab");
    }
    if (phase === 1 && autoNext && valid && !pending && !localStorage.getItem(roomStatusKey)) setTimeout(start, 0); // not while in a study room: the room starts the next round
    if (!phase && session && openRef.current) {
      openBase.current += timerRef.current.total; // the block that just ran out (the set time first, then 30 minutes each); the set time passed: the student is still studying, so the timer goes on
      notify("Your planned time is over. The timer keeps going until you press Finish.");
      setTimeout(() => timer.start(openBlock, 0), 0);
      return;
    }
    if (!phase && session) {
      counting.current = false;
      const read = sessionPages.current.size;
      const sample: Sample = { ...session, completedAt: date, ...(linked.current || read ? { pages: read } : {}) };
      setPagesDraft(sample.pages === undefined ? "" : String(sample.pages));
      completed(sample);
      setTimeout(() => window.dispatchEvent(new Event(SESSION_DONE)), 0); // after the sample below is stored
      if (sample.friends) { holdSample(localStorage, sample); notify("Studied with friends: store this sample from the study room."); } else save(sample);
      // The study room page rings by itself (its sound depends on the timer), so the lab stays quiet while it is open.
      if (!document.querySelector("[data-study-room]")) {
        playNotice("timer");
        void showNote(tr("Focus session finished"), `${sample.subject} · ${sample.topic}`, "lab-timer", "#focus-lab");
      }
      doorTouched.current = false;
      stageSet("braking");
      // Runs after useTimer has switched to the break phase.
      if (autoBreak) setTimeout(() => timer.start((breakValid ? +breakMinutes : 20) * 60000, 1));

    }
    setSession(null);
  }, breakValid ? +breakMinutes * 60000 : 1200000);
  // A break that has just begun, here or in a study room; a paused one that goes on is not a new break.
  const onBreak = timer.phase === 1 && timer.running;
  useEffect(() => {
    if (!onBreak || timer.remaining !== timer.total) return;
    breakStarted();
    return breakEnded;
  }, [onBreak]);
  // Kept like a running session: for the device's notification, and so a refresh does not lose the break.
  const savedBreak = useRef(readBreakEnd(localStorage)); // read before the effect below clears the key
  useEffect(() => {
    if (onBreak) localStorage.setItem(breakRunKey, String(Date.now() + timer.remaining));
    else localStorage.removeItem(breakRunKey);
    dispatchEvent(new Event(LAB_RUN));
  }, [onBreak, timer.total]);
  // Topics are added in Professor AI while this stays mounted: reload them whenever the lab page shows.
  useEffect(() => { if (target) setBooks(listBooks()); }, [target]);
  useEffect(() => {
    const onRead = (e: Event) => {
      const { fileId, page: n } = (e as CustomEvent<{ fileId: string; page: number }>).detail;
      const l = linked.current;
      if (!counting.current) return;
      if (l && (fileId !== l.fileId || n < l.from || n > l.to)) return;
      sessionPages.current.add(fileId + ":" + n);
    };
    window.addEventListener(PAGE_READ, onRead);
    return () => window.removeEventListener(PAGE_READ, onRead);
  }, []);
  // Start on a study planner task: set the book, topic and duration (never while a session runs).
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const planned = useRef<{ topic: string; pages: [number, number][] } | null>(null);
  useEffect(() => {
    const onPlan = (e: Event) => {
      if (sessionRef.current) return;
      const p = (e as CustomEvent<PlanFocus>).detail, all = listBooks(), b = all.find(x => x.fileId === p.fileId);
      setBooks(all);
      setBookId(b ? b.fileId : "");
      setTopicId(b?.topics.some(t => t.id === p.ref) ? p.ref! : "");
      subjectSet(p.subject.slice(0, 80));
      topicSet(p.topic.slice(0, 120));
      planned.current = { topic: p.topic.slice(0, 120), pages: p.pages ?? [] };
      duration(String(Math.min(720, Math.max(1, Math.round(p.minutes)))));
      keepGoingSet(true);
    };
    window.addEventListener(PLAN_FOCUS, onPlan);
    return () => window.removeEventListener(PLAN_FOCUS, onPlan);
  }, []);
  // Leaving the page during a focus session: the timer goes on. With the alarm switched on (here or in the header speaker panel): alarm at once, session cancelled (no sample) after 2 minutes.
  useEffect(() => {
    if (!(session && timer.running && timer.phase === 0)) return;
    let at = 0, stopAlarm: (() => void) | undefined, warn = 0, drop = 0;
    const clear = () => { clearTimeout(warn); clearTimeout(drop); stopAlarm?.(); stopAlarm = undefined; at = 0; };
    const cancel = () => {
      clear();
      if (localStorage.getItem(roomStatusKey)) localStorage.setItem(roomStatusKey, "break"); // the room heartbeat reads this
      const t = timerRef.current; t.reset(0); counting.current = false; setSession(null); completed(null); stageSet("idle");
      notify("Session cancelled: you left the page.");
    };
    // A website cannot keep a counting clock outside its own page, so the note says when the session ends.
    const leaveNote = async () => {
      const at = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), t = timerRef.current;
      await showNote(tr("The focus timer is running"),
        `${session.subject} · ${openRef.current ? tr("Started at {t}").replace("{t}", at(Date.now() - openBase.current - t.total + t.remaining)) : tr("Ends at {t}").replace("{t}", at(Date.now() + t.remaining))}`, "lab-timer");
      if (!document.hidden) void closeNote("lab-timer"); // already back
    };
    const onVisible = () => {
      if (document.hidden) {
        if (!readSound().leaveAlarm) { if (awayNote) leaveNote(); return; }
        at = Date.now();
        stopAlarm = startAlarm();
        void showNote("Come back to your session", "Your focus session will be cancelled in 2 minutes.", "lab-timer");
        drop = window.setTimeout(cancel, leaveLimit);
      } else {
        void closeNote("lab-timer");
        if (at && Date.now() - at >= leaveLimit) cancel();
        else clear();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => { document.removeEventListener("visibilitychange", onVisible); clear(); };
  }, [!!session, timer.running, timer.phase, awayNote]);
  // Keep the running session in storage and pick it up again after a refresh; the study room can start one too.
  useEffect(() => {
    if (!session || timer.phase !== 0) localStorage.removeItem(labRunKey);
    else localStorage.setItem(labRunKey, JSON.stringify({ session, open: openRef.current, done: openBase.current + timer.total, ...(timer.running ? { end: Date.now() + timer.remaining } : { left: timer.remaining }) }));
    dispatchEvent(new Event(LAB_RUN)); // the device's notification moves with it (src/notify/push.ts)
  }, [session, timer.running, timer.phase]);
  // shortcut: a session paused before the refresh comes back running; keep the pause state if students complain.
  const savedRun = useRef(readLabRun(localStorage)); // read before the effects below clear the key
  function resume(s: StudySession, ms: number) {
    subjectSet(s.subject); topicSet(s.topic); duration(String(s.minutes)); setNote(s.note ?? "");
    setBookId(""); setTopicId(""); linked.current = null; sessionPages.current = new Set(); counting.current = true;
    setSession(s); completed(null); stageSet("running"); angle.current = 0;
    timer.start(ms, 0);
  }
  useEffect(() => {
    const saved = savedRun.current;
    if (saved && !sessionRef.current) {
      const left = saved.end !== undefined ? saved.end - Date.now() : saved.left!;
      if (left > 0) { // the minutes before the refresh still count, and a count-up session stays one
        openRef.current = !!saved.open; keepGoingSet(!!saved.open);
        openBase.current = Math.max(0, (saved.done ?? saved.session.minutes * 60000) - left);
        resume(saved.session, left);
      }
      else if (saved.end !== undefined) {
        // It finished while the page was closed: store the sample with its real finishing time.
        const sample: Sample = { ...saved.session, completedAt: saved.end };
        if (sample.friends) holdSample(localStorage, sample); else storeSample(localStorage, sample);
        localStorage.removeItem(labRunKey);
        window.dispatchEvent(new Event(SESSION_DONE));
      }
    } else if (savedBreak.current > Date.now()) timer.start(savedBreak.current - Date.now(), 1);
    const onRoom = (e: Event) => {
      const { ms, session: s } = (e as CustomEvent<LabStart>).detail, cur = sessionRef.current, t = timerRef.current;
      // A room round gets a new id after the host resumes it, so another room round here is the same one or an old one: follow the room.
      if (!cur || (cur.id !== s.id && cur.id.startsWith("room-"))) { if (ms > 0) resume(s, ms); }
      // Same room round already running here: only fix the clock when it drifted or was paused (never touch the student's own session).
      else if (cur.id === s.id && (!t.running || Math.abs(t.remaining - ms) > 2000)) t.start(ms, 0);
    };
    const onSync = (e: Event) => {
      const { action, ms } = (e as CustomEvent<LabSync>).detail, cur = sessionRef.current, t = timerRef.current, mine = !cur || cur.id.startsWith("room-");
      if (!mine) return;
      if (action === "pause") { if (t.running && (cur || t.phase === 1)) t.toggle(); }
      // The room can reach the break a moment before this clock hits zero: let the round finish and store its sample first.
      else if (action === "break" && cur && ms && t.running && t.remaining < 2000) setTimeout(() => dispatchEvent(new CustomEvent(labSync, { detail: { action, ms: ms - 2500 } })), 2500);
      else if (action === "break") { if (!cur && ms && (!t.running || t.phase !== 1 || Math.abs(t.remaining - ms) > 2000)) t.start(ms, 1); }
      else if (cur) { t.reset(0); counting.current = false; setSession(null); completed(null); stageSet("idle"); }
    };
    addEventListener(labStart, onRoom); addEventListener(labSync, onSync);
    return () => { removeEventListener(labStart, onRoom); removeEventListener(labSync, onSync); };
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  useEffect(() => {
    return () => {
      clearTimeout(transition.current);
      clearTimeout(pageTransition.current);
    };
  }, []);
  const book = books.find(b => b.fileId === bookId),
    chosenTopic = book?.topics.find(t => t.id === topicId);
  const active = !!session,
    progress = active
      ? Math.min(1, Math.max(0, 1 - timer.remaining / timer.total))
      : last
        ? 1
        : 0;
  const status = active
    ? timer.running
      ? "Separating"
      : tr("Paused")
    : last
      ? tr("Sample complete")
      : tr("Ready");
  const valid =
    subject.trim() &&
    topic.trim() &&
    Number.isInteger(+minutes) &&
    +minutes >= 1 &&
    +minutes <= 720;
  function start() {
    if (!valid || pending) return;
    const id =
      "FL-" +
      Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) =>
        n.toString(16).padStart(8, "0"),
      )
        .join("")
        .toUpperCase();
    // Count pages of the chosen topic, or of the whole chosen book when the topic is typed by hand.
    linked.current = chosenTopic ? { fileId: bookId, from: chosenTopic.from, to: chosenTopic.to } : book ? { fileId: bookId, from: 1, to: Infinity } : null;
    sessionPages.current = new Set();
    counting.current = true;
    openRef.current = keepGoing; openBase.current = 0;
    setSession({
      id,
      subject: subject.trim(),
      topic: topic.trim(),
      minutes: +minutes,
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    completed(null);
    notify("");
    stageSet("loading");
    angle.current = 180; // the sample goes in at the front
    transition.current = setTimeout(() => closeLid(() => {
      timer.start(+minutes * 60000, 0);
      if (openLesson && book) {
        // A task from the Study Plan has its own pages, as long as the student did not pick another topic since.
        const own = planned.current?.topic === topic ? planned.current.pages : [];
        const pages: [number, number][] = own.length ? own : chosenTopic?.from ? [[chosenTopic.from, chosenTopic.to]] : [];
        openBook(book.fileId, lessonPage(pages, readPageSeen(book.fileId)));
      }
    }), 1050);
  }
  // The student's own press on Start: a NOOR reminder may come first. Sessions that start by themselves never wait for one.
  const begin = useRef(start);
  begin.current = start;
  const askStart = () => { if (valid && !pending) beforeStudy(() => { if (!sessionRef.current) begin.current(); }); };
  function closeLid(begin: () => void) {
    stageSet("closing");
    transition.current = setTimeout(() => {
      stageSet("running");
      begin();
    }, 800);
  }
  function pauseOrResume() {
    if (stage === "paused") closeLid(timer.toggle);
    if (stage === "running") {
      timer.toggle();
      stageSet("pausing");
    }
  }
  function stop() {
    // Counting up, Stop is how the student finishes: the time is stored. Under 3 minutes it was a wrong start.
    if (openRef.current && timer.phase === 0 && studiedMs >= 180_000) { finishNow(); return; }
    clearTimeout(transition.current);
    stageSet("braking");

    timer.reset(0);
    openRef.current = false;
    counting.current = false;
    setSession(null);
    completed(null);
    notify("Session stopped.");
  }
  /** Ends a session now, early or late: it is stored with the minutes really studied. */
  function finishNow() {
    if (!session || timer.phase !== 0) return;
    const done = Math.max(1, Math.round((openBase.current + timer.total - timer.remaining) / 60000));
    openRef.current = false;
    stageSet("braking"); // Stop is off until the sample is stored, so a second press cannot throw it away
    setSession({ ...session, minutes: done });
    setTimeout(() => timer.start(1, 0), 150); // the timer ends and the normal finish stores the sample
  }
  // Finish opens after 3 real minutes for every page of the lecture (a typed topic: 3 minutes), so a quick "done" cannot be stored.
  const needMs = (chosenTopic?.from && chosenTopic.to ? (chosenTopic.to - chosenTopic.from + 1) * 3 : 3) * 60000;
  const studiedMs = openBase.current + timer.total - timer.remaining;
  const overPlan = !!session && openRef.current && timer.phase === 0 && studiedMs > session.minutes * 60000;
  const time =
    session && openRef.current && timer.phase === 0
      ? [Math.floor(studiedMs / 3600000), Math.floor(studiedMs / 60000) % 60, Math.floor(studiedMs / 1000) % 60].map((x) => String(x).padStart(2, "0")).join(":")
      : (!active || stage === "loading" || (stage === "closing" && !timer.running && timer.remaining === timer.total)) && timer.phase === 0 && valid
      ? String(+minutes).padStart(2, "0") + ":00"
      : timer.phase === 1 && !timer.running && timer.remaining === timer.total && breakValid
        ? String(+breakMinutes).padStart(2, "0") + ":00"
        : timer.time;
  useEffect(() => {

    let id = 0,
      settling = false,
      prev = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function frame(now: number) {
      const dt = Math.min(.05, (now - prev) / 1000);
      prev = now;
      const goal = stage === "running" && active && timer.running ? TOP_SPEED : 0;
      const left = (540 - angle.current) % 360; // degrees until the sample is at the front
      if (goal) speed.current += (goal - speed.current) * (1 - Math.exp(-1.5 * dt)); // a heavy rotor: quick at first, then easing in
      else if (speed.current > CREEP) speed.current = Math.max(CREEP, speed.current * Math.exp(-2.2 * dt));
      else if (speed.current && left * 1.8 >= speed.current) settling = true;
      if (settling) speed.current = Math.min(speed.current, 16.4 * Math.sqrt(left)); // steady braking, stops in about a second
      angle.current = (angle.current + dt * speed.current) % 360;
      if (settling && (left < 1 || reduced)) { angle.current = 180; speed.current = 0; settling = false; }
      if (rpm.current) rpm.current.textContent = Math.round(speed.current / TOP_SPEED * 5200).toLocaleString("en-US");
      if (rotor.current)
        rotor.current.style.transform =
          "rotate(" + (reduced ? 0 : angle.current) + "deg)";
      const radians = (reduced ? 0 : angle.current) * Math.PI / 180;
      const spin = speed.current / TOP_SPEED;
      chamber.current?.style.setProperty("--spin", spin.toFixed(3));
      chamber.current?.style.setProperty("--blur", String(reduced ? 0 : Math.min(1, Math.max(0, (spin - .3) / .35))));
      chamber.current?.style.setProperty("--slot-x", String(Math.sin(radians)));
      chamber.current?.style.setProperty("--slot-y", String(Math.cos(radians)));
      if (!speed.current && (stage === "braking" || stage === "pausing")) {
        stageSet("opening");
        transition.current = setTimeout(() => {
          if (active) stageSet("paused");
          else if (last) {
            stageSet("reveal");
            const index = samples.findIndex(s => s.id === last.id);
            if (autoTransfer && index >= 0) {
              pageSet(samples[index].page);
              setActiveShelf(samples[index].shelf);
            }
            // The cabinet starts opening while the sample rises, so it is open when the sample gets there.
            if (!doorTouched.current && (!autoTransfer || index >= 0)) doorSet(true);
            transition.current = setTimeout(() => {
              if (!autoTransfer) {
                stageSet("waiting");
                notify("Tap the sample in the centrifuge, then an empty cabinet slot.");
                return;
              }
              stageSet(index < 0 ? "idle" : "transfer");
            }, 750);
          } else stageSet("idle");
        }, 1150);
        return;
      }
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [target, active, timer.running, stage, last, autoTransfer]);
  useEffect(() => {
    if (stage !== "transfer") return;
    const src = target?.querySelector<HTMLElement>(".specimen .rotor-vial");
    const dest = landing.current;
    const rack = dest?.parentElement;
    const finish = () => {
      stageSet("idle");
      notify("Sample stored.");
      if (!doorTouched.current) doorSet(false);
    };
    if (!src || !dest || !rack) { finish(); return; }
    const flight = document.createElement("img");
    flight.src = art(last && origin(last) ? "sample-" + origin(last) : "sample");
    flight.alt = "";
    flight.className = "sample-flight";
    rack.insertBefore(flight, dest);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const startTime = performance.now();
    let frameId = 0;
    const ease = (n: number) => n * n * (3 - 2 * n);
    function draw(now: number) {
      if (!src || !dest || !rack) return;
      const a = src.getBoundingClientRect(), b = dest.getBoundingClientRect();
      const origin = rack.getBoundingClientRect();
      if (reduced.matches || [a,b].some(r => r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth)) {
        finish(); return;
      }
      const t = Math.min(1, (now - startTime) / 1900);
      const travel = ease(Math.min(1, t / .73));
      const down = Math.max(0, (t - .73) / .27);
      // Slides into the hole, then gives a small bounce.
      const lower = down < .7 ? (down / .7) ** 2 : 1 - .09 * Math.sin((down - .7) / .3 * Math.PI);
      const mix = (from: number, to: number) => from + (to - from) * travel;
      const width = mix(a.width,b.width);
      Object.assign(flight.style, {
        left: (mix(a.left+a.width/2,b.left+b.width/2)-width/2-origin.left) + "px",
        top: (mix(a.top,b.top-b.height*.65)-Math.sin(travel*Math.PI)*a.height*.7+lower*b.height*.65-origin.top) + "px",
        rotate: Math.sin(travel * Math.PI * 2) * 11 + "deg",
        width: width + "px", height: mix(a.height,b.height) + "px"
      });
      if (t < 1) frameId = requestAnimationFrame(draw);
      else finish();
    }
    draw(startTime);
    return () => { cancelAnimationFrame(frameId); flight.remove(); };
  }, [stage, target]);
  // After a session the machine rests: the student takes the break or skips it before the next one. A study room runs its own breaks.
  const cooling = !active && timer.phase === 1 && stage !== "braking",
    resting = cooling && !localStorage.getItem(roomStatusKey);
  const locked = stage !== "idle",
    stages = ["whole", "quarter", "half", "threequarter", "full"],
    level = progress * 4;
  const tube = (
    <span className="tube-stack">
      {stages.map((n, i) => (
        <img decoding="async"
          key={n}
          src={art(n)}
          alt=""
          style={{
            opacity: i === 0 ? 1 : Math.max(0, Math.min(1, level - i + 1)),
          }}
        />
      ))}
    </span>
  );
  const arriving = last && ["braking", "opening", "reveal", "transfer"].includes(stage) ? last.id : null,
    // A finished sample waiting in the centrifuge for a manual move; its saved slot shows as empty meanwhile.
    held = last && stage === "waiting" ? last.id : null;
  const selected = samples.find(s => s.id === selectedId) ?? null;
  function saveLabel(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !draft) return;
    if (!draft.subject.trim() || !draft.topic.trim()) { notify("Subject and topic are required."); return; }
    try {
      if (!updateSample(localStorage, selected.id, draft)) { notify("Could not find this sample."); return; }
      refresh();
      setDraft(null);
      notify("Label updated.");
    } catch { notify("Could not save this label. Try again."); }
  }
  // Once the front rack fills, it returns to the rear row and the next rack with space comes forward.
  const seenWithSpace = useRef("");
  useEffect(() => {
    const key = page + ":" + activeShelf;
    if (shelfCount(page, activeShelf) < 6) { seenWithSpace.current = key; return; }
    if (seenWithSpace.current !== key || !door || arriving || held || moving || pageMotion) return;
    seenWithSpace.current = "";
    let to = { page, shelf: 0 };
    while (shelfCount(to.page, to.shelf) >= 6) to = to.shelf < 2 ? { ...to, shelf: to.shelf + 1 } : { page: to.page + 1, shelf: 0 };
    const from = { page, shelf: activeShelf };
    pageTransition.current = setTimeout(() => swapRack(from, to), 500);
  }, [samples, page, activeShelf, door, arriving, held, moving, pageMotion]);
  function swapRack(from: { page: number; shelf: number }, to: { page: number; shelf: number }) {
    setPageMotion({ from: from.page, to: to.page, fromShelf: from.shelf, toShelf: to.shelf, direction: "swap" });
    pageTransition.current = setTimeout(() => {
      pageSet(to.page);
      setActiveShelf(to.shelf);
      setPageMotion(null);
    }, 820);
  }
  const count = samples.filter(s => s.id !== arriving && s.id !== held).length;
  const rackFill: Record<string, number> = {};
  for (const s of samples) rackFill[s.page + ":" + s.shelf] = (rackFill[s.page + ":" + s.shelf] ?? 0) + 1;
  const fullRacks = Object.values(rackFill).filter(n => n >= 6).length;
  // Tubes given as a blood transfusion in My Hospital: out of the cabinet, still part of the study record.
  const transfused = useMemo(() => {
    const given = readUsed(localStorage);
    return readSamples(localStorage).filter(s => given[s.id]).map(s => ({ ...s, ...given[s.id] }));
  }, [samples]);
  const studyHours = [...samples, ...transfused].reduce((sum, s) => sum + s.minutes, 0) / 60;
  // Pages are open-ended: the bar shows five page numbers around the current one.
  // Each visible page is one rack; storage keeps (page, shelf), so rack n is shelf n % 3 of storage page n / 3.
  // The rear row previews the next three racks.
  const rack = page * 3 + activeShelf;
  const pageNumbers = Array.from({ length: 5 }, (_, i) => Math.max(0, rack - 2) + i);
  function goToPage(next: number) {
    if (next < 0 || next === rack || arriving || pageMotion) return;
    setPageDirection(next > rack ? "next" : "previous");
    swapRack({ page, shelf: activeShelf }, { page: Math.floor(next / 3), shelf: next % 3 });
  }
  async function chooseSlot(shelf: number, slot: number, pageNumber = page) {
    const destination = { page: pageNumber, shelf, slot };
    if (held) { placeHeld(destination); return; }
    if (!moving) { reserve(preferred && preferred.page === pageNumber && preferred.shelf === shelf && preferred.slot === slot ? null : destination); return; }
    const source = samples.find(s => s.id === moving);
    try {
      const place = () => moveCabinetSample(localStorage, moving, destination);
      const placed = navigator.locks ? await navigator.locks.request("medquest-cabinet-move", place) : place();
      refresh();
      if (!placed || !source) { notify("Slot unavailable. Choose another."); return; }
      move(null);
      if (preferred && destination.page === preferred.page && destination.shelf === preferred.shelf && destination.slot === preferred.slot) reserve(null);
      pageSet(pageNumber);
      setActiveShelf(shelf);
      notify("Sample moved.");
      requestAnimationFrame(() => {
        const tube = target?.querySelector<HTMLElement>(`[data-cabinet-page="${pageNumber}"][data-cabinet-shelf="${shelf}"] [data-cabinet-slot="${slot}"] img`);
        if (!tube || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const dx = (source.slot - slot) * 123;
        tube.animate([
          { transform: `translate(${dx}%, 0)` },
          { transform: `translate(${dx}%, -75%)`, offset: .25 },
          { transform: "translateY(-75%)", offset: .75 },
          { transform: "none" }
        ], { duration: 650, easing: "ease-in-out" });
      });
    } catch { notify("Could not save this move. Try again."); }
  }
  function placeHeld(destination: { page: number; shelf: number; slot: number }) {
    const current = samples.find(s => s.id === held);
    if (!held || !current) return;
    if (!picked) { notify("Tap the sample in the centrifuge first."); return; }
    const same = current.page === destination.page && current.shelf === destination.shelf && current.slot === destination.slot;
    try {
      if (!same && !moveCabinetSample(localStorage, held, destination)) { notify("Slot unavailable. Choose another."); return; }
    } catch { notify("Could not save this move. Try again."); return; }
    refresh();
    pick(false);
    pageSet(destination.page);
    setActiveShelf(destination.shelf);
    stageSet("transfer");
  }
  function addSample() {
    if (!valid) return;
    const firstFree = Array.from({ length: 6 }, (_, i) => i).find(slot => !samples.some(s => s.page === page && s.shelf === activeShelf && s.slot === slot));
    const location = preferred ?? (firstFree == null ? null : { page, shelf: activeShelf, slot: firstFree });
    if (!location) { notify("This shelf is full. Select an empty shelf slot."); return; }
    const id = "FL-" + crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
    const sample = { id, subject: subject.trim(), topic: topic.trim(), minutes: +minutes, completedAt: Date.now() };
    try {
      storeSample(localStorage, sample);
      list(cabinetSamples(localStorage, id, location));
      reserve(null);
      notify("Sample added to this shelf.");
    } catch { notify("Could not save this sample."); }
  }
  function toggle() {
    if (active) pauseOrResume();
    // A break may start while the centrifuge is still winding down after the session (the animation takes several seconds).
    else if (!active && timer.phase === 1)
      // A fresh break picks up the latest Break (minutes) value.
      !timer.running && timer.remaining === timer.total && breakValid ? timer.start(+breakMinutes * 60000, 1) : timer.toggle();
    else if (!locked && !active) askStart();
  }
  function renderStand(pageNumber: number, shelfNumber: number, className: string) {
    const stand = Array.from({ length: 6 }, (_, i) => samples.find(s => s.page === pageNumber && s.shelf === shelfNumber && s.slot === i && s.id !== held));
    return (
      <div data-cabinet-page={pageNumber} data-cabinet-shelf={shelfNumber} className={`rack stand ${className}`}>
        <img decoding="async" className="rack-frame" src={art("rack")} alt="" />
        {stand.map((s, i) => s ? (
          <button
            key={s.id}
            data-cabinet-slot={s.slot}
            ref={s.id === arriving && pageNumber === page ? landing : undefined}
            className={"stored" + (s.id === arriving ? " arriving" : "")}
            disabled={!door || !!moving || s.id === arriving || !!pageMotion}
            title={`${s.name?.trim() || "Unnamed Sample"} · ${s.subject} · ${s.topic}`}
            aria-label={labelText(sampleLabel(s, s.id === arriving))}
            style={{ "--slot": i } as React.CSSProperties}
            onClick={() => { select(s.id); setDraft(null); detailDialog.current?.showModal(); }}
          >
            <img decoding="async" src={art(origin(s) ? "sample-" + origin(s) : "sample")} alt="" />
            <PaperLabel sample={s} inTransfer={s.id === arriving} compact />
          </button>
        ) : (
          <button key={i} type="button" className="empty-slot" style={{ "--slot": i } as React.CSSProperties}
            aria-label={`Empty slot ${i + 1}, page ${pageNumber * 3 + shelfNumber + 1}`}
            aria-pressed={!!preferred && preferred.page === pageNumber && preferred.shelf === shelfNumber && preferred.slot === i}
            disabled={!door || !!arriving || !!pageMotion} onClick={() => chooseSlot(shelfNumber, i, pageNumber)} />
        ))}
      </div>
    );
  }
  return (
    <>
      <div className={"clock row" + (rang ? " rang" : "") + (timer.running ? " running" : "")}>
        <a href="#focus-lab" title={tr("Focus Lab")}>
          <FlaskConical />
        </a>
        <select
          aria-label={tr("Timer mode")}
          disabled={locked || active}
          value={timer.phase}
          onChange={(e) => timer.reset(+e.target.value)}
        >
          <option value={0}>{tr("Focus")}</option>
          <option value={1}>{tr("Break")}</option>
        </select>
        <b role="timer" className="timer-link" title={tr("Open the Focus Laboratory")} onClick={() => { location.hash = "#focus-lab"; }}>{time}</b>
        <button
          aria-label={timer.running ? tr("Pause timer") : "Start or resume timer"}
          onClick={toggle}
        >
          {timer.running ? <Pause /> : <Play />}
        </button>
        <button
          aria-label={tr("Reset timer")}
          disabled={stage === "transfer" || stage === "braking"}
          onClick={stop}
        >
          <Square />
        </button>
        <PetBuddy sleeping={timer.phase === 1} happyAt={petHappy} />
      </div>
      {target &&
        createPortal(
          <section className="benchlab">
            <div className="bl-title">
              <FlaskConical />
              <h2>{tr("Focus Laboratory")}</h2>
              <small>{tr("Study simulation")}</small>
            </div>
            <div className="bl-grid">
              <div className="bl-desk" aria-hidden="true" />
              <section className="fl-panel">
                <h3>{tr("Study session")}</h3>
                <label>
                  {tr("Book")}
                  <select disabled={active} value={bookId} onChange={(e) => {
                    const b = books.find(x => x.fileId === e.target.value);
                    setBookId(e.target.value);
                    setTopicId("");
                    if (b) { subjectSet(bookName(b)); topicSet(""); }
                  }}>
                    <option value="">{tr("Other (type a subject)")}</option>
                    {books.map(b => <option key={b.fileId} value={b.fileId}>{bookName(b)}</option>)}
                  </select>
                </label>
                {!book && <>
                  <label>
                    {tr("Subject")}
                    <input list="focus-subjects" maxLength={80} disabled={active} value={subject} onChange={(e) => subjectSet(e.target.value)} />
                  </label>
                  <datalist id="focus-subjects">
                    {["Cardiology", "Anatomy", "Pharmacology", "Pathology"].map((x) => <option key={x}>{x}</option>)}
                  </datalist>
                </>}
                <label>
                  Topic
                  {book && (
                    <select disabled={active} value={topicId} onChange={(e) => {
                      setTopicId(e.target.value);
                      const t = book.topics.find(x => x.id === e.target.value);
                      topicSet(t ? t.title.slice(0, 120) : "");
                    }}>
                      <option value="">{book.topics.length ? "Other (type a topic)" : "Type a topic · add topics in Professor AI"}</option>
                      {[
                        // One group per index of the book (e.g. Obstetrics, Gynecology), then topics added by hand.
                        ...(book.indexes ?? []).map(i => ({ key: i.page, label: i.name, topics: book.topics.filter(t => t.index === i.page) })),
                        { key: 0, label: "Other topics", topics: book.topics.filter(t => !book.indexes?.some(i => i.page === t.index)) },
                      ].filter(g => g.topics.length).map(g => (
                        <optgroup key={g.key} label={g.label}>
                          {g.topics.map(t => <option key={t.id} value={t.id}>{t.title} · p. {t.from}–{t.to}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  )}
                  {!chosenTopic && <input maxLength={120} disabled={active} value={topic} placeholder={book ? tr("Topic name") : undefined}
                    aria-label={book ? tr("Topic name") : undefined} onChange={(e) => topicSet(e.target.value)} />}
                </label>
                <details className="fl-note">
                  <summary>Note{note.trim() ? " ✓" : ""}</summary>
                  <textarea aria-label={tr("Session note")} maxLength={500} rows={3} disabled={active} value={note}
                    placeholder="e.g. First time studying this topic, or a quick review" onChange={(e) => setNote(e.target.value)} />
                </details>
                <label>
                  {tr("Duration (minutes)")}
                  <input
                    type="number"
                    min="1"
                    max="720"
                    step="1"
                    disabled={active}
                    value={minutes}
                    onChange={(e) => duration(e.target.value)}
                  />
                </label>
                <label className="fl-keep">
                  <input type="checkbox" disabled={active} checked={keepGoing} onChange={(e) => keepGoingSet(e.target.checked)} />
                  {tr("Keep going past this time until I press Finish")}
                </label>
                {session && timer.phase === 0 && stage !== "loading" && (
                  <button type="button" className="fl-finish" disabled={studiedMs < needMs} title={studiedMs < needMs ? tr("Available after {n} minutes of study").replace("{n}", String(Math.ceil(needMs / 60000))) : undefined} onClick={finishNow}>
                    {tr("Finish now")} ({Math.max(1, Math.round(studiedMs / 60000))} min{overPlan ? ", " + tr("over the plan") : ""})
                  </button>
                )}
                <label>
                  {tr("Break (minutes)")}
                  <input
                    type="number"
                    min="1"
                    max="120"
                    step="1"
                    disabled={timer.phase === 1 && timer.running}
                    value={breakMinutes}
                    onChange={(e) => breakSet(e.target.value)}
                  />
                </label>
                {last && last.pages !== undefined && !active && (
                  <form className="fl-pages" onSubmit={(e) => {
                    e.preventDefault();
                    const n = +pagesDraft;
                    if (!Number.isSafeInteger(n) || n < 0) return;
                    try {
                      if (updateSample(localStorage, last.id, { name: last.name ?? "", subject: last.subject, topic: last.topic, pages: n })) {
                        completed({ ...last, pages: n });
                        refresh();
                        notify("Pages saved.");
                      }
                    } catch { notify("Could not save pages. Try again."); }
                  }}>
                    <label>
                      {tr("Pages studied this session")}
                      <input type="number" min="0" max="2000" step="1" value={pagesDraft} onChange={(e) => setPagesDraft(e.target.value)} />
                    </label>
                    <button type="submit" disabled={pagesDraft === String(last.pages)}>{tr("Save")}</button>
                  </form>
                )}
                <label className="fl-check">
                  <input type="checkbox" checked={autoBreak} onChange={(e) => { autoBreakSet(e.target.checked); localStorage.setItem("medquest.lab.autobreak", e.target.checked ? "1" : "0"); }} />
                  {tr("Start break automatically")}
                </label>
                <label className="fl-check">
                  <input type="checkbox" checked={autoNext} onChange={(e) => { autoNextSet(e.target.checked); localStorage.setItem("medquest.lab.autonext", e.target.checked ? "1" : "0"); }} />
                  {tr("Start the next session after the break")}
                </label>
                <label className="fl-check">
                  <input type="checkbox" checked={openLesson} onChange={(e) => { openLessonSet(e.target.checked); localStorage.setItem("medquest.lab.openlesson", e.target.checked ? "1" : "0"); }} />
                  {tr("Open the book at the lesson when the timer starts")}
                </label>
                <label className="fl-check">
                  <input type="checkbox" checked={awayNote} onChange={(e) => void switchAwayNote(e.target.checked)} />
                  {tr("Show when the session ends in notifications while I am in another app")}
                </label>
                <label className="fl-check">
                  <input type="checkbox" checked={leaveAlarm} onChange={(e) => writeSound({ ...readSound(), leaveAlarm: e.target.checked })} />
                  <span>{tr("Leave-page alarm")}<small>{tr("For studying inside MEDQUEST: rings when you leave the app, and cancels the session after 2 minutes. Leave it off to watch a lecture elsewhere")}</small></span>
                </label>
                {noteHelp && <p className="fl-help" role="status">{tr(noteHelp)}</p>}
              </section>
              <div
                className={"bl-machine " + stage + (active ? " occupied" : "") + (cooling ? " cooling" : "")}
              >
                <div ref={chamber} className="bl-body" data-spinning={active && timer.running}>
                  <i className="bl-shadow" />
                  <img decoding="async" className="base" src={art("body")} alt={tr("Centrifuge")} />
                  <div className="bl-ellipse" style={machineLayers.rotor}>
                    <div ref={rotor} className="bl-wheel">
                      <img decoding="async" src={art("rotor")} alt="" />
                    </div>
                    <img decoding="async" className="bl-blur" src={art("rotor-blur")} alt="" />
                  </div>
                  {(active || last || ["braking", "opening", "reveal", "transfer", "waiting"].includes(stage)) &&
                    (last && stage === "idle" ? [-1] : [1, -1]).map(side => <div key={side} className={"slot-tube " + (side === 1 ? "specimen" : "balance") + (side === 1 && picked ? " picked" : "")} style={{ "--side": side } as React.CSSProperties}
                      {...(side === 1 && held ? { role: "button", tabIndex: 0, "aria-pressed": picked, "aria-label": "Pick up the finished sample",
                        onClick: () => pick(p => !p), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(p => !p); } } } : {})}>
                      <span className="rotor-vial">
                        {side === 1 && !last ? tube : <img decoding="async" src={art(side === -1 ? "tube" : origin(last!) ? "sample-" + origin(last!) : "sample")} alt={side === -1 ? "Balancing tube" : "Study sample"} />}
                      </span>
                    </div>)}
                  <span className="bl-mist" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <i key={i} style={{ "--i": i, "--order": i * 3 % 8 } as React.CSSProperties} />)}</span>
                  <img decoding="async" className="lid" style={machineLayers.lid} src={art("lid")} alt="" />
                  <i className="lcd-ring" />
                  <div className="screen" style={machineLayers.clock} title={status}><b>{time}</b></div>
                  <span className="lcd-mode" style={machineLayers.mode}>{timer.phase ? "BREAK TIME" : "FOCUS TIME"}</span>
                  <output ref={rpm} aria-label={tr("Simulated RPM")} aria-live="off" className="machine-rpm" style={machineLayers.rpm}>0</output>
                  <div className="keys" style={machineLayers.controls}>
                    {["Start", "Pause / Resume", "Stop"].map((n, i) => (
                      <button
                        key={n}
                        title={n}
                        aria-label={n}
                        disabled={
                          i === 0
                            ? locked || resting || !!pending || !valid
                            : i === 1
                              ? stage !== "running" && stage !== "paused"
                              : !active || stage === "braking"
                        }
                        onClick={[askStart, pauseOrResume, stop][i]}
                      ><img decoding="async" src={art(["key-start", "key-pause", "key-stop"][i])} alt="" /></button>
                    ))}
                  </div>
                </div>
              </div>
              {resting && (
                <section className="bl-rest" aria-live="polite">
                  <h3>{tr("The machine needs a rest, and so does your mind.")}</h3>
                  {timer.running || timer.remaining < timer.total ? (
                    <>
                      <p>{tr("The machine is cooling down. The next session opens when the break ends.")}</p>
                      <button type="button" onClick={() => timer.reset(0)}>{tr("End the break now")}</button>
                    </>
                  ) : (
                    <>
                      <p>{tr("Take a break before the next session?")}</p>
                      <button type="button" className="take" onClick={toggle}>{tr("Take a break")} · {breakValid ? +breakMinutes : 20} {tr("min")}</button>
                      <button type="button" onClick={() => timer.reset(0)}>{tr("Skip the break")}</button>
                    </>
                  )}
                </section>
              )}
              <section ref={progressPanel} className={"bl-progress" + (progressOpen ? "" : " collapsed")}>
                <h3>
                  <button type="button" className="panel-toggle" aria-expanded={progressOpen} onClick={() => {
                    if (progressOpen) progressOpenHeight.current = progressPanel.current?.offsetHeight ?? 0;
                    progressOpenSet(o => !o);
                  }}>
                    Separation progress
                    {!progressOpen && <small>{Math.floor(progress * 100)}%</small>}
                    <ChevronDown />
                  </button>
                </h3>
                <div className="bl-tube">
                  {active || last ? (
                    tube
                  ) : (
                    <img decoding="async" src={art("tube")} alt={tr("Empty sample tube")} />
                  )}
                  <div>
                    <b>{tr("Plasma")}</b>
                    <p>≈ 55%</p>
                    <b>{tr("Buffy coat")}</b>
                    <p>&lt; 1%</p>
                    <b>{tr("Red blood cells")}</b>
                    <p>≈ 45%</p>
                  </div>
                </div>
                <progress value={progress} max={1} />
                <strong>{Math.floor(progress * 100)}%</strong>
              </section>
              <div className="bl-cab">
                <div className={`cab ${door ? "opened" : ""} shelf-${activeShelf}`}>
                  <div className="background-shelves" aria-label={tr("Storage shelves")}>
                    {[1, 2, 3].map(ahead => rack + ahead).map(next => (
                      <button key={next} type="button" aria-label={`Page ${next + 1}`}
                        disabled={!door || !!arriving || !!pageMotion} onClick={() => goToPage(next)}>
                        <b className="rear-number">{next + 1}</b>
                        <span className="rear-rack">
                          <img decoding="async" src={art("rack")} alt="" />
                          {samples.filter(s => s.page * 3 + s.shelf === next && s.id !== held).map(s => (
                            <img decoding="async" key={s.id} className="rear-tube" src={art(origin(s) ? "sample-" + origin(s) : "sample")} alt="" style={{ "--slot": s.slot } as React.CSSProperties} />
                          ))}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="rack-stage">
                    {pageMotion ? <>
                      {renderStand(pageMotion.from, pageMotion.fromShelf, `outgoing ${pageMotion.direction}`)}
                      {renderStand(pageMotion.to, pageMotion.toShelf, `incoming ${pageMotion.direction}`)}
                    </> : renderStand(page, activeShelf, `active ${pageDirection}`)}
                  </div>
                  <div className="cab-door">
                    {["left", "right"].map(side => (
                      <div key={side} className={"cab-leaf " + side}>
                        <img decoding="async" src={art("door")} alt="" />
                        <button type="button" className={"cab-handle " + side}
                          aria-label={`${door ? tr("Close") : tr("Open")} cabinet (${side} handle)`}
                          aria-expanded={door} onClick={event => { event.stopPropagation(); toggleDoor(); }} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <section className="bl-store">
                <div className="cab-head">
                  <h3>Sample cabinet · {count}</h3>
                  <details className="cab-stats">
                    <summary aria-label={tr("Cabinet stats")}><CircleHelp /></summary>
                    <dl>
                      <dt>{tr("Samples stored")}</dt><dd>{count}</dd>
                      <dt>{tr("Full racks")}</dt><dd>{fullRacks}</dd>
                      <dt>{tr("Used for transfusion")}</dt><dd>{transfused.length}</dd>
                      <dt>{tr("Total study time")}</dt><dd>{studyHours.toFixed(1)} h</dd>
                    </dl>
                  </details>
                </div>
                <button type="button" className="cab-door-toggle" onClick={toggleDoor} aria-expanded={door}>
                  {door ? <DoorClosed /> : <DoorOpen />} {door ? tr("Close cabinet") : tr("Open cabinet")}
                </button>
                <nav className="cab-pagination" aria-label={tr("Cabinet pages")}>
                  <button type="button" className="cab-arrow" aria-label={tr("Previous page")}
                    disabled={!!arriving || !!pageMotion || !rack} onClick={() => goToPage(rack - 1)}><ChevronLeft /></button>
                  {pageNumbers.map(number => (
                    <button key={number} type="button" className={rack === number ? "active" : ""}
                      aria-current={rack === number ? "page" : undefined}
                      aria-label={`Page ${number + 1}`} disabled={!!arriving || !!pageMotion}
                      onClick={() => goToPage(number)}>
                      {number + 1}
                      <i style={{ "--fill": samples.filter(s => s.page * 3 + s.shelf === number).length / 6 } as React.CSSProperties} />
                    </button>
                  ))}
                  <button type="button" className="cab-arrow" aria-label={tr("Next page")}
                    disabled={!!arriving || !!pageMotion} onClick={() => goToPage(rack + 1)}><ChevronRight /></button>
                </nav>
                <small className="cab-page-caption">Page {rack + 1}</small>
                <button type="button" onClick={addSample} disabled={!door || !!arriving || !!held || !!moving || !!pageMotion || !valid}>{tr("Add Sample")}</button>
                <details className="cab-options">
                  <summary>{tr("Options")} <ChevronDown /></summary>
                  <label className="fl-check">
                    <input type="checkbox" checked={autoTransfer} onChange={(e) => autoTransferSet(e.target.checked)} />
                    {tr("Move finished samples automatically")}
                  </label>
                </details>
                {transfused.length > 0 && (
                  <details className="cab-used">
                    <summary>Used for transfusion · {transfused.length} <ChevronDown /></summary>
                    <ul>
                      {transfused.map(s => (
                        <li key={s.id}>
                          <b>{s.name?.trim() || s.topic}</b>
                          <span>{s.subject} · {s.topic}</span>
                          <small>{s.minutes} min · {formatLabelDate(s.completedAt)} · given to {s.patient}</small>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {moving && <div>{tr("Choose an empty slot.")} <button onClick={() => move(null)}>{tr("Cancel move")}</button></div>}
                <dialog ref={detailDialog} className="sample-details" aria-labelledby="sample-detail-title" onClose={() => setDraft(null)}>
                  <h2 id="sample-detail-title">{tr("Sample details")}</h2>
                  {selected && <PaperLabel sample={selected} inTransfer={selected.id === arriving} />}
                  {selected && draft && <form className="label-editor" onSubmit={saveLabel}>
                    <label>{tr("Sample name / type")}<input value={draft.name} maxLength={60} placeholder={tr("Unnamed Sample")} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
                    <label>{tr("Subject")}<input value={draft.subject} maxLength={60} required onChange={e => setDraft({ ...draft, subject: e.target.value })} /></label>
                    <label>{tr("Topic")}<input value={draft.topic} maxLength={80} required onChange={e => setDraft({ ...draft, topic: e.target.value })} /></label>
                    <div><button type="submit" disabled={!draft.subject.trim() || !draft.topic.trim()}>{tr("Save label")}</button>
                      <button type="button" onClick={() => setDraft(null)}>{tr("Cancel")}</button></div>
                  </form>}
                  {selected && <div className="sample-record">
                    <img decoding="async" src={art(origin(selected) ? "tube-" + origin(selected) : "whole")} alt={tr("Blood sample tube")} />
                    <div>
                    <p className="sample-origin">{{ "": "Studied in the Focus Lab", room: "Studied in a study room", friends: `Studied with ${selected.friends} friend${selected.friends! > 1 ? "s" : ""} in a study room` }[origin(selected)]} · {selected.minutes} min</p>
                    <details className="sample-more"><summary>{tr("More details")} <ChevronDown /></summary>
                    <dl>
                      <dt>{tr("Sample ID")}</dt><dd>{selected.id}</dd>
                      <dt>{tr("Sample name / type")}</dt><dd>{selected.name?.trim() || "Unnamed Sample"}</dd>
                      <dt>{tr("Subject")}</dt><dd>{selected.subject}</dd>
                      <dt>{tr("Topic")}</dt><dd>{selected.topic}</dd>
                      <dt>{tr("Completed focus duration")}</dt><dd>{selected.minutes} min</dd>
                      {selected.pages !== undefined && <><dt>{tr("Pages studied")}</dt><dd>{selected.pages}</dd></>}
                      {selected.note && <><dt>{tr("Note")}</dt><dd>{selected.note}</dd></>}
                      <dt>{tr("Completed on")}</dt><dd>{selected.completedAt != null && Number.isFinite(new Date(selected.completedAt).getTime())
                        ? new Date(selected.completedAt).toLocaleString() : tr("Not recorded")}</dd>
                      <dt>{tr("Status")}</dt><dd>Completed · {sampleLabel(selected, selected.id === arriving).status}</dd>
                      <dt>{tr("Storage location")}</dt><dd>{sampleLabel(selected).location}</dd>
                      <dt>{tr("Separation progress")}</dt><dd>100%</dd>
                    </dl>
                    </details>
                    </div>
                  </div>}
                  <button type="button" disabled={!selected || !!arriving} onClick={() => {
                    if (selected) move(selected.id);
                    detailDialog.current?.close();
                  }}>{tr("Move Sample")}</button>
                  <button type="button" disabled={!selected || !!draft || selected.id === arriving} onClick={() => {
                    if (selected) setDraft({ name: selected.name ?? "", subject: selected.subject, topic: selected.topic });
                  }}>{tr("Edit label")}</button>
                  <button type="button" onClick={() => detailDialog.current?.close()}>{tr("Close details")}</button>
                </dialog>
              </section>
            </div>
            <div className="bl-foot">
              <p role="status">{notice}</p>
              {pending && (
                <button onClick={() => save(pending)}>{tr("Retry save")}</button>
              )}
            </div>
          </section>,
          target,
        )}
    </>
  );
}


function labelText(label: ReturnType<typeof sampleLabel>) {
  return `Inspect sample ${label.id}: ${label.name}, ${label.subject}, ${label.topic}, ${label.minutes}, ${label.dateTime}, ${label.status}, ${label.location}`;
}
/** Scannable Code 39 barcode of the sample ID, with 10-module quiet zones. */
function Barcode({ id }: { id: string }) {
  const code = code39(id);
  if (!code) return null;
  const quiet = 10;
  return (
    <svg className="label-barcode" viewBox={`0 0 ${code.width + quiet * 2} 10`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={`Code 39 barcode ${id.toUpperCase()}`}>
      {code.bars.map(([x, w]) => <rect key={x} x={x + quiet} width={w} height="10" />)}
    </svg>
  );
}
function PaperLabel({ sample, inTransfer = false, compact = false }: { sample: StoredSample; inTransfer?: boolean; compact?: boolean }) {
  const label = sampleLabel(sample, inTransfer);
  if (compact)
    return (
      <span className="sample-label" aria-hidden="true">
        <b>{label.shortId}</b>
        <span className="label-name">{label.name}</span>
        <span>{label.subject}</span>
        <span>{label.topic}</span>
        <small>{label.dateTime}</small>
        <small>{label.status} · {label.location}</small>
        <Barcode id={label.id} />
      </span>
    );
  return (
    <figure className="paper-label" aria-label={tr("Sample label")}>
      <div className="label-head"><b>MEDQUEST FOCUS LAB</b><span>{label.status}</span></div>
      <strong className="label-name">{label.name}</strong>
      <dl>
        <dt>{tr("ID")}</dt><dd>{label.id}</dd>
        <dt>{tr("Subject")}</dt><dd>{label.subject}</dd>
        <dt>{tr("Topic")}</dt><dd>{label.topic} · {label.minutes}</dd>
        <dt>{tr("Created")}</dt><dd>{label.dateTime}</dd>
        <dt>{tr("Location")}</dt><dd>{label.location}</dd>
      </dl>
      <Barcode id={label.id} />
    </figure>
  );
}
