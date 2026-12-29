import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Award, Check, Crown, IdCard, Lock, Shirt, Sparkles, Trophy } from "lucide-react";
import { gates, levelOf, MAX_LEVEL, milestones, rankAt, ranks } from "./levels";
import { backgroundArt, frameArt, nameColors, nameFonts, petArt, type Background, type Frame, type NameColor, type NameFont, type Pet, type Weapon } from "./shop/cosmetics";
import { Confetti } from "./Confetti";
import { WeaponArt } from "./battle/WeaponArt";
import { DrinkIcon } from "./missions/Drinks";
import { SHOP_TAB } from "./shop/ShopPage";
import { href } from "./navigation";
import type { DrinkId } from "./wallet";
import { Modal } from "./ui";
import { useWallet } from "./wallet";
import { play } from "./battle/sfx";
import "./levels.css";
import { tr } from "./i18n";
import { trf } from "./hospital/words";

const marks = milestones;
type Gate = (typeof gates)[number];
/** Gates by level, so each road card can show the thing's own picture. */
const gatesAt = new Map<number, Gate[]>();
for (const g of gates) if (g.level > 1) gatesAt.set(g.level, [...(gatesAt.get(g.level) ?? []), g]);
const img = (src: string) => <img decoding="async" src={src} alt="" loading="lazy" />;
/** A small picture of what opens: its art where there is some, a swatch, a sample or an icon where there is not. */
export function Thumb({ g }: { g: Gate }) {
  switch (g.kind) {
    case "frame": return img(frameArt(g.id as Frame));
    case "background": return img(backgroundArt(g.id as Background));
    case "pet": return img(petArt(g.id as Pet, "idle"));
    case "weapon": return <WeaponArt id={g.id as Weapon} shot={false} />;
    case "helper": return img(`./shop/${g.id}.webp`);
    case "drink": return <DrinkIcon id={g.id as DrinkId} />;
    case "color": return <i className="lv-swatch" style={{ background: nameColors[g.id as NameColor].css }} />;
    case "font": return <b className="lv-aa" style={{ fontFamily: nameFonts[g.id as NameFont].family }}>Aa</b>;
    case "room": return img(`./study-room/${g.id}.webp`);
    case "desk": return img(`./study-room/${g.id}.webp`);
    case "chair": return img(`./study-room/${g.id === "night" ? "chair" : `chair-${g.id}`}.webp`);
    case "title": return <Award />;
    case "card": return <IdCard />;
    case "face": return <Sparkles />;
    default: return <Shirt />;
  }
}

/** What kind of thing a gate is, for the small caption on its card. */
const label = (g: Gate) => ({ drink: "Drink", helper: "Helper", frame: "Frame", background: "Background", pet: "Pet", card: "ID card", outfit: "Student skin", title: "Title", color: "Name color", font: "Name font", weapon: "Weapon", room: "Study room", desk: "Desk item", chair: "Chair", face: "Face style" })[g.kind];
const shopTab: Partial<Record<Gate["kind"], string>> = { drink: "drinks", helper: "helpers", frame: "looks", background: "looks", pet: "pets", outfit: "skins", title: "names", color: "names", font: "names", weapon: "weapons", room: "room", desk: "room", chair: "room" };
const where = (g: Gate) => (g.kind === "card" || g.kind === "face" ? { page: "Profile" } : shopTab[g.kind] ? { page: "Shop", tab: shopTab[g.kind] } : null);
function go(to: { page: string; tab?: string }) {
  if (to.tab) { sessionStorage.setItem(SHOP_TAB, to.tab); dispatchEvent(new CustomEvent(SHOP_TAB, { detail: to.tab })); }
  location.hash = href(to.page);
}

/** The level ring: your level inside a ring that fills with the XP of this level. */
function Ring({ level, fraction }: { level: number; fraction: number }) {
  const r = 46, c = 2 * Math.PI * r;
  return (
    <div className="lv-ring" role="img" aria-label={`Level ${level}`}>
      <svg viewBox="0 0 108 108" aria-hidden="true">
        <defs><linearGradient id="lv-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38dfef" /><stop offset="1" stopColor="#7c5cff" /></linearGradient></defs>
        <circle cx="54" cy="54" r={r} className="lv-ring-bg" />
        <circle cx="54" cy="54" r={r} className="lv-ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} transform="rotate(-90 54 54)" />
      </svg>
      <b>{level}</b><small>LEVEL</small>
    </div>
  );
}

