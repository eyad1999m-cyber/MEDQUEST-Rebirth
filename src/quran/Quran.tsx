import { useContext, useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, Moon, Pause, Play, RotateCcw } from "lucide-react";
import { CardContext } from "../cloud/card";
import { shortDate, trf } from "../hospital/words";
import { tr } from "../i18n";
import { parseDay, today } from "../planner/plan";
import { Action, Empty } from "../ui";
import { reciter, soundOf } from "./audio";
import { forget, hasQuran, KNOWN, learn, names, nextReview, order, repeats, speeds, todaysQuran, type Quran } from "./plan";
import { ayahs, basmala } from "./text";
import { Recite } from "./Recite";
import type { Checked } from "./recite";
import { useQuran } from "./useQuran";
import "@fontsource/amiri-quran/arabic.css";
import "./quran.css";

const Name = ({ n }: { n: number }) => <bdi lang="ar">سورة {names[n]}</bdi>;

/** The page: today's review, today's new surah, and every surah of the last part. */
export default function QuranPage() {
  const allowed = hasQuran(useContext(CardContext)?.card);
  const [q, save, full] = useQuran(), [open, setOpen] = useState<number>();
  if (!allowed) return <Empty>{tr("This page is for the admin only.")}</Empty>;
  const day = today(), { review, next, rest } = todaysQuran(q, day);
  const shown = open ?? review[0] ?? (rest ? undefined : next);
  const finish = (n: number) => { save(learn(q, n, day)); setOpen(undefined); scrollTo(0, 0); };
  const latest = order.filter((n) => q.done[n]?.learned === day).at(-1);
  return (
    <div className="qr">
      <ol className="qr-day" aria-label={tr("Today's Quran")}>
        <li className={review.length ? "now" : "ok"}>
          <b>{tr("1. Go over the old")}</b>
          {review.length ? <span>{review.map((n) => <button type="button" key={n} aria-pressed={shown === n} onClick={() => setOpen(n)}><Name n={n} /></button>)}</span>
            : <small><Check aria-hidden="true" /> {tr("Nothing left to go over today")}</small>}
        </li>
        <li className={rest || !next ? "ok" : review.length ? "" : "now"}>
          <b>{tr("2. Start the new")}</b>
          {rest ? <small><Check aria-hidden="true" /> {tr("Memorised today:")} {latest && <Name n={latest} />}</small> : !next ? <small><Check aria-hidden="true" /> {tr("You finished this part")}</small> : null}
          {next && <span><button type="button" aria-pressed={shown === next} onClick={() => setOpen(next)}>{rest && <>{tr("Tomorrow:")} </>}<Name n={next} /></button></span>}
        </li>
        <li>
          <b><Moon aria-hidden="true" /> {tr("3. Pray with it")}</b>
          <small>{latest || next ? <><Name n={latest ?? next!} /> {tr("in today's prayers, to fix it in your memory.")}</> : tr("Pick any surah you know.")}</small>
        </li>
      </ol>
      {full && <p role="alert">{tr("This device is full, so the last change was not saved.")}</p>}
      {shown ? <Surah key={shown} n={shown} q={q} save={save} finish={() => finish(shown)} day={day} />
        : <div className="qr-done"><p role="status"><Check aria-hidden="true" /> {tr("Today's Quran is done. Now go and study.")}</p><Action to="Dashboard">{tr("Back to Dashboard")}</Action></div>}
      <section className="qr-all">
        <h2>{tr("All the surahs")} <small>{trf("{n} of {of} memorised", { n: Object.keys(q.done).length, of: order.length })}</small></h2>
        <ul>{[KNOWN, ...order].map((n) => (
          <li key={n}><button type="button" className={q.done[n] || n === KNOWN ? "ok" : ""} aria-pressed={shown === n} onClick={() => { setOpen(n); scrollTo(0, 0); }}>
            <Name n={n} />
            <small>{n === KNOWN ? tr("You know it already") : q.done[n] ? <>{tr("Next review")} <bdi>{shortDate(parseDay(nextReview(q, n)).getTime())}</bdi></> : trf("{n} ayahs", { n: ayahs[n].length })}</small>
          </button></li>
        ))}</ul>
      </section>
    </div>
  );
}

