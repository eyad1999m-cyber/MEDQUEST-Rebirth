import { useEffect, useMemo, useState } from "react";
import { Empty, Skeleton } from "../ui";
import { supabase } from "./client";
import { playerId } from "./card";
import { useBust } from "../avatar/StudentCard";
import { loadLook } from "../avatar/colors";
import { useTitles } from "./awards";
import { sharedBackground } from "../shop/cosmetics";
import { StudentView } from "./StudentView";
import { tr } from "../i18n";

// Friends the student took off their board, kept on this device. New friends show up by default.
const hiddenKey = "medquest.board.hidden.v1";
const readHidden = (): string[] => { try { const v = JSON.parse(localStorage.getItem(hiddenKey) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

// Friends leaderboard (migration 0008): you and your friends, gains in the chosen period.
type Row = { id: string; student_no: number; full_name: string; avatar: Record<string, unknown>; me: boolean;
  xp: number; study_minutes: number; questions: number; bosses: number | null; streak: number };
const periods = { day: "Today", week: tr("This week"), month: tr("This month"), all: tr("All time") } as const;
const metrics = {
  xp: ["XP", (r: Row) => r.xp, (v: number) => `${v.toLocaleString()} XP`],
  study_minutes: ["Study hours", (r: Row) => r.study_minutes, (v: number) => `${(v / 60).toFixed(1)} h`],
  questions: ["Questions", (r: Row) => r.questions, (v: number) => v.toLocaleString()],
  bosses: ["Bosses defeated", (r: Row) => r.bosses ?? -1, (v: number) => (v < 0 ? "Hidden" : String(v))],
  streak: ["Streak", (r: Row) => r.streak, (v: number) => `🔥 ${v} d`],
} as const;
type Metric = keyof typeof metrics;

// With a team, shows that team's members (migration 0012), ranked by XP or study time only.
export function Leaderboard({ team }: { team?: string }) {
  const [period, setPeriod] = useState<keyof typeof periods>("week"),
    [metric, setMetric] = useState<Metric>("xp"),
    [rows, setRows] = useState<Row[] | null>(null),
    [error, setError] = useState(""),
    [hidden, setHidden] = useState(readHidden),
    [picking, setPicking] = useState(false),
    [open, setOpen] = useState<Row | null>(null);
  const toggle = (id: string) => {
    const next = hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id];
    setHidden(next);
    try { localStorage.setItem(hiddenKey, JSON.stringify(next)); } catch { /* storage blocked: choice lasts this visit */ }
  };
  useEffect(() => {
    if (!supabase) return;
    setRows(null);
    (team ? supabase.rpc("team_leaderboard", { team, period }) : supabase.rpc("friends_leaderboard", { period })).then(({ data, error }) => {
      if (error) setError("Could not load the leaderboard. Try again.");
      else { setError(""); setRows(data as Row[]); }
    });
  }, [period, team]);
  const shown = team ? (metric === "xp" || metric === "study_minutes" ? metric : "xp") : metric;
  const [label, value, show] = metrics[shown];
  const sorted = useMemo(() => (rows ?? []).filter((r) => team || r.me || !hidden.includes(r.id)).sort((a, b) => value(b) - value(a)), [rows, value, hidden]),
    titles = useTitles(sorted.map((r) => r.id));
  return (
    <div className="board" role="tabpanel">
      <div className="board-filters">
        <div className="privacy-choices">
          {Object.entries(periods).map(([k, l]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k as keyof typeof periods)}>{l}</button>)}
        </div>
        <div className="privacy-choices">
          {Object.entries(metrics).filter(([k]) => !team || k === "xp" || k === "study_minutes").map(([k, [l]]) => <button key={k} aria-pressed={shown === k} onClick={() => setMetric(k as Metric)}>{l}</button>)}
        </div>
        {!team && <div className="privacy-choices"><button aria-pressed={picking} onClick={() => setPicking(!picking)}>{tr("Choose friends")}</button></div>}
      </div>
      {picking && !team && rows && (
        <div className="board-pick" aria-label={tr("Friends on your leaderboard")}>
          {rows.filter((r) => !r.me).map((r) => (
            <label key={r.id}><input type="checkbox" checked={!hidden.includes(r.id)} onChange={() => toggle(r.id)} /> {r.full_name}</label>
          ))}
          {rows.length < 2 && <small>{tr("No friends to choose yet.")}</small>}
        </div>
      )}
      {error ? <p className="account-error" role="alert">{error}</p> : !rows ? <Skeleton label={tr("Loading leaderboard…")} /> : (
        <>
          <ol className="board-list" aria-label={`${label}, ${periods[period].toLowerCase()}`}>
            {sorted.map((r, i) => <Place key={r.id} row={r} rank={i + 1} value={show(value(r))} title={titles[r.id]} open={() => setOpen(r)} share={Math.max(0, value(r)) / Math.max(1, value(sorted[0]))} />)}
          </ol>
          {sorted.length < 2 && <Empty>{team ? tr("Invited friends show here once they join.") : tr("Add friends to race them here. Friends who hide themselves in Privacy are not shown.")}</Empty>}
        </>
      )}
      {open && <StudentView id={open.id} studentNo={open.student_no} name={open.me ? tr("You") : open.full_name} close={() => setOpen(null)} />}
    </div>
  );
}

function Place({ row, rank, value, title, share, open }: { row: Row; rank: number; value: string; title?: string; share: number; open: () => void }) {
  const look = useMemo(() => loadLook({ getItem: () => JSON.stringify(row.avatar ?? {}) }), [row.avatar]);
  return (
    <li className={`board-row${row.me ? " me" : ""}${rank <= 3 ? ` top${rank}` : ""}`} role="button" tabIndex={0} onClick={open} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") open(); }}>
      <b className="board-rank">{rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : rank}</b>
      <canvas className="friend-portrait" ref={useBust(look)} role="img" aria-label="" style={sharedBackground(row.avatar)} />
      <span className="board-who"><b>{row.me ? "You" : row.full_name}</b>{title && <small className="student-title">🏆 {title}</small>}<small className="friend-id">{playerId(row.student_no)}</small><span className="board-bar" aria-hidden><i style={{ width: `${Math.round(share * 100)}%` }} /></span></span>
      <b className="board-value">{value}</b>
    </li>
  );
}
