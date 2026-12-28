import { useEffect, useMemo, useState } from "react";
import { Empty, Skeleton } from "../ui";
import { supabase } from "./client";
import { playerId } from "./card";
import { useBust } from "../avatar/StudentCard";
import { studentLook } from "../avatar/colors";
import { usePrizes, useTitles } from "./awards";
import "./friends.css";
import { tr } from "../i18n";
import { sharedBackground } from "../shop/cosmetics";
import { StudentView } from "./StudentView";

// Global leaderboard (migration 0009): top 50 students by XP or study time, plus your own place.
// id and student_no are null for a student who hides their name (shown as Doctor, migration 0040).
type Row = { id: string | null; student_no: number | null; full_name: string; avatar: Record<string, unknown>; level: number; value: number; study_minutes: number; rank: number; me: boolean };
const periods = { day: tr("Daily"), week: tr("Weekly"), month: tr("Monthly"), all: tr("All-Time") } as const;
const resets = { day: tr("Resets every day"), week: tr("Resets every Saturday"), month: tr("Resets on the 1st of each month"), all: tr("All time, never resets") } as const;
const xp = (v: number) => `${v.toLocaleString()} XP`;
const study = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
// Time left until the period restarts (Saturday 00:00 / the 1st / midnight), in the student's own clock.
function endsIn(period: string, now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (period === "week") end.setDate(end.getDate() + ((6 - now.getDay() + 7) % 7));
  if (period === "month") end.setTime(new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime());
  const h = Math.max(0, Math.round((end.getTime() - now.getTime()) / 3_600_000));
  return h >= 48 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
}
// Badge by place, the same at every size of player base.
const badge = (rank: number) => (rank === 1 ? "Champion" : rank <= 3 ? "Elite" : rank <= 10 ? "Top 10" : rank <= 25 ? "Top 25" : rank <= 50 ? "Top 50" : "");

