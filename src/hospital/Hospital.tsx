import { useEffect, useRef, useState } from "react";
import { markUsed, readSamples, readUsed } from "../focus/samples";
import { WALLET_EVENT } from "../economy/wallet";
import { potionsKey } from "../cloud/roomTimers";
import { care, dayPassed, givePotion, nextPatient, stayDays, TRANSFUSION_MINUTES, transfusionTubes, visit, writeWard, type Condition, type Ward } from "./care";
import { lines, portrait } from "./people";
import { growth, keepWard } from "./share";
import Archive from "./Archive";
import { useBalance } from "../ui";
import HospitalMap, { tileArt } from "./HospitalMap";
import RoomArt from "./RoomArt";
import { nameOf, readLevels, type DepartmentId } from "./departments";
import { readRoom, readSpots, ROOM_MAX, ROOM_PARTS, roomPrice, SPOTS, upgradeRoom, upgradeSpot, type RoomPart } from "./room";
import { pickSky, readSky, SKIES, type SkyId } from "./sky";
import { Burst, useUpgrade } from "./Upgrade";
import { useLeave, useZoom } from "./useZoom";
import { AudioBus } from "../rush/audio";
import { LazyBoundary, lazyFeature } from "../LazyBoundary";
import "./hospital.css";
import { tr } from "../i18n";

