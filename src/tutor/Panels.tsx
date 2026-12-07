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
        <h2>Conversations</h2>
        <button title="Close history" onClick={close}>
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
        New conversation
      </button>
      <label className="row search">
        <Search />
        <input
          type="search"
          placeholder="Search chats"
          aria-label="Search conversations"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="split">
        <small>{archived ? "Archived" : "Recent"}</small>
        <button aria-pressed={archived} onClick={() => archive(!archived)}>
          <Archive />
          {archived ? "Recent" : "Archive"}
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
      {!visible.length && <p>No conversations here.</p>}
      <p className="session">Session only · Reload clears chats.</p>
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
    <Modal title="Learning preferences" close={close}>
      <form
        className="preferences"
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
          close();
        }}
      >
        <p>
          Session settings for future tutoring. Scripted replies stay the same.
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
                placeholder="Optional"
                onChange={(e) => set({ ...draft, [key]: e.target.value })}
              />
            )}
          </label>
        ))}
        <p>English medical terminology, MCQs and flashcards.</p>
        <button className="primary">Save preferences</button>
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
        <h2>Study sources</h2>
        <button title="Close sources" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Choose sources for the next response. Only sample pages have content.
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
            {s.kind} · {s.text ? "Sample" : "Name only"}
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
        Attachment type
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
        Choose files
        <input
          type="file"
          multiple
          aria-label="Choose files"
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
      <p>Names only. Files are never uploaded or read. Use sample data only.</p>
    </section>
  );
}
