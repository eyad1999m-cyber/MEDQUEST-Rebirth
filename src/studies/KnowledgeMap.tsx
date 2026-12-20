import { useState } from "react";
import { BookOpen, Check, Eye, Star, Network } from "lucide-react";
import type { Book } from "../bookTopics";
import { openBook } from "../library/shelf";
import { examsByTopic, markKey, percent, sections, setMark, type Exam, type Lecture } from "./progress";

const fmtDay = (d: string) => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The whole book as topic circles: read pages as an arc, Study Plan exams as a ring, the student's own marks as badges. */
export default function KnowledgeMap({ book, list, plans, changed }: {
  book: Book; list: Lecture[]; plans: Parameters<typeof examsByTopic>[0]; changed: () => void;
}) {
  const [picked, setPicked] = useState<string>();
  const exams = examsByTopic(plans, book.fileId), groups = sections(book, list),
    sel = list.find(l => l.id === picked), selExams = sel ? exams[sel.id] ?? [] : [];
  const mark = (kind: "studied" | "mastered", on: boolean) => { if (sel) { setMark(localStorage, markKey(book.fileId, sel.id), kind, on); changed(); } };
  const n = (s: keyof Lecture) => list.filter(l => l[s]).length;
  return (
    <section className="km" id={"km-" + book.fileId} aria-label="Knowledge Map">
      <div className="km-head">
        <h4><Network /> Knowledge Map</h4>
        <div className="km-legend">
          <span><i className="km-key exam" /> In a Study Plan</span>
          <span><i className="km-key viewed" /> Viewed {n("viewed")}</span>
          <span><i className="km-key studied"><Check /></i> Studied {n("studied")}</span>
          <span><i className="km-key mastered"><Star /></i> Mastered {n("mastered")}</span>
        </div>
      </div>
      {groups.map((g, gi) => (
        <div key={gi} className="km-section">
          {g.name && <h5>{g.name}</h5>}
          <ol className="km-nodes">
            {g.lectures.map((l, i) => {
              const e = exams[l.id], num = list.indexOf(l) + 1;
              return (
                <li key={l.id}>
                  <button className={"km-node" + (l.viewed ? " viewed" : "") + (l.studied ? " studied" : "") + (l.mastered ? " mastered" : "") + (e ? " in-plan" : "") + (picked === l.id ? " picked" : "")}
                    style={{ "--read": percent(l.read, l.pages) + "%", "--exam": e ? `var(--exam-${e[0].color % 4})` : undefined,
                      "--y": Math.round(Math.sin(i * 1.7) * 14) + "px", "--d": (i % 5) * -1.3 + "s" } as React.CSSProperties}
                    aria-pressed={picked === l.id} onClick={() => setPicked(picked === l.id ? undefined : l.id)}
                    aria-label={`${l.title}: ${l.read} of ${l.pages} pages read${l.studied ? ", studied" : ""}${l.mastered ? ", mastered" : ""}${e ? ", in " + e.map(x => x.exam).join(", ") : ""}`}>
                    <span className="km-orb">{e && <i className="km-orbit" />}<b>{num}</b></span>
                    {l.mastered ? <i className="km-badge mastered"><Star /></i> : l.studied ? <i className="km-badge studied"><Check /></i> : null}
                    <span className="km-title">{l.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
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
            {selExams.map((x: Exam) => <p key={x.id} className="km-exam" style={{ "--exam": `var(--exam-${x.color % 4})` } as React.CSSProperties}>{x.exam} · {fmtDay(x.examDate)}</p>)}
          </div>
          <div className="km-actions">
            <button onClick={() => openBook(book.fileId, sel.next)}><BookOpen /> Open at page {sel.next}</button>
            <button className={sel.studied ? "on" : ""} aria-pressed={sel.studied} onClick={() => mark("studied", !sel.studied)}><Check /> {sel.studied ? "Studied ✓" : "I studied it"}</button>
            <button className={sel.mastered ? "on gold" : ""} aria-pressed={sel.mastered} onClick={() => mark("mastered", !sel.mastered)}><Star /> {sel.mastered ? "Mastered ✓" : "I mastered it"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
