import { useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Armchair, Check, Globe, ChevronDown, ChevronRight, Clock, Dices, Flame, Info, Copy, Crown, DoorOpen, Lock, LockOpen, LogOut, Pause, Play, Plus, Square, Store, UserPlus, Users } from "lucide-react";
import { Empty, Modal, Skeleton } from "../ui";
import { supabase } from "./client";
import { CardContext } from "./card";
import { RequestsContext, roomStatusKey } from "./requests";
import { showNote } from "../notify/system";
import { poke, ROOM_EVENT, SOCIAL_EVENT } from "./poke";
import { playEnd, readSound } from "./roomSound";
import { playNotice } from "../notify/sounds";
import { roomBeat } from "./roomBeat";
import { ROOM } from "./pace";
import { openSoundEvent } from "./FocusSound";
import { useBust } from "../avatar/StudentCard";
import { studentLook } from "../avatar/colors";
import { clock, phaseAt, type RoomClock } from "./roomTimer";
import { holdSample, readHeld as readHeldIn, readSamples, storeSample, writeHeld, type Sample } from "../focus/samples.ts";
import { listBooks } from "../bookTopics";
import { labStart, labSync } from "../focus/labRun";
import { fraction, roomPrizeEvent, stageOf, timerKinds, timers, type TimerKind } from "./roomTimers";
import { PetBuddy } from "../shop/Pet";
import type { Pet } from "../shop/cosmetics";
import { chairArt, chairs, isChair, isLamp, items, loadDesk, roomItems, themes, toggle, wearChair, type Item, type Theme } from "./roomArt";
import "./studyroom.css";
import { tr } from "../i18n";
import { beforeStudy } from "../noor/Noor";

// Study rooms (migration 0016): up to 4 students at one desk, each as their own doctor, with a shared Pomodoro.
// A change by someone in the room shows at once (cloud/poke.ts); the page also asks on a timer (pace.ts), every minute in the background.
type OpenRoom = { code: number; name: string; host_name: string; theme: Theme; players: number; focusing: boolean };
type Room = RoomClock & { code: number; name: string; friends_only: boolean; is_public: boolean; theme: Theme; i_am_host: boolean; server_now: string; timer_kind: TimerKind | null; timer_done: number; timer_expires: string | null };
// Special timers I own and today's room minutes (the server counts them; at 60 minutes it rolls one daily drop).
type Owned = Partial<Record<TimerKind, { qty: number; saved: number; expires: string | null }>>; // saved = minutes kept from an unfinished tree or fireplace
type Today = { minutes: number; rolled: boolean; drop: TimerKind | null; streak: number; week: number; chance: number };
const noToday: Today = { minutes: 0, rolled: false, drop: null, streak: 0, week: 0, chance: 0 };
type Person = { id: string; student_no: number; full_name: string; avatar: Record<string, unknown>; host: boolean; me: boolean;
  status: "focus" | "break"; items: Item[]; online: boolean; level: number | null; today_minutes: number | null; activity?: string | null };
