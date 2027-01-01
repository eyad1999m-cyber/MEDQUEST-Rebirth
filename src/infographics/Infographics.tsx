import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Copy, ExternalLink, ImagePlus, Pencil, Sparkles, Trash2 } from "lucide-react";
import { listBooks, type Book } from "../bookTopics";
import { OPEN_BOOK } from "../library/shelf";
import { openIn, sites } from "../tutor/aiAccount";
import { readState, writeState } from "../tutor/readerStore";
import { buildPrompt, styles } from "./prompts";
import { deleteSaved, grouped, linkTo, listSaved, MAX_BYTES, newId, putSaved, type Cover, type Link, type Saved } from "./store";
import Editor, { type Made } from "./Editor";
import Viewer from "./Viewer";
import "./infographics.css";
import { tr } from "../i18n";

/** Opens the book in Professor AI's reader at the topic's first page. */
function openBook(link: Link) {
  writeState(link.fileId, { zoom: 1, ...readState(link.fileId), page: link.page, scroll: 0 });
  window.dispatchEvent(new CustomEvent(OPEN_BOOK, { detail: link.fileId }));
  location.hash = "#professor-ai";
}

function Thumb({ image, alt, open }: { image: Blob; alt: string; open?: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const u = URL.createObjectURL(image); setUrl(u); return () => URL.revokeObjectURL(u); }, [image]);
  if (!url) return null;
  return open
    ? <button type="button" className="ig-thumb" onClick={open} title={tr("Open")}><img decoding="async" src={url} alt={alt} /></button>
    : <a href={url} target="_blank" rel="noopener" title={tr("Open full size")}><img decoding="async" src={url} alt={alt} /></a>;
}

/** Step 4: add an image made in the student's AI and link it to a book topic. */
function SaveForm({ books, bookId, topicTitle, saved, incoming }: { books: Book[]; bookId: string; topicTitle: string; saved: (x: Saved) => void; incoming: Made | null }) {
  const first = books.find(b => b.fileId === bookId);
  const [image, setImage] = useState<File | null>(null),
    [covers, setCovers] = useState<Cover[]>([]), // bars made in the editor, kept with the picture
    [book, setBook] = useState(first?.fileId ?? ""),
    [topicId, setTopicId] = useState(first?.topics.find(t => t.title === topicTitle)?.id ?? ""),
    [words, setWords] = useState<Made["words"]>(),
    [title, setTitle] = useState(""),
    [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null), form = useRef<HTMLFormElement>(null),
    chosen = books.find(b => b.fileId === book),
    topic = chosen?.topics.find(t => t.id === topicId);
  // Follow the topic chosen in step 1 until the student picks one here.
  useEffect(() => { if (!image) { setBook(first?.fileId ?? ""); setTopicId(first?.topics.find(t => t.title === topicTitle)?.id ?? ""); } }, [bookId, topicTitle]);

  function take(f: File | undefined, bars: Cover[] = [], read?: Made["words"]) {
    if (!f) return;
    setCovers(bars); setWords(read);
    if (!f.type.startsWith("image/")) return setNotice("Choose an image (PNG, JPG, WEBP or SVG).");
    if (f.size > MAX_BYTES) return setNotice("This image is over 15 MB.");
    setImage(f);
    setNotice("");
  }
  useEffect(() => { if (incoming) { take(incoming.file, incoming.covers, incoming.words); form.current?.scrollIntoView({ behavior: "smooth", block: "start" }); } }, [incoming]);
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const f = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith("image/"));
      if (f) { e.preventDefault(); take(f); }
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!image) return;
    const name = title.trim() || topic?.title || image.name.replace(/\.[^.]+$/, "");
    const item: Saved = { id: newId(), title: name.slice(0, 120), image, added: Date.now(), link: chosen && topic ? linkTo(chosen, topic) : undefined, ...(covers.length && { covers }), words };
    try {
      await putSaved(item);
    } catch { return setNotice("Could not save: the browser storage may be full or blocked."); }
    setImage(null);
    setTitle("");
    if (input.current) input.current.value = "";
    setCovers([]);
    setNotice(`Saved "${name}".`);
    saved(item);
  }

  return (
    <form ref={form} className="ig-step ig-save" onSubmit={save}>
      <h3><span>5</span> {tr("Save your infographic here")}</h3>
      <label className={"ig-drop" + (image ? " has" : "")} onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); take([...e.dataTransfer.files][0]); }}>
        {image ? <Thumb image={image} alt={tr("New infographic")} /> : <ImagePlus />}
        <span>{image ? image.name : tr("Drop the image here, paste it (Ctrl+V) or click to choose a file")}</span>
        <input ref={input} type="file" accept="image/*" onChange={e => take(e.target.files?.[0])} />
      </label>
      <div className="ig-row">
        <label>{tr("Book")}
          <select value={book} onChange={e => { setBook(e.target.value); setTopicId(""); }}>
            <option value="">{tr("No book")}</option>
            {books.map(b => <option key={b.fileId} value={b.fileId}>{b.fileName.replace(/\.pdf$/i, "")}</option>)}
          </select>
        </label>
        <label>{tr("Topic from its index")}
          <select value={topicId} disabled={!chosen} onChange={e => setTopicId(e.target.value)}>
            <option value="">{tr("Choose a topic…")}</option>
            {chosen?.topics.map(t => <option key={t.id} value={t.id}>{t.title} (p. {t.from}–{t.to})</option>)}
          </select>
        </label>
      </div>
      <label>{tr("Title (optional)")}
        <input value={title} maxLength={120} placeholder={topic?.title ?? "e.g. Ectopic pregnancy flowchart"} onChange={e => setTitle(e.target.value)} />
      </label>
      <button type="submit" className="ig-primary" disabled={!image || (!!chosen && !topic)}>{tr("Save infographic")}</button>
      <p role="status" className="ig-muted">{notice}</p>
    </form>
  );
}

