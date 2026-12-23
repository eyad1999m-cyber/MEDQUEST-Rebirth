import { useCallback, useContext, useEffect, useState, type FormEvent } from "react";
import { RequestsContext } from "./requests";
import { Check, LogOut, Plus, Trash2, UserPlus, UserRound, Users } from "lucide-react";
import { supabase } from "./client";
import { poke } from "./poke";
import { Leaderboard } from "./Leaderboard";
import { bumpMax } from "../achievements/engine.ts";
import { tr } from "../i18n";

// Teams (migration 0012): private leaderboards a student makes and invites friends into.
type Team = { id: string; name: string; mine: boolean; joined: boolean; members: number; invited_by: string | null };
type Friend = { id: string; full_name: string; state: string };

export function Teams() {
  const [teams, setTeams] = useState<Team[]>([]),
    [current, setCurrent] = useState(""),
    [making, setMaking] = useState(false),
    [inviting, setInviting] = useState(false),
    [friends, setFriends] = useState<Friend[]>([]),
    [notice, setNotice] = useState(""),
    badges = useContext(RequestsContext),
    [sent, setSent] = useState<string[]>([]);
  const load = useCallback(() => {
    supabase?.rpc("my_teams").then(({ data }) => setTeams((data ?? []) as Team[]));
  }, []);
  useEffect(load, [load]);
  useEffect(() => { bumpMax(localStorage, "teams", teams.filter((t) => t.joined).length); }, [teams]);
  const joined = teams.filter((t) => t.joined), invites = teams.filter((t) => !t.joined),
    team = joined.find((t) => t.id === current);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!supabase || !name) return;
    const { data, error } = await supabase.rpc("team_create", { team_name: name });
    if (error) return setNotice(error.message.includes("limit") ? tr("You can own up to 5 teams.") : tr("Could not make the team. Try again."));
    setMaking(false); setNotice(""); setCurrent(data as string); load();
  }
  async function respond(id: string, accept: boolean) {
    await supabase?.rpc("team_respond", { team: id, accept });
    if (accept) setCurrent(id);
    load(); badges.refresh();
  }
  async function leave() {
    if (!team || !confirmLeave(team)) return;
    await supabase?.rpc("team_leave", { team: team.id });
    setCurrent(""); load();
  }
  async function openInvite() {
    setInviting(!inviting);
    const { data } = (await supabase?.rpc("friends")) ?? {};
    setFriends(((data ?? []) as Friend[]).filter((f) => f.state === "friend"));
  }
  async function invite(f: Friend) {
    if (!supabase || !team) return;
    const { data } = await supabase.rpc("team_invite", { team: team.id, friend: f.id });
    if (data === "sent") poke(f.id);
    if (data === "sent" || data === "already") setSent([...sent, f.id]);
    setNotice({ sent: `Invitation sent to ${f.full_name}.`, already: `${f.full_name} is already in or invited.`, full: tr("This team is full (20)."), not_friend: tr("You can only invite friends.") }[data as string] ?? tr("Could not send. Try again."));
  }

  return (
    <div className="teams">
      {invites.map((t) => (
        <div key={t.id} className="team-invite" role="status">
          <span className="team-invite-icon"><Users /></span>
          <span className="team-invite-text"><small>{tr("Team invitation")}</small><span><b>{t.invited_by ?? "A friend"}</b> {tr("invited you to")} <b>{t.name}</b></span></span>
          <button className="friends-primary" onClick={() => respond(t.id, true)}>{tr("Join")}</button>
          <button className="account-secondary" onClick={() => respond(t.id, false)}>{tr("Decline")}</button>
        </div>
      ))}
      <section className="team-hub">
        <div className="team-bar" role="tablist" aria-label={tr("Leaderboards")}>
          <button role="tab" aria-selected={!team} onClick={() => setCurrent("")}><UserRound /> {tr("All friends")}</button>
          {joined.map((t) => (
            <button key={t.id} role="tab" aria-selected={team?.id === t.id} onClick={() => { setCurrent(t.id); setInviting(false); }}>
              <Users /> {t.name} <small>{t.members}</small>
            </button>
          ))}
          <button className="team-new" aria-expanded={making} onClick={() => setMaking(!making)}><Plus /> {tr("New team")}</button>
        </div>
        {making && (
          <form className="friends-search team-form" onSubmit={create}>
            <input name="name" maxLength={30} placeholder={tr("Team name, e.g. Night owls")} aria-label={tr("Team name")} autoFocus required />
            <button className="friends-primary">{tr("Create")}</button>
          </form>
        )}
        <div className="team-head">
          <span className="team-crest">{team ? team.name.slice(0, 1).toUpperCase() : <UserRound />}</span>
          <span className="team-title">
            <b>{team ? team.name : tr("All friends")}</b>
            <small>{team ? `${team.members} ${team.members === 1 ? "member" : "members"} · private team${team.mine ? " · you own it" : ""}` : "You and every friend who shares their board"}</small>
          </span>
          {team && (
            <span className="team-actions">
              <button className="friends-primary" aria-expanded={inviting} onClick={openInvite}><UserPlus /> {tr("Invite")}</button>
              <button className="team-leave" onClick={leave} title={team.mine ? "Delete team" : "Leave team"} aria-label={team.mine ? "Delete team" : "Leave team"}>{team.mine ? <Trash2 /> : <LogOut />}</button>
            </span>
          )}
        </div>
        {inviting && team && (
          <div className="team-pick" aria-label={tr("Invite friends")}>
            {friends.length ? friends.map((f) => (
              <button key={f.id} className={sent.includes(f.id) ? "sent" : ""} disabled={sent.includes(f.id)} onClick={() => invite(f)}>
                <span>{f.full_name}</span><b>{sent.includes(f.id) ? <><Check /> {tr("Sent")}</> : <><UserPlus /> {tr("Invite")}</>}</b>
              </button>
            )) : <small>{tr("Add friends first, then invite them here.")}</small>}
          </div>
        )}
        {notice && <p className="team-notice" role="status">{notice}</p>}
      </section>
      <Leaderboard key={team?.id ?? "friends"} team={team?.id} />
    </div>
  );
}

const confirmLeave = (t: Team) => window.confirm(t.mine ? `Delete ${t.name} for everyone?` : `Leave ${t.name}?`);