// Rounds studied with friends wait here (outside the Focus Lab cabinet) until the student puts them in storage by hand.
const readHeld = () => readHeldIn(localStorage);
type Invite = { code: number; room_name: string; invited_by: string; players: number };
type Friend = { id: string; full_name: string; state: string };
const seats = 4;
// Seat centers along the desk, in % of the scene width (layers: room, chairs, students, desk, desk items).
// Pants and shoes from the same 1024px front art, shown under the desk.
const seatX = [19, 39.7, 60.3, 81];
// Each pet stands on the floor in front of the desk, right under its student, below the feet (never over the desk wood or the legs).
// A student's worn chair (chair-<id> in their items) wins over the room's own chair.
const seatChair = (p: Person | undefined, theme: Theme) => {
  const c = ((p?.items ?? []) as string[]).find((it) => it.startsWith("chair-"))?.slice(6);
  return chairArt(isChair(c) ? c : theme);
};
const art = (name: string) => `./study-room/${name}.webp`;
// The study item (laptop, iPad or books) stands in front of the student, the lamp beside them.
function deskSpots(placed: Item[]): [Item, number][] {
  const study = placed.find((it) => it in items && !isLamp(it)), lamp = placed.find((it) => it in items && isLamp(it));
  return [...(study ? [[study, 0]] : []), ...(lamp ? [[lamp, 6.5]] : [])] as [Item, number][];
}
const joinText: Record<string, string> = {
  not_found: tr("No open room has that code."), full: "That room is full (4 / 4 players).",
  friends_only: "That room is for the host's friends. Ask for an invitation.", already: tr("You are already in that room."),
};
// Polling returns a new avatar object each time; key the look by its text so the doctor is drawn once.
const useLook = (avatar: Record<string, unknown>) => {
  const text = JSON.stringify(avatar ?? {});
  return useMemo(() => studentLook(JSON.parse(text)), [text]);
};
const hm = (m: number | null) => (m == null ? "—" : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`);

export function StudyRoom() {
  const account = useContext(CardContext), badges = useContext(RequestsContext),
    [room, setRoom] = useState<Room | null | undefined>(undefined),
    [people, setPeople] = useState<Person[]>([]),
    [owned, setOwned] = useState<Owned>({}), [today, setToday] = useState<Today>(noToday),
    [skew, setSkew] = useState(0), // server clock minus this device's clock
    [, setTick] = useState(0),
    [error, setError] = useState(""), asked = useRef(0), had = useRef(false), [closed, setClosed] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const sent = Date.now();
    asked.current = sent;
    const { data, error } = await supabase.rpc("room_state");
    if (error || !data) { setError("Could not reach the study rooms. Check your connection."); return; }
    const { room: r, people, timers: rows } = data as { room: Room | null; people: Person[]; timers: { kind: string; qty: number; saved: number; expires: string | null; minutes: number; rolled: boolean; drop_kind: TimerKind | null; streak: number; week_minutes: number; chance: number }[] };
    setRoom(r);
    setPeople(people);
    setOwned(Object.fromEntries(rows.filter((x) => x.qty > 0 || x.saved > 0).map((x) => [x.kind, { qty: x.qty, saved: x.saved, expires: x.expires }])));
    if (rows[0]) setToday({ minutes: Number(rows[0].minutes), rolled: rows[0].rolled, drop: rows[0].drop_kind, streak: rows[0].streak, week: rows[0].week_minutes, chance: Number(rows[0].chance) });
    // My seat status is still set when the room vanished without me leaving: the host closed it or went quiet.
    if (!r && had.current && localStorage.getItem(roomStatusKey)) setClosed(true);
    had.current = !!r;
    if (!r) localStorage.removeItem(roomStatusKey);
    else if (!localStorage.getItem(roomStatusKey)) localStorage.setItem(roomStatusKey, "focus");
    if (r) setSkew(Date.parse(r.server_now) - (sent + Date.now()) / 2);
    return people;
  }, []);
  /** After I changed something: read the room again and tell the others in it. */
  const changed = useCallback(async () => { (await load())?.forEach((p) => { if (!p.me) poke(p.id, "room"); }); }, [load]);
  useEffect(() => {
    load();
    const poll = setInterval(() => { if (!document.hidden || Date.now() - asked.current >= 55_000) load(); }, ROOM), second = setInterval(() => setTick((t) => t + 1), 1000);
    const shown = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", shown);
    addEventListener(ROOM_EVENT, load);
    return () => { clearInterval(poll); clearInterval(second); document.removeEventListener("visibilitychange", shown); removeEventListener(ROOM_EVENT, load); };
  }, [load]);

  if (!supabase || !account) return <Empty>{tr("Study rooms need a student account. Sign in to study with friends.")}</Empty>;
  if (room === undefined) return error ? <Empty>{error}</Empty> : <Skeleton label={"Loading study rooms…"} />;
  if (!room) return <Lobby closed={closed} onEnter={() => { setClosed(false); changed(); badges.refresh(); }} />;
  return <InRoom room={room} people={people} now={Date.now() + skew} reload={changed} owned={owned} today={today} />;
}

function Lobby({ onEnter, closed }: { onEnter: () => void; closed: boolean }) {
  const [invites, setInvites] = useState<Invite[]>([]), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false),
    [mode, setMode] = useState<"friends" | "code" | "global">("code"), [rooms, setRooms] = useState<OpenRoom[]>([]);
  const listRooms = () => { supabase?.rpc("open_rooms").then(({ data }) => setRooms((data ?? []) as OpenRoom[])); };
  useEffect(() => {
    listRooms();
    const get = () => { supabase?.rpc("my_room_invites").then(({ data }) => setInvites((data ?? []) as Invite[])); };
    get();
    addEventListener(SOCIAL_EVENT, get);
    return () => removeEventListener(SOCIAL_EVENT, get);
  }, []);

  async function join(code: number) {
    setBusy(true);
    const { data, error } = (await supabase?.rpc("room_join", { room_code: code })) ?? {};
    setBusy(false);
    if (error) return setNotice("Could not join. Try again.");
    if (data === "joined" || data === "already") return onEnter();
    setNotice(joinText[data as string] ?? tr("Could not join. Try again."));
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!name) return;
    setBusy(true);
    const { error } = (await supabase?.rpc("room_create", { room_name: name, friends_only: mode === "friends" })) ?? {};
    if (!error && mode === "global") await supabase?.rpc("room_public", { listed: true });
    setBusy(false);
    if (error) return setNotice("Could not open the room. Try again.");
    onEnter();
  }
  function byCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = /^\s*(?:room\s*)?(\d{4})\s*$/i.exec(String(new FormData(e.currentTarget).get("code") ?? ""));
    if (!code) return setNotice("Enter the 4-digit room code, like 4821.");
    join(Number(code[1]));
  }
  async function decline(code: number) {
    await supabase?.rpc("room_decline", { room_code: code });
    setInvites(invites.filter((i) => i.code !== code));
  }

  return (
    <div className="room-lobby">
      <section className="room-lobby-hero">
        <div>
          <small>{tr("Study Rooms")}</small>
          <h2>{tr("Study together, up to 4 players")}</h2>
          <p>{tr("Sit at one desk with your friends, each as your own doctor, and focus on one shared timer.")}</p>
        </div>
        <Users className="room-lobby-art" aria-hidden />
      </section>
      {closed && <p className="room-notice" role="status">{tr("The host closed the room.")}</p>}
      {invites.map((i) => (
        <div key={i.code} className="team-invite room-invite" role="status">
          <span className="team-invite-icon"><DoorOpen /></span>
          <span className="team-invite-text"><small>Study room invitation · {i.players} / {seats} players</small>
            <span><b>{i.invited_by}</b> {tr("invited you to")} <b>{i.room_name}</b></span></span>
          <button className="friends-primary" disabled={busy || i.players >= seats} onClick={() => join(i.code)}>{tr("Join")}</button>
          <button className="account-secondary" onClick={() => decline(i.code)}>{tr("Decline")}</button>
        </div>
      ))}
      <div className="room-lobby-cards">
        <form className="room-card" onSubmit={create}>
          <h3><Plus /> {tr("Open a room")}</h3>
          <input name="name" maxLength={40} placeholder={tr("Room name, e.g. Night owls")} aria-label={tr("Room name")} required />
          <div className="room-switch" role="radiogroup" aria-label={tr("Who can join")}>
            <button type="button" role="radio" aria-checked={mode === "friends"} onClick={() => setMode("friends")}><Lock /> {tr("Friends only")}</button>
            <button type="button" role="radio" aria-checked={mode === "code"} onClick={() => setMode("code")}><LockOpen /> {tr("Anyone with the code")}</button>
            <button type="button" role="radio" aria-checked={mode === "global"} onClick={() => setMode("global")}><Globe /> {tr("Global room")}</button>
          </div>
          <button className="friends-primary" disabled={busy}>{tr("Open room")}</button>
        </form>
        <form className="room-card" onSubmit={byCode}>
          <h3><DoorOpen /> {tr("Join with a code")}</h3>
          <input name="code" inputMode="numeric" maxLength={9} placeholder="ROOM 4821" aria-label={tr("Room code")} required />
          <p>{tr("Ask the host for the room code on the top of their room.")}</p>
          <button className="friends-primary" disabled={busy}>{tr("Join room")}</button>
        </form>
      </div>
      <section className="room-card room-global">
        <h3><Globe /> {tr("Global rooms")} <button type="button" className="account-secondary" onClick={listRooms}>{tr("Refresh")}</button></h3>
        {rooms.length === 0 ? <p>{tr("No global rooms right now. Open one and others can join you.")}</p> : rooms.map((r) => (
          <div key={r.code} className="room-open">
            <span><b>{r.name}</b><small>{r.host_name} · {r.players} / {seats} {tr("players")}{r.focusing ? ` · ${tr("Focusing")}` : ""}</small></span>
            <button className="friends-primary" disabled={busy} onClick={() => join(r.code)}>{tr("Join")}</button>
          </div>
        ))}
      </section>
      {notice && <p className="room-notice" role="alert">{notice}</p>}
    </div>
  );
}

function InRoom({ room, people, now, reload, owned, today: dropToday }: { room: Room; people: Person[]; now: number; reload: () => void; owned: Owned; today: Today }) {
  const badges = useContext(RequestsContext),
    [copied, setCopied] = useState(false),
    [inviting, setInviting] = useState(false),
    [studying, setStudying] = useState<{ subject: string; topic: string }>(() => { try { return { subject: "", topic: "", ...JSON.parse(localStorage.getItem("medquest.room.topic") ?? "{}") }; } catch { return { subject: "", topic: "" }; } }),
    seen = useRef(new Set<string>()), [alertAt, setAlertAt] = useState(0), books = useMemo(() => listBooks(), []), [bookId, setBookId] = useState(""), [held, setHeld] = useState<Sample[]>(readHeld), [happyAt, setHappyAt] = useState(0),
    [pick, setPick] = useState<TimerKind | "ring">("ring"), [len, setLen] = useState(60),
    [ring3, setRing3] = useState({ focus: room.focus_minutes, rest: room.break_minutes, total: room.rounds }), [won, setWon] = useState(""),
    p = phaseAt(room, now),
    me = people.find((x) => x.me),
    empty = Math.max(0, seats - people.length),
    together = people.reduce((m, x) => m + (x.today_minutes ?? 0), 0), goal = 240,
    today = readSamples(localStorage).reduce((m, s) => m + (new Date(s.completedAt).toDateString() === new Date().toDateString() ? s.minutes : 0), 0);

  const timer = (action: string, args: object = {}) => supabase?.rpc("room_timer", { action, ...args }).then(({ error }) => { if (error) setWon(`Could not start: ${error.message}`); reload(); });
  const kind = room.timer_kind, sessionDone = p.phase === "idle" ? 0 : p.phase === "done" ? room.focus_minutes * 60 : p.length - p.left,
    grown = fraction(room, sessionDone), art7 = kind ? art(`timers/${kind}-${stageOf(grown)}`) : "";
  // Each focus round I sat through becomes a Focus Lab sample (a label with my own subject and topic), so room time counts in
  // my study stats, streak and weekly total. shortcut: only counted while this page is open, move it to the server with the wallet.
  useEffect(() => {
    if (!room.timer_start || me?.status !== "focus") return;
    const base = `room-${room.code}-${Date.parse(room.timer_start)}-${p.round}`;
    if (p.phase === "focus") seen.current.add(base);
    else if ((p.phase === "break" || p.phase === "done") && seen.current.has(base)) {
      seen.current.delete(base);
      const friends = people.length - 1;
      const sample: Sample = { id: base, subject: studying.subject.trim() || "Study room", topic: studying.topic.trim() || "Group study", minutes: room.focus_minutes,
        completedAt: Date.now(), note: friends > 0 ? `Studied with ${friends} friend${friends > 1 ? "s" : ""} in ${room.name}` : `Studied in ${room.name}` };
      if (friends > 0) {
        if (readSamples(localStorage).some((s) => s.id === base)) return; // the Focus Lab already stored it
        holdSample(localStorage, { ...sample, friends });
        setHeld(readHeld());
      } else storeSample(localStorage, sample);
    }
  }, [p.phase, p.round, room.timer_start, me?.status]);
  // Keep the Focus Lab machine in step with the room timer: start, pause, break, stop (the lab also realigns its clock to the room's).
  const linked = useRef("");
  useEffect(() => {
    const live = !!room.timer_start && (p.phase === "focus" || p.phase === "break");
    const action = !live ? "stop" : p.paused || (p.phase === "focus" && me?.status === "break") ? "pause" : p.phase;
    if (action === "stop") { if (p.phase === "idle" && linked.current) dispatchEvent(new CustomEvent(labSync, { detail: { action: "stop" } })); }
    else if (action === "pause") dispatchEvent(new CustomEvent(labSync, { detail: { action: "pause" } }));
    else if (action === "break") dispatchEvent(new CustomEvent(labSync, { detail: { action: "break", ms: p.left * 1000 } }));
    else {
      const friends = people.length - 1, base = `room-${room.code}-${Date.parse(room.timer_start!)}-${p.round}`;
      dispatchEvent(new CustomEvent(labStart, { detail: { ms: p.left * 1000, session: { id: base, subject: studying.subject.trim() || "Study room", topic: studying.topic.trim() || "Group study",
        minutes: room.focus_minutes, ...(friends > 0 ? { friends } : {}), note: friends > 0 ? `Studied with ${friends} friend${friends > 1 ? "s" : ""} in ${room.name}` : `Studied in ${room.name}` } } }));
    }
    linked.current = live ? action : "";
  }, [p.phase, p.paused, p.round, room.timer_start, me?.status]);
  // Pets cheer for a few seconds when a focus round or the whole timer ends.
  // Same moment: a sound (different for each timer kind) and a browser notification, unless the page just opened on a finished round.
  const lastPhase = useRef(p.phase);
  useEffect(() => {
    const ended = (p.phase === "break" || p.phase === "done") && lastPhase.current === "focus";
    if (p.phase === "focus" && lastPhase.current === "break" && readSound().alerts) { playNotice("break"); void showNote(tr("Break over"), tr("Time for the next session."), "lab-timer", "#study-room"); }
    lastPhase.current = p.phase;
    if (!(p.phase === "break" || p.phase === "done")) return;
    setHappyAt(Date.now());
    if (!ended) return;
    playEnd(kind, p.phase === "done");
    setAlertAt(Date.now()); setTimeout(() => setAlertAt(0), 8000);
    void showNote(p.phase === "done" ? "Study room timer finished" : "Focus round finished", `${room.name}: time for a break.`, "lab-timer", "#study-room");
  }, [p.phase, p.round]);
  // The server records the prize and Account.tsx credits it; this just shows the message.
  useEffect(() => {
    const on = (e: Event) => setWon(String((e as CustomEvent).detail));
    addEventListener(roomPrizeEvent, on);
    return () => removeEventListener(roomPrizeEvent, on);
  }, []);
  function saveStudying(v: { subject: string; topic: string }) { setStudying(v); localStorage.setItem("medquest.room.topic", JSON.stringify(v)); }
  // Moves a held sample into the Focus Lab cabinet (the cabinet places it on the first free slot).
  function store(ids: string[]) {
    const rest = readHeld().filter((s) => { if (!ids.includes(s.id)) return true; storeSample(localStorage, s); return false; });
    writeHeld(localStorage, rest);
    setHeld(rest);
  }
  async function setStatus(status: "focus" | "break") {
    if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission();
    localStorage.setItem(roomStatusKey, status);
    if (supabase) await roomBeat(supabase, status, roomItems(localStorage));
    reload();
  }
  const theme = (t: Theme) => supabase?.rpc("room_theme", { new_theme: t }).then(reload);
  async function leave() {
    if (!confirm(people.length > 1 && room.i_am_host ? tr("Leave the room? It closes for everyone.") : tr("Leave the room?"))) return;
    await supabase?.rpc("room_leave");
    people.forEach((x) => { if (!x.me) poke(x.id, "room"); });
    localStorage.removeItem(roomStatusKey);
    reload(); badges.refresh();
  }
  const code = `ROOM ${room.code}`;
  const ring = 2 * Math.PI * 70, done = p.phase === "idle" ? 0 : 1 - p.left / p.length;

  return (
    <div className="room" data-study-room>
      <div className="room-head">
        <div>
          <small className="room-crumb">{tr("Study rooms")} <ChevronRight /> {room.name}</small>
          <h2>{room.name} <span className="room-lock">{room.friends_only ? <><Lock /> {tr("Friends only")}</> : room.is_public ? <><Globe /> {tr("Global room")}</> : <><LockOpen /> Open with code</>}</span></h2>
        </div>
        <div className="room-head-actions">
          <button className="room-chip" title={tr("Copy room code")}
            onClick={() => navigator.clipboard?.writeText(String(room.code)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {})}>
            {code} {copied ? <Check /> : <Copy />}
          </button>
          <span className="room-chip"><i className="room-dot" /> {people.length} / {seats} players</span>
          {room.i_am_host && <button className="room-chip" aria-pressed={room.is_public} onClick={() => supabase?.rpc("room_public", { listed: !room.is_public }).then(reload)}><Globe /> {room.is_public ? tr("Stop listing") : tr("Make global")}</button>}
          <button className="friends-primary" disabled={!empty} onClick={() => setInviting(true)}><UserPlus /> {tr("Invite")}</button>
          <button className="room-leave" onClick={leave}><LogOut /> {tr("Leave room")}</button>
        </div>
      </div>

      <div className="room-body">
        <section className={`room-scene theme-${room.theme}`} aria-label={`Study room desk, ${themes[room.theme]}`}>
          <img decoding="async" className="room-art" src={art(room.theme)} alt="" />
          <Weather theme={room.theme} />
          {seatX.map((x, i) => <img decoding="async" key={i} className={`room-chair${people[i] ? "" : " empty"}`} src={art(seatChair(people[i], room.theme))} alt="" style={{ left: `${x}%` }} />)}
          <div className="room-caption"><b>{room.name}</b><small>Max {seats} players · one desk</small></div>
          <div className="room-caption right"><b>{tr("Everyone focuses together")}</b>{room.i_am_host && <small className="room-host-chip"><Crown /> {tr("Host control")}</small>}</div>
          <div className={`room-timer ${p.phase}${p.paused ? " paused" : ""}${kind ? ` special ${kind}` : ""}${Date.now() - alertAt < 8000 ? " alert" : ""}`}>
            {Date.now() - alertAt < 8000 && <div className="room-alert" role="alert">{p.phase === "done" ? "Timer finished!" : "Round finished — take a break"}</div>}
            {kind
              ? <img decoding="async" className="room-timer-art" src={art7} alt="" />
              : <svg viewBox="0 0 160 160" aria-hidden>
                  <circle cx="80" cy="80" r="70" className="track" />
                  <circle cx="80" cy="80" r="70" className="fill" strokeDasharray={`${ring * done} ${ring}`} />
                </svg>}
            <div className="room-timer-text" role="timer" aria-live="off">
              <b>{p.phase === "done" ? "Done!" : clock(p.left)}</b>
              <small>{kind ? `${timers[kind].name} · ${Math.min(timers[kind].goal, Math.round(room.timer_done + sessionDone / 60))} / ${timers[kind].goal} min${p.paused ? " · Paused" : ""}`
                : p.phase === "idle" ? `${room.focus_minutes} / ${room.break_minutes} min · ${room.rounds} rounds`
                : p.phase === "done" ? `${room.rounds} rounds finished` : `${p.phase === "break" ? "Break · " : ""}Round ${p.round} of ${room.rounds}${p.paused ? " · Paused" : ""}`}</small>
            </div>
          </div>
          {room.i_am_host && (
            <div className="room-controls">
              {p.phase === "idle" || p.phase === "done"
                ? <button onClick={() => beforeStudy(() => timer("start", pick === "ring" ? ring3 : { kind: pick, ...(timers[pick].sessions ? { focus: len } : {}) }))}><Play /> {tr("Start")}</button>
                : <>
                    <button onClick={() => timer(p.paused ? "resume" : "pause")}>{p.paused ? <><Play /> {tr("Resume")}</> : <><Pause /> {tr("Pause")}</>}</button>
                    <button onClick={() => timer("stop")}><Square /> {tr("Stop")}</button>
                  </>}
            </div>
          )}
          {people.slice(0, seats).map((x, i) => <Seat key={x.id} person={x} phase={p.phase} left={p.left} x={seatX[i]} />)}
          <img decoding="async" className="room-desk" src={art(`desk-${room.theme}`)} alt="" />
          {people.slice(0, seats).flatMap((x, i) => deskSpots(x.items).map(([it, dx]) => (
            <img decoding="async" key={`${x.id}${it}`} className={`room-item ${it.split("-")[0]}`} src={art(it)} alt={items[it].name}
              style={{ left: `${seatX[i] + dx}%`, width: `${items[it].width * 0.04}cqw` }} />
          )))}
          {people.slice(0, seats).map((x, i) => {
            const id = (x.items as string[]).find((it) => it.startsWith("pet-"))?.slice(4) as Pet | undefined;
            return id && (
              <div key={`${x.id}pet`} className="room-pet-spot" style={{ left: `${seatX[i]}%` }}>
                <PetBuddy pet={id} sleeping={x.status === "break" || p.phase === "break" || !x.online} happyAt={happyAt} className="room-pet" />
              </div>
            );
          })}
          {seatX.slice(people.length).map((x) => (
            <button key={x} className="room-empty-invite" style={{ left: `${x}%` }} onClick={() => setInviting(true)}><Plus /> {tr("Invite friend")}</button>
          ))}
        </section>

        <div className="room-side">
          <Fold id="in-the-room" title={<>{tr("In the room")}</>}>
            <ul className="room-people">
              {people.map((x) => (
                <li key={x.id}>
                  <MiniBust avatar={x.avatar} online={x.online} />
                  <span><b>{x.full_name}{x.host && <> (Host) <Crown className="room-crown" /></>}</b>
                    <small className={x.online ? "on" : ""}>{x.online ? (x.status === "break" ? "On break" : "Online") : "Away"}</small></span>
                  <em title={tr("Study time today")}>{hm(x.today_minutes)}</em>
                </li>
              ))}
              {Array.from({ length: empty }, (_, i) => (
                <li key={`w${i}`} className="room-waiting">
                  <span className="room-waiting-icon"><Users /></span><span>{tr("Waiting for a friend")}</span>
                  <button onClick={() => setInviting(true)}><Plus /> {tr("Invite")}</button>
                </li>
              ))}
            </ul>
          </Fold>
          <Fold id="room-goal" title={<>{tr("Room goal")}</>}>
            <p className="room-goal-text">Study {goal / 60} hours together today, {hm(together)} done</p>
            <div className="room-goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(together, goal)}>
              <i style={{ width: `${Math.min(100, (together / goal) * 100)}%` }} />
            </div>
            <small className="room-goal-pct">{Math.min(100, Math.round((together / goal) * 100))}%</small>
          </Fold>
          <Fold id="timers" title={<>{tr("Timers")}</>} className="room-timers">
            <p className="room-goal-text">{dropToday.rolled ? (dropToday.drop ? `Today's drop: ${timers[dropToday.drop].name}!` : "No drop today. Try again tomorrow.")
              : `Study 60 min in a room for today's drop: ${Math.min(60, Math.floor(dropToday.minutes))} / 60`}</p>
            <Fold sub id="chance" title={tr("Drop chance")}>
            <ul className="room-streak">
              <li><Flame /> {tr("Streak")} <b>{dropToday.streak} {dropToday.streak === 1 ? "day" : "days"}</b><em>+{Math.min(10, dropToday.streak * 2)}%</em></li>
              <li><Clock /> {tr("This week")} <b>{hm(dropToday.week)}</b><em>+{Math.min(10, Math.floor(dropToday.week / 300))}%</em></li>
              <li><Dices /> {tr("Drop chance now")} <b>{Math.round(dropToday.chance * 100)}%</b></li>
            </ul>
            </Fold>
            <Fold sub id="my-timers" title={tr("My timers")}>
            <TimerCards owned={owned} host={room.i_am_host} players={people.length} pick={pick} onPick={setPick} active={kind} grown={grown} now={now} />
            </Fold>
            {room.i_am_host && pick === "ring" && (<Fold sub id="timer-length" title={tr("Timer length")}>
              <div className="room-ring-set">
                {([["focus", "Focus min", 5, 120], ["rest", "Break min", 1, 60], ["total", "Rounds", 1, 12]] as const).map(([k, label, lo, hi]) => (
                  <label key={k}>{label}
                    <input type="number" min={lo} max={hi} value={ring3[k]} onChange={(e) => setRing3({ ...ring3, [k]: Math.min(hi, Math.max(lo, Math.round(Number(e.target.value) || lo))) })} />
                  </label>
                ))}
              </div></Fold>
            )}
            {kind && (
              <div className="room-timer-progress">
                <b>{timers[kind].name}: {Math.min(timers[kind].goal, Math.round(room.timer_done + sessionDone / 60))} of {timers[kind].goal} min ({Math.round(grown * 100)}%)</b>
                {room.timer_expires && <Left until={room.timer_expires} goal={timers[kind].goal} now={now} />}
                {timers[kind].sessions && p.phase !== "idle" && <small>This session: {Math.round(sessionDone / 60)} / {room.focus_minutes} min</small>}
                <div className="room-goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(grown * 100)}><i style={{ width: `${grown * 100}%` }} /></div>
              </div>
            )}
            {room.i_am_host && pick !== "ring" && (
              <>
                <p className="room-goal-text">{timers[pick].goal} min · {timers[pick].players} · {timers[pick].reward}</p>
                {timers[pick].sessions && (
                  <div className="room-switch" role="radiogroup" aria-label={tr("Session length")}>
                    {[30, 60, 90].map((m) => <button key={m} role="radio" aria-checked={len === m} onClick={() => setLen(m)}>{m} min</button>)}
                  </div>
                )}
              </>
            )}
                        {won && <p className="room-notice" role="status">{won}</p>}
          </Fold>
          <Fold id="room-sound" title={<>{tr("Sound")}</>}>
            <small className="room-goal-text">Alpha waves and your YouTube sound now play across the whole app. Control them from the speaker button in the top bar.</small>
            <button type="button" className="snd-test" onClick={() => dispatchEvent(new Event(openSoundEvent))}>{tr("Open sound controls")}</button>
          </Fold>
          {me && (
            <Fold id="my-status" title={<>{tr("My status")}</>}>
              {books.length > 0 && (
                <div className="room-ring-set studying">
                  <label>Book (from your library)
                    <select value={bookId} onChange={(e) => {
                      setBookId(e.target.value);
                      const b = books.find((x) => x.fileId === e.target.value);
                      if (b) saveStudying({ subject: b.fileName.replace(/\.pdf$/i, "").slice(0, 60), topic: "" });
                    }}>
                      <option value="">Other (type it)</option>
                      {books.map((b) => <option key={b.fileId} value={b.fileId}>{b.fileName.replace(/\.pdf$/i, "")}</option>)}
                    </select>
                  </label>
                  {bookId && (
                    <label>Topic from the book
                      <select value="" onChange={(e) => { const t = books.find((x) => x.fileId === bookId)?.topics.find((x) => x.id === e.target.value); if (t) saveStudying({ ...studying, topic: t.title.slice(0, 60) }); }}>
                        <option value="">{tr("Choose a topic…")}</option>
                        {books.find((x) => x.fileId === bookId)?.topics.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              )}
              <div className="room-ring-set studying">
                {(["subject", "topic"] as const).map((k) => (
                  <label key={k}>{k === "subject" ? "I am studying (subject)" : "Topic"}
                    <input value={studying[k]} maxLength={60} placeholder={k === "subject" ? "e.g. Anatomy" : "e.g. Brachial plexus"}
                      onChange={(e) => saveStudying({ ...studying, [k]: e.target.value })} />
                  </label>
                ))}
              </div>
              <small className="room-goal-text">Solo rounds go straight to your Focus Lab with this label. Rounds with friends wait below until you store them.</small>
              {held.length > 0 && (
                <div className="room-held">
                  {held.map((s) => (
                    <div key={s.id}><span><b>{s.subject}</b> · {s.topic} · {s.minutes} min<small>with {s.friends} friend{s.friends! > 1 ? "s" : ""}</small></span>
                      <button onClick={() => store([s.id])}>{tr("Put in storage")}</button></div>
                  ))}
                  {held.length > 1 && <button onClick={() => store(held.map((s) => s.id))}>{tr("Put all in storage")}</button>}
                </div>
              )}
              <div className="room-switch" role="radiogroup" aria-label={tr("My status")}>
                <button role="radio" aria-checked={me.status === "focus"} onClick={() => setStatus("focus")}>{tr("Focusing")}</button>
                <button role="radio" aria-checked={me.status === "break"} onClick={() => setStatus("break")}>{tr("On break")}</button>
              </div>
            </Fold>
          )}
          {room.i_am_host && (
            <Fold id="room-design" title={<>{tr("Room design")} <Crown className="room-crown" /></>}>
              <div className="room-themes">
                {(Object.keys(themes) as Theme[]).map((t) => {
                  const owned = loadDesk(localStorage).themes.includes(t);
                  return (
                    <button key={t} aria-pressed={room.theme === t} disabled={!owned} onClick={() => theme(t)} title={owned ? themes[t] : "Buy it in the Shop"}>
                      <img decoding="async" src={art(t)} alt="" /><span>{owned ? themes[t] : <><Lock /> {themes[t]}</>}</span>
                    </button>
                  );
                })}
              </div>
              <a className="room-shop-link" href="#shop"><Store /> More designs in the Shop</a>
            </Fold>
          )}
          {me && <MyDesk onChange={() => setStatus(me.status)} />}
        </div>
      </div>

      <footer className="room-foot">
        <div><b>{tr("Your session")}</b><small>{tr("Today's study time")}</small></div>
        <strong>{hm(today)}</strong>
      </footer>
      {inviting && <InviteFriends people={people} close={() => setInviting(false)} />}
    </div>
  );
}

// Shrinking bar: how long a candle, ice, potion or hourglass has left before it vanishes (twice its length after the first start).
function Left({ until, goal, now }: { until: string; goal: number; now: number }) {
  const left = Math.max(0, Date.parse(until) - now) / 60000, h = Math.floor(left / 60);
  return (
    <span className="tc-left" title="It vanishes if it is not finished in time">
      <small>Vanishes in {h ? `${h}h ` : ""}{Math.floor(left % 60)}m</small>
      <i style={{ width: `${Math.min(100, (left / (goal * 2)) * 100)}%` }} />
    </span>
  );
}
// A side panel (or a part of one) that folds with an arrow; the choice is remembered on this device.
function Fold({ id, title, className = "", sub, keep, children }: { id: string; title: ReactNode; className?: string; sub?: boolean; keep?: boolean; children: ReactNode }) {
  const key = `medquest.room.fold.${id}`, [open, setOpen] = useState(() => localStorage.getItem(key) !== "closed"),
    Tag = sub ? "div" : "section";
  return (
    <Tag className={sub ? "fold-sub" : `room-panel ${className}`}>
      <button className="fold-head" aria-expanded={open} onClick={() => { setOpen(!open); localStorage.setItem(key, open ? "closed" : "open"); }}>
        {sub ? <h4>{title}</h4> : <h3>{title}</h3>}<ChevronDown className={open ? "open" : ""} />
      </button>
      {keep ? <div hidden={!open}>{children}</div> : open && children} {/* keep: stays mounted when folded, so the video keeps playing */}
    </Tag>
  );
}
// One card per special timer: its picture inside a progress ring (minutes kept so far), ready ones first, then the ones that cannot be used now and why.
const need: Partial<Record<TimerKind, number>> = { tree: 4, fireplace: 3, candle: 2, hourglass: 2 };
function TimerCards({ owned, host, players, pick, onPick, active, grown, now }: { owned: Owned; host: boolean; players: number; pick: TimerKind | "ring"; onPick: (k: TimerKind | "ring") => void; active: TimerKind | null; grown: number; now: number }) {
  const why = (k: TimerKind) => !owned[k] ? tr("You don't have one yet") : !host ? tr("Only the host starts it") : players < (need[k] ?? 0) ? `Needs ${need[k]} students (${players} here)` : "";
  const card = (k: TimerKind) => {
    const o = owned[k], t = timers[k], f = active === k ? grown : (o?.saved ?? 0) / t.goal, reason = why(k), r = 30, c = 2 * Math.PI * r;
    return (
      <button key={k} className={reason ? "locked" : "ready"} aria-pressed={pick === k} disabled={!!reason} onClick={() => onPick(k)} title={`${t.reward}, ${t.players}`}>
        <span className="tc-ring">
          <svg viewBox="0 0 72 72" aria-hidden><circle cx="36" cy="36" r={r} className="track" /><circle cx="36" cy="36" r={r} className="fill" strokeDasharray={`${c * f} ${c}`} /></svg>
          <img decoding="async" src={art(`timers/${k}-${f >= 1 ? 7 : 6}`)} alt="" />
        </span>
        <b>{t.name}{o?.qty ? ` ×${o.qty}` : ""}</b>
        <small>{reason || (o?.saved ? `Continue: ${o.saved} / ${t.goal} min` : `${t.goal} min · ${t.reward}`)}</small>
        {o?.expires ? <Left until={o.expires} goal={t.goal} now={now} /> : <small className="tc-rule">{t.sessions ? "Progress is saved, continue anywhere" : "Finish within twice its time, breaks allowed"}</small>}
      </button>
    );
  };
  const [more, setMore] = useState(false), [help, setHelp] = useState(false),
    ready = timerKinds.filter((k) => !why(k)).sort((a, b) => Number(b === pick) - Number(a === pick)), locked = timerKinds.filter((k) => why(k)),
    shown = ready.slice(0, 2), rest = [...ready.slice(2), ...locked];
  return (
    <div className="room-timer-cards">
      <div className="tc-grid">
        <button className="ready" aria-pressed={pick === "ring"} disabled={!host} onClick={() => onPick("ring")}>
          <span className="tc-ring"><span className="ring-icon" /></span><b>{tr("Ring")}</b><small>{host ? "Your own minutes" : "Only the host starts it"}</small>
        </button>
        {shown.map(card)}
      </div>
      {rest.length > 0 && (
        <>
          <div className="tc-more-row">
            <button className="tc-more" aria-expanded={more} onClick={() => setMore(!more)}>
              <ChevronDown className={more ? "open" : ""} /> {more ? "Fewer timers" : `${rest.length} more timers`}
            </button>
            <button className="tc-help" aria-expanded={help} aria-label="How timers work" onClick={() => setHelp(!help)}><Info /></button>
          </div>
          {help && (
            <ul className="tc-help-text">
              <li><b>Where they come from:</b> study 60 minutes inside a room and the server rolls one drop a day. More students, a longer streak and more study hours this week raise your chance.</li>
              <li><b>{tr("Streak:")}</b> every day in a row you reach 60 room minutes adds +2% (up to +10%).</li>
              <li><b>This week:</b> every 5 hours you studied in the last 7 days, with the normal timer or a room, adds +1% (up to +10%).</li>
              <li><b>Tree and Fireplace:</b> your progress is saved, continue them in any room.</li>
              <li><b>Candle, Ice, Potion, Hourglass:</b> breaks are fine, but they vanish if you do not finish within twice their time.</li>
              <li><b>{tr("Prizes")}</b> are paid to every student who sat in the room from the start.</li>
            </ul>
          )}
          {more && <div className="tc-grid">{rest.map(card)}</div>}
        </>
      )}
    </div>
  );
}

// Moving clouds, rain or lights over each theme's window and sky (CSS only).
function Weather({ theme }: { theme: Theme }) {
  return <div className={`room-weather ${theme}`} aria-hidden><i /><i /><i /></div>;
}

// My desk: put items bought in the Shop on the desk (one study item and one lamp) for the whole room to see.
function MyDesk({ onChange }: { onChange: (placed: Item[]) => void }) {
  const [desk, setDesk] = useState(() => loadDesk(localStorage));
  function pick(item: Item) {
    toggle(localStorage, item);
    const next = loadDesk(localStorage);
    setDesk(next);
    onChange(next.placed);
  }
  return (
    <Fold id="my-desk" title={<>{tr("My desk")}</>}>
      {desk.owned.length ? (
        <div className="room-shop">
          {desk.owned.map((it) => {
            const on = desk.placed.includes(it);
            return (
              <button key={it} aria-pressed={on} className="owned" onClick={() => pick(it)} title={items[it].name}>
                <img decoding="async" src={art(it)} alt="" />
                <span>{items[it].name}</span>
                <small>{on ? tr("On desk") : tr("Place")}</small>
              </button>
            );
          })}
        </div>
      ) : <p className="room-goal-text">{tr("Your desk is empty. Get a laptop, iPad, books or a lamp in the Shop.")}</p>}
      {desk.chairs.length > 0 && (
        <div className="room-shop">
          {(["", ...desk.chairs] as const).map((c) => (
            <button key={c || "room"} aria-pressed={desk.chair === c} className="owned" onClick={() => { wearChair(localStorage, c); setDesk(loadDesk(localStorage)); onChange(desk.placed); }}>
              {c ? <img decoding="async" src={art(chairArt(c))} alt="" /> : <Armchair />}
              <span>{c ? chairs[c].name : "Room's own chair"}</span>
              <small>{desk.chair === c ? "Seated" : "Sit here"}</small>
            </button>
          ))}
        </div>
      )}
      <a className="room-shop-link" href="#shop"><Store /> Shop desk items and chairs</a>
    </Fold>
  );
}

// One seat: the student's own doctor behind the desk, a name tag and a status chip.
function Seat({ person, phase, left, x }: { person: Person; phase: string; left: number; x: number }) {
  const look = useLook(person.avatar), bust = useBust(look),
    resting = person.status === "break" || phase === "break";
  return (
    <div className={`room-seat${person.online ? "" : " away"}`} style={{ left: `${x}%` }}>
      <div className="room-tag">
        <b>{person.host && <Crown className="room-crown" />}{person.full_name}{person.level != null && <> · LV {person.level}</>}</b>
        <small className={resting ? "break" : "focus"}>{!person.online ? "Away" : resting ? "On break" : "Focusing"}{person.online && (phase === "break" || (phase === "focus" && person.status === "focus")) ? ` ${clock(left)}` : ""}</small>
        {person.online && person.activity && <small className="room-doing">{person.activity}</small>}
      </div>
      <canvas ref={bust} className="room-doctor" aria-label={`${person.full_name}'s doctor`} />
      <img decoding="async" src={art(`legs-${look.gender === "female" && ["student", "resident", "blue", "navy", "burgundy"].includes(look.outfit) ? "f-" : ""}${look.outfit}`)} className="room-legs" alt="" />
    </div>
  );
}

function MiniBust({ avatar, online }: { avatar: Record<string, unknown>; online: boolean }) {
  const bust = useBust(useLook(avatar));
  return <span className="room-mini"><canvas ref={bust} />{online && <i />}</span>;
}

function InviteFriends({ people, close }: { people: Person[]; close: () => void }) {
  const [friends, setFriends] = useState<Friend[] | null>(null), [sent, setSent] = useState<Record<string, string>>({});
  useEffect(() => {
    supabase?.rpc("friends").then(({ data }) => setFriends(((data ?? []) as Friend[]).filter((f) => f.state === "friend")));
  }, []);
  const shown = friends?.filter((f) => !people.some((p) => p.id === f.id));
  async function invite(f: Friend) {
    const { data } = (await supabase?.rpc("room_invite", { friend: f.id })) ?? {};
    if (data === "sent") poke(f.id);
    setSent({ ...sent, [f.id]: ({ sent: tr("Invited"), already: tr("In the room"), full: tr("Room is full"), not_friend: tr("Not a friend") } as Record<string, string>)[data as string] ?? tr("Try again") });
  }
  return (
    <Modal title={tr("Invite a friend")} close={close}>
      {!shown ? <p>{tr("Loading friends…")}</p> : !shown.length ? <p>No friends to invite yet. Add friends from the Friends page.</p> : (
        <ul className="room-invite-list">
          {shown.map((f) => (
            <li key={f.id}><span>{f.full_name}</span>
              <button className="friends-primary" disabled={!!sent[f.id]} onClick={() => invite(f)}>{sent[f.id] ?? <><UserPlus /> {tr("Invite")}</>}</button></li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
