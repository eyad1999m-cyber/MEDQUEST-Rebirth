import { useCallback, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Activity as Pulse, Swords, Ban, Check, Copy, Hospital, Search, Shield, Trophy, UserPlus, Users, X, BookOpen } from "lucide-react";
import { Activity } from "./Activity";
import { Challenges } from "./Challenges";
import { useTitles } from "./awards";
import { sharedBackground } from "../shop/cosmetics";
import { StudentView } from "./StudentView";
import { Teams } from "./Teams";
import { friendsTabKey } from "./requests";
import { Privacy } from "./Privacy";
import { Empty, Modal, Skeleton } from "../ui";
import { supabase } from "./client";
import { poke, SOCIAL_EVENT } from "./poke";
import { ONLINE } from "./pace";
import { CardContext, playerId, type Card } from "./card";
import { RequestsContext } from "./requests";
import { snapshot } from "./statsSync";
import { StudentCard, useBust } from "../avatar/StudentCard";
import { studentLook } from "../avatar/colors";
import { VISIT_KEY } from "../hospital/Hospital";
import "./friends.css";
import { bumpMax } from "../achievements/engine.ts";
import { tr } from "../i18n";

// A student card as public.friends() / friend_lookup() return it (migrations 0004-0005).
type Student = {
  id: string;
  student_no: number;
  full_name: string;
  gender: Card["gender"];
  avatar: Record<string, unknown>;
  academic_year: number;
  university: string | null;
  specialization: string | null;
  member_since: string;
};
type Friend = Student & { state: "friend" | "incoming" | "outgoing"; since: string };
// public.friend_stats() (migration 0007); a null group is hidden by that friend's privacy.
type Stats = { id: string; level: number | null; xp: number | null; study_minutes: number | null; week_minutes: number | null;
  questions: number | null; correct: number | null; streak: number | null; bosses: number | null; last_active: string | null };
const online = (s?: Stats) => !!s?.last_active && Date.now() - Date.parse(s.last_active) < ONLINE;
function seen(s?: Stats) {
  if (!s?.last_active) return null;
  if (online(s)) return "Online";
  const m = (Date.now() - Date.parse(s.last_active)) / 60_000;
  return `Active ${m < 60 ? `${Math.round(m)} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`} ago`;
}
const hours = (m: number | null | undefined) => (m == null ? "—" : `${(m / 60).toFixed(m < 600 ? 1 : 0)} h`);
const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString());

type Found = Student & { state: "self" | "friend" | "incoming" | "outgoing" | "none" };

const results: Record<string, string> = {
  sent: "Request sent.",
  accepted: "They had already asked you, so you are now friends.",
  exists: "You are already friends or a request is waiting.",
  not_found: "No student has that Player ID.",
  self: "That is your own Player ID.",
  closed: "This student is not taking friend requests right now.",
  limit: tr("Too many requests for now. Wait a few minutes, or cancel some that are waiting."),
};
const toCard = (s: Student): Card => ({ ...s, created_at: s.member_since, is_admin: false });
const lookOf = (s: Student) => studentLook(s.avatar, s.gender);
const details = (s: Student) => [`Year ${s.academic_year}`, s.university].filter(Boolean).join(" · ");

const askedTab = () => {
  const t = sessionStorage.getItem(friendsTabKey);
  return t === "add" || t === "ranking" || t === "duels" ? t : null;
};

