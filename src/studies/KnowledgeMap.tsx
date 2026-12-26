import { useEffect, useId, useRef, useState } from "react";
import { BookOpen, Check, Eye, Layers, Link2, Network, Star, X, ZoomOut } from "lucide-react";
import type { Book } from "../bookTopics";
import { openBook } from "../library/shelf";
import { WALLET_EVENT } from "../economy/wallet";
import { href } from "../navigation";
import { readReviews, reviewOf, REVIEW_FOCUS } from "./review";
import { claimStudy, rewardFor, type Reward } from "./rewards";
import { RatePick } from "./RatePick";
import { usePan } from "./usePan";
import { bodySize, cleanTitle, wrapTitle, examsByTopic, galaxyLayout, linkedTo, markKey, percent, readLinks, sections, setMark, toggleLink, type Lecture } from "./progress";
import { tr } from "../i18n";
import { trf } from "../hospital/words";

const fmtDay = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const short = (s: string, n = 16) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const PAD = 40;
const SUNS = ["#8f6bff", "#2fc6d6", "#ff8a5c", "#ff6fb5", "#5fd38d", "#ffc44d"];
/** A five-point star of outer radius r. */
const star = (r: number) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.45 : r; return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d).toFixed(1)}`; }).join(" ");
const examColor = (c: number) => `var(--exam-${c % 4})`;

/** The book as a galaxy: each chapter is a solar system, its lectures are planets (or stars when short), and the student's own links join them. */
export default function KnowledgeMap({ book, list, plans, changed }: {
  book: Book; list: Lecture[]; plans: Parameters<typeof examsByTopic>[0]; changed: () => void;
}) {
  const uid = useId().replace(/:/g, ""), [picked, setPicked] = useState<string>(), [linking, setLinking] = useState(false), [panned, setPanned] = useState(false), [links, setLinks] = useState(() => readLinks(localStorage));
  const key = (id: string) => markKey(book.fileId, id), byKey = new Map(list.map(l => [key(l.id), l]));
  const exams = examsByTopic(plans, book.fileId), groups = sections(book, list), layout = galaxyLayout(groups.map(g => ({ ...g, name: g.name || book.fileName.replace(/\.pdf$/i, "") }))),
    sel = list.find(l => l.id === picked), near = sel ? linkedTo(links, key(sel.id)) : [],
    mine = links.filter(([a, b]) => byKey.has(a) && byKey.has(b));
  const cards = readReviews(localStorage), rev = (l: Lecture) => reviewOf(cards, book.fileName, l), selRev = sel ? rev(sel) : null;
  const reviewNow = () => {
    if (!selRev) return;
    sessionStorage.setItem(REVIEW_FOCUS, JSON.stringify({ subject: selRev.subject, lecture: selRev.lecture, tab: "study" }));
    sessionStorage.setItem("medquest.practice.mode", "cards");
    window.dispatchEvent(new Event("medquest:open-cards"));
    location.hash = href("Practice");
  };
  const [paid, setPaid] = useState<{ id: string; r: Reward }>();
  const mark = (kind: "studied" | "mastered", on: boolean) => {
    if (!sel) return;
    setMark(localStorage, key(sel.id), kind, on);
    const r = on ? claimStudy(localStorage, key(sel.id), kind, sel.pages) : null;
    if (r) window.dispatchEvent(new Event(WALLET_EVENT)); // the header coin count refreshes
    setPaid(r ? { id: sel.id, r } : undefined);
    changed();
  };
  function choose(id: string) {
    if (linking && sel && id !== sel.id) { setLinks(toggleLink(localStorage, key(sel.id), key(id))); setLinking(false); return; }
    setLinking(false); setPanned(false);
    setPicked(picked === id ? undefined : id);
  }
  const n = (s: keyof Lecture) => list.filter(l => l[s]).length;

  // Camera: the whole galaxy, or a closer look around the picked topic, eased between the two.
  const W = layout.width + 2 * PAD, H = layout.height + 2 * PAD, full = [-PAD, -PAD, W, H];
  const svg = useRef<SVGSVGElement>(null), back = useRef<SVGSVGElement>(null), vbNow = useRef(full), frame = useRef(0);
  useEffect(() => {
    if (panned) return; // the student is holding the camera
    const p = sel && layout.nodes[sel.id], w = Math.min(W, Math.max(520, W / 2.4)), h = (w * H) / W;
    const to = p ? [p.x - w / 2, p.y - h / 2, w, h] : full, from = vbNow.current, start = performance.now();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, ms = 1100;
    // Move the centre and the zoom separately, the zoom on a log scale, so it feels even all the way in or out.
    const c0 = [from[0] + from[2] / 2, from[1] + from[3] / 2], c1 = [to[0] + to[2] / 2, to[1] + to[3] / 2];
    cancelAnimationFrame(frame.current);
    const step = (t: number) => {
      const k = reduce ? 1 : Math.min(1, (t - start) / ms), e = k * k * k * (k * (k * 6 - 15) + 10); // smootherstep
      const w2 = from[2] * (to[2] / from[2]) ** e, h2 = (w2 * H) / W;
      const cx = c0[0] + (c1[0] - c0[0]) * e, cy = c0[1] + (c1[1] - c0[1]) * e;
      vbNow.current = [cx - w2 / 2, cy - h2 / 2, w2, h2];
      // Set the attribute directly: re-rendering a hundred planets every frame would stutter.
      for (const el of [svg.current, back.current]) el?.setAttribute("viewBox", vbNow.current.join(" "));
      if (k < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [picked, W, H, panned]);
  const zoomOut = () => { setLinking(false); setPanned(false); setPicked(undefined); };
  const space = usePan(svg, back, vbNow, layout, () => { cancelAnimationFrame(frame.current); setPanned(true); });
  return (
    <section className={"km" + (sel ? " has-pick" : "") + (linking ? " linking" : "")} id={"km-" + book.fileId} aria-label={tr("Knowledge Map")}
      onKeyDown={e => { if (e.key === "Escape" && (sel || panned)) zoomOut(); }}>
      <div className="km-head">
        <h4><Network /> <span><span data-own>{book.fileName.replace(/\.pdf$/i, "")}</span> <em>{tr("Galaxy")}</em></span></h4>
        <div className="km-legend">
          <span><i className="km-key exam" /> {tr("In a Study Plan")}</span>
          <span><i className="km-key viewed" /> {tr("Viewed")} {n("viewed")}</span>
          <span><i className="km-key studied" /> {tr("Studied")} {n("studied")}</span>
          <span><i className="km-key mastered" /> {tr("Mastered")} {n("mastered")}</span>
          <span><i className="km-key link" /> {tr("Linked")}</span>
          <span><i className="km-key due" /> {tr("Needs review")} {list.filter(l => rev(l).state === "due").length}</span>
          <span><i className="km-key cards" /> {tr("Cards done")} {list.filter(l => rev(l).state === "done").length}</span>
        </div>
      </div>
      {linking && sel && <p className="km-hint" role="status">{tr("Pick a topic to link with")} <b data-own>{cleanTitle(sel.title)}</b>{tr(", or pick a linked one to remove the link.")}</p>}
      <i className="km-shoot" aria-hidden /><i className="km-shoot" aria-hidden /><i className="km-shoot" aria-hidden />
      {(sel || panned) && <button className="km-zoomout" onClick={zoomOut}><ZoomOut /> {tr("Whole galaxy")}</button>}
      <div className="km-space" ref={space} onClick={e => { if (!(e.target as Element).closest(".km-node")) zoomOut(); }}>
      {/* Everything that moves by itself lives in this light layer, so the planets and their names are not repainted each frame. */}
      <svg ref={back} className="km-svg km-back" viewBox={vbNow.current.join(" ")} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden="true">
        <defs>
          {SUNS.map((c, i) => <radialGradient key={c} id={`${uid}-haze${i}`}><stop offset="0" stopColor={c} /><stop offset=".5" stopColor={c} stopOpacity=".55" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>)}
        </defs>
        {layout.systems.map((sys, si) => (
          <g key={si} className="km-system">
            <circle className="km-nebula" cx={sys.x} cy={sys.y} r={sys.radius + 20} fill={`url(#${uid}-haze${si % SUNS.length})`} />
            {sys.rings.map((r, ri) => <circle key={ri} className="km-ring" cx={sys.x} cy={sys.y} r={r} />)}
            <circle className="km-halo" cx={sys.x} cy={sys.y} r={92} fill={`url(#${uid}-haze${si % SUNS.length})`} />
          </g>
        ))}
        {list.map(l => {
          const p = layout.nodes[l.id], e = exams[l.id], rv = rev(l).state, R = bodySize(l.pages) || 13;
          if (!e && rv === "none") return null;
          return (
            <g key={l.id} transform={`translate(${p.x},${p.y})`} className={"rv-" + rv + (sel && sel.id !== l.id && !near.includes(key(l.id)) ? " dim" : "")}>
              {e && <circle className="km-exam-ring" r={R + 10} style={{ stroke: examColor(e[0].color) }} />}
              {rv !== "none" && <circle className="km-review" r={R + 7} />}
            </g>
          );
        })}
      </svg>
      <svg ref={svg} className="km-svg" viewBox={vbNow.current.join(" ")} style={{ aspectRatio: `${W} / ${H}` }}
        role="group" aria-label={`Galaxy of ${list.length} lectures in ${layout.systems.length} chapters`}>
        <defs>
          {[["base", "#9fb4e6", "#3a4f86", "#141f3d"], ["viewed", "#a9d8ff", "#2f6fd0", "#0f2350"], ["studied", "#b7ffe6", "#2fb38e", "#0b3a30"], ["mastered", "#fff2c2", "#e7a93a", "#5a3608"]].map(([k, a, b, c]) => (
            <radialGradient key={k} id={`${uid}-${k}`} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor={a} /><stop offset=".45" stopColor={b} /><stop offset="1" stopColor={c} /></radialGradient>
          ))}
          {/* Glows are gradients, not filters: a hundred blurs repainted per frame is what made this page stutter. */}
          {[["base", "#6f9bff", .3], ["viewed", "#6f9bff", .45], ["studied", "#4be3ae", .55], ["mastered", "#ffcf5e", .6], ["near", "#38dfef", .7], ["picked", "#ffffff", .7]].map(([k, c, o]) => (
            <radialGradient key={k} id={`${uid}-glow-${k}`}><stop offset=".45" stopColor={c as string} stopOpacity={o} /><stop offset="1" stopColor={c as string} stopOpacity="0" /></radialGradient>
          ))}
          {layout.systems.map((_, si) => (
            <radialGradient key={si} id={`${uid}-sun${si}`} cx="38%" cy="32%" r="70%"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor={SUNS[si % SUNS.length]} /><stop offset="1" stopColor="#120a2a" /></radialGradient>
          ))}
        </defs>
        {mine.map(([a, b]) => {
          const p = layout.nodes[byKey.get(a)!.id], q = layout.nodes[byKey.get(b)!.id], on = !!sel && (key(sel.id) === a || key(sel.id) === b);
          const mx = (p.x + q.x) / 2 + (q.y - p.y) * 0.15, my = (p.y + q.y) / 2 - (q.x - p.x) * 0.15; // a gentle arc
          return <path key={a + b} className={"km-link" + (on ? " on" : "")} d={`M${p.x},${p.y} Q${mx},${my} ${q.x},${q.y}`} />;
        })}
        {layout.systems.map((sys, si) => (
          <g key={si} className="km-sun" transform={`translate(${sys.x},${sys.y})`}>
            <circle r={40} fill={`url(#${uid}-sun${si})`} />
            <text y={62} className="km-sun-name">{wrapTitle(sys.name, 22).map((ln, li) => <tspan key={li} x={0} dy={li ? 15 : 0}>{ln}</tspan>)}</text>
          </g>
        ))}
        {list.map((l, i) => {
          const p = layout.nodes[l.id], e = exams[l.id], k = key(l.id), dim = !!sel && sel.id !== l.id && !near.includes(k);
          const size = bodySize(l.pages), R = size || 13, kind = l.mastered ? "mastered" : l.studied ? "studied" : l.viewed ? "viewed" : "base";
          const arc = 2 * Math.PI * (R + 5);
          return (
            <g key={l.id} transform={`translate(${p.x},${p.y})`} tabIndex={0} role="button" aria-pressed={picked === l.id}
              className={"km-node " + kind + (size ? "" : " star") + (picked === l.id ? " picked" : "") + (dim ? " dim" : "") + (near.includes(k) ? " near" : "")}
              aria-label={`${l.title}: ${l.read} of ${l.pages} pages read${l.studied ? ", studied" : ""}${l.mastered ? ", mastered" : ""}${e ? ", in " + e.map(x => x.exam).join(", ") : ""}`}
              onClick={() => choose(l.id)} onKeyDown={ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); choose(l.id); } }}>
              <title>{cleanTitle(l.title)}</title>
              <circle className="km-hit" r={R + 12} />
              {l.read > 0 && size > 0 && <circle className="km-read" r={R + 4} strokeDasharray={`${(arc * l.read) / l.pages} ${arc}`} />}
              <circle className="km-glow" r={R * 1.9} fill={`url(#${uid}-glow-${near.includes(k) ? "near" : picked === l.id ? "picked" : kind})`} />
              {size ? <circle className="km-body" r={R} fill={`url(#${uid}-${kind})`} />
                : <polygon className="km-body" points={star(R)} fill={`url(#${uid}-${kind})`} />}
              {l.mastered && size > 0 && <ellipse className="km-saturn" rx={R + 10} ry={R * 0.32} transform="rotate(-18)" />}
              {size > 0 && <text className="km-num" y={1}>{i + 1}</text>}
              <text className="km-label" y={R + 15}>{wrapTitle(l.title).map((ln, li) => <tspan key={li} x={0} dy={li ? 12 : 0}>{ln}</tspan>)}</text>
            </g>
          );
        })}
      </svg>
      </div>
      {sel && (
        <div className="km-card" role="region" aria-label={sel.title}>
          <div>
            <small>{trf("Lecture {n} · pages {a} to {b}", { n: list.indexOf(sel) + 1, a: sel.from, b: sel.to })}</small>
            <h4 data-own>{cleanTitle(sel.title)}</h4>
            <div className="km-states">
              <span className={sel.viewed ? "on" : ""}><Eye /> {trf("Viewed {r} of {n} pages", { r: sel.read, n: sel.pages })}</span>
              <span className={sel.studied ? "on studied" : ""}><Check /> {sel.studied ? tr("Studied") : trf("Not studied yet · +{n} coins", { n: rewardFor("studied", sel.pages).coins })}</span>
              <span className={sel.mastered ? "on mastered" : ""}><Star /> {sel.mastered ? tr("Mastered") : trf("Not mastered · +{n} coins", { n: rewardFor("mastered", sel.pages).coins })}</span>
            </div>
            <RatePick key={sel.id} id={key(sel.id)} title={cleanTitle(sel.title)} changed={changed} />
            {paid?.id === sel.id && <p className="km-reward" role="status">{trf("+{n} coins · +{x} XP", { n: paid.r.coins, x: paid.r.xp })}</p>}
            {(exams[sel.id] ?? []).map(x => <p key={x.id} className="km-exam" style={{ "--exam": examColor(x.color) } as React.CSSProperties}>{x.exam} · {fmtDay(x.examDate)}</p>)}
            <div className="km-links">
              <small>{tr("Linked topics")}</small>
              {near.length ? near.map(k => { const t = byKey.get(k); return t ? (
                <span key={k} className="km-chip">
                  <button data-own onClick={() => { setPanned(false); setPicked(t.id); }}>{cleanTitle(t.title)}</button>
                  <button aria-label={trf("Remove link to {t}", { t: t.title })} onClick={() => setLinks(toggleLink(localStorage, key(sel.id), k))}><X /></button>
                </span>) : null; }) : <small> {tr("none yet")}</small>}
            </div>
          </div>
          <div className="km-actions">
            {selRev && selRev.state !== "none" && <button className={selRev.state === "due" ? "on gold" : ""} onClick={reviewNow}><Layers /> {selRev.state === "due" ? trf(selRev.due === 1 ? "Review 1 card" : "Review {n} cards", { n: selRev.due }) : trf("All {n} cards done", { n: selRev.total })}</button>}
            <button onClick={() => openBook(book.fileId, sel.next)}><BookOpen /> {trf("Open at page {n}", { n: sel.next })}</button>
            <button className={sel.studied ? "on" : ""} aria-pressed={sel.studied} onClick={() => mark("studied", !sel.studied)}><Check /> {tr(sel.studied ? "Studied ✓" : "I studied it")}</button>
            <button className={sel.mastered ? "on gold" : ""} aria-pressed={sel.mastered} onClick={() => mark("mastered", !sel.mastered)}><Star /> {tr(sel.mastered ? "Mastered ✓" : "I mastered it")}</button>
            <button className={linking ? "on" : ""} aria-pressed={linking} onClick={() => setLinking(!linking)}><Link2 /> {tr(linking ? "Cancel linking" : "Link a topic")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
