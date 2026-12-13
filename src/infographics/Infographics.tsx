import { useState } from "react";
import { Check, Copy, ExternalLink, Sparkles } from "lucide-react";
import { listBooks } from "../bookTopics";
import { openIn, sites } from "../tutor/aiAccount";
import { buildPrompt, styles } from "./prompts";
import "./infographics.css";

export default function Infographics() {
  const [books] = useState(() => listBooks(localStorage).filter(b => b.topics.length)),
    [bookId, setBookId] = useState(""),
    [topic, setTopic] = useState(""),
    [style, setStyle] = useState(styles[0]),
    [edited, setEdited] = useState<string | null>(null), // student's own changes to the prompt
    [notice, setNotice] = useState("");
  const book = books.find(b => b.fileId === bookId),
    prompt = edited ?? (topic.trim() ? buildPrompt(topic, style) : "");
  const reset = (fn: () => void) => { fn(); setEdited(null); setNotice(""); };

  function copy() {
    navigator.clipboard?.writeText(prompt).then(() => setNotice("Prompt copied. Paste it in your AI."), () => setNotice("Copy blocked by the browser: select the text and copy it."));
  }
  function open(site: (typeof sites)[number]) {
    openIn(site, prompt);
    setNotice(site === "Gemini" ? "Prompt copied. Paste it in Gemini (Ctrl+V)." : `Opened ${site} with the prompt. It is also copied.`);
  }

  return (
    <article className="infographics">
      <section className="ig-step">
        <h3><span>1</span> Choose a topic</h3>
        {books.length ? <div className="ig-row">
          <label>Book
            <select value={bookId} onChange={e => reset(() => { setBookId(e.target.value); setTopic(""); })}>
              <option value="">Choose a book…</option>
              {books.map(b => <option key={b.fileId} value={b.fileId}>{b.fileName.replace(/\.pdf$/i, "")}</option>)}
            </select>
          </label>
          <label>Topic from its index
            <select value={book?.topics.find(t => t.title === topic)?.id ?? ""} disabled={!book}
              onChange={e => reset(() => setTopic(book?.topics.find(t => t.id === e.target.value)?.title ?? ""))}>
              <option value="">Choose a topic…</option>
              {book?.topics.map(t => <option key={t.id} value={t.id}>{t.title} (p. {t.from}–{t.to})</option>)}
            </select>
          </label>
        </div> : <p className="ig-muted">Books with topics from Professor AI show up here. You can also type any topic.</p>}
        <label>{books.length ? "Or type a topic" : "Topic"}
          <input value={topic} maxLength={120} placeholder="e.g. Ectopic pregnancy" onChange={e => reset(() => setTopic(e.target.value))} />
        </label>
      </section>

      <section className="ig-step">
        <h3><span>2</span> Choose a style</h3>
        <div className="ig-styles" role="radiogroup" aria-label="Infographic style">
          {styles.map(s => (
            <button key={s.id} role="radio" aria-checked={s === style} onClick={() => reset(() => setStyle(s))}>
              <b>{s.name}</b><small>{s.hint}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="ig-step">
        <h3><span>3</span> Copy the prompt and make it in your AI</h3>
        <textarea aria-label="Prompt" value={prompt} rows={7} disabled={!prompt}
          placeholder="Choose a topic to get its prompt." onChange={e => setEdited(e.target.value)} />
        <div className="ig-actions">
          <button className="ig-copy" disabled={!prompt} onClick={copy}>{notice.startsWith("Prompt copied") ? <Check /> : <Copy />} Copy prompt</button>
          {sites.map(s => <button key={s} disabled={!prompt} onClick={() => open(s)}><ExternalLink /> {s}</button>)}
        </div>
        <p role="status" className="ig-muted">{notice}</p>
        <p className="ig-muted"><Sparkles /> Opens in your own account, so it is free. Tip: attach the book pages of this topic so the AI uses your book.</p>
      </section>
    </article>
  );
}
