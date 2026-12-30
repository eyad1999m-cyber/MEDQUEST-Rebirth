import { useState } from "react";
import "@fontsource/playfair-display/latin-700.css";
import { Check, ChevronDown, Download, Target } from "lucide-react";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import { saveQuestions, type Chapter } from "../qbook/bank";
import { ourBooks, type OurBook } from "./ourBooks";
import { topics } from "./medquestTopics";
import { shelve, type Entry } from "./shelf";

type Props = { bank: Record<string, unknown>; entries: Record<string, Entry>; practise: (id: string) => void; saved: () => void };
const sum = (list: [string, number, number, number][], i: 1 | 2 | 3) => list.reduce((n, t) => n + t[i], 0);
/** The coloured counts of a book or of one topic, without the empty ones. */
const split = (all: number, red: number, yellow: number) => ([["red", red, "{n} High yield"], ["yellow", yellow, "{n} Repeated"], ["plain", all - red - yellow, "{n} Normal"]] as const).filter(([, n]) => n);

export default function MedquestBooks({ bank, entries, practise, saved }: Props) {
  const [busy, setBusy] = useState(""), [failed, setFailed] = useState("");
  async function download(b: OurBook) {
    setBusy(b.id); setFailed("");
    let ok = false;
    try {
      const chapters: Chapter[] = await (await fetch(`/library/${b.slug}.json`)).json(); // a page sent instead of the file is not JSON, so it fails here
      ok = saveQuestions(b.id, b.subject, chapters);
      if (ok) shelve(localStorage, [b.id], { subject: b.subject, shelf: "questions" });
    } catch { /* told below */ }
    if (!ok) setFailed(b.id);
    setBusy(""); saved();
    if (ok && location.hash === "#library") practise(b.id);
  }
  return (
    <section className="mq-books" aria-label={tr("MEDQUEST Books")}>
      <p>{tr("Ready-made books for every student. Download one and it goes to its own shelf, ready for Practice and the games.")}</p>
      {ourBooks.map((b) => {
        const mine = !!bank[b.id] && !!entries[b.id], list = topics[b.slug];
        const parts = list ? split(sum(list, 1), sum(list, 2), sum(list, 3)) : [];
        return (
          <article key={b.id} className="mq-book">
            <div className={"mq-stage" + (b.wine ? " wine" : "")} aria-hidden="true">
              <div className="mq-cover"><b dir="auto">{b.cover[0]}</b><i /><span dir="auto">{b.cover[1]}</span></div>
            </div>
            <div className="mq-info">
              <h3 dir="auto">{b.name}</h3>
              {list && <small>{trf("{n} questions · {c} topics", { n: sum(list, 1), c: list.length })}</small>}
              {list && <div className="mq-bar" aria-hidden="true">{parts.map(([k, n]) => <i key={k} className={k} style={{ flex: n }} />)}</div>}
              {list && <div className="mq-key">{parts.map(([k, n, label]) => <span key={k}><i className={k} />{trf(label, { n })}</span>)}</div>}
              <div className="mq-foot">
                {mine && busy !== b.id ? <span className="mq-saved"><Check /> {tr("Saved on this device")}</span> : <span />}
                {mine && busy !== b.id
                  ? <button className="main" onClick={() => practise(b.id)}><Target /> {tr("Study chapters")}</button>
                  : <button className="main" disabled={!!busy} onClick={() => void download(b)}><Download /> {tr(busy === b.id ? "Downloading…" : "Download")}</button>}
              </div>
              {failed === b.id && <p role="alert">{tr("Could not download. Check the internet and the free space on this device, then try again.")}</p>}
            </div>
            {list && <details className="mq-topics">
              <summary>{tr("Topics and questions in each")}<ChevronDown /></summary>
              <ol>{list.map(([title, all, red, yellow]) => (
                <li key={title}>
                  <b>{title}</b><strong>{trf("{n} questions", { n: all })}</strong>
                  <div className="mq-key">{split(all, red, yellow).map(([k, n, label]) => <span key={k}><i className={k} />{trf(label, { n })}</span>)}</div>
                </li>
              ))}</ol>
            </details>}
          </article>
        );
      })}
    </section>
  );
}