export function Friends({ start = "friends" }: { start?: "friends" | "ranking" }) {
  const account = useContext(CardContext),
    requests = useContext(RequestsContext),
    [tab, setTab] = useState<"friends" | "add" | "feed" | "duels" | "ranking" | "privacy">(() => askedTab() ?? start),
    [list, setList] = useState<Friend[] | null>(null),
    [found, setFound] = useState<Found | null>(null),
    [open, setOpen] = useState<Friend | null>(null),
    [more, setMore] = useState<Friend | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [copied, setCopied] = useState(false),
    [busy, setBusy] = useState(false),
    [stats, setStats] = useState(new Map<string, Stats>());

  const load = useCallback(async () => {
    if (!supabase) return;
    const [{ data, error }, extra] = await Promise.all([supabase.rpc("friends"), supabase.rpc("friend_stats")]);
    if (error) setError("Could not load your friends. Check your connection and try again.");
    else setList(data as Friend[]);
    if (Array.isArray(extra.data)) setStats(new Map((extra.data as Stats[]).map((x) => [x.id, x])));
    requests.refresh();
  }, [requests.refresh]);
  useEffect(() => {
    load();
    const again = () => { load(); };
    addEventListener(SOCIAL_EVENT, again);
    return () => removeEventListener(SOCIAL_EVENT, again);
  }, [load]);

  useEffect(() => {
    // Cleared here, not while rendering: React can throw a first render away and would then lose the tab.
    const go = () => { const t = askedTab(); if (t) setTab(t); sessionStorage.removeItem(friendsTabKey); };
    go();
    addEventListener(friendsTabKey, go);
    return () => removeEventListener(friendsTabKey, go);
  }, []);

  const duels = useContext(RequestsContext).duels.length;
  const titles = useTitles((list ?? []).filter((f) => f.state === "friend").map((f) => f.id));
  if (!supabase || !account)
    return <Empty>{tr("Friends need a student account. Sign in to add friends by Player ID.")}</Empty>;
  const db = supabase, myId = playerId(account.card.student_no);

  async function act(run: () => PromiseLike<{ data: unknown; error: unknown }>, done?: (data: unknown) => string, other?: string) {
    setBusy(true);
    setError("");
    setNotice("");
    const { data, error } = await run();
    if (error) setError("That did not go through. Try again.");
    else { poke(other); if (done) setNotice(done(data)); }
    await load();
    setBusy(false);
  }

  async function find(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFound(null);
    setNotice("");
    // Accepts MQ-000123, mq000123 or 123.
    const match = /^\s*(?:mq-?)?0*(\d{1,12})\s*$/i.exec(String(new FormData(e.currentTarget).get("code") ?? ""));
    if (!match) return setError("Enter a Player ID like MQ-000123.");
    setBusy(true);
    setError("");
    const { data, error } = await db.rpc("friend_lookup", { code: Number(match[1]) });
    setBusy(false);
    if (error) return setError("Could not search right now. Try again.");
    const [student] = data as Found[];
    if (student) setFound(student);
    else setError(results.not_found);
  }

  const send = (s: Found) =>
    act(() => db.rpc("friend_request", { code: s.student_no }), (r) => {
      setFound({ ...s, state: r === "accepted" ? "friend" : "outgoing" });
      return results[r as string] ?? tr("Done.");
    }, s.id);
  const remove = (f: Student) => act(() => db.rpc("friend_remove", { other: f.id }), undefined, f.id);
  const block = (f: Student) => act(() => db.rpc("block_student", { other: f.id }), () => `${f.full_name} is blocked. Unblock them in Privacy.`);
  const accept = (f: Student) => act(() => db.rpc("friend_accept", { other: f.id }), undefined, f.id);

  const group = (state: Friend["state"]) => list?.filter((f) => f.state === state) ?? [];
  const friends = group("friend"), incoming = group("incoming"), outgoing = group("outgoing");
  useEffect(() => { bumpMax(localStorage, "friends", friends.length); }, [friends.length]);

  return (
    <div className="friends">
      <div className="friends-hero">
        <div>
          <small>{tr("Your Player ID")}</small>
          <button className="friends-id" title={tr("Copy your Player ID")}
            onClick={() => navigator.clipboard?.writeText(myId).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {})}>
            {myId} {copied ? <Check /> : <Copy />}
          </button>
          <p>{tr("Share it so classmates can add you.")}</p>
        </div>
        <dl>
          <div><dt>{tr("Friends")}</dt><dd>{friends.length}</dd></div>
          <div><dt>{tr("Requests")}</dt><dd>{incoming.length}</dd></div>
        </dl>
      </div>

      <div className="friends-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "friends"} onClick={() => setTab("friends")}>
          <Users /> {tr("Friends")} <b>{friends.length}</b>
        </button>
        <button role="tab" aria-selected={tab === "add"} onClick={() => setTab("add")}>
          <UserPlus /> Add friend {incoming.length > 0 && <b className="friends-alert">{incoming.length}</b>}
        </button>
        <button role="tab" aria-selected={tab === "feed"} onClick={() => setTab("feed")}>
          <Pulse /> {tr("Activity")}
        </button>
        <button role="tab" aria-selected={tab === "duels"} onClick={() => setTab("duels")}>
          <Swords /> Challenges {duels > 0 && <b className="friends-alert">{duels}</b>}
        </button>
        <button role="tab" aria-selected={tab === "ranking"} onClick={() => setTab("ranking")}>
          <Trophy /> {tr("Leaderboard")}
        </button>
        <button role="tab" aria-selected={tab === "privacy"} onClick={() => setTab("privacy")}>
          <Shield /> {tr("Privacy")}
        </button>
      </div>

      {error && <p className="account-error" role="alert">{error}</p>}
      {notice && <p className="friends-notice" role="status">{notice}</p>}

      {tab === "ranking" ? (
        <Teams />
      ) : tab === "duels" ? (
        <Challenges />
      ) : tab === "feed" ? (
        <Activity />
      ) : tab === "privacy" ? (
        <Privacy changed={load} />
      ) : !list ? (
        !error && <Skeleton label={tr("Loading friends…")} />
      ) : tab === "friends" ? (
        friends.length ? (
          <div className="friends-grid" role="tabpanel">
            {friends.map((f) => (
              <button key={f.id} className="friend-tile" onClick={() => setOpen(f)} title={`Open ${f.full_name}'s student card`}>
                <span className="friend-tile-art">
                  <Portrait student={f} />
                  {stats.get(f.id)?.level != null && <b className="friend-level">LV {stats.get(f.id)!.level}</b>}
                  {online(stats.get(f.id)) && <i className="friend-online" aria-label={tr("Online")} />}
                </span>
                <b>{f.full_name}</b>
                {titles[f.id] && <small className="student-title">🏆 {titles[f.id]}</small>}
                <span className="friend-id">{playerId(f.student_no)}</span>
                <small>{details(f)}</small>
                <span className="friend-meta">
                  {seen(stats.get(f.id)) && <span className={online(stats.get(f.id)) ? "on" : ""}>{seen(stats.get(f.id))}</span>}
                  {stats.get(f.id)?.week_minutes != null && <span>{hours(stats.get(f.id)!.week_minutes)} this week</span>}
                  {(stats.get(f.id)?.streak ?? 0) > 0 && <span>🔥 {stats.get(f.id)!.streak}</span>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="friends-empty" role="tabpanel">
            <Users />
            <p>{tr("No friends yet.")}</p>
            <button className="friends-primary" onClick={() => setTab("add")}><UserPlus /> {tr("Add your first friend")}</button>
          </div>
        )
      ) : (
        <div className="friends-add" role="tabpanel">
          <form className="friends-search" onSubmit={find}>
            <Search />
            <input name="code" placeholder={tr("Friend's Player ID, e.g. MQ-000123")} aria-label={tr("Friend's Player ID")} autoComplete="off" required
              onChange={() => { setFound(null); setError(""); }} />
            <button className="friends-primary" disabled={busy}>{tr("Find")}</button>
          </form>
          {found && (
            <Row student={found} onOpen={() => setOpen({ ...found, state: "friend", since: "" })}>
              {found.state === "none" && <button className="friends-primary" disabled={busy} onClick={() => send(found)}><UserPlus /> {tr("Send request")}</button>}
              {found.state === "incoming" && <button className="friends-primary" disabled={busy} onClick={() => accept(found).then(() => setFound({ ...found, state: "friend" }))}><Check /> {tr("Accept their request")}</button>}
              {found.state === "outgoing" && <span className="friend-state">{tr("Request sent")}</span>}
              {found.state === "friend" && <span className="friend-state">{tr("Already friends")}</span>}
              {found.state === "self" && <span className="friend-state">{tr("This is you")}</span>}
            </Row>
          )}
          {incoming.length > 0 && (
            <section>
              <h3>{tr("Requests for you")}</h3>
              {incoming.map((f) => (
                <Row key={f.id} student={f} onOpen={() => setOpen(f)}>
                  <button className="friends-primary" disabled={busy} onClick={() => accept(f)}><Check /> {tr("Accept")}</button>
                  <button disabled={busy} onClick={() => remove(f)}><X /> {tr("Decline")}</button>
                  <button disabled={busy} onClick={() => block(f)} title={tr("Block: they can no longer find or request you")}><Ban /> {tr("Block")}</button>
                </Row>
              ))}
            </section>
          )}
          {outgoing.length > 0 && (
            <section>
              <h3>{tr("Sent requests")}</h3>
              {outgoing.map((f) => (
                <Row key={f.id} student={f} onOpen={() => setOpen(f)}>
                  <span className="friend-state">{tr("Waiting")}</span>
                  <button disabled={busy} onClick={() => remove(f)}><X /> {tr("Cancel")}</button>
                </Row>
              ))}
            </section>
          )}
        </div>
      )}

      {more && <StudentView id={more.id} studentNo={more.student_no} name={more.full_name} close={() => setMore(null)} />}
      {open && (
        <Modal title={open.full_name} close={() => setOpen(null)}>
          <StudentCard card={toCard(open)} look={lookOf(open)} level={stats.get(open.id)?.level ?? undefined} />
          {open.state === "friend" && open.since && <Compare name={open.full_name} them={stats.get(open.id)} />}
          {open.state === "friend" && open.since && (
            <div className="split friends-card-foot">
              <small>Friends since {new Date(open.since).toLocaleDateString()}</small>
              <span className="friend-actions">
                <button onClick={() => { sessionStorage.setItem(VISIT_KEY, open.id); location.hash = "my-hospital"; }}><Hospital /> {tr("Visit hospital")}</button>
                <button onClick={() => { setMore(open); setOpen(null); }}><BookOpen /> {tr("Books and archive")}</button>
                <button disabled={busy} onClick={() => block(open).then(() => setOpen(null))} title={tr("Block: they can no longer find or request you")}><Ban /> {tr("Block")}</button>
                <button disabled={busy} onClick={() => remove(open).then(() => setOpen(null))}><X /> {tr("Remove friend")}</button>
              </span>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function Portrait({ student }: { student: Student }) {
  const look = useMemo(() => lookOf(student), [student.avatar]);
  return <canvas className="friend-portrait" ref={useBust(look)} role="img" aria-label="" style={sharedBackground(student.avatar)} />;
}

function Row({ student: s, onOpen, children }: { student: Student; onOpen: () => void; children: ReactNode }) {
  return (
    <article className="friend">
      <button className="friend-who" onClick={onOpen} title={`Open ${s.full_name}'s student card`}>
        <Portrait student={s} />
        <span>
          <b>{s.full_name}</b>
          <small><span className="friend-id">{playerId(s.student_no)}</span> · {details(s)}</small>
        </span>
      </button>
      <div className="friend-actions">{children}</div>
    </article>
  );
}

// The friend's numbers beside yours (yours from this browser, as the app saves them).
function Compare({ name, them }: { name: string; them?: Stats }) {
  const me = snapshot(localStorage), accuracy = (c?: number | null, q?: number | null) => (c == null || !q ? "—" : `${Math.round((c / q) * 100)}%`);
  const rows: [string, string, string][] = [
    ["Level", n(them?.level), n(me.level)],
    ["XP", n(them?.xp), n(me.xp)],
    ["Study this week", hours(them?.week_minutes), "—"],
    ["Total study", hours(them?.study_minutes), hours(me.study_minutes)],
    ["Questions answered", n(them?.questions), n(me.questions)],
    ["Accuracy", accuracy(them?.correct, them?.questions), accuracy(me.correct, me.questions)],
    ["Streak", them?.streak == null ? "—" : `${them.streak} d`, `${me.streak} d`],
    ["Monsters defeated", n(them?.bosses), n(me.bosses)],
  ];
  return (
    <section className="friend-compare">
      <h3>{tr("Compare stats")}</h3>
      <table>
        <thead><tr><th /><th>{name}</th><th>{tr("You")}</th></tr></thead>
        <tbody>{rows.map(([k, a, b]) => <tr key={k}><th>{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
      </table>
      {them?.xp == null && <small>{name} keeps statistics private.</small>}
    </section>
  );
}