export default function Infographics() {
  const [books] = useState(() => listBooks(localStorage).filter(b => b.topics.length)),
    [bookId, setBookId] = useState(""),
    [topic, setTopic] = useState(""),
    [style, setStyle] = useState(styles[0]),
    [notice, setNotice] = useState(""),
    [saved, setSaved] = useState<Saved[]>([]),
    [editing, setEditing] = useState<Saved | null>(null), // saved picture being edited in place, on its own page
    [viewing, setViewing] = useState<Saved | null>(null), // saved picture open on its own page
    [made, setMade] = useState<Made | null>(null); // picture composed in the editor, waiting in the save form
  const refresh = () => listSaved().then(setSaved, () => setNotice("Could not read what is saved on this device. Close the app fully and open it again."));
  const editIt = (x: Saved) => { setViewing(null); setEditing(x); };
  useEffect(() => { void refresh(); addEventListener("medquest:infographics", refresh); return () => removeEventListener("medquest:infographics", refresh); }, []); // the event: some came from the account
  const book = books.find(b => b.fileId === bookId),
    prompt = buildPrompt(topic, style);
  const reset = (fn: () => void) => { fn(); setNotice(""); };

  function copy() {
    navigator.clipboard?.writeText(prompt).then(() => setNotice("Prompt copied. Paste it in your AI."), () => setNotice("Copy blocked by the browser: select the text and copy it."));
  }
  function open(site: (typeof sites)[number]) {
    openIn(site, prompt);
    const long = site !== "Gemini" && encodeURIComponent(prompt).length >= 6000;
    setNotice(long ? `Prompt copied. It is too long for a link: ${site} opened empty, paste it (Ctrl+V).` : site === "Gemini" ? "Prompt copied. Paste it in Gemini (Ctrl+V)." : `Opened ${site} with the prompt. It is also copied.`);
  }

  return (
    <article className="infographics">
      <section className="ig-step">
        <h3><span>1</span> {tr("Choose a topic")} <small>{tr("(optional)")}</small></h3>
        {books.length ? <div className="ig-row">
          <label>{tr("Book")}
            <select value={bookId} onChange={e => reset(() => { setBookId(e.target.value); setTopic(""); })}>
              <option value="">{tr("Choose a book…")}</option>
              {books.map(b => <option key={b.fileId} value={b.fileId}>{b.fileName.replace(/\.pdf$/i, "")}</option>)}
            </select>
          </label>
          <label>{tr("Topic from its index")}
            <select value={book?.topics.find(t => t.title === topic)?.id ?? ""} disabled={!book}
              onChange={e => reset(() => setTopic(book?.topics.find(t => t.id === e.target.value)?.title ?? ""))}>
              <option value="">{tr("Choose a topic…")}</option>
              {book?.topics.map(t => <option key={t.id} value={t.id}>{t.title} (p. {t.from}–{t.to})</option>)}
            </select>
          </label>
        </div> : <p className="ig-muted">{tr("Books with topics from Professor AI show up here. You can also type any topic.")}</p>}
        <label>{books.length ? tr("Or type a topic") : tr("Topic")}
          <input value={topic} maxLength={120} placeholder="e.g. Ectopic pregnancy" onChange={e => reset(() => setTopic(e.target.value))} />
        </label>
      </section>

      <section className="ig-step">
        <h3><span>2</span> {tr("Choose a style")}</h3>
        <div className="ig-styles" role="radiogroup" aria-label={tr("Infographic style")}>
          {styles.map(s => (
            <button key={s.id} role="radio" aria-checked={s === style} className={s.recommended ? "ig-premium" : undefined} onClick={() => reset(() => setStyle(s))}>
              {s.recommended && <em>★ {tr("Recommended")}</em>}
              <b>{s.recommended ? tr("Premium medical poster") : s.name}</b><small>{s.recommended ? tr("Mechanisms, drugs, comparisons and exam points in one poster") : s.hint}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="ig-step">
        <h3><span>3</span> {tr("Copy the prompt and make it in your AI")}</h3>
        <textarea dir="ltr" aria-label={tr("Prompt")} value={prompt} rows={9} readOnly />
        <div className="ig-actions">
          <button className="ig-copy" onClick={copy}>{notice.startsWith("Prompt copied") ? <Check /> : <Copy />} Copy prompt</button>
          {sites.map(s => <button key={s} onClick={() => open(s)}><ExternalLink /> {s}</button>)}
        </div>
        <p role="status" className="ig-muted">{notice}</p>
        <p className="ig-muted"><Sparkles /> {tr("Opens in your own account, so it is free. Then paste the text from your book or attach a screenshot of the pages, and send.")}</p>
      </section>

      <Editor done={setMade} load={null} />
      <SaveForm books={books} bookId={bookId} topicTitle={topic} saved={x => { refresh(); setViewing(x); }} incoming={made} />

      <section className="ig-gallery" aria-label={tr("My infographics")}>
        <h3>{tr("My infographics")}</h3>
        {!saved.length && <p className="ig-empty">{tr("No infographics yet. Make one in your AI and save it above.")}</p>}
        {grouped(saved).map(b => (
          <details key={b.name} open>
            <summary><b>{b.name}</b></summary>
            <div className="ig-strip">
            {b.topics.map(t => (
              <div key={t.link?.topicId ?? "none"} className="ig-topic">
                <ul>
                  {t.items.map(x => (
                    <li key={x.id}>
                      <Thumb image={x.image} alt={x.title} open={() => setViewing(x)} />
                      <span>{x.title}</span>
                      {x.link ? <>
                        {x.link.topic !== x.title && <small dir="auto">{x.link.topic}</small>}
                        <button className="ig-page" onClick={() => openBook(x.link!)} title={tr("Open the book at this topic")}><BookOpen /> Open book p. {x.link.page}</button>
                      </> : <small>{tr("Not linked to a topic")}</small>}
                      <button className="ig-edit" aria-label={`Highlight, write or cover on ${x.title}`} title="Highlight, write or cover"
                        onClick={() => editIt(x)}><Pencil /></button>
                      <button className="ig-remove" aria-label={`Delete ${x.title}`} title={tr("Delete")}
                        onClick={() => { if (confirm(`Delete "${x.title}"?`)) deleteSaved(x.id).then(refresh); if (viewing?.id === x.id) setViewing(null); }}><Trash2 /></button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            </div>
          </details>
        ))}
        <small className="ig-muted">{tr("Saved on your account: up to 40 pictures, on all your devices. More than that stay on this device.")}</small>
      </section>
      {editing && (
        <div className="ig-viewer ig-editing">
          <Editor key={editing.id} load={{ file: new File([editing.image], editing.title, { type: editing.image.type }), covers: editing.covers ?? [], words: editing.words }}
            replace={{ cancel: () => { setViewing(editing); setEditing(null); } }}
            done={async m => {
              // The edited picture takes the place of the old one: same id, title and book topic.
              const next: Saved = { ...editing, image: m.file, covers: m.covers.length ? m.covers : undefined, words: m.words };
              await putSaved(next);
              await refresh();
              setEditing(null);
              setViewing(next);
            }} />
        </div>
      )}
      {viewing && <Viewer item={viewing} list={grouped(saved).flatMap(b => b.topics.flatMap(t => t.items))} show={setViewing} close={() => setViewing(null)} edit={() => editIt(viewing)} openBook={viewing.link ? () => openBook(viewing.link!) : undefined} />}
    </article>
  );
}
