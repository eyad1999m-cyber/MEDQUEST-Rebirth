import { useCallback, useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import { Swords } from "lucide-react";
import { Empty, Modal, Skeleton } from "../ui";
import { supabase } from "./client";
import { poke, SOCIAL_EVENT } from "./poke";
import { RequestsContext } from "./requests";
import { useBust } from "../avatar/StudentCard";
import { loadLook, studentLook } from "../avatar/colors";
import { bumpMax } from "../achievements/engine.ts";
import { tr } from "../i18n";
import { trf } from "../hospital/words";

// Study challenges with a friend (migration 0015): more XP or study time over 1, 3 or 7 days.
type Challenge = { id: string; metric: "xp" | "study"; days: number; state: "incoming" | "outgoing" | "active" | "finished";
  ends_on: string | null; other_id: string; other_name: string; other_avatar: Record<string, unknown>; mine: number; theirs: number };
type Friend = { id: string; full_name: string; state: string };
const score = (m: Challenge["metric"], v: number) => (m === "xp" ? `${v.toLocaleString()} XP` : `${Math.floor(v / 60)}h ${String(v % 60).padStart(2, "0")}m`);
const left = (ends: string) => {
  const d = Math.round((new Date(`${ends}T00:00:00`).getTime() - Date.now()) / 3_600_000);
  return d >= 48 ? `${Math.floor(d / 24)}d ${d % 24}h left` : `${Math.max(0, d)}h left`;
};

// Why a student leaves a duel, and what they read after it. The answer stays on this screen.
const reasons = [
  ["I have an exam or I am busy", "Your exam comes first. Finish it, then come back for a rematch: the challenge will still be here."],
  ["The gap got too big", "A big gap only means they started earlier. Study 25 minutes today and the next one starts from zero for both of you."],
  ["The time was too long", "Try a 1-day challenge next time. Short races are easier to win, and every win counts."],
  ["I started it by mistake", "No problem. Pick the race and the length you like, and start again when you are ready."],
  ["Another reason", "Stopping once is not losing. Every page you studied stays with you. Come back stronger!"],
] as const;

export function Challenges() {
  const [list, setList] = useState<Challenge[] | null>(null),
    [friends, setFriends] = useState<Friend[]>([]),
    [making, setMaking] = useState(false),
    [notice, setNotice] = useState(""),
    [quit, setQuit] = useState<{ c: Challenge; why: number; step: "ask" | "busy" | "failed" | "done" } | null>(null),
    badges = useContext(RequestsContext);
  const load = useCallback(() => {
    supabase?.rpc("my_challenges").then(({ data }) => setList((data ?? []) as Challenge[]));
  }, []);
  useEffect(() => {
    if (!list) return;
    bumpMax(localStorage, "challenges", list.filter((c) => c.state === "active" || c.state === "finished").length);
    bumpMax(localStorage, "challenge.wins", list.filter((c) => c.state === "finished" && c.mine > c.theirs).length);
  }, [list]);
  useEffect(() => {
    const all = () => { load(); supabase?.rpc("friends").then(({ data }) => setFriends(((data ?? []) as Friend[]).filter((f) => f.state === "friend"))); };
    all();
    addEventListener(SOCIAL_EVENT, all);
    return () => removeEventListener(SOCIAL_EVENT, all);
  }, [load]);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { data } = (await supabase?.rpc("challenge_send", { friend: f.get("friend"), metric: f.get("metric"), days: Number(f.get("days")) })) ?? {};
    setNotice({ sent: tr("Challenge sent. It starts when they accept."), not_friend: tr("You can only challenge friends."), too_many: "You have 10 open challenges. Finish some first." }[data as string] ?? tr("Could not send. Try again."));
    if (data === "sent") { setMaking(false); load(); poke(String(f.get("friend"))); }
  }
  const act = async (fn: string, args: Record<string, unknown>, other?: string) => { await supabase?.rpc(fn, args); poke(other); load(); badges.refresh(); };
  async function leave() {
    if (!quit) return;
    setQuit({ ...quit, step: "busy" });
    await supabase?.rpc("challenge_remove", { challenge: quit.c.id });
    const { data } = (await supabase?.rpc("my_challenges")) ?? {}; // the call answers nothing: look whether it is gone
    const gone = !!data && !(data as Challenge[]).some((x) => x.id === quit.c.id);
    if (gone) { setList(data as Challenge[]); poke(quit.c.other_id); badges.refresh(); }
    setQuit({ ...quit, step: gone ? "done" : "failed" });
  }

  return (
    <div className="challenges" role="tabpanel">
      <div className="challenge-hero">
        <span className="challenge-hero-icon"><Swords /></span>
        <span><b>{tr("Study duels")}</b><small>{tr("Challenge a friend: who earns more XP or studies longer before the time runs out.")}</small></span>
        <button className="friends-primary" aria-expanded={making} onClick={() => setMaking(!making)} disabled={!friends.length}>{tr("New challenge")}</button>
      </div>
      {making && (
        <form className="challenge-form" onSubmit={send}>
          <label>{tr("Friend")}<select name="friend" required>{friends.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select></label>
          <label>{tr("Race for")}<select name="metric"><option value="xp">{tr("Most XP")}</option><option value="study">{tr("Most study time")}</option></select></label>
          <label>{tr("Length")}<select name="days" defaultValue="3"><option value="1">{tr("1 day")}</option><option value="3">{tr("3 days")}</option><option value="7">{tr("7 days")}</option></select></label>
          <button className="friends-primary">{tr("Send challenge")}</button>
        </form>
      )}
      {notice && <p className="team-notice" role="status">{notice}</p>}
      {!list ? <Skeleton label={tr("Loading challenges…")} /> : !list.length ? (
        <Empty>{friends.length ? tr("No challenges yet. Start one and race a friend.") : tr("Add friends first, then challenge them here.")}</Empty>
      ) : (
        <ul className="duel-list">
          {list.map((c) => <Duel key={c.id} c={c} act={act} quit={() => setQuit({ c, why: -1, step: "ask" })} />)}
        </ul>
      )}
      {quit && (
        <Modal title={quit.step === "done" ? tr("See you in the next round 💪") : tr("Leave this challenge?")} close={() => setQuit(null)}>
          {quit.step === "done" ? (
            <div className="duel-quit">
              <p>{tr(reasons[quit.why][1])}</p>
              <div className="duel-actions">
                <button className="friends-primary" onClick={() => { setQuit(null); setMaking(true); }}>{tr("New challenge")}</button>
                <button className="account-secondary" onClick={() => setQuit(null)}>{tr("Later")}</button>
              </div>
            </div>
          ) : (
            <div className="duel-quit">
              <p>{trf("It ends for you and {who}, and nobody wins.", { who: quit.c.other_name })}</p>
              <fieldset>
                <legend>{tr("Why are you leaving?")}</legend>
                {reasons.map(([why], i) => <label key={why}><input type="radio" name="why" checked={quit.why === i} onChange={() => setQuit({ ...quit, why: i })} /> {tr(why)}</label>)}
              </fieldset>
              {quit.step === "failed" && <p role="alert" className="team-notice">{tr("Could not leave. Try again.")}</p>}
              <div className="duel-actions">
                <button className="friends-primary" onClick={() => setQuit(null)}>{tr("Keep going")}</button>
                <button className="account-secondary" disabled={quit.why < 0 || quit.step === "busy"} onClick={leave}>{tr("Leave the challenge")}</button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function Duel({ c, act, quit }: { c: Challenge; quit: () => void; act: (fn: string, args: Record<string, unknown>, other?: string) => void }) {
  const look = useMemo(() => studentLook(c.other_avatar), [c.other_avatar]),
    mineLook = useMemo(() => loadLook(localStorage), []);
  const total = c.mine + c.theirs, lead = c.mine === c.theirs ? "tie" : c.mine > c.theirs ? "me" : "them";
  const status = c.state === "incoming" ? `${c.other_name} challenged you` : c.state === "outgoing" ? `Waiting for ${c.other_name}` :
    c.state === "active" ? (lead === "tie" ? "All square" : lead === "me" ? "You are ahead" : `${c.other_name} is ahead`) :
    lead === "tie" ? "Draw" : lead === "me" ? "You won! 🏆" : `${c.other_name} won`;
  return (
    <li className={`duel ${c.state} lead-${lead}`}>
      <div className="duel-top">
        <small>{c.metric === "xp" ? "Most XP" : "Most study time"} · {c.days} {c.days === 1 ? "day" : "days"}</small>
        <b>{status}</b>
        <small>{c.state === "active" && c.ends_on ? left(c.ends_on) : c.state === "finished" ? "Finished" : "Starts when accepted"}</small>
      </div>
      <div className="duel-vs">
        <span className="duel-side"><canvas className="friend-portrait" ref={useBust(mineLook)} role="img" aria-label="" /><b>{tr("You")}</b><small>{score(c.metric, c.mine)}</small></span>
        <span className="duel-mark">{tr("VS")}</span>
        <span className="duel-side"><canvas className="friend-portrait" ref={useBust(look)} role="img" aria-label="" /><b>{c.other_name}</b><small>{score(c.metric, c.theirs)}</small></span>
      </div>
      {(c.state === "active" || c.state === "finished") && (
        <div className="duel-bar" aria-hidden><i style={{ width: `${total ? (c.mine / total) * 100 : 50}%` }} /></div>
      )}
      <div className="duel-actions">
        {c.state === "incoming" && <>
          <button className="friends-primary" onClick={() => act("challenge_respond", { challenge: c.id, accept: true }, c.other_id)}>{tr("Accept")}</button>
          <button className="account-secondary" onClick={() => act("challenge_respond", { challenge: c.id, accept: false }, c.other_id)}>{tr("Decline")}</button>
        </>}
        {c.state === "outgoing" && <button className="account-secondary" onClick={() => act("challenge_remove", { challenge: c.id }, c.other_id)}>{tr("Withdraw")}</button>}
        {c.state === "active" && <button className="account-secondary" onClick={quit}>{tr("Leave")}</button>}
        {c.state === "finished" && <button className="account-secondary" onClick={() => act("challenge_remove", { challenge: c.id })}>{tr("Clear")}</button>}
      </div>
    </li>
  );
}
