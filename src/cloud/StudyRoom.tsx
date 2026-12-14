import { useCallback, useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, ChevronRight, Copy, Crown, DoorOpen, Lock, LockOpen, LogOut, Pause, Play, Plus, Square, UserPlus, Users } from "lucide-react";
import { Empty, Modal } from "../ui";
import { supabase } from "./client";
import { CardContext } from "./card";
import { RequestsContext, roomStatusKey } from "./requests";
import { snapshot } from "./statsSync";
import { useBust } from "../avatar/StudentCard";
import { loadLook } from "../avatar/colors";
import { clock, phaseAt, type RoomClock } from "./roomTimer";
import "./studyroom.css";

// Study rooms (migration 0016): up to 4 students at one desk, each as their own doctor, with a shared Pomodoro.
// shortcut: polls every 5 s instead of Supabase Realtime; R3 moves chat, reactions and presence to Realtime.
type Room = RoomClock & { code: number; name: string; friends_only: boolean; i_am_host: boolean; server_now: string };
type Person = { id: string; student_no: number; full_name: string; avatar: Record<string, unknown>; host: boolean; me: boolean;
  status: "focus" | "break"; online: boolean; level: number | null; today_minutes: number | null };
type Invite = { code: number; room_name: string; invited_by: string; players: number };
type Friend = { id: string; full_name: string; state: string };
const seats = 4;
// The owner's night room art (1152x864). The desk is drawn again over the seats, so students sit behind it.
const art = { backgroundImage: "url(./study-room/night.webp)" };
const joinText: Record<string, string> = {
  not_found: "No open room has that code.", full: "That room is full (4 / 4 players).",
  friends_only: "That room is for the host's friends. Ask for an invitation.", already: "You are already in that room.",
};
// Polling returns a new avatar object every 5 s; key the look by its text so the doctor is drawn once.
const useLook = (avatar: Record<string, unknown>) => {
  const text = JSON.stringify(avatar ?? {});
  return useMemo(() => loadLook({ getItem: () => text }), [text]);
};
const hm = (m: number | null) => (m == null ? "—" : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`);

export function StudyRoom() {
  const account = useContext(CardContext), badges = useContext(RequestsContext),
    [room, setRoom] = useState<Room | null | undefined>(undefined),
    [people, setPeople] = useState<Person[]>([]),
    [skew, setSkew] = useState(0), // server clock minus this device's clock
    [, setTick] = useState(0),
    [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const sent = Date.now();
    const [{ data, error }, crowd] = await Promise.all([supabase.rpc("my_room"), supabase.rpc("room_people")]);
    if (error) return setError("Could not reach the study rooms. Check your connection.");
    const r = (data as Room[])[0] ?? null;
    setRoom(r);
    setPeople((crowd.data ?? []) as Person[]);
    if (!r) localStorage.removeItem(roomStatusKey);
    else if (!localStorage.getItem(roomStatusKey)) localStorage.setItem(roomStatusKey, "focus");
    if (r) setSkew(Date.parse(r.server_now) - (sent + Date.now()) / 2);
  }, []);
  useEffect(() => {
    load();
    const poll = setInterval(load, 5000), second = setInterval(() => setTick((t) => t + 1), 1000);
    return () => { clearInterval(poll); clearInterval(second); };
  }, [load]);

  if (!supabase || !account) return <Empty>Study rooms need a student account. Sign in to study with friends.</Empty>;
  if (room === undefined) return error ? <Empty>{error}</Empty> : <Empty>Loading study rooms…</Empty>;
  if (!room) return <Lobby onEnter={() => { load(); badges.refresh(); }} />;
  return <InRoom room={room} people={people} now={Date.now() + skew} reload={load} />;
}

function Lobby({ onEnter }: { onEnter: () => void }) {
  const [invites, setInvites] = useState<Invite[]>([]), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false),
    [open, setOpen] = useState(true);
  useEffect(() => { supabase?.rpc("my_room_invites").then(({ data }) => setInvites((data ?? []) as Invite[])); }, []);

  async function join(code: number) {
    setBusy(true);
    const { data, error } = (await supabase?.rpc("room_join", { room_code: code })) ?? {};
    setBusy(false);
    if (error) return setNotice("Could not join. Try again.");
    if (data === "joined" || data === "already") return onEnter();
    setNotice(joinText[data as string] ?? "Could not join. Try again.");
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!name) return;
    setBusy(true);
    const { error } = (await supabase?.rpc("room_create", { room_name: name, friends_only: !open })) ?? {};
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
          <small>Study Rooms</small>
          <h2>Study together, up to 4 players</h2>
          <p>Sit at one desk with your friends, each as your own doctor, and focus on one shared timer.</p>
        </div>
        <Users className="room-lobby-art" aria-hidden />
      </section>
      {invites.map((i) => (
        <div key={i.code} className="team-invite room-invite" role="status">
          <span className="team-invite-icon"><DoorOpen /></span>
          <span className="team-invite-text"><small>Study room invitation · {i.players} / {seats} players</small>
            <span><b>{i.invited_by}</b> invited you to <b>{i.room_name}</b></span></span>
          <button className="friends-primary" disabled={busy || i.players >= seats} onClick={() => join(i.code)}>Join</button>
          <button className="account-secondary" onClick={() => decline(i.code)}>Decline</button>
        </div>
      ))}
      <div className="room-lobby-cards">
        <form className="room-card" onSubmit={create}>
          <h3><Plus /> Open a room</h3>
          <input name="name" maxLength={40} placeholder="Room name, e.g. Night owls" aria-label="Room name" required />
          <div className="room-switch" role="radiogroup" aria-label="Who can join">
            <button type="button" role="radio" aria-checked={!open} onClick={() => setOpen(false)}><Lock /> Friends only</button>
            <button type="button" role="radio" aria-checked={open} onClick={() => setOpen(true)}><LockOpen /> Anyone with the code</button>
          </div>
          <button className="friends-primary" disabled={busy}>Open room</button>
        </form>
        <form className="room-card" onSubmit={byCode}>
          <h3><DoorOpen /> Join with a code</h3>
          <input name="code" inputMode="numeric" maxLength={9} placeholder="ROOM 4821" aria-label="Room code" required />
          <p>Ask the host for the room code on the top of their room.</p>
          <button className="friends-primary" disabled={busy}>Join room</button>
        </form>
      </div>
      {notice && <p className="room-notice" role="alert">{notice}</p>}
    </div>
  );
}

function InRoom({ room, people, now, reload }: { room: Room; people: Person[]; now: number; reload: () => void }) {
  const badges = useContext(RequestsContext),
    [copied, setCopied] = useState(false),
    [inviting, setInviting] = useState(false),
    p = phaseAt(room, now),
    me = people.find((x) => x.me),
    empty = Math.max(0, seats - people.length),
    together = people.reduce((m, x) => m + (x.today_minutes ?? 0), 0), goal = 240,
    today = snapshot(localStorage).study_minutes;

  const timer = (action: string) => supabase?.rpc("room_timer", { action }).then(reload);
  async function setStatus(status: "focus" | "break") {
    localStorage.setItem(roomStatusKey, status);
    await supabase?.rpc("room_heartbeat", { my_status: status });
    reload();
  }
  async function leave() {
    if (!confirm(people.length > 1 && room.i_am_host ? "Leave the room? The next student becomes host." : "Leave the room?")) return;
    await supabase?.rpc("room_leave");
    localStorage.removeItem(roomStatusKey);
    reload(); badges.refresh();
  }
  const code = `ROOM ${room.code}`;
  const ring = 2 * Math.PI * 70, done = p.phase === "idle" ? 0 : 1 - p.left / p.length;

  return (
    <div className="room">
      <header className="room-head">
        <div>
          <small className="room-crumb">Study rooms <ChevronRight /> {room.name}</small>
          <h2>{room.name} <span className="room-lock">{room.friends_only ? <><Lock /> Friends only</> : <><LockOpen /> Open with code</>}</span></h2>
        </div>
        <div className="room-head-actions">
          <button className="room-chip" title="Copy room code"
            onClick={() => navigator.clipboard?.writeText(String(room.code)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {})}>
            {code} {copied ? <Check /> : <Copy />}
          </button>
          <span className="room-chip"><i className="room-dot" /> {people.length} / {seats} players</span>
          <button className="friends-primary" disabled={!empty} onClick={() => setInviting(true)}><UserPlus /> Invite</button>
          <button className="room-leave" onClick={leave}><LogOut /> Leave room</button>
        </div>
      </header>

      <div className="room-body">
        <section className="room-scene" aria-label="Study room desk">
          <div className="room-art" style={art} />
          <div className="room-caption"><b>{room.name}</b><small>Max {seats} players · one desk</small></div>
          <div className="room-caption right"><b>Everyone focuses together</b>{room.i_am_host && <small className="room-host-chip"><Crown /> Host control</small>}</div>
          <div className={`room-timer ${p.phase}`}>
            <svg viewBox="0 0 160 160" aria-hidden>
              <circle cx="80" cy="80" r="70" className="track" />
              <circle cx="80" cy="80" r="70" className="fill" strokeDasharray={`${ring * done} ${ring}`} />
            </svg>
            <div className="room-timer-text" role="timer" aria-live="off">
              <b>{p.phase === "done" ? "Done!" : clock(p.left)}</b>
              <small>{p.phase === "idle" ? `${room.focus_minutes} / ${room.break_minutes} min · ${room.rounds} rounds`
                : p.phase === "done" ? `${room.rounds} rounds finished` : `${p.phase === "break" ? "Break · " : ""}Round ${p.round} of ${room.rounds}${p.paused ? " · Paused" : ""}`}</small>
            </div>
          </div>
          {room.i_am_host && (
            <div className="room-controls">
              {p.phase === "idle" || p.phase === "done"
                ? <button onClick={() => timer("start")}><Play /> Start</button>
                : <>
                    <button onClick={() => timer(p.paused ? "resume" : "pause")}>{p.paused ? <><Play /> Resume</> : <><Pause /> Pause</>}</button>
                    <button onClick={() => timer("stop")}><Square /> Stop</button>
                  </>}
            </div>
          )}
          <div className="room-seats">
            {people.map((x) => <Seat key={x.id} person={x} phase={p.phase} left={p.left} />)}
            {Array.from({ length: empty }, (_, i) => (
              <div key={`empty${i}`} className="room-seat empty">
                <button className="room-empty-invite" onClick={() => setInviting(true)}><Plus /> Invite friend</button>
                <div className="room-empty-chair" />
              </div>
            ))}
          </div>
          <div className="room-desk" style={art} />
        </section>

        <div className="room-side">
          <section className="room-panel">
            <h3>In the room</h3>
            <ul className="room-people">
              {people.map((x) => (
                <li key={x.id}>
                  <MiniBust avatar={x.avatar} online={x.online} />
                  <span><b>{x.full_name}{x.host && <> (Host) <Crown className="room-crown" /></>}</b>
                    <small className={x.online ? "on" : ""}>{x.online ? (x.status === "break" ? "On break" : "Online") : "Away"}</small></span>
                  <em title="Study time today">{hm(x.today_minutes)}</em>
                </li>
              ))}
              {Array.from({ length: empty }, (_, i) => (
                <li key={`w${i}`} className="room-waiting">
                  <span className="room-waiting-icon"><Users /></span><span>Waiting for a friend</span>
                  <button onClick={() => setInviting(true)}><Plus /> Invite</button>
                </li>
              ))}
            </ul>
          </section>
          <section className="room-panel">
            <h3>Room goal</h3>
            <p className="room-goal-text">Study {goal / 60} hours together today, {hm(together)} done</p>
            <div className="room-goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(together, goal)}>
              <i style={{ width: `${Math.min(100, (together / goal) * 100)}%` }} />
            </div>
            <small className="room-goal-pct">{Math.min(100, Math.round((together / goal) * 100))}%</small>
          </section>
          {me && (
            <section className="room-panel">
              <h3>My status</h3>
              <div className="room-switch" role="radiogroup" aria-label="My status">
                <button role="radio" aria-checked={me.status === "focus"} onClick={() => setStatus("focus")}>Focusing</button>
                <button role="radio" aria-checked={me.status === "break"} onClick={() => setStatus("break")}>On break</button>
              </div>
            </section>
          )}
        </div>
      </div>

      <footer className="room-foot">
        <div><b>Your session</b><small>Today's study time</small></div>
        <strong>{hm(today)}</strong>
      </footer>
      {inviting && <InviteFriends people={people} close={() => setInviting(false)} />}
    </div>
  );
}

// One seat: the student's own doctor behind the desk, a name tag and a status chip.
function Seat({ person, phase, left }: { person: Person; phase: string; left: number }) {
  const bust = useBust(useLook(person.avatar)),
    resting = person.status === "break" || phase === "break";
  return (
    <div className={`room-seat${person.online ? "" : " away"}`}>
      <div className="room-tag">
        <b>{person.host && <Crown className="room-crown" />}{person.full_name}{person.level != null && <> · LV {person.level}</>}</b>
        <small className={resting ? "break" : "focus"}>{!person.online ? "Away" : resting ? "On break" : "Focusing"}{person.online && (phase === "break" || (phase === "focus" && person.status === "focus")) ? ` ${clock(left)}` : ""}</small>
      </div>
      <canvas ref={bust} className="room-doctor" aria-label={`${person.full_name}'s doctor`} />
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
    setSent({ ...sent, [f.id]: ({ sent: "Invited", already: "In the room", full: "Room is full", not_friend: "Not a friend" } as Record<string, string>)[data as string] ?? "Try again" });
  }
  return (
    <Modal title="Invite a friend" close={close}>
      {!shown ? <p>Loading friends…</p> : !shown.length ? <p>No friends to invite yet. Add friends from the Friends page.</p> : (
        <ul className="room-invite-list">
          {shown.map((f) => (
            <li key={f.id}><span>{f.full_name}</span>
              <button className="friends-primary" disabled={!!sent[f.id]} onClick={() => invite(f)}>{sent[f.id] ?? <><UserPlus /> Invite</>}</button></li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
