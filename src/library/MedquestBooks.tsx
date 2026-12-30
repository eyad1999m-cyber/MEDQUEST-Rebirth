import { useState } from "react";
import "@fontsource/playfair-display/latin-700.css";
import { Check, Download } from "lucide-react";
import { trf } from "../hospital/words";
import { tr } from "../i18n";
import { scanQuestions } from "../qbook/bank";
import { scanBook } from "../tutor/pdf";
import { saveFile, type FileInfo } from "../tutor/readerStore";
import { shelve, type Entry, type Shelf } from "./shelf";

/** Books MEDQUEST gives every student. The PDFs are files of the site (public/library, 25 MB each at most on
 *  Cloudflare), so they use no Supabase space or traffic. The counts are what the app reads out of each PDF. */
type Ready = { file: string; name: string; cover: [title: string, small: string]; subject: string; shelf: Shelf; size: string; wine?: boolean; count?: { all: number; topics: number; red: number; yellow: number } };
const books: Ready[] = [
  { file: "end-obs-gyn.pdf", name: "End Obs & Gyn: All Questions for Nahda", cover: ["End Obs & Gyn", "All questions"], subject: "Obs & Gyn", shelf: "questions", size: "3.4 MB", count: { all: 371, topics: 20, red: 22, yellow: 87 } },
  { file: "expected-obs-gyn.pdf", name: "توقعات MEDQUEST على الـ End نسا من أسئلة السنين السابقة", cover: ["Expected Questions", "End Obs & Gyn"], subject: "Obs & Gyn · Expected", shelf: "questions", size: "1.2 MB", wine: true, count: { all: 109, topics: 20, red: 22, yellow: 87 } },
];

type Props = { files: FileInfo[]; entries: Record<string, Entry>; open: (id: string) => void; saved: () => void };
export default function MedquestBooks({ files, entries, open, saved }: Props) {
  const [busy, setBusy] = useState(""), [failed, setFailed] = useState("");
  async function download(b: Ready) {
    setBusy(b.file); setFailed("");
    try {
      const res = await fetch("/library/" + b.file);
      // While a new version is going live, Cloudflare can answer a missing file with the site's own page and a 200.
      if (!res.ok || !res.headers.get("content-type")?.includes("pdf")) throw new Error(`${res.status}`);
      // The same date everywhere gives the book the same id on every device, so highlights and edits find it.
      const f = await saveFile(new File([await res.blob()], b.name + ".pdf", { type: "application/pdf", lastModified: Date.UTC(2026, 11, 30) }));
      shelve(localStorage, [f.id], { subject: b.subject, shelf: b.shelf });
      await (b.shelf === "questions" ? scanQuestions(f.id, f.name, f.bytes, b.subject) : scanBook(f.id, f.name, f.bytes));
    } catch { setFailed(b.file); }
    setBusy(""); saved();
  }
  return (
    <section className="mq-books" aria-label={tr("MEDQUEST Books")}>
      <p>{tr("Ready-made books for every student. Download one and it goes to its own shelf, ready for Practice and the games.")}</p>
      {books.map((b) => {
        const mine = files.find((f) => f.name === b.name + ".pdf" && entries[f.id]), c = b.count;
        const parts = c ? ([["red", c.red, "{n} High yield"], ["yellow", c.yellow, "{n} Repeated"], ["plain", c.all - c.red - c.yellow, "{n} Normal"]] as const).filter(([, n]) => n) : [];
        return (
          <article key={b.file} className="mq-book">
            <div className={"mq-stage" + (b.wine ? " wine" : "")} aria-hidden="true">
              <div className="mq-cover"><b dir="auto">{b.cover[0]}</b><i /><span dir="auto">{b.cover[1]}</span></div>
            </div>
            <div className="mq-info">
              <h3 dir="auto">{b.name}</h3>
              {c && <small>{trf("{n} questions · {c} topics", { n: c.all, c: c.topics })}</small>}
              {c && <div className="mq-bar" aria-hidden="true">{parts.map(([k, n]) => <i key={k} className={k} style={{ flex: n }} />)}</div>}
              {c && <div className="mq-key">{parts.map(([k, n, label]) => <span key={k}><i className={k} />{trf(label, { n })}</span>)}</div>}
              <div className="mq-foot">
                {mine && busy !== b.file ? <span className="mq-saved"><Check /> {tr("Saved on this device")}</span> : <small>{b.size}</small>}
                {mine && busy !== b.file
                  ? <button onClick={() => open(mine.id)}>{tr("Open book")}</button>
                  : <button className="main" disabled={!!busy} onClick={() => void download(b)}><Download /> {tr(busy === b.file ? "Downloading…" : "Download")}</button>}
              </div>
              {failed === b.file && <p role="alert">{tr("Could not download. Check the internet and the free space on this device, then try again.")}</p>}
            </div>
          </article>
        );
      })}
    </section>
  );
}
