import { useEffect, useState } from "react";
import { ArrowRight, Check, Footprints, X } from "lucide-react";
import { supabase } from "../cloud/client";
import { Empty, Skeleton } from "../ui";
import { tr } from "../i18n";
import { nameOf, type DepartmentId } from "./departments";
import { choices, dueStations, rateStation, sectionOf, shelves, type Palace, type Station } from "./palace";
import { portrait, type Person } from "./people";
import RoomArt from "./RoomArt";
import { tileArt } from "./Views";
import { trf } from "./words";
import "./palace.css";

const W = 1479, H = 1352;
// The same furniture for ever, whatever the student buys: a fact must stay where it was put.
const FIXED = { room: { left: 3, right: 3, floor: 3 }, spots: { table: 3, monitor: 2, drip: 3, equip: 3 } };
// Always the same woman, not the patient of the day.
const PATIENT = portrait({ sex: "female", hair: "brown" } as Person, "awake");
const minute = 60_000;

/** The student's own memory palaces; the server gives each account only its own rows. */
export default function Palaces() {
  const [list, setList] = useState<Palace[] | null>(null), [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0);
  const [room, setRoom] = useState<DepartmentId>(), [open, setOpen] = useState<string>(), [unsaved, setUnsaved] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), minute); return () => clearInterval(t); }, []);
  useEffect(() => {
    let live = true;
    supabase?.from("palaces").select("id, subject, topic, title, room, data, review").order("created_at")
      .then(({ data, error }) => { if (live) { if (error) setFailed(true); else setList(data as Palace[]); } });
    return () => { live = false; };
  }, [attempt]);
  // shortcut: the last device to answer wins the whole palace's dates, merge per stop if two devices are ever used at once
  const save = async (p: Palace, review: Palace["review"]) => {
    setList(all => all!.map(x => (x.id === p.id ? { ...x, review } : x)));
    const { data, error } = await supabase!.from("palaces").update({ review }).eq("id", p.id).select("id");
    setUnsaved(!!error || !data.length);
  };
  if (failed) return <Empty>{tr("Could not load your palaces.")} <button type="button" className="hs-go-out" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>{tr("Retry")}</button></Empty>;
  if (!list) return <Skeleton label={tr("Loading your palaces…")} />;
  const palace = list.find(p => p.id === open);
  if (palace) return <Inside key={palace.id} palace={palace} unsaved={unsaved} save={review => save(palace, review)} back={() => { setNow(Date.now()); setOpen(undefined); }} />;
  if (!list.length) return <Empty>{tr("No palaces yet.")}</Empty>;
  const rooms = [...new Set(list.map(p => p.room))], shown = room && rooms.includes(room) ? room : undefined;
  return (
    <section className="mp-shelves" aria-label={tr("Memory palaces")}>
      <div className="hs-tabs" role="tablist" aria-label={tr("Room")}>
        <button type="button" role="tab" aria-selected={!shown} onClick={() => setRoom(undefined)}>{tr("All rooms")}</button>
        {rooms.map(r => <button type="button" key={r} role="tab" aria-selected={shown === r} onClick={() => setRoom(r)}>{tr(nameOf(r))}</button>)}
      </div>
      {shelves(list, shown).map(s => (
        <section key={s.subject + "\n" + s.topic}>
          <h3><bdi>{s.subject}</bdi> <span>· <bdi>{s.topic}</bdi></span></h3>
          <ul>{s.palaces.map(p => {
            const due = dueStations(p, now).length;
            return <li key={p.id}><button type="button" onClick={() => setOpen(p.id)}>
              <Scene palace={p} on={p.data.stations} />
              <b>{p.title}</b>
              <small>{tr(nameOf(p.room))} · {trf("{n} places", { n: p.data.stations.length })}</small>
              <em className={due ? "due" : ""}>{due ? trf("{n} to review", { n: due }) : tr("Reviewed")}</em>
            </button></li>;
          })}</ul>
        </section>
      ))}
    </section>
  );
}

