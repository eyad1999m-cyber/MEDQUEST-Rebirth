import { useContext, useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ExternalLink, Gauge, Moon, Star, UserCog, Users } from "lucide-react";
import { CardContext, playerId } from "./cloud/card";
import { supabase } from "./cloud/client";
import { Empty, Modal, Skeleton } from "./ui";
import { tr } from "./i18n";
import "./admin.css";

type Overview = {
  counts: { total: number; now: number; day: number; week: number; month: number };
  db_bytes: number;
  days: { day: string; students: number }[];
  top: { student_no: number; full_name: string; last_active: string | null; days: number; minutes: number; xp: number }[];
};
// Supabase free plan, checked 2026-12-23. 300 active students is where cloud/pace.ts says to slow down.
const DB_LIMIT = 500, BUSY = 300;

/** The owner's page. The server refuses the numbers (0037) and the feedback (0024) to everyone else. */
export default function Admin() {
  if (!useContext(CardContext)?.card.is_admin) return <Empty>{tr("This page is for the admin only.")}</Empty>;
  return <div className="settings-grid"><Numbers /><FeedbackInbox /><Manage /></div>;
}

function Numbers() {
  const [data, setData] = useState<Overview | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { supabase?.rpc("admin_overview").then(({ data, error }) => (error ? setFailed(true) : setData(data as Overview))); }, []);
  // Phones show the last 7 days of the chart (admin.css).
  if (failed) return <article className="settings-sound"><p role="alert">{tr("Could not load the numbers. Try again later.")}</p></article>;
  if (!data) return <Skeleton label={tr("Loading students…")} />;
  const { counts, days, top } = data, most = Math.max(1, ...days.map((d) => d.students)), mb = Math.round(data.db_bytes / 1048576);
  return <>
    <article className="settings-sound adm-wide">
      <h3 className="row"><Users /> {tr("Active students")}</h3>
      <dl className="adm-tiles">
        {([["Online now", counts.now], ["Last 24 hours", counts.day], ["Last 7 days", counts.week], ["Last 30 days", counts.month], ["All accounts", counts.total]] as const)
          .map(([name, n]) => <div key={name}><dt>{tr(name)}</dt><dd>{n}</dd></div>)}
      </dl>
      <div className="adm-split" aria-hidden="true"><i style={{ flexGrow: counts.week }} /><i style={{ flexGrow: counts.total - counts.week }} /></div>
      <p className="adm-key"><span>{tr("Active, last 7 days")} <b>{counts.week}</b></span><span>{tr("Not active for 7 days")} <b>{counts.total - counts.week}</b></span></p>
      <h4>{tr("Students per day")}</h4>
      <ol className="adm-days">
        {days.map((d) => <li key={d.day}><b>{d.students}</b><i style={{ height: `${(d.students / most) * 90}px` }} /><small>{+d.day.slice(8)}/{+d.day.slice(5, 7)}</small></li>)}
      </ol>
    </article>
    <article className="settings-sound adm-wide">
      <h3>{tr("Most active, last 7 days")}</h3>
      {!top.length ? <p className="avatar-note">{tr("Nobody yet.")}</p> : <div className="adm-scroll"><table>
        <thead><tr><th>{tr("Student")}</th><th>{tr("Days")}</th><th>{tr("Study minutes")}</th><th>XP</th><th>{tr("Last seen")}</th></tr></thead>
        <tbody>{top.map((s) => <tr key={s.student_no}>
          <td><b dir="auto">{s.full_name}</b> <small>{playerId(s.student_no)}</small></td><td>{s.days}</td><td>{s.minutes}</td><td>{s.xp}</td>
          <td>{s.last_active ? new Date(s.last_active).toLocaleString() : "–"}</td>
        </tr>)}</tbody>
      </table></div>}
    </article>
    <Idle />
    <article className="settings-sound">
      <h3 className="row"><Gauge /> {tr("Free plan limits")}</h3>
      <label><span className="row">{tr("Active students in a day")} <b dir="ltr">{counts.day} / {BUSY}</b></span><progress max={BUSY} value={counts.day} /></label>
      <label><span className="row">{tr("Database size")} <b dir="ltr">{mb} / {DB_LIMIT} MB</b></span><progress max={DB_LIMIT} value={mb} /></label>
      <p className="avatar-note">{tr("Near 300 a day, slow the updates down. Near 80% of the database, plan the paid plan.")}</p>
      <p className="avatar-note">{tr("The 5 GB monthly traffic (Egress) shows only in Supabase, under Total Egress.")}</p>
      <a className="action" href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noopener noreferrer"><ExternalLink /> {tr("Open Supabase usage")}</a>
    </article>
  </>;
}

