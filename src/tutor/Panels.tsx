import { sessionId } from "./model";
import { useState } from "react";
import {
  Archive,
  MoreHorizontal,
  Search,
  Plus,
  X,
  FileText,
  Paperclip,
  MessageSquare,
} from "lucide-react";
import { Modal } from "../ui";
import { type Chat, type Preferences, type Source } from "./model";
import { tr } from "../i18n";

export function HistoryPanel({
  chats,
  current,
  choose,
  manage,
  create,
  close,
}: {
  chats: Chat[];
  current: string;
  choose: (c: Chat) => void;
  manage: (c: Chat) => void;
  create: () => void;
  close: () => void;
}) {
  const [query, set] = useState(""),
    [archived, archive] = useState(false);
  const visible = chats.filter(
    (c) =>
      c.archived === archived &&
      [
        c.title,
        ...c.turns.flatMap((t) => [t.prompt, t.reply?.text ?? ""]),
      ].some((x) => x.toLowerCase().includes(query.toLowerCase())),
  );
  return (
    <section className="side history">
      <div className="split">
        <h2>{tr("Conversations")}</h2>
        <button title={tr("Close history")} onClick={close}>
          <X />
        </button>
      </div>
      <button
        className="primary"
        onClick={() => {
          archive(false);
          set("");
          create();
        }}
      >
        <Plus />
        {tr("New conversation")}
      </button>
      <label className="row search">
        <Search />
        <input
          type="search"
          placeholder={tr("Search chats")}
          aria-label={tr("Search conversations")}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="split">
        <small>{archived ? tr("Archived") : tr("Recent")}</small>
        <button aria-pressed={archived} onClick={() => archive(!archived)}>
          <Archive />
          {archived ? tr("Recent") : tr("Archive")}
        </button>
      </div>
      {visible.map((c) => (
        <div
          className={"thread row " + (current === c.id ? "chosen" : "")}
          key={c.id}
        >
          <button onClick={() => choose(c)}>
            <MessageSquare />
            <span dir="auto">{c.title}</span>
          </button>
          <button title={"Manage " + c.title} onClick={() => manage(c)}>
            <MoreHorizontal />
          </button>
        </div>
      ))}
      {!visible.length && <p>{tr("No conversations here.")}</p>}
      <p className="session">{tr("Session only · Reload clears chats.")}</p>
    </section>
  );
}
export function PreferencePanel({
  prefs,
  save,
  close,
}: {
  prefs: Preferences;
  save: (p: Preferences) => void;
  close: () => void;
}) {
  const [draft, set] = useState(prefs);
  return (
    <Modal title={tr("Learning preferences")} close={close}>
      <form
        className="preferences"
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
          close();
        }}
      >
        <p>
          {tr("Session settings for future tutoring. Scripted replies stay the same.")}
        </p>
        {Object.entries(draft).map(([key, value]) => (
          <label key={key}>
            {key}
            {typeof value === "boolean" ? (
              <input
                type="checkbox"
                checked={value}
                onChange={(e) => set({ ...draft, [key]: e.target.checked })}
              />
            ) : (
              <input
                value={value}
                placeholder={tr("Optional")}
                onChange={(e) => set({ ...draft, [key]: e.target.value })}
              />
            )}
          </label>
        ))}
        <p>{tr("English medical terminology, MCQs and flashcards.")}</p>
        <button className="primary">{tr("Save preferences")}</button>
      </form>
    </Modal>
  );
}
export function Sources({
  items,
  selected,
  toggle,
  add,
  inspect,
  close,
}: {
  items: Source[];
  selected: Source[];
  toggle: (s: Source) => void;
  add: (s: Source[]) => void;
  inspect: (s: Source) => void;
  close: () => void;
}) {
  const [kind, set] = useState("PDF");
  return (
    <section className="side sources">
      <div className="split">
        <h2>{tr("Study sources")}</h2>
        <button title={tr("Close sources")} onClick={close}>
          <X />
        </button>
      </div>
      <p>
        {tr("Choose sources for the next response. Only sample pages have content.")}
      </p>
      {items.map((s) => (
        <div className="source" key={s.id}>
          <label>
            <input
              type="checkbox"
              checked={selected.includes(s)}
              onChange={() => toggle(s)}
            />
            {s.name}
          </label>
          <p>
            {s.kind} · {s.text ? tr("Sample") : tr("Name only")}
          </p>
          {s.text && (
            <button onClick={() => inspect(s)}>
              <FileText />
              Page {s.page}
            </button>
          )}
        </div>
      ))}
      <label>
        {tr("Attachment type")}
        <select value={kind} onChange={(e) => set(e.target.value)}>
          {[
            "PDF",
            "Lecture notes",
            "Textbook pages",
            "Images",
            "Saved lecture",
            "Selected passage",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label className="file primary row">
        <Paperclip />
        {tr("Choose files")}
        <input
          type="file"
          multiple
          aria-label={tr("Choose files")}
          onChange={(e) => {
            add(
              Array.from(e.target.files ?? [], (f) => ({
                name: f.name,
                kind,
                id: sessionId(),
              })),
            );
            e.target.value = "";
          }}
        />
      </label>
      <p>{tr("Names only. Files are never uploaded or read. Use sample data only.")}</p>
    </section>
  );
}