function Inside({ palace, save, back, unsaved }: { palace: Palace; save: (review: Palace["review"]) => void; back: () => void; unsaved: boolean }) {
  const { stations, sections, intro } = palace.data;
  const [walk, setWalk] = useState<{ stops: Station[]; at: number; options: Station[]; picked: number; known: number } | null>(null), [part, setPart] = useState(-1);
  const due = dueStations(palace, Date.now()), section = sections[part], stop = walk?.stops[walk.at];
  const start = (stops: Station[]) => setWalk({ stops, at: 0, options: choices(stations, stops[0], sections), picked: 0, known: 0 });
  const answer = (n: number) => {
    const right = n === stop!.n;
    save(rateStation(palace.review, stop!.n, right ? "good" : "again", Date.now()));
    setWalk({ ...walk!, picked: n, known: walk!.known + (right ? 1 : 0) });
  };
  const next = () => {
    const at = walk!.at + 1, to = walk!.stops[at];
    setWalk({ ...walk!, at, picked: 0, options: to ? choices(stations, to, sections) : [] });
  };
  const shown = section ? stations.filter(s => s.n >= section.from && s.n <= section.to) : stations;
  return (
    <section className="mp" aria-label={palace.title}>
      <div className="mp-top">
        <button type="button" className="hs-go-out" onClick={walk ? () => setWalk(null) : back}><ArrowRight aria-hidden="true" /> {tr(walk ? "Leave the walk" : "All palaces")}</button>
        <h3>{palace.title}</h3>
        {walk && <progress value={walk.at} max={walk.stops.length} aria-label={tr("Places walked")} />}
        {walk && <span>{trf("{n} of {of}", { n: Math.min(walk.at + 1, walk.stops.length), of: walk.stops.length })}</span>}
      </div>
      {unsaved && <p role="alert">{tr("Your answer was not saved. Check your connection: the next answer saves both.")}</p>}
      <div className="mp-body">
        <div className="mp-room"><Scene palace={palace} on={stop ? [stop] : walk ? [] : shown} dim={!!walk || !!section} ask={!!stop && !walk!.picked} pins /></div>
        <div className="mp-side" aria-live={walk ? "polite" : undefined}>
          {walk ? stop ? <>
            <small>{trf("Place {n}", { n: stop.n })}</small>
            <h4>{stop.at}</h4>
            {!walk.picked && <p>{tr("What did you put here?")}</p>}
            <div className="mp-choices">{walk.options.map(o => <button type="button" key={o.n} dir="rtl" disabled={!!walk.picked} onClick={() => answer(o.n)}
              className={!walk.picked ? "" : o.n === stop.n ? "right" : o.n === walk.picked ? "wrong" : ""}>
              {o.fact.split("\n")[0]}{walk.picked && o.n === stop.n ? <Check aria-label={tr("Correct answer")} /> : o.n === walk.picked ? <X aria-label={tr("Your answer")} /> : null}
            </button>)}</div>
            {!!walk.picked && <>
              <button type="button" className="hs-action" onClick={next}>{tr("Next place")}</button>
              <Fact s={stop} color={sectionOf(palace, stop.n).color} />
            </>}
          </> : <>
            <h4>{tr("The walk is done")}</h4>
            <p>{trf("You remembered {n} of {of}.", { n: walk.known, of: walk.stops.length })}</p>
            <button type="button" className="hs-action" onClick={() => setWalk(null)}>{tr("Back to the room")}</button>
          </> : <>
            <p className="mp-intro" dir="rtl">{intro}</p>
            <button type="button" className="hs-action" onClick={() => start(due.length ? due : stations)}><Footprints aria-hidden="true" /> {due.length ? trf("Walk {n} places to review", { n: due.length }) : tr("Walk the whole room")}</button>
            <div className="mp-parts" role="group" aria-label={tr("Parts of the room")}>
              <button type="button" aria-pressed={!section} onClick={() => setPart(-1)}>{tr("Whole room")}</button>
              {sections.map((s, i) => <button type="button" key={s.en} aria-pressed={part === i} style={{ borderColor: s.color }} onClick={() => setPart(i)}>{s.name}<small>{s.where}</small></button>)}
            </div>
            <ol dir="rtl">{shown.map(s => <li key={s.n}><small>{s.at}</small><Fact s={s} color={sectionOf(palace, s.n).color} /></li>)}</ol>
          </>}
        </div>
      </div>
    </section>
  );
}

function Fact({ s, color }: { s: Station; color: string }) {
  return <div className="mp-fact" dir="rtl" style={{ borderColor: color }}>
    <img decoding="async" src={s.sprites.at(-1)!.src} alt="" />
    <div><b>{s.fact}</b><p>{s.picture}</p><small>{trf("Page {n}", { n: s.page })}</small></div>
  </div>;
}

/** The room; `on` = places whose pictures show. While asking, the place is lit but its picture stays hidden. */
function Scene({ palace, on, dim, ask, pins }: { palace: Palace; on: Station[]; dim?: boolean; ask?: boolean; pins?: boolean }) {
  const spots = on.flatMap(s => s.sprites), id = `mp-${palace.id}`;
  return (
    <div className="mp-scene">
      {palace.room === "room"
        ? <div className="hs-scene"><RoomArt {...FIXED}>{PATIENT.map(src => <img decoding="async" key={src} className="hs-patient" src={src} alt="" />)}</RoomArt></div>
        : <img decoding="async" className="mp-dept" src={tileArt(palace.room, 3)} alt="" />}
      {!!palace.data.props && <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{palace.data.props.map((p, i) => <image key={i} href={p.src} x={p.x - p.w / 2} y={p.y - p.w / 2} width={p.w} height={p.w} />)}</svg>}
      <svg viewBox={`0 0 ${W} ${H}`} role={pins ? "img" : undefined} aria-label={pins ? on.map(s => `${s.n} ${s.at}`).join(", ") : undefined} aria-hidden={!pins || undefined}>
        {dim && <>
          <radialGradient id={id + "-g"}><stop offset=".6" /><stop offset="1" stopOpacity="0" /></radialGradient>
          <mask id={id}><rect width={W} height={H} fill="#fff" />{spots.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={Math.max(p.w * .85, 110)} fill={`url(#${id}-g)`} />)}</mask>
          <path d="M740 0L1479 370V985L740 1352L0 985V370Z" fill="#060d1c" opacity=".64" mask={`url(#${id})`} />
        </>}
        {!ask && spots.map((p, i) => <image key={i} href={p.src} x={p.x - p.w / 2} y={p.y - p.w / 2} width={p.w} height={p.w} />)}
        {ask && <text className="mp-ask" x={spots[0].x} y={spots[0].y + 60}>{tr("?")}</text>}
        {pins && on.map(s => {
          const p = s.sprites.at(-1)!, [x, y] = s.pin ?? [p.x - p.w / 2, p.y - p.w / 2];
          return <g key={s.n}><circle className="mp-pin" cx={x} cy={y} r="32" fill={sectionOf(palace, s.n).color} /><text className="mp-n" x={x} y={y + 13}>{s.n}</text></g>;
        })}
      </svg>
    </div>
  );
}
