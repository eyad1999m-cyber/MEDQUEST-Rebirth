import { useCallback, useContext, useEffect, useState, type FormEvent } from "react";
import { RequestsContext } from "./requests";
import { supabase } from "./client";
import { Leaderboard } from "./Leaderboard";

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
    badges = useContext(RequestsContext);
  const load = useCallback(() => {
    supabase?.rpc("my_teams").then(({ data }) => setTeams((data ?? []) as Team[]));
  }, []);
  useEffect(load, [load]);
  const joined = teams.filter((t) => t.joined), invites = teams.filter((t) => !t.joined),
    team = joined.find((t) => t.id === current);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!supabase || !name) return;
    const { data, error } = await supabase.rpc("team_create", { team_name: name });
    if (error) return setNotice(error.message.includes("limit") ? "You can own up to 5 teams." : "Could not make the team. Try again.");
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
    setNotice({ sent: `Invitation sent to ${f.full_name}.`, already: `${f.full_name} is already in or invited.`, full: "This team is full (20).", not_friend: "You can only invite friends." }[data as string] ?? "Could not send. Try again.");
  }

  return (
    <div className="teams">
      {invites.map((t) => (
        <div key={t.id} className="team-invite" role="status">
          <span><b>{t.invited_by ?? "A friend"}</b> invited you to the team <b>{t.name}</b></span>
          <button className="friends-primary" onClick={() => respond(t.id, true)}>Join</button>
          <button className="account-secondary" onClick={() => respond(t.id, false)}>Decline</button>
        </div>
      ))}
      <div className="team-bar" role="tablist" aria-label="Leaderboards">
        <button role="tab" aria-selected={!team} onClick={() => setCurrent("")}>All friends</button>
        {joined.map((t) => (
          <button key={t.id} role="tab" aria-selected={team?.id === t.id} onClick={() => { setCurrent(t.id); setInviting(false); }}>
            {t.name} <small>{t.members}</small>
          </button>
        ))}
        <button className="team-new" onClick={() => setMaking(!making)}>+ New team</button>
      </div>
      {making && (
        <form className="friends-search team-form" onSubmit={create}>
          <input name="name" maxLength={30} placeholder="Team name, e.g. Night owls" aria-label="Team name" autoFocus required />
          <button className="friends-primary">Create</button>
        </form>
      )}
      {team && (
        <div className="team-actions">
          <button className="friends-primary" aria-expanded={inviting} onClick={openInvite}>Invite friends</button>
          <button className="account-secondary" onClick={leave}>{team.mine ? "Delete team" : "Leave team"}</button>
        </div>
      )}
      {inviting && team && (
        <div className="board-pick" aria-label="Invite friends">
          {friends.length ? friends.map((f) => (
            <label key={f.id}><span>{f.full_name}</span><button className="account-secondary" onClick={() => invite(f)}>Invite</button></label>
          )) : <small>Add friends first, then invite them here.</small>}
        </div>
      )}
      {notice && <p className="team-notice" role="status">{notice}</p>}
      <Leaderboard key={team?.id ?? "friends"} team={team?.id} />
    </div>
  );
}

const confirmLeave = (t: Team) => window.confirm(t.mine ? `Delete ${t.name} for everyone?` : `Leave ${t.name}?`);