/** The whole road, top = level 100 so you can see where it ends: lit up to where you are, a card wherever something opens. */
function Track({ xp, close }: { xp: number; close: () => void }) {
  const { level, into, size, fraction, left } = levelOf(xp), ref = useRef<HTMLDivElement>(null);
  const jump = (n: number, smooth = false) => { const el = ref.current, row = el?.querySelector<HTMLElement>(`[data-lv="${n}"]`); if (el && row) el.scrollTo({ top: row.offsetTop - el.clientHeight / 2 + row.clientHeight / 2, behavior: smooth ? "smooth" : "auto" }); };
  // The dialog is only laid out after showModal(), so scroll to your level on the next frame.
  useEffect(() => { const id = requestAnimationFrame(() => jump(level)); return () => cancelAnimationFrame(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const nextAt = [...marks].filter(([l]) => l > level).sort((a, b) => a[0] - b[0])[0], nextGate = nextAt && gatesAt.get(nextAt[0])?.[0];
  const opened = [...marks].filter(([l]) => l <= level).reduce((n, [, m]) => n + m.length, 0), all = [...marks].reduce((n, [, m]) => n + m.length, 0);
  return (
    <>
      <div className="lv-hero">
        <Ring level={level} fraction={fraction} />
        <div className="lv-hero-text">
          <strong>{rankAt(level)}</strong>
          {level < MAX_LEVEL ? <>
            <div className="lv-xp" role="progressbar" aria-valuemin={0} aria-valuemax={size} aria-valuenow={into}><i style={{ width: `${fraction * 100}%` }} /></div>
            <small>{into.toLocaleString("en-US")} / {size.toLocaleString("en-US")} XP · {left.toLocaleString("en-US")} {tr("to level")} {level + 1}</small>
          </> : <small>{tr("Max level. You are a Professor.")}</small>}
          <small className="lv-count">{opened} / {all} {tr("rewards opened")}</small>
        </div>
        {nextAt && (
          <button className="lv-next" onClick={() => jump(nextAt[0], true)} title={tr("Show it on the road")}>
            <span className="lv-next-art">{nextGate ? <Thumb g={nextGate} /> : <Crown />}</span>
            <span><small>{tr("Next reward")} · {tr("Level")} {nextAt[0]}</small><b>{nextAt[1].join(" + ")}</b></span>
          </button>
        )}
      </div>
      <div className="lv-ranks" role="group" aria-label={tr("Ranks")}>
        {ranks.map(([from, name]) => <button key={from} className={rankAt(level) === name ? "on" : ""} onClick={() => jump(from, true)}>{name}<small>{from}</small></button>)}
        <button className="lv-me" onClick={() => jump(level, true)}>{tr("My level")}</button>
      </div>
      <div className="lv-scroll" ref={ref}>
        <div className="lv-road">
          {Array.from({ length: MAX_LEVEL }, (_, i) => {
            const n = MAX_LEVEL - i, m = marks.get(n), cls = n < level ? "done" : n === level ? "here" : "";
            return (
              <div key={n} data-lv={n} className={`lv-row ${cls}` + (m ? " mark" : "") + (n === MAX_LEVEL ? " top" : "")} style={n === level ? { "--p": `${50 + fraction * 50}%` } as CSSProperties : undefined}>
                {m ? <span className="lv-medal">{n}</span> : <span className="lv-dot" title={`Level ${n}`} />}
                {!m && <span className="lv-num">{n}</span>}
                {n === level && <span className="lv-here">You are here</span>}
                {m && <span className="lv-items">{m.map((x) => {
                  const g = gatesAt.get(n)?.find((y) => x.endsWith(y.name));
                  const to = g && where(g);
                  const cls = "lv-item" + (n <= level ? " open" : "") + (g ? "" : " rank"), body = <>{g ? <Thumb g={g} /> : <Crown />}<span><small>{g ? tr(label(g)) : tr("Rank")}</small><em>{g ? g.name : x.replace(/^Rank: /, "")}</em></span>{n > level ? <Lock /> : <Check />}</>;
                  const tip = n > level ? `Opens at level ${n}` : `Open since level ${n}`;
                  // Ranks have nowhere to go; everything else opens in the Shop (cards on the Profile).
                  return to ? <button key={x} className={cls} title={`${tip} · click to see it${to.page === "Shop" ? " in the Shop" : ""}`} onClick={() => { go(to); close(); }}>{body}</button> : <span key={x} className={cls} title={tip}>{body}</span>;
                })}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Wraps anything clickable (the level row, a button): opens the level road. */
export function LevelJourney({ xp, className, children }: { xp: number; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} title={tr("Your level journey")}>{children}</button>
      {open && <Modal title={tr("Level journey")} close={() => setOpen(false)}><Track xp={xp} close={() => setOpen(false)} /></Modal>}
    </>
  );
}

const seenKey = "medquest.levelseen.v1";
const readSeen = () => { try { const n = Number(localStorage.getItem(seenKey)); return Number.isInteger(n) && n > 0 ? n : null; } catch { return null; } };
const writeSeen = (n: number) => { try { localStorage.setItem(seenKey, String(n)); } catch { /* storage blocked */ } };

/** A celebration the moment the level goes up. First visit just records the level, so nobody gets a fake popup. */
export function LevelUp() {
  const { xp } = useWallet(), lvl = levelOf(xp).level, [shown, setShown] = useState<{ from: number; to: number } | null>(null), card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = readSeen();
    if (seen === null || lvl < seen) return writeSeen(lvl);
    if (lvl > seen) { writeSeen(lvl); setShown({ from: seen, to: lvl }); play("win"); }
  }, [lvl]);
  if (!shown) return null;
  const opened = [...marks].filter(([l]) => l > shown.from && l <= shown.to).flatMap(([, m]) => m);
  const things = gates.filter((g) => g.level > shown.from && g.level <= shown.to), first = things.map((g) => ({ g, to: where(g) })).find((x) => x.to);
  return (
    <div className="lv-up" role="dialog" aria-label={`Level ${shown.to}`} onClick={() => setShown(null)}>
      <Confetti target={card} />
      <div className="lv-card" ref={card} onClick={(e) => e.stopPropagation()}>
        <Sparkles />
        <small>LEVEL UP</small>
        <strong>{shown.to}</strong>
        <p>{rankAt(shown.to)}</p>
        {opened.length > 0 && <p className="lv-open"><Trophy /> {opened.length > 4 ? trf("{n} new things unlocked", { n: opened.length }) : `${tr("Unlocked")}: ${opened.join(", ")}`}</p>}
        {things.length > 0 && <div className="lv-unlocked">{things.slice(0, 6).map((g) => <span key={g.kind + g.id} title={g.name}><Thumb g={g} /></span>)}</div>}
        <div className="row gift-actions">
          {first && <button className="action" onClick={() => { go(first.to!); setShown(null); }}>{tr("See it in the Shop")}</button>}
          <button className={first ? "gift-no" : "action"} onClick={() => setShown(null)}>{tr("Keep going")}</button>
        </div>
      </div>
    </div>
  );
}
