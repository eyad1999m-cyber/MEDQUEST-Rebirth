import { useEffect, useMemo, useState } from "react";
import { Empty } from "../ui";
import { supabase } from "./client";
import { playerId } from "./card";
import { useBust } from "../avatar/StudentCard";
import { loadLook } from "../avatar/colors";
import "./friends.css";

// Global leaderboard (migration 0009): top 50 students by XP or study time, plus your own place.
type Row = { id: string; student_no: number; full_name: string; avatar: Record<string, unknown>; level: number; value: number; rank: number; me: boolean };
const periods = { day: "Daily", week: "Weekly", month: "Monthly", all: "All-Time" } as const;
const metrics = { xp: "XP", study: "Study time" } as const;
const resets = { day: "Resets every day", week: "Resets every Saturday", month: "Resets on the 1st of each month", all: "All time, never resets" } as const;
const show = (metric: keyof typeof metrics, v: number) => (metric === "xp" ? `${v.toLocaleString()} XP` : `${(v / 60).toFixed(1)} h`);
// Badge by place, the same at every size of player base.
const badge = (rank: number) => (rank === 1 ? "Champion" : rank <= 3 ? "Elite" : rank <= 10 ? "Top 10" : rank <= 25 ? "Top 25" : rank <= 50 ? "Top 50" : "");

export function GlobalLeaderboard() {
  const [period, setPeriod] = useState<keyof typeof periods>("week"),
    [metric, setMetric] = useState<keyof typeof metrics>("xp"),
    [rows, setRows] = useState<Row[] | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!supabase) return;
    setRows(null);
    supabase.rpc("global_leaderboard", { period, metric }).then(({ data, error }) => {
      if (error) setError("Could not load the leaderboard. Try again.");
      else { setError(""); setRows(data as Row[]); }
    });
  }, [period, metric]);
  if (!supabase) return <Empty>The leaderboard needs a student account.</Empty>;

  const ranked = (rows ?? []).filter((r) => r.rank > 0),
    podium = ranked.filter((r) => r.rank <= 3),
    rest = ranked.filter((r) => r.rank > 3 && (r.rank <= 50 || !r.me)),
    mine = rows?.find((r) => r.me),
    above = mine && mine.rank > 1 ? [...ranked].reverse().find((r) => r.rank < mine.rank) : undefined;

  return (
    <div className="board global">
      <div className="board-filters">
        <div className="privacy-choices">
          {Object.entries(periods).map(([k, l]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k as keyof typeof periods)}>{l}</button>)}
        </div>
        <div className="privacy-choices">
          {Object.entries(metrics).map(([k, l]) => <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k as keyof typeof metrics)}>{l}</button>)}
        </div>
        <small className="board-reset">{resets[period]}</small>
      </div>
      {error ? <p className="account-error" role="alert">{error}</p> : !rows ? <Empty>Loading leaderboard…</Empty> : !ranked.length ? (
        <Empty>Nobody has scored in this period yet. Study or answer questions to take first place.</Empty>
      ) : (
        <>
          <div className="podium">
            {[2, 1, 3].map((place) => podium.filter((r) => r.rank === place).slice(0, 1).map((r) => (
              <Podium key={r.id} row={r} value={show(metric, r.value)} />
            )))}
          </div>
          {rest.length > 0 && (
            <ol className="board-list">
              {rest.map((r) => <Place key={r.id} row={r} value={show(metric, r.value)} />)}
            </ol>
          )}
        </>
      )}
      {mine && (
        <div className="board-mine" role="status">
          <b className="board-rank">{mine.rank ? `#${mine.rank}` : "—"}</b>
          <span className="board-who">
            <b>Your position</b>
            <small>{mine.rank === 0 ? "Hidden from the leaderboard or no points yet. Change it in Friends › Privacy." :
              above ? `${show(metric, above.value - mine.value)} behind #${above.rank} ${above.full_name}` : mine.rank === 1 ? "You are first. Hold the lead." : ""}</small>
            {above && <progress value={mine.value} max={above.value} aria-label="Progress to the next place" />}
          </span>
          <b className="board-value">{show(metric, mine.value)}</b>
        </div>
      )}
    </div>
  );
}

function useLook(row: Row) {
  return useMemo(() => loadLook({ getItem: () => JSON.stringify(row.avatar ?? {}) }), [row.avatar]);
}
function Podium({ row, value }: { row: Row; value: string }) {
  return (
    <div className={`podium-spot p${row.rank}${row.me ? " me" : ""}`}>
      <span className="podium-crown">{["🥇", "🥈", "🥉"][row.rank - 1]}</span>
      <canvas className="friend-portrait" ref={useBust(useLook(row))} role="img" aria-label="" />
      <b>{row.me ? "You" : row.full_name}</b>
      <small className="friend-id">{playerId(row.student_no)} · LV {row.level}</small>
      <b className="podium-value">{value}</b>
      <span className="rank-badge">{badge(row.rank)}</span>
      <div className="podium-step">{row.rank}</div>
    </div>
  );
}
function Place({ row, value }: { row: Row; value: string }) {
  return (
    <li className={`board-row${row.me ? " me" : ""}`}>
      <b className="board-rank">{row.rank}</b>
      <canvas className="friend-portrait" ref={useBust(useLook(row))} role="img" aria-label="" />
      <span className="board-who"><b>{row.me ? "You" : row.full_name}</b><small><span className="friend-id">{playerId(row.student_no)}</span> · LV {row.level}</small></span>
      {badge(row.rank) && <span className="rank-badge">{badge(row.rank)}</span>}
      <b className="board-value">{value}</b>
    </li>
  );
}
