import { useState } from "react";
import { BookOpen, Check, Eye, Link2, Network, Star, X } from "lucide-react";
import type { Book } from "../bookTopics";
import { openBook } from "../library/shelf";
import { examsByTopic, linkedTo, markKey, orbitLayout, percent, readLinks, sections, setMark, toggleLink, type Lecture } from "./progress";

const fmtDay = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const short = (s: string, n = 16) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const R = 27; // node radius in map units
const examColor = (c: number) => `var(--exam-${c % 4})`;

/** The whole book as orbits around it: sections are rings, lectures sit on them, and the student's own links join them. */
export default function KnowledgeMap({ book, list, plans, changed }: {
  book: Book; list: Lecture[]; plans: Parameters<typeof examsByTopic>[0]; changed: () => void;
}) {
  const [picked, setPicked] = useState<string>(), [linking, setLinking] = useState(false), [links, setLinks] = useState(() => readLinks(localStorage));
  const key = (id: string) => markKey(book.fileId, id), byKey = new Map(list.map(l => [key(l.id), l]));
  const exams = examsByTopic(plans, book.fileId), groups = sections(book, list), layout = orbitLayout(groups),
    sel = list.find(l => l.id === picked), near = sel ? linkedTo(links, key(sel.id)) : [],
    mine = links.filter(([a, b]) => byKey.has(a) && byKey.has(b)), half = layout.size / 2;
  const mark = (kind: "studied" | "mastered", on: boolean) => { if (sel) { setMark(localStorage, key(sel.id), kind, on); changed(); } };
  function choose(id: string) {
    if (linking && sel && id !== sel.id) { setLinks(toggleLink(localStorage, key(sel.id), key(id))); setLinking(false); return; }
    setLinking(false);
    setPicked(picked === id ? undefined : id);
  }
  const n = (s: keyof Lecture) => list.filter(l => l[s]).length;
  return (
    <section className={"km" + (sel ? " has-pick" : "") + (linking ? " linking" : "")} id={"km-" + book.fileId} aria-label="Knowledge Map">
      <div className="km-head">
        <h4><Network /> Knowledge Map</h4>
        <div className="km-legend">
          <span><i className="km-key exam" /> In a Study Plan</span>
          <span><i className="km-key viewed" /> Viewed {n("viewed")}</span>
          <span><i className="km-key studied" /> Studied {n("studied")}</span>
          <span><i className="km-key mastered" /> Mastered {n("mastered")}</span>
          <span><i className="km-key link" /> Linked</span>
        </div>
      </div>
      {linking && sel && <p className="km-hint" role="status">Pick a topic to link with <b>{sel.title}</b>, or pick a linked one to remove the link.</p>}
      <svg className="km-svg" viewBox={`${-half} ${-half} ${layout.size} ${layout.size}`} role="group" aria-label={`Map of ${list.length} lectures`}>
        {layout.rings.map((r, i) => <circle key={i} className={"km-ring" + (i ? "" : " first")} r={r} />)}
        {mine.map(([a, b]) => {
          const p = layout.nodes[byKey.get(a)!.id], q = layout.nodes[byKey.get(b)!.id], on = !!sel && (key(sel.id) === a || key(sel.id) === b);
          // Bend each link a little towards the centre so lines do not run over the nodes on the ring.
          const mx = (p.x + q.x) * 0.38, my = (p.y + q.y) * 0.38;
          return <path key={a + b} className={"km-link" + (on ? " on" : "")} d={`M${p.x},${p.y} Q${mx},${my} ${q.x},${q.y}`} />;
        })}
        <g className="km-core">
          <circle r={58} />
          <text y={-4}>{short(book.fileName.replace(/\.pdf$/i, ""), 14)}</text>
          <text y={14} className="sub">{percent(n("studied"), list.length)}% studied</text>
        </g>
        {layout.labels.map(l => (
          <g key={l.name} className="km-section" transform={`translate(${l.x},${l.y})`}>
            <rect x={-(Math.min(28, l.name.length) * 3.9 + 12)} y={-11} width={Math.min(28, l.name.length) * 7.8 + 24} height={22} rx={11} />
            <text y={4}>{short(l.name, 28)}</text>
          </g>
        ))}
        {list.map((l, i) => {
          const p = layout.nodes[l.id], e = exams[l.id], k = key(l.id), dim = !!sel && sel.id !== l.id && !near.includes(k);
          const arc = 2 * Math.PI * (R + 5);
          return (
            <g key={l.id} transform={`translate(${p.x},${p.y})`} tabIndex={0} role="button" aria-pressed={picked === l.id}
              className={"km-node" + (l.viewed ? " viewed" : "") + (l.studied ? " studied" : "") + (l.mastered ? " mastered" : "") + (picked === l.id ? " picked" : "") + (dim ? " dim" : "") + (near.includes(k) ? " near" : "")}
              aria-label={`${l.title}: ${l.read} of ${l.pages} pages read${l.studied ? ", studied" : ""}${l.mastered ? ", mastered" : ""}${e ? ", in " + e.map(x => x.exam).join(", ") : ""}`}
              onClick={() => choose(l.id)} onKeyDown={ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); choose(l.id); } }}>
              <title>{l.title}</title>
              {e && <circle className="km-exam-ring" r={R + 11} style={{ stroke: examColor(e[0].color) }} />}
              {l.read > 0 && <circle className="km-read" r={R + 5} strokeDasharray={`${(arc * l.read) / l.pages} ${arc}`} />}
              <circle className="km-dot" r={R} />
              <text className="km-num" y={1}>{i + 1}</text>
              <text className="km-label" y={R + 26}>{short(l.title)}</text>
              {l.mastered ? <text className="km-badge" x={R - 4} y={-R + 8}>★</text> : l.studied ? <text className="km-badge ok" x={R - 4} y={-R + 8}>✓</text> : null}
            </g>
          );
        })}
      </svg>
      {sel && (
        <div className="km-card" role="region" aria-label={sel.title}>
          <div>
            <small>Lecture {list.indexOf(sel) + 1} · pages {sel.from}–{sel.to}</small>
            <h4>{sel.title}</h4>
            <div className="km-states">
              <span className={sel.viewed ? "on" : ""}><Eye /> Viewed · {sel.read}/{sel.pages} pages</span>
              <span className={sel.studied ? "on studied" : ""}><Check /> {sel.studied ? "Studied" : "Not studied yet"}</span>
              <span className={sel.mastered ? "on mastered" : ""}><Star /> {sel.mastered ? "Mastered" : "Not mastered"}</span>
            </div>
            {(exams[sel.id] ?? []).map(x => <p key={x.id} className="km-exam" style={{ "--exam": examColor(x.color) } as React.CSSProperties}>{x.exam} · {fmtDay(x.examDate)}</p>)}
            <div className="km-links">
              <small>Linked topics</small>
              {near.length ? near.map(k => { const t = byKey.get(k); return t ? (
                <span key={k} className="km-chip">
                  <button onClick={() => setPicked(t.id)}>{t.title}</button>
                  <button aria-label={`Remove link to ${t.title}`} onClick={() => setLinks(toggleLink(localStorage, key(sel.id), k))}><X /></button>
                </span>) : null; }) : <small> none yet</small>}
            </div>
          </div>
          <div className="km-actions">
            <button onClick={() => openBook(book.fileId, sel.next)}><BookOpen /> Open at page {sel.next}</button>
            <button className={sel.studied ? "on" : ""} aria-pressed={sel.studied} onClick={() => mark("studied", !sel.studied)}><Check /> {sel.studied ? "Studied ✓" : "I studied it"}</button>
            <button className={sel.mastered ? "on gold" : ""} aria-pressed={sel.mastered} onClick={() => mark("mastered", !sel.mastered)}><Star /> {sel.mastered ? "Mastered ✓" : "I mastered it"}</button>
            <button className={linking ? "on" : ""} aria-pressed={linking} onClick={() => setLinking(!linking)}><Link2 /> {linking ? "Cancel linking" : "Link a topic"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
