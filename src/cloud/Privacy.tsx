import { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { Empty, Skeleton } from "../ui";
import { supabase } from "./client";
import { playerId } from "./card";
import { tr } from "../i18n";
import { packBooks, SHARE_BOOKS } from "./sharedBooks";

// Privacy choices on the student's own profile row (migration 0006). The database enforces them;
// this only edits them.
type Choice = "me" | "friends" | "everyone";
type Settings = { show_stats: Choice; show_battles: Choice; show_activity: Choice; show_online: Choice; show_hospital: Choice; show_books: Choice; show_archive: Choice; allow_requests: boolean; show_ranking: boolean; show_friend_board: boolean; hide_name: boolean };
type Blocked = { id: string; student_no: number; full_name: string | null };
const labels: Record<Choice, string> = { me: tr("Only me"), friends: tr("Friends"), everyone: tr("Everyone") };
const sections: [keyof Settings, string, string, Choice[]][] = [
  ["show_stats", "Statistics", "Level, XP, study hours, accuracy and streak", ["me", "friends", "everyone"]],
  ["show_battles", "Battle record", "Monsters defeated and battle results. Every student can see your books unless this is Only me", ["me", "friends", "everyone"]],
  ["show_activity", "Activity", "Your milestones in your friends' feed", ["me", "friends"]],
  ["show_online", "Online status", "Online now and last active", ["me", "friends"]],
  ["show_hospital", "Hospital", "Visits to your hospital and its upgrades", ["me", "everyone"]],
  ["show_books", "Books", "Titles and topics of your Library books from your student card. Files are never shared", ["me", "everyone"]],
  ["show_archive", "Patient archive", "Your past patients from your student card", ["me", "everyone"]],
];

export function Privacy({ changed }: { changed: () => void }) {
  const [settings, setSettings] = useState<Settings | null>(null),
    [blocked, setBlocked] = useState<Blocked[]>([]),
    [userId, setUserId] = useState(""),
    [note, setNote] = useState("");

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    db.auth.getSession().then(async ({ data }) => {
      const id = data.session?.user.id;
      if (!id) return;
      setUserId(id);
      const [own, list] = await Promise.all([
        db.from("profiles").select("show_stats, show_battles, show_activity, show_online, show_hospital, show_books, show_archive, allow_requests, show_ranking, show_friend_board, hide_name").eq("id", id).single<Settings>(),
        db.rpc("blocked_students"),
      ]);
      if (own.error) setNote("Could not load your privacy settings. Try again.");
      else setSettings(own.data);
      if (Array.isArray(list.data)) setBlocked(list.data as Blocked[]);
    });
  }, []);

  if (!supabase) return null;
  const db = supabase;
  if (!settings) return note ? <p className="account-error" role="alert">{note}</p> : <Skeleton label={tr("Loading privacy…")} />;

  async function save(next: Partial<Settings>) {
    const before = settings!;
    setSettings({ ...before, ...next });
    setNote("");
    // Book titles go up only while they are shared, and are cleared when hidden again.
    const books = next.show_books ? { books: next.show_books === "me" ? [] : packBooks(localStorage) } : {};
    const { error } = await db.from("profiles").update({ ...next, ...books }).eq("id", userId);
    if (!error && next.show_books) localStorage.setItem(SHARE_BOOKS, next.show_books);
    if (error) { setSettings(before); setNote("Could not save. Try again."); }
    else setNote("Saved.");
  }
  async function unblock(b: Blocked) {
    const { error } = await db.rpc("unblock_student", { other: b.id });
    if (error) return setNote("Could not unblock. Try again.");
    setBlocked(blocked.filter((x) => x.id !== b.id));
    changed();
  }

  return (
    <div className="privacy" role="tabpanel">
      <p className="privacy-lead">Choose who sees each part of your profile. Your student card (name, Player ID, year, university, doctor) stays visible so classmates can find you.</p>
      {sections.map(([key, title, hint, choices]) => (
        <fieldset key={key} className="privacy-row">
          <legend><b>{tr(title)}</b><small>{tr(hint)}</small></legend>
          <div className="privacy-choices">
            {choices.map((c) => (
              <button key={c} type="button" aria-pressed={settings[key] === c} onClick={() => save({ [key]: c })}>{labels[c]}</button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset className="privacy-row">
        <legend><b>{tr("Friend requests")}</b><small>{tr("Let students send you requests by Player ID")}</small></legend>
        <div className="privacy-choices">
          <button type="button" aria-pressed={settings.allow_requests} onClick={() => save({ allow_requests: true })}>{tr("On")}</button>
          <button type="button" aria-pressed={!settings.allow_requests} onClick={() => save({ allow_requests: false })}>{tr("Off")}</button>
        </div>
      </fieldset>
      <fieldset className="privacy-row">
        <legend><b>{tr("Global leaderboard")}</b><small>{tr("Every student who studied is on the board. Hidden, you show as a black Doctor with no name or Player ID")}</small></legend>
        <div className="privacy-choices">
          <button type="button" aria-pressed={settings.show_ranking} onClick={() => save({ show_ranking: true })}>{tr("Show me")}</button>
          <button type="button" aria-pressed={!settings.show_ranking} onClick={() => save({ show_ranking: false })}>{tr("Hide me")}</button>
        </div>
      </fieldset>
      <fieldset className="privacy-row">
        <legend><b>{tr("Name on the global leaderboard")}</b><small>{tr("Hidden, other students see you as Doctor, without your Player ID or look")}</small></legend>
        <div className="privacy-choices">
          <button type="button" aria-pressed={!settings.hide_name} onClick={() => save({ hide_name: false })}>{tr("Show my name")}</button>
          <button type="button" aria-pressed={settings.hide_name} onClick={() => save({ hide_name: true })}>{tr("Show Doctor")}</button>
        </div>
      </fieldset>
      <fieldset className="privacy-row">
        <legend><b>{tr("Friends leaderboard")}</b><small>{tr("Let your friends see your XP and study time on their friends board")}</small></legend>
        <div className="privacy-choices">
          <button type="button" aria-pressed={settings.show_friend_board} onClick={() => save({ show_friend_board: true })}>{tr("Show me")}</button>
          <button type="button" aria-pressed={!settings.show_friend_board} onClick={() => save({ show_friend_board: false })}>{tr("Hide me")}</button>
        </div>
      </fieldset>
      {note && <p className={note === "Saved." ? "friends-notice" : "account-error"} role="status">{note}</p>}
      <section>
        <h3>{tr("Blocked students")}</h3>
        {blocked.length ? blocked.map((b) => (
          <article key={b.id} className="friend">
            <span className="friend-who"><Ban /> <span><b>{b.full_name ?? "Student"}</b><small className="friend-id">{playerId(b.student_no)}</small></span></span>
            <div className="friend-actions"><button onClick={() => unblock(b)}>{tr("Unblock")}</button></div>
          </article>
        )) : <Empty>{tr("Nobody is blocked.")}</Empty>}
      </section>
    </div>
  );
}