function Surah({ n, q, save, finish, day }: { n: number; q: Quran; save: (q: Quran) => void; finish: () => void; day: string }) {
  const list = ayahs[n], sound = useRef<HTMLAudioElement>(null), ahead = useRef<HTMLAudioElement>(null), heard = useRef(0);
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [failed, setFailed] = useState(false); // at: 0 is the basmala
  const [hide, setHide] = useState(false), [seen, setSeen] = useState<number[]>([]), [result, setResult] = useState<Checked>();
  const done = q.done[n];
  const fail = () => { setPlaying(false); setFailed(true); };
  const start = (i: number) => {
    const a = sound.current!, url = soundOf(n, i);
    if (a.src !== url) a.src = url; else a.currentTime = 0;
    a.defaultPlaybackRate = a.playbackRate = q.speed;
    heard.current = 0;
    setAt(i); setFailed(false);
    a.play().catch((e: Error) => { if (e.name !== "AbortError") fail(); });
    if (i < list.length) ahead.current!.src = soundOf(n, i + 1); // ready before this one ends, so there is no gap
  };
  const ended = () => {
    const a = sound.current!;
    if (at > 0 && ++heard.current < q.times) { a.currentTime = 0; void a.play().catch(fail); }
    else if (at < list.length) start(at + 1);
    else { setAt(0); setPlaying(false); }
  };
  useEffect(() => { if (sound.current) sound.current.defaultPlaybackRate = sound.current.playbackRate = q.speed; }, [q.speed]);
  const press = () => {
    const a = sound.current!;
    if (playing) a.pause();
    else if (a.src && !a.ended && !failed) a.play().catch(fail);
    else start(at);
  };
  const pick = (label: string, list: number[], now: number, set: (x: number) => void) => (
    <div className="qr-pick" role="group" aria-label={label}><span>{label}</span>{list.map((x) => <button type="button" key={x} aria-pressed={x === now} onClick={() => set(x)}><bdi>{x}×</bdi></button>)}</div>
  );
  return (
    <article className="qr-surah">
      <h2><Name n={n} /></h2>
      <div className="qr-tools">
        <button type="button" className="action row" onClick={press}>{playing ? <Pause /> : <Play />} {tr(playing ? "Pause" : "Listen")}</button>
        {pick(tr("Speed"), speeds, q.speed, (speed) => save({ ...q, speed }))}
        {pick(tr("Repeat each ayah"), repeats, q.times, (times) => save({ ...q, times }))}
        <button type="button" className="qr-hide" aria-pressed={hide} onClick={() => { setHide(!hide); setSeen([]); setResult(undefined); }}>{hide ? <Eye /> : <EyeOff />} {tr(hide ? "Show the words" : "Test me: hide the words")}</button>
      </div>
      <small className="qr-who">{tr("Reciter:")} <bdi>{reciter}</bdi></small>
      <audio ref={sound} onPlay={() => setPlaying(true)} onPause={(e) => { if (!e.currentTarget.ended) setPlaying(false); /* between two ayahs it is still reciting */ }} onEnded={ended} onError={fail} />
      <audio ref={ahead} preload="auto" />
      {failed && <p role="alert">{tr("The recitation did not load. Check your internet and press Listen.")}</p>}
      {hide && <Recite n={n} quiet={() => sound.current?.pause()} result={result} setResult={setResult} />}
      <p className="qr-basmala" lang="ar" dir="rtl">{basmala}</p>
      <p className="qr-hint">{tr(playing ? "Press any ayah to stop." : hide ? "Say the ayah from memory, then press it to check." : "Press an ayah to hear it from there.")}</p>
      <ol className="qr-text" lang="ar" dir="rtl">{list.map((text, i) => {
        const marks = result?.ayahs[i], covered = hide && !seen.includes(i) && (!marks || marks.every((w) => w.mark === "left"));
        return <li key={i}><button type="button" className={(playing && at === i + 1 ? "on" : "") + (covered ? " covered" : "")} aria-label={covered ? trf(playing ? "Stop at ayah {n}" : "Show ayah {n}", { n: i + 1 }) : undefined}
          onClick={() => (playing ? sound.current!.pause() : covered ? setSeen([...seen, i]) : start(i + 1))}><span aria-hidden={covered || undefined}>{marks && !covered ? marks.map((w, k) => <span key={k} className={"qr-" + w.mark}>{k > 0 && " "}{w.text}</span>) : text}</span> <i>{(i + 1).toLocaleString("ar-EG")}</i></button></li>;
      })}</ol>
      {n !== KNOWN && <div className="qr-end">
        {done?.reviewed !== day && <button type="button" className="action row" onClick={finish}><Check /> {tr(done ? "I went over it" : "I memorised it")}</button>}
        {done && <button type="button" className="qr-hide" onClick={() => save(forget(q, n))}><RotateCcw /> {tr("Not memorised yet: learn it again")}</button>}
      </div>}
    </article>
  );
}