const art = (name: string) => `/hospital/${name}.webp`;
const sound = new AudioBus();
const sessions = () => { try { return readSamples(localStorage); } catch { return []; } };
function left(ms: number) {
  const m = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m % 60}m`;
}
const FULL_ABSENCE = 4; // missed days until a patient at 100% dies
const tone: Record<Condition, string> = { Died: "bad", Critical: "bad", Weak: "warn", Tired: "ok", Healthy: "good", Recovered: "good" };
const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const potionCount = () => { const n = Number(localStorage.getItem(potionsKey)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };

// Friends' hospitals need the account (Supabase) chunk, which loads only when cloud accounts are on.
const cloudOn = !!import.meta.env.VITE_SUPABASE_URL;
const friendHospitals = lazyFeature(() => import("../cloud/Account"), m => m.FriendHospitals);
/** sessionStorage: the friend whose hospital opens next (set by the Friends page). */
export const VISIT_KEY = "medquest.hospital.visit";

export default function Hospital() {
  const [tab, setTab] = useState<"room" | "map" | "outside" | "archive" | "friends">(() => cloudOn && sessionStorage.getItem(VISIT_KEY) ? "friends" : "room"), coins = useBalance();
  const [door, setDoor] = useState<DepartmentId>(); // the room behind the door used to come in from outside
  return (
    <div className="hs-page">
      <div className="hs-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "room"} onClick={() => setTab("room")}>{tr("Patient room")}</button>
        <button role="tab" aria-selected={tab === "map" || tab === "outside"} onClick={() => setTab("outside")}>{tr("Hospital")}</button>
        <button role="tab" aria-selected={tab === "archive"} onClick={() => setTab("archive")}>Archive</button>
        {cloudOn && <button role="tab" aria-selected={tab === "friends"} onClick={() => setTab("friends")}>Friends' hospitals</button>}
      </div>
      {tab === "room" ? <PatientRoom zoomOut={() => { setDoor(undefined); setTab("map"); }} />
        : tab === "archive" ? <Archive />
        : tab === "friends" ? <LazyBoundary label="Friends' hospitals" feature={friendHospitals} render={() => <friendHospitals.current />} />
        : tab === "outside" ? <Outside enter={at => { setDoor(at); setTab("map"); }} />
        : <HospitalMap door={door} goOutside={() => setTab("outside")} coins={coins} sessions={sessions} openRoom={() => setTab("room")} />}
    </div>
  );
}

/** The building from outside; its entrance and garage door open the rooms. */
export function Outside({ enter: open, visiting }: { enter: (at: DepartmentId) => void; visiting?: Storage }) {
  const [leaving, leave] = useLeave(800), [to, setTo] = useState<DepartmentId>("reception");
  const enter = (at: DepartmentId) => {
    if (leaving) return;
    for (const [id, level] of Object.entries(readLevels(visiting ?? localStorage))) if (id !== "room") new Image().src = tileArt(id as DepartmentId, level); // ready when the camera arrives
    setTo(at); leave(() => open(at));
  };
  const view = useZoom({ onIn: () => enter("reception") }), coins = useBalance();
  const [sky, setSky] = useState(() => readSky(visiting ?? localStorage));
  const choose = (id: SkyId) => {
    const next = pickSky(localStorage, sessions(), id);
    if (!next) return;
    if (next.owned.length > sky.owned.length) { sound.unlock(); sound.play("coin"); }
    setSky(next);
  };
  return (<>
    <section className="hs-outside" aria-label="Hospital from outside" ref={view}>
      <div className={`hs-street ${sky.on}` + (to === "garage" ? " by-garage" : "") + (leaving ? " leaving" : "")}>
        <img src={art(sky.on === "night" ? "outside-night" : "outside")} alt="" />
        <i className="hs-sky" />
        <button type="button" className="hs-door" aria-label="Enter the hospital" onClick={() => enter("reception")} />
        <button type="button" className="hs-garage-door" aria-label="Enter the ambulance garage" onClick={() => enter("garage")} />
        <p className="hs-plate" aria-hidden="true"><b>Enter hospital</b></p>
      </div>
    </section>
    {!visiting && <div className="hs-skies" role="group" aria-label="Atmosphere">
      {SKIES.map(({ id, name, price }) => {
        const owned = sky.owned.includes(id);
        return <button key={id} type="button" aria-pressed={sky.on === id} disabled={!owned && coins < price} onClick={() => choose(id)}>
          {name}{!owned && <b> · ✦ {price}</b>}
        </button>;
      })}
    </div>}
  </>);
}

function PatientRoom({ zoomOut }: { zoomOut: () => void }) {
  const scene = useZoom({ onOut: zoomOut });
  const [now, setNow] = useState(Date.now), [done, setDone] = useState(sessions);
  const keep = () => keepWard(localStorage, sessions().map(s => s.completedAt), Date.now()).ward;
  const [ward, setWard] = useState(keep), [potions, setPotions] = useState(potionCount);
  const refresh = () => {
    setWard(keep()); setDone(sessions()); setNow(Date.now()); setPotions(potionCount());
    setRoom(readRoom(localStorage)); setSpots(readSpots(localStorage));
  };
  /** Saves a change to the patient; the account copy follows. */
  const change = (w: Ward) => { writeWard(localStorage, w); refresh(); window.dispatchEvent(new Event(WALLET_EVENT)); };
  useEffect(() => {
    window.addEventListener("storage", refresh);
    const tick = setInterval(refresh, 60000); // keeps the Care Timer and the day current
    return () => { window.removeEventListener("storage", refresh); clearInterval(tick); };
  }, []);
  const c = care(ward, done.map(s => s.completedAt), now), p = c.patient;
  const say = lines[c.condition === "Died" ? "Critical" : c.condition];
  const [tag, setTag] = useState(false), [awake, setAwake] = useState(false), [words, setWords] = useState(""), sleep = useRef(0);
  const speak = (text: string, wake: boolean) => {
    setWords(text); setAwake(wake); clearTimeout(sleep.current);
    sleep.current = window.setTimeout(() => { setWords(""); setAwake(false); }, 7000); // eyes close again after the message
  };
  const checkIn = () => { speak(any(say.reply), true); change(visit(c.ward, Date.now())); };
  useEffect(() => () => clearTimeout(sleep.current), []);
  useEffect(() => { // now and then the patient says something
    if (c.died || !c.visitedToday) return;
    const chat = setInterval(() => speak(any(say.idle), false), 40000);
    return () => clearInterval(chat);
  }, [say, c.died, c.visitedToday]);
  const coins = useBalance(), [room, setRoom] = useState(() => readRoom(localStorage));
  const [spots, setSpots] = useState(() => readSpots(localStorage)), depts = readLevels(localStorage);
  const { charging, built, start } = useUpgrade(), grown = growth(localStorage).percent;
  const show = () => scene.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  const equip = (id: string) => {
    const next = charging ? null : upgradeSpot(localStorage, sessions(), id), spot = SPOTS.find(s => s.id === id)!;
    if (next) { show(); start(id, `${spot.levels[next[id] - 1].name} is here!`, next[id], spot.levels.length, () => setSpots(next)); }
  };
  const upgrade = (part: RoomPart) => {
    const next = charging ? null : upgradeRoom(localStorage, sessions(), part);
    if (next) { show(); start(part, `${ROOM_PARTS[part]} upgraded!`, next[part], ROOM_MAX, () => setRoom(next)); }
  };
  const tubes = c.canTransfuse ? transfusionTubes(done, readUsed(localStorage), now) : null;
  const transfuse = () => {
    if (!tubes?.enough) return;
    markUsed(localStorage, tubes.ids, p.name, Date.now());
    window.dispatchEvent(new Event("storage")); // Focus Lab stays mounted; this takes the tubes out of its cabinet
    change({ ...c.ward, transfusion: Date.now() });
  };
  const cure = () => {
    if (!c.canPotion || !potionCount()) return;
    localStorage.setItem(potionsKey, String(potionCount() - 1));
    speak(any(lines.Healthy.reply), true); sound.unlock(); sound.play("heart");
    change(givePotion(c.ward, Date.now()));
  };
  const receive = () => change(nextPatient(c.ward, Date.now(), stayDays(grown)));
  const flowing = c.transfused && c.ward.transfusion! >= new Date(now).setHours(0, 0, 0, 0); // blood runs on the day it was given
  const transfusionText = c.transfused
    ? `Given on ${new Date(c.ward.transfusion!).toLocaleDateString()}. One transfusion per patient.`
    : c.canTransfuse
      ? `Available today: ${tubes!.minutes} of ${TRANSFUSION_MINUTES} min from today's samples.`
      : c.complete ? "Not needed: the care cycle is complete."
        : "Opens on a day you come back after missing a day.";
  const [title, text] = c.complete
    ? ["Ready to go home", `${p.first} recovered after ${c.length} care days. Your next patient arrives tomorrow.`]
    : c.died
      ? [`${p.first} died`, `${p.first} went too many days without a visit. Four absent days are too many. Receive a new patient, and check in every day.`]
    : !c.visitedToday
      ? [`Visit ${p.first} today`, `Check in, or finish a focus session. ${p.first} gets sicker every day you are absent, and dies after ${FULL_ABSENCE} days.`]
    : c.caredToday
      ? ["Today's care is logged", "The focus session is done. Come back tomorrow to continue care."]
      : c.previous
        ? ["New patient", `${c.previous.first} ${c.ward.lost ? "did not make it" : "completed the care cycle"}. ${p.first} arrived and starts the first day with you.`]
        : c.condition === "Critical" || c.condition === "Weak"
          ? ["Needs care now", `A focus session today gives ${p.first} back 25% blood.`]
          : c.done === c.length - 1
            ? [`Last care day with ${p.first}`, "Finish today's focus session to complete the care cycle and receive the next patient."]
            : ["Needs care with a focus session", "Start a focus session to log today's care."];
  const mood = c.condition === "Recovered" ? "happy" : c.condition === "Healthy" ? (awake ? "awake" : "asleep")
    : c.died ? "asleep" : c.condition.toLowerCase();
  const hello = say.call[((c.ward.who ?? 0) + new Date(now).getDate()) % say.call.length]; // the same message all day
  const bubble = c.died ? "" : words || (c.visitedToday ? "" : hello);
  const fill = flowing ? 100 : c.blood; // the bag shows the blood level

  return (
    <article className="hospital">
      <div ref={scene} className={`hs-scene blood-${c.blood}` + (awake ? " awake" : "") + (charging ? " charging" : "")} role="group" aria-label={`${p.name} in a hospital bed, blood level ${c.blood}%`}>
        <RoomArt room={room} spots={spots} fresh={built?.id}>
          {portrait(p, mood).map(src => <img key={src} className="hs-patient" src={src} alt="" />)}
          {mood === "awake" && portrait(p, "asleep").map(src => <img key={src} className="hs-patient hs-eyes" src={src} alt="" />)}
        </RoomArt>
        {/* The empty part of the blood bag is greyed out to show the level. */}
        <img className="hs-device hs-blood-stand hs-drained" src={art("devices/blood")} alt=""
          style={{ clipPath: `inset(15.8% 59% ${84.2 - 12.5 * (1 - Math.max(fill, 10) / 100)}% 12%)` }} />
        <svg className={"hs-line" + (flowing ? " flowing" : "")} viewBox="0 0 1803 1352" aria-hidden="true">
          <path className="hs-tube" d="M1340 700 C1300 830 1140 780 1060 715 S1000 680 972 686" />
        </svg>
        {built && <Burst key={built.at} {...built} />}
        {!c.died && <button type="button" className="hs-patient-button" onClick={checkIn}>Check on {p.first}</button>}
        {bubble && <p key={bubble} className={"hs-bubble " + tone[c.condition]} role="status">{bubble}</p>}
        <button type="button" className="hs-bag-button" aria-expanded={tag} aria-controls="hs-tag"
          onClick={() => setTag(!tag)}>{tr("Blood line")}</button>
        {tag && (
          <section id="hs-tag" className="hs-tag" aria-label={tr("Blood line card")}>
            <h4>Blood line · {p.first}</h4>
            <dl>
              <dt>{tr("Condition")}</dt><dd><span className={"hs-condition " + tone[c.condition]}>{c.condition}</span></dd>
              <dt>{tr("Blood")}</dt><dd>{c.blood}%</dd>
              <dt>Diagnosis</dt><dd>{p.illness}</dd>
              <dt>Blood type</dt><dd>{p.blood}</dd>
              <dt>{tr("Missed days")}</dt><dd>{c.missed ? `${c.missed} in a row` : "None"}</dd>
              <dt>{tr("Care")}</dt><dd>Day {c.done} of {c.length}</dd>
              <dt>{tr("Transfusion")}</dt><dd>{transfusionText}</dd>
            </dl>
          </section>
        )}
      </div>
      <section className="hs-card" aria-live="polite">
        <h3>{p.name} <small>{p.age} · {p.illness}</small></h3>
        <h2>{title}</h2>
        <p className="hs-status">
          <span className={"hs-condition " + tone[c.condition]}>{c.condition}</span>
          <span>Care day {c.done} of {c.length}</span>
        </p>
        <div className={`hs-blood-bar blood-${c.blood}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.blood} aria-label={tr("Blood level")}>
          <i style={{ width: c.blood + "%" }} /><b>{c.blood}%</b>
        </div>
        <ol className="hs-days" aria-hidden="true">
          {Array.from({ length: c.length }, (_, i) => <li key={i} className={i < c.done ? "done" : i === c.done && !c.complete ? "today" : ""} />)}
        </ol>
        {!c.complete && <p className="hs-stay"><small>{c.length > 3
          ? `Goes home after ${c.length} care days. One day less when your hospital is ${(Math.floor(grown / 25) + 1) * 25}% built (now ${grown}%).`
          : `Goes home after ${c.length} care days, the shortest stay there is.`}</small></p>}
        <p className="hs-absent" aria-label={`Absent ${FULL_ABSENCE - c.blood / 25} of ${FULL_ABSENCE} days`}>
          <span>Absence</span>{Array.from({ length: FULL_ABSENCE }, (_, i) => <i key={i} className={i < FULL_ABSENCE - c.blood / 25 ? "on" : ""} />)}
        </p>
        {c.declineAt !== null && (
          <p className="hs-timer">{tr("Visit timer")} <b>{left(c.declineAt - now)}</b> <small>{c.blood > 25 ? `until the blood drops to ${c.blood - 25}%` : `until ${p.first} dies`}</small></p>
        )}
        <p>{text}</p>
        {c.died
          ? <button type="button" className="hs-action" onClick={receive}>{tr("Receive a new patient")}</button>
          : <>{!c.visitedToday && <button type="button" className="hs-action hs-checkin" onClick={checkIn}>Check in today</button>}
          {!c.caredToday && !c.complete && <a className="hs-action" href="#focus-lab">{tr("Start the timer")}</a>}</>}
        {c.canPotion && (
          <div className="hs-medicine">
            <b>Potion</b>
            <button type="button" onClick={cure} disabled={!potions}>{potions ? `Give a potion · you have ${potions}` : "No potions yet"}</button>
            <small>Fills the blood to 100% and forgives the absence. {!potions && <>Finish a Potion timer in the <a href="#study-room">Study Room</a> to win one.</>}</small>
          </div>
        )}
        {tubes && (
          <div className="hs-medicine">
            <b>{tr("Blood transfusion")}</b>
            <progress value={Math.min(tubes.minutes, TRANSFUSION_MINUTES)} max={TRANSFUSION_MINUTES} aria-label={tr("Study time for a transfusion")} />
            <button type="button" onClick={transfuse} disabled={!tubes.enough}>
              {tubes.enough ? `Give transfusion · ${tubes.ids.length} tubes` : `Today's samples: ${tubes.minutes} of ${TRANSFUSION_MINUTES} min`}
            </button>
            <small>{tubes.enough
              ? "Gives back 25% blood and forgives the missed days. The tubes move to \"Used for transfusion\" in Focus Lab."
              : `You are back after a missed day. Sample tubes from today that add up to ${TRANSFUSION_MINUTES / 60} hours of study can be given as a transfusion.`}</small>
          </div>
        )}
        {c.transfused && !c.complete && <p className="hs-medicine"><small>{tr("Transfusion given. Studying is still what completes care days.")}</small></p>}
        <details className="hs-settings">
          <summary>Upgrade room</summary>
          {(Object.keys(ROOM_PARTS) as RoomPart[]).map(part => {
            const next = room[part] + 1;
            return (
              <p key={part} className="hs-upgrade">
                <span>{ROOM_PARTS[part]} · level {room[part]}</span>
                {next > ROOM_MAX ? <b>Max</b>
                  : <button type="button" disabled={!!charging || coins < roomPrice(next)} onClick={() => upgrade(part)} aria-label={`Upgrade ${ROOM_PARTS[part]} for ${roomPrice(next)} coins`}>✦ {roomPrice(next)}</button>}
              </p>
            );
          })}
          {SPOTS.map(s => {
            const next = s.levels[spots[s.id]], locked = next && depts[next.dept] < next.deptLevel;
            return (
              <p key={s.id} className="hs-upgrade">
                <span>{s.name} · {spots[s.id] ? `level ${spots[s.id]}` : "empty"}
                  {next && <small>{locked ? `${next.name}: needs ${nameOf(next.dept)} level ${next.deptLevel}` : `Next: ${next.name}`}</small>}</span>
                {!next ? <b>Max</b>
                  : <button type="button" disabled={!!charging || locked || coins < next.price} onClick={() => equip(s.id)} aria-label={`Get ${next.name} for ${next.price} coins`}>✦ {next.price}</button>}
              </p>
            );
          })}
        </details>
        {import.meta.env.DEV && <p className="hs-dev">
          <button type="button" className="hs-test-coins" onClick={() => change(dayPassed(c.ward))}>Miss a day</button>
          <button type="button" className="hs-test-coins" onClick={() => change(nextPatient(c.ward, Date.now(), stayDays(grown)))}>New patient</button>
          <button type="button" className="hs-test-coins" onClick={() => { localStorage.setItem(potionsKey, String(potions + 1)); refresh(); }}>+1 potion (dev only)</button>
        </p>}
      </section>
    </article>
  );
}
