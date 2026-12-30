import { useState } from "react";
import "@fontsource/playfair-display/latin-700.css";
import { Check, ChevronDown, Download, Target } from "lucide-react";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import { scanQuestions } from "../qbook/bank";
import { scanBook } from "../tutor/pdf";
import { saveFile, type FileInfo } from "../tutor/readerStore";
import { topics } from "./medquestTopics";
import { shelve, type Entry, type Shelf } from "./shelf";

/** Books MEDQUEST gives every student. The PDFs are files of the site (public/library, 25 MB each at most on
 *  Cloudflare), so they use no Supabase space or traffic. Their topics are in medquestTopics.ts. */
type Ready = { file: string; name: string; cover: [title: string, small: string]; subject: string; shelf: Shelf; size: string; wine?: boolean; };
const books: Ready[] = [
  { file: "end-obs-gyn.pdf", name: "End Obs & Gyn: All Questions for Nahda", cover: ["End Obs & Gyn", "All questions"], subject: "Obs & Gyn", shelf: "questions", size: "3.4 MB" },
  { file: "expected-obs-gyn.pdf", name: "توقعات MEDQUEST على الـ End نسا من أسئلة السنين السابقة", cover: ["Expected Questions", "End Obs & Gyn"], subject: "Obs & Gyn · Expected", shelf: "questions", size: "1.2 MB", wine: true },
];

type Props = { files: FileInfo[]; entries: Record<string, Entry>; practise: (id: string) => void; saved: () => void };
const sum = (list: [string, number, number, number][], i: 1 | 2 | 3) => list.reduce((n, t) => n + t[i], 0);
/** The coloured counts of a book or of one topic, without the empty ones. */
const split = (all: number, red: number, yellow: number) => ([["red", red, "{n} High yield"], ["yellow", yellow, "{n} Repeated"], ["plain", all - red - yellow, "{n} Normal"]] as const).filter(([, n]) => n);

export default function MedquestBooks({ files, entries, practise, saved }: Props) {
  const [busy, setBusy] = useState(""), [failed, setFailed] = useState("");
  async function download(b: Ready) {
    setBusy(b.file); setFailed("");
    let id = "";
    try {
      const res = await fetch("/library/" + b.file);
      // While a new version is going live, Cloudflare can answer a missing file with the site's own page and a 200.
      if (!res.ok || !res.headers.get("content-type")?.includes("pdf")) throw new Error(`${res.status}`);
      // The same date everywhere gives the book the same id on every device, so highlights and edits find it.
      const f = await saveFile(new File([await res.blob()], b.name + ".pdf", { type: "application/pdf", lastModified: Date.UTC(2026, 11, 30) }));
      shelve(localStorage, [f.id], { subject: b.subject, shelf: b.shelf });
      await (b.shelf === "questions" ? scanQuestions(f.id, f.name, f.bytes, b.subject) : scanBook(f.id, f.name, f.bytes));
      if (b.shelf === "questions") id = f.id;
    } catch { setFailed(b.file); }
    setBusy(""); saved();
    if (id && location.hash === "#library") practise(id);
  }
  return (
    <section className="mq-books" aria-label={tr("MEDQUEST Books")}>
      <p>{tr("Ready-made books for every student. Download one and it goes to its own shelf, ready for Practice and the games.")}</p>
      {books.map((b) => {
        const mine = files.find((f) => f.name === b.name + ".pdf" && entries[f.id]), list = topics[b.file];
        const parts = list ? split(sum(list, 1), sum(list, 2), sum(list, 3)) : [];
        return (
          <article key={b.file} className="mq-book">
            <div className={"mq-stage" + (b.wine ? " wine" : "")} aria-hidden="true">
              <div className="mq-cover"><b dir="auto">{b.cover[0]}</b><i /><span dir="auto">{b.cover[1]}</span></div>
            </div>
            <div className="mq-info">
              <h3 dir="auto">{b.name}</h3>
              {list && <small>{trf("{n} questions · {c} topics", { n: sum(list, 1), c: list.length })}</small>}
              {list && <div className="mq-bar" aria-hidden="true">{parts.map(([k, n]) => <i key={k} className={k} style={{ flex: n }} />)}</div>}
              {list && <div className="mq-key">{parts.map(([k, n, label]) => <span key={k}><i className={k} />{trf(label, { n })}</span>)}</div>}
              <div className="mq-foot">
                {mine && busy !== b.file ? <span className="mq-saved"><Check /> {tr("Saved on this device")}</span> : <small>{b.size}</small>}
                {mine && busy !== b.file
                  ? <button className="main" onClick={() => practise(mine.id)}><Target /> {tr("Study chapters")}</button>
                  : <button className="main" disabled={!!busy} onClick={() => void download(b)}><Download /> {tr(busy === b.file ? "Downloading…" : "Download")}</button>}
              </div>
              {failed === b.file && <p role="alert">{tr("Could not download. Check the internet and the free space on this device, then try again.")}</p>}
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
