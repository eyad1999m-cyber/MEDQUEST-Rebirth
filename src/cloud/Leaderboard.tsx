import { useEffect, useMemo, useState } from "react";
import { Empty } from "../ui";
import { supabase } from "./client";
import { playerId } from "./card";
import { useBust } from "../avatar/StudentCard";
import { loadLook } from "../avatar/colors";

// Friends leaderboard (migration 0008): you and your friends, gains in the chosen period.
type Row = { id: string; student_no: number; full_name: string; avatar: Record<string, unknown>; me: boolean;
  xp: number; study_minutes: number; questions: number; bosses: number | null; streak: number };
const periods = { day: "Today", week: "This week", month: "This month", all: "All time" } as const;
const metrics = {
  xp: ["XP", (r: Row) => r.xp, (v: number) => `${v.toLocaleString()} XP`],
  study_minutes: ["Study hours", (r: Row) => r.study_minutes, (v: number) => `${(v / 60).toFixed(1)} h`],
  questions: ["Questions", (r: Row) => r.questions, (v: number) => v.toLocaleString()],
  bosses: ["Bosses defeated", (r: Row) => r.bosses ?? -1, (v: number) => (v < 0 ? "Hidden" : String(v))],
  streak: ["Streak", (r: Row) => r.streak, (v: number) => `🔥 ${v} d`],
} as const;
type Metric = keyof typeof metrics;

export function Leaderboard() {
  const [period, setPeriod] = useState<keyof typeof periods>("week"),
    [metric, setMetric] = useState<Metric>("xp"),
    [rows, setRows] = useState<Row[] | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!supabase) return;
    setRows(null);
    supabase.rpc("friends_leaderboard", { period }).then(({ data, error }) => {
      if (error) setError("Could not load the leaderboard. Try again.");
      else { setError(""); setRows(data as Row[]); }
    });
  }, [period]);
  const [label, value, show] = metrics[metric];
  const sorted = useMemo(() => [...(rows ?? [])].sort((a, b) => value(b) - value(a)), [rows, value]);
  return (
    <div className="board" role="tabpanel">
      <div className="board-filters">
        <div className="privacy-choices">
          {Object.entries(periods).map(([k, l]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k as keyof typeof periods)}>{l}</button>)}
        </div>
        <div className="privacy-choices">
          {Object.entries(metrics).map(([k, [l]]) => <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k as Metric)}>{l}</button>)}
        </div>
      </div>
      {error ? <p className="account-error" role="alert">{error}</p> : !rows ? <Empty>Loading leaderboard…</Empty> : sorted.length < 2 ? (
        <Empty>Add friends to see who studies most. Friends who keep statistics private are not ranked.</Empty>
      ) : (
        <ol className="board-list" aria-label={`${label}, ${periods[period].toLowerCase()}`}>
          {sorted.map((r, i) => <Place key={r.id} row={r} rank={i + 1} value={show(value(r))} />)}
        </ol>
      )}
    </div>
  );
}

function Place({ row, rank, value }: { row: Row; rank: number; value: string }) {
  const look = useMemo(() => loadLook({ getItem: () => JSON.stringify(row.avatar ?? {}) }), [row.avatar]);
  return (
    <li className={`board-row${row.me ? " me" : ""}${rank <= 3 ? ` top${rank}` : ""}`}>
      <b className="board-rank">{rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : rank}</b>
      <canvas className="friend-portrait" ref={useBust(look)} role="img" aria-label="" />
      <span className="board-who"><b>{row.me ? "You" : row.full_name}</b><small className="friend-id">{playerId(row.student_no)}</small></span>
      <b className="board-value">{value}</b>
    </li>
  );
}