type Found = { student_no: number; full_name: string | null; last_active: string | null; created_at: string; is_admin: boolean };
/** Who has not opened the app for 7 days (up to 50), the longest away first. */
function Idle() {
  const [rows, setRows] = useState<Found[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { supabase?.rpc("admin_students", { q: "", idle: true }).then(({ data, error }) => (error ? setFailed(true) : setRows(data as Found[]))); }, []);
  return (
    <article className="settings-sound adm-wide">
      <h3 className="row"><Moon /> {tr("Not active for 7 days")}</h3>
      {failed && <p role="alert">{tr("Could not load the numbers. Try again later.")}</p>}
      {rows?.length === 0 && <p className="avatar-note">{tr("Everyone opened the app this week.")}</p>}
      {!!rows?.length && <div className="adm-scroll"><table>
        <thead><tr><th>{tr("Student")}</th><th>{tr("Last seen")}</th><th>{tr("Joined")}</th></tr></thead>
        <tbody>{rows.map((s) => <tr key={s.student_no}>
          <td><b dir="auto">{s.full_name ?? "–"}</b> <small>{playerId(s.student_no)}</small></td>
          <td>{s.last_active ? new Date(s.last_active).toLocaleDateString() : tr("Never")}</td><td>{new Date(s.created_at).toLocaleDateString()}</td>
        </tr>)}</tbody>
      </table></div>}
    </article>
  );
}