export function GlobalLeaderboard() {
  const [open, setOpen] = useState<Row | null>(null);
  const [period, setPeriod] = useState<keyof typeof periods>("week"),
    [rows, setRows] = useState<Row[] | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!supabase) return;
    setRows(null);
    supabase.rpc("global_leaderboard", { period }).then(({ data, error }) => {
      if (error) setError("Could not load the leaderboard. Try again.");
      else { setError(""); setRows(data as Row[]); }
    });
  }, [period]);
  const titles = useTitles((rows ?? []).flatMap((r) => (r.id ? [r.id] : []))), prizes = usePrizes();
  if (!supabase) return <Empty>{tr("The leaderboard needs a student account.")}</Empty>;

  const ranked = (rows ?? []).filter((r) => r.rank > 0),
    podium = ranked.slice(0, 3), // by order, not rank: tied students share a rank
    rest = ranked.slice(3).filter((r) => r.rank <= 50 || !r.me),
    mine = rows?.find((r) => r.me),
    above = mine && mine.rank > 1 ? [...ranked].reverse().find((r) => r.rank < mine.rank) : undefined;

  return (
    <div className="board global">
      <div className="board-hero">
        <div>
          <small>{tr("MEDQUEST Hall of Doctors")}</small>
          <h2>{periods[period]} ranking</h2>
          <p>{tr("Ranked by study time. Every minute in the Focus Lab or a study room counts.")}</p>
        </div>
        <div className="board-clock">
          <small>{period === "all" ? "Season" : "Resets in"}</small>
          <b>{period === "all" ? "Forever" : endsIn(period)}</b>
          <small>{resets[period]}</small>
        </div>
      </div>
      <div className="board-filters">
        <div className="privacy-choices">
          {Object.entries(periods).map(([k, l]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k as keyof typeof periods)}>{l}</button>)}
        </div>
      </div>
      {(period === "week" || period === "month") && prizes.some((p) => p.kind === period) && (
        <section className="prize-vault" aria-label={tr("Prizes")}>
          <div className="prize-head"><small>{period === "week" ? "Weekly prize vault" : "Monthly honours"}</small><span>Paid to your account when the {period === "week" ? "week" : "month"} ends</span></div>
          <div className="prize-grid">
            {prizes.filter((p) => p.kind === period).map((p, i, all) => {
              const from = i ? all[i - 1].max_rank + 1 : 1, tier = p.max_rank <= 3 && from === p.max_rank ? `t${p.max_rank}` : "tn";
              return (
                <div key={p.max_rank} className={`prize ${tier}`}>
                  <span className="prize-place">{tier !== "tn" ? ["🥇", "🥈", "🥉"][p.max_rank - 1] : `#${from}–${p.max_rank}`}</span>
                  {tier !== "tn" && <small className="prize-label">#{p.max_rank} place</small>}
                  {p.coins > 0 && <b className="prize-coins"><i className="coin" aria-hidden />{p.coins.toLocaleString()}</b>}
                  {p.pills > 0 && <span className="prize-pills"><i className="pill" aria-hidden />{p.pills} {p.pills === 1 ? "pill" : "pills"}</span>}
                  {p.title && <span className="prize-title">“{p.title}”</span>}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {error ? <p className="account-error" role="alert">{error}</p> : !rows ? <Skeleton label={tr("Loading leaderboard…")} /> : !ranked.length ? (
        <Empty>{tr("Nobody has scored in this period yet. Study or answer questions to take first place.")}</Empty>
      ) : (
        <>
          <div className="podium">
            {[podium[1], podium[0], podium[2]].map((r, i) => r && (
              <Podium key={r.id ?? i} row={r} title={r.id ? titles[r.id] : undefined} open={() => setOpen(r)} />
            ))}
          </div>
          {rest.length > 0 && (
            <ol className="board-list">
              {rest.map((r, i) => <Place key={r.id ?? i} row={r} title={r.id ? titles[r.id] : undefined} open={() => setOpen(r)} />)}
            </ol>
          )}
        </>
      )}
      {open?.id && open.student_no && <StudentView id={open.id} studentNo={open.student_no} name={open.me ? tr("You") : open.full_name} close={() => setOpen(null)} />}
      {mine && (
        <div className="board-mine" role="status">
          <b className="board-rank">{mine.rank ? `#${mine.rank}` : "—"}</b>
          <span className="board-who">
            <b>{tr("Your position")}</b>
            <small>{mine.rank === 0 ? "Hidden from the leaderboard or no points yet. Change it in Friends › Privacy." :
              above ? `${study(above.study_minutes - mine.study_minutes)} behind #${above.rank} ${above.full_name}` : mine.rank === 1 ? "You are first. Hold the lead." : ""}</small>
            {above && <progress value={mine.study_minutes} max={above.study_minutes} aria-label={tr("Progress to the next place")} />}
          </span>
          <span className="board-score"><b>⏱ {study(mine.study_minutes)}</b><small>{xp(mine.value)}</small></span>
        </div>
      )}
    </div>
  );
}

function useLook(row: Row) {
  return useMemo(() => studentLook(row.avatar), [row.avatar]);
}
// Clicking a student opens their card (and what they share).
const clickable = (row: Row, open: () => void) => !row.id ? {} : ({ role: "button", tabIndex: 0, onClick: open, onKeyDown: (e: { key: string }) => { if (e.key === "Enter" || e.key === " ") open(); }, title: tr("Open student card") });
// A hidden student is a black doctor with a question mark.
function Face({ row }: { row: Row }) {
  const canvas = <canvas className="friend-portrait" ref={useBust(useLook(row))} role="img" aria-label="" style={sharedBackground(row.avatar)} />;
  return row.id || row.me ? canvas : <span className="board-hidden" role="img" aria-label={tr("Hidden student")}>{canvas}<b aria-hidden="true">?</b></span>;
}
function Podium({ row, title, open }: { row: Row; title?: string; open: () => void }) {
  return (
    <div className={`podium-spot p${row.rank}${row.me ? " me" : ""}`} {...clickable(row, open)}>
      <span className="podium-crown">{["🥇", "🥈", "🥉"][row.rank - 1]}</span>
      <Face row={row} />
      <b>{row.me ? tr("You") : tr(row.full_name)}</b>
      {title && <small className="student-title">🏆 {title}</small>}
      <small className="friend-id">{row.student_no ? playerId(row.student_no) : "MQ-??????"} · LV {row.level}</small>
      <b className="podium-value">⏱ {study(row.study_minutes)}</b>
      <small className="podium-study">{xp(row.value)}</small>
      <span className="rank-badge">{badge(row.rank)}</span>
      <div className="podium-step">{row.rank}</div>
    </div>
  );
}
function Place({ row, title, open }: { row: Row; title?: string; open: () => void }) {
  return (
    <li className={`board-row${row.me ? " me" : ""}`} {...clickable(row, open)}>
      <b className="board-rank">{row.rank}</b>
      <Face row={row} />
      <span className="board-who"><b>{row.me ? tr("You") : tr(row.full_name)}</b>{title && <small className="student-title">🏆 {title}</small>}<small><span className="friend-id">{row.student_no ? playerId(row.student_no) : "MQ-??????"}</span> · LV {row.level}</small></span>
      {badge(row.rank) && <span className="rank-badge">{badge(row.rank)}</span>}
      <span className="board-score"><b>⏱ {study(row.study_minutes)}</b><small>{xp(row.value)}</small></span>
    </li>
  );
}
