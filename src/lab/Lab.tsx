import { useEffect, useState, useMemo } from "react";
import {
  Crosshair,
  Play,
  Pause,
  RotateCcw,
  StepBack,
  StepForward,
  Upload,
  Layers,
  Clapperboard,
  SlidersHorizontal,
  ShieldPlus,
  ImagePlus,
} from "lucide-react";
import {
  states,
  slot,
  Playback,
  type Character,
  type Animation,
  type Clip,
  type Point,
} from "../sprites/engine";
import { Stage } from "./Stage";
import { rearStates } from "../sprites/deskRush";
import { useRegistry } from "./useRegistry";
import { Import } from "./Import";
import "./lab.css";
import { tr } from "../i18n";

function Coordinates({
  title,
  value,
  change,
}: {
  title: string;
  value: Point;
  change: (v: Point) => void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="row">
        {(["x", "y"] as const).map((k) => (
          <label key={k}>
            {k.toUpperCase()}
            <input
              type="number"
              aria-label={title + " " + k}
              value={value[k]}
              min={-2048}
              max={2048}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && Math.abs(n) <= 2048)
                  change({ ...value, [k]: n });
              }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
function Preview({ clip: c, save }: { clip: Clip; save: (c: Clip) => void }) {
  const [player] = useState(() => {
    const p = new Playback();
    p.playing = !matchMedia("(prefers-reduced-motion:reduce)").matches;
    return p;
  });
  const [i, frame] = useState(0),
    [playing, run] = useState(player.playing),
    [scale, zoom] = useState(
      Math.max(
        1,
        Math.min(6, Math.floor(Math.min(360 / c.height, 300 / c.width))),
      ),
    ),
    [guides, guide] = useState(true),
    [checker, check] = useState(true);
  const n = c.frames.length;
  function play(v: boolean) {
    player.playing = v;
    run(v);
  }
  function seek(j: number, v = false) {
    player.seek((j + n) % n);
    frame(player.frame);
    play(v);
  }
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(),
      id: number;
    function tick(now: number) {
      player.advance(Math.max(0, now - last), c);
      last = now;
      frame(player.frame);
      run(player.playing);
      if (player.playing) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, c, player]);
  const thumbnails = useMemo(
    () =>
      c.frames.map((f) => (el: HTMLCanvasElement | null) => {
        if (el) {
          const ctx = el.getContext("2d")!,
            r = Math.min(62 / c.width, 52 / c.height);
          ctx.clearRect(0, 0, 64, 54);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(
            c.image,
            f.x,
            f.y,
            c.width,
            c.height,
            Math.round(32 - (r * c.width) / 2),
            0,
            Math.max(1, Math.round(c.width * r)),
            Math.max(1, Math.round(c.height * r)),
          );
        }
      }),
    [c.frames],
  );
  return (
    <>
      <div className="viewer">
        <div className={"stage " + (checker ? "checker" : "")}>
          <Stage clip={c} index={i} scale={scale} guides={guides} />
          <span>
            {c.width} × {c.height} px
          </span>
        </div>
        <div className="transport row">
          <button title={tr("Restart")} onClick={() => seek(0, true)}>
            <RotateCcw />
          </button>
          <button title={tr("Previous frame")} onClick={() => seek(i - 1)}>
            <StepBack />
          </button>
          <button
            className="action"
            title={playing ? tr("Pause") : tr("Play")}
            onClick={() =>
              !playing && !c.loop && i === n - 1
                ? seek(0, true)
                : play(!playing)
            }
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button title={tr("Next frame")} onClick={() => seek(i + 1)}>
            <StepForward />
          </button>
          <b>
            Frame {i + 1} / {n}
          </b>
        </div>
        <input
          type="range"
          aria-label={tr("Frame")}
          min="0"
          max={n - 1}
          value={i}
          onChange={(e) => seek(+e.target.value)}
        />
        <div className="strip">
          {c.frames.map((f, j) => (
            <button
              key={j}
              aria-label={"Frame " + (j + 1)}
              aria-pressed={j === i}
              onClick={() => seek(j)}
            >
              <canvas width="64" height="54" ref={thumbnails[j]} />
              {j + 1}
            </button>
          ))}
        </div>
      </div>
      <section className="inspector">
        <h2>
          <SlidersHorizontal />
          {tr("Playback")}
        </h2>
        <label>
          {tr("Speed")} <b>{c.fps} FPS</b>
          <input
            type="range"
            min="1"
            max="60"
            value={c.fps}
            onChange={(e) => save({ ...c, fps: +e.target.value })}
          />
        </label>
        <label>
          {tr("Scale")} <b>{scale}×</b>
          <input
            type="range"
            min="1"
            max="16"
            value={scale}
            onChange={(e) => zoom(+e.target.value)}
          />
        </label>
        <label>
          {tr("Loop")}
          <input
            type="checkbox"
            checked={c.loop}
            onChange={(e) => save({ ...c, loop: e.target.checked })}
          />
        </label>
        <h2>
          <Crosshair />
          {tr("Alignment")}
        </h2>
        <label>
          Frame & anchor guides
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => guide(e.target.checked)}
          />
        </label>
        <label>
          {tr("Transparency grid")}
          <input
            type="checkbox"
            checked={checker}
            onChange={(e) => check(e.target.checked)}
          />
        </label>
        <Coordinates
          title={tr("Clip anchor")}
          value={c.anchor}
          change={(anchor) => save({ ...c, anchor })}
        />
        <Coordinates
          title={tr("Frame offset")}
          value={c.frames[i].offset}
          change={(offset) => {
            seek(i);
            save({
              ...c,
              frames: c.frames.map((f, j) => (j === i ? { ...f, offset } : f)),
            });
          }}
        />
        <p>
          {tr("Drag to pan. Double-click to center. Source pixels from top left. Positive offsets move right and down.")}
        </p>
      </section>
    </>
  );
}
export default function Lab() {
  const [character, choose] = useState<Character>("Male"),
    [state, select] = useState<Animation>("Idle"),
    [group, collection] = useState("General"),
    [open, show] = useState(false);
  const options = group === "General" ? states : rearStates;
  const key = (character: Character, state: Animation) =>
    slot({ character, skin: "default", outfit: "resident" }, state, group);
  const id = key(character, state),
    { clips, asset, ready, save, status } = useRegistry(id),
    c = asset?.clip,
    title = character + " doctor · " + state;
  return (
    <main className="lab">
      <div className="split">
        <strong className="row">
          <ShieldPlus />
          {tr("MEDQUEST")} <span className="badge">{tr("DEV ONLY")}</span>
        </strong>
        <a href="/#dashboard" target="_blank" rel="noreferrer">
          {tr("Dashboard ↗")}
        </a>
      </div>
      <div className="split labtitle">
        <h1>{tr("Character Lab")}</h1>
        <button className="action" disabled={!ready} onClick={() => show(true)}>
          <Upload />
          {tr("Import sheet")}
        </button>
      </div>
      <div className="collections row">
        {["General", "Desk Rush"].map((g) => (
          <button
            key={g}
            aria-pressed={group === g}
            onClick={() => {
              collection(g);
              select(g === "General" ? "Idle" : "Rear Idle");
            }}
          >
            {g}
          </button>
        ))}
        <span role="status">{status}</span>
      </div>
      <div className="bench">
        <section className="library">
          <h2>
            <Layers />
            {tr("Character")}
          </h2>
          <div className="row">
            {(["Male", "Female"] as const).map((x) => (
              <button
                key={x}
                aria-pressed={character === x}
                onClick={() => choose(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <h2>
            <Clapperboard />
            {tr("Animations")}
          </h2>
          <div className="states">
            {options.map((x) => {
              const item = clips[key(character, x)];
              return (
                <button
                  key={x}
                  aria-pressed={state === x}
                  onClick={() => select(x)}
                >
                  {x}
                  <span>{item ? item.frames.length + " f" : "—"}</span>
                </button>
              );
            })}
          </div>
          <select
            aria-label={tr("Animation")}
            value={state}
            onChange={(e) => select(e.target.value as Animation)}
          >
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </section>
        <div className="clip-title split">
          <h2>{title}</h2>
          <span>{clips[id]?.name ?? tr("No sheet")}</span>
        </div>
        {c ? (
          <Preview key={id + asset!.version} clip={c} save={save} />
        ) : (
          <div className="missing">
            <ImagePlus />
            <h2>{clips[id] ? tr("Preparing preview") : tr("Awaiting sprite sheet")}</h2>
            <p>Individual PNG · 256 × 256 px default · Adjustable cells</p>
            <button
              className="action"
              disabled={!ready}
              onClick={() => show(true)}
            >
              {tr("Choose sheet")}
            </button>
          </div>
        )}
      </div>
      <p>
        Stored in this browser on this origin. Keep the original PNGs. Concept
        boards are for reference only.
      </p>
      {open && (
        <Import
          title={group + " · " + title}
          close={() => show(false)}
          save={save}
        />
      )}
    </main>
  );
}