// Reset or remove one student (migration 0038). The server refuses non-admins, and any admin as the target.
function Manage() {
  const [rows, setRows] = useState<Found[] | null>(null), [failed, setFailed] = useState(false), [note, setNote] = useState("");
  const [act, setAct] = useState<{ kind: "reset" | "remove"; student: Found } | null>(null), [typed, setTyped] = useState(""), [state, setState] = useState<"" | "busy" | "error">("");
  const find = (q: string) => {
    supabase?.rpc("admin_students", { q }).then(({ data, error }) => { setFailed(!!error); if (!error) setRows(data as Found[]); });
  };
  const search = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setNote(""); find(String(new FormData(e.currentTarget).get("q"))); };
  const open = (kind: "reset" | "remove", student: Found) => { setTyped(""); setState(""); setNote(""); setAct({ kind, student }); };
  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    if (!act || !supabase) return;
    setState("busy");
    const { kind, student } = act, { error } = await supabase.rpc(kind === "reset" ? "admin_reset_student" : "admin_remove_student", { no: student.student_no });
    if (error) return setState("error");
    if (kind === "remove") setRows((all) => all && all.filter((s) => s !== student));
    setNote(`${playerId(student.student_no)} · ${tr(kind === "reset" ? "Done: reset to zero." : "Done: account removed.")}`);
    setAct(null);
  };
  return (
    <article className="settings-sound adm-wide">
      <details className="adm-fold" onToggle={(e) => e.currentTarget.open && !rows && find("")}>
        <summary className="row"><UserCog /> <h3>{tr("All accounts")}</h3> {rows && <small>{rows.length}</small>} <ChevronDown /></summary>
        <form className="row adm-search" onSubmit={search}>
          <input name="q" type="search" maxLength={80} aria-label={tr("Name or student number")} placeholder={tr("Name or student number")} />
          <button className="action">{tr("Search")}</button>
        </form>
        <p className="avatar-note">{tr("In order of student number, first to last. Search empty to see everyone again.")}</p>
        {note && <p role="status">{note}</p>}
        {failed && <p role="alert">{tr("Could not load the numbers. Try again later.")}</p>}
        {rows?.length === 0 && <p>{tr("No student found.")}</p>}
        {!!rows?.length && <div className="adm-scroll"><table>
          <thead><tr><th>{tr("Number")}</th><th>{tr("Student")}</th><th>{tr("Joined")}</th><th>{tr("Last seen")}</th><th /></tr></thead>
          <tbody>{rows.map((s) => <tr key={s.student_no}>
            <td>{s.student_no}</td>
            <td><b dir="auto">{s.full_name ?? "–"}</b></td>
            <td>{new Date(s.created_at).toLocaleDateString()}</td>
            <td>{s.last_active ? new Date(s.last_active).toLocaleDateString() : tr("Never")}</td>
            <td>{s.is_admin ? <small>{tr("Admin")}</small> : <span className="row adm-student">
              <button onClick={() => open("reset", s)}>{tr("Reset to zero")}</button>
              <button className="adm-remove" onClick={() => open("remove", s)}>{tr("Remove")}</button>
            </span>}</td>
          </tr>)}</tbody>
        </table></div>}
      </details>
      {act && (
        <Modal title={tr(act.kind === "reset" ? "Reset this student to zero" : "Remove this student")} close={() => setAct(null)}>
          <form className="adm-confirm" onSubmit={confirm}>
            <p><b dir="auto">{act.student.full_name ?? "–"}</b> · {playerId(act.student.student_no)}</p>
            <p>{tr(act.kind === "reset"
              ? "Level, XP, coins, hospital, prizes and study time go to zero. Books, flashcards and notes on the student's devices are deleted too. The account, card and friends stay."
              : "The account and everything saved on it are deleted. The student can still sign up again.")} <b>{tr("This cannot be undone.")}</b></p>
            <label>{tr("Type the student number to confirm:")} <b dir="ltr">{act.student.student_no}</b>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} inputMode="numeric" autoComplete="off" /></label>
            {state === "error" && <p role="alert">{tr("Could not confirm it. Search for the student to check, then try again.")}</p>}
            <div className="row">
              <button type="button" onClick={() => setAct(null)}>{tr("Cancel")}</button>
              <button className="action" disabled={state === "busy" || typed.trim() !== String(act.student.student_no)}>{state === "busy" ? tr("Working…") : tr(act.kind === "reset" ? "Reset to zero" : "Remove")}</button>
            </div>
          </form>
        </Modal>
      )}
    </article>
  );
}

type Row = { id: number; student_no: number | null; stars: number; message: string; created_at: string };
// The latest feedback.
function FeedbackInbox() {
  const [rows, setRows] = useState<Row[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    supabase.from("feedback").select("id, student_no, stars, message, created_at").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50)
      .then(({ data, error }) => (error ? setFailed(true) : setRows((data ?? []) as Row[])));
  }, []);
  const avg = rows?.length ? (rows.reduce((s, r) => s + r.stars, 0) / rows.length).toFixed(1) : "–";
  return (
    <article className="settings-sound feedback-inbox">
      <h3 className="row"><Star /> {tr("Feedback")} {rows && <small><span dir="ltr">{rows.length} · ★ {avg} / 5</span></small>}</h3>
      {failed && <p className="avatar-note">Could not load feedback (is migration 0024 applied?).</p>}
      {rows?.length === 0 && <p className="avatar-note">{tr("No feedback yet.")}</p>}
      {rows?.map((r) => (
        <div key={r.id} className="fb-row">
          <b aria-label={`${r.stars} of 5 stars`}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</b>
          <small>{r.student_no ? `${playerId(r.student_no)} · ` : ""}{new Date(r.created_at).toLocaleString()}</small>
          {r.message && <p dir="auto">{r.message}</p>}
        </div>
      ))}
    </article>
  );
}
