import { useContext, useEffect, useRef, useState } from "react";
import { CardContext } from "../cloud/card";
import {
  PanelLeft,
  Files,
  SlidersHorizontal,
  Plus,
  Paperclip,
  ArrowUp,
  Square,
  Maximize2,
  Minimize2,
  GraduationCap,
  BookOpen,
  MessageSquare,
  X,
  ExternalLink,
  Brain,
} from "lucide-react";
import Markdown from "react-markdown";
import { Modal } from "../ui";
import { deepOn, setDeep } from "./aiAccount";
import { HistoryPanel, PreferencePanel, Sources } from "./Panels";
import { Response, TutorAvatar } from "./Response";
import { useChats } from "./useChats";
import {
  lecture,
  notes,
  modes,
  question,
  type Mode,
  type Source,
  type Chat,
} from "./model";
import Reader from "./Reader";
import { contextPrompt, levels, tools, type Level, type ReaderContext, type Tool } from "./annotations";
import { readLayout, writeLayout, type Layout } from "./readerStore";
import { bookRequest, OPEN_BOOK, type OpenBook } from "../library/shelf";
import { LIMIT_MESSAGE, openIn, sites } from "./aiAccount";
import { sitePrompt } from "./service";

/** Open the same request in the student's own ChatGPT, Claude or Gemini (signed in with their account). */
function SiteButtons({ ctx }: { ctx: ReaderContext }) {
  return (
    <div className="row site-buttons">
      <small>{tr("Ask in your account:")}</small>
      {sites.map((s) => (
        <button key={s} onClick={() => openIn(s, sitePrompt(ctx))}><ExternalLink /> {s}</button>
      ))}
    </div>
  );
}
import "./tutor.css";
import { tr } from "../i18n";

export default function Tutor({
  active,
  entry,
}: {
  active: boolean;
  entry: string;
}) {
  const signedIn = useContext(CardContext);
  const {
    list,
    c,
    prefs,
    save,
    patch,
    choose,
    create,
    remove,
    send,
    update,
    pending,
    partial,
    stop,
  } = useChats();
  const [layout, setLayout] = useState<Layout>(readLayout),
    [level, setLevel] = useState<Level>("Medical Student"),
    [jump, setJump] = useState<{ page: number; n: number }>(),
    [startPage, setStartPage] = useState<number>(), // page asked for when the reader was closed
    [book, setBook] = useState("Cardiac Cycle (sample).pdf"),
    [tab, setTab] = useState<"book" | "chat">("book"),
    [card, setCard] = useState(false),
    study = useRef<HTMLDivElement>(null);
  function arrange(next: Partial<Layout>) {
    setLayout(l => {
      const merged = { ...l, ...next };
      writeLayout(merged);
      return merged;
    });
  }
  // A book opened from the Library: show the reader with that file.
  useEffect(() => {
    const open = (e: Event) => { const r = bookRequest((e as CustomEvent<OpenBook>).detail); setStartPage(r.page); arrange({ open: true, lastFile: r.id }); setTab("book"); };
    window.addEventListener(OPEN_BOOK, open);
    return () => window.removeEventListener(OPEN_BOOK, open);
  }, []);
  function ask(ctx: ReaderContext) {
    send(contextPrompt(ctx), undefined, ctx);
    if (layout.chat) setTab("chat");
    else setCard(true);
  }
  const focusBook = layout.open && !layout.chat,
    last = c.turns.at(-1);
  function resize(clientX: number) {
    const r = study.current?.getBoundingClientRect();
    if (!r) return;
    const pct = ((layout.side === "left" ? clientX - r.left : r.right - clientX) / r.width) * 100;
    arrange({ width: Math.round(Math.min(75, Math.max(25, pct))) });
  }
  const [panel, pane] = useState(innerWidth >= 1160 && !readLayout().open ? "history" : ""),
    [modal, show] = useState(""),
    [ref, reference] = useState(lecture),
    [target, manage] = useState<Chat>(c),
    [items, add] = useState([lecture, notes]),
    [big, expand] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null),
    feed = useRef<HTMLDivElement>(null);
  function close() {
    show("");
  }
  function toggle(p: string) {
    pane(panel === p ? "" : p);
  }
  function dismiss() {
    if (innerWidth < 1160) pane("");
    expand(false);
  }
  function start(draft = "") {
    create(draft);
    dismiss();
    requestAnimationFrame(() => input.current?.focus());
  }
  function inspect(s: Source) {
    if (s.kind === "Reader PDF" && layout.open) {
      setJump({ page: Number(s.page) || 1, n: Date.now() });
      setTab("book");
      return;
    }
    reference(s);
    show("Sample page");
  }
  useEffect(() => {
    if (!active) {
      stop();
      close();
      return;
    }
    dismiss();
    if (entry === "Upload lecture") pane("sources");
    if (entry === "Start study session") start();
    if (entry === "Explain a medical topic") start("Explain ");
  }, [active, entry]);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = 0;
  }, [c.id]);
  useEffect(() => {
    if (pending) {
      expand(false);
      document.getElementById(pending.turn)?.scrollIntoView({ block: "start" });
    }
  }, [pending]);
  const busy = !!pending;
  return (
    <div hidden={!active}>
      <div
        className="tutor"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !modal) pane("");
        }}
      >
        <div className="split tutor-title">
          <h1 className="row">
            <TutorAvatar />
            {tr("Professor AI")}
          </h1>
          {!signedIn && <span className="sample">{tr("Local demo")}</span>}
        </div>
        <div className="workspace">
          {panel === "history" && (
            <HistoryPanel
              chats={list}
              current={c.id}
              choose={(x) => {
                choose(x);
                dismiss();
              }}
              create={() => start()}
              manage={(x) => {
                manage(x);
                show("Manage conversation");
              }}
              close={() => pane("")}
            />
          )}
          <div ref={study} className={`study-split book-${layout.side} show-${tab}` + (layout.open ? " with-book" : "") + (focusBook ? " book-only" : "")}
            style={{ "--book": layout.width + "%" } as React.CSSProperties}>
          {layout.open && (
            <>
              <div className="study-tabs" role="tablist">
                <button role="tab" aria-selected={tab === "book"} onClick={() => setTab("book")}><BookOpen /> {tr("Book")}</button>
                <button role="tab" aria-selected={tab === "chat"} onClick={() => setTab("chat")}><MessageSquare /> {tr("Chat")}</button>
              </div>
              <Reader
                active={active}
                initialPage={startPage}
                side={layout.side}
                swap={() => arrange({ side: layout.side === "left" ? "right" : "left" })}
                ask={ask}
                level={level}
                jump={jump}
                initialFile={layout.lastFile}
                remember={(id, name) => { setBook(name); if (id !== layout.lastFile) arrange({ lastFile: id }); }}
                chat={!!layout.chat}
                toggleChat={() => { arrange({ chat: !layout.chat }); setCard(false); setTab(layout.chat ? "book" : "chat"); }}
              >
                {focusBook && card && last?.context && (
                  <section className="ai-card" aria-label={tr("Professor AI explanation")}>
                    <div className="row ai-card-bar">
                      <TutorAvatar />
                      <b>{tr("Professor AI")}</b>
                      <span className="reader-spacer" />
                      <DeepToggle />
                      <button onClick={() => { arrange({ chat: true }); setCard(false); setTab("chat"); }}><MessageSquare /> {tr("Open in chat")}</button>
                      <button title={tr("Close")} onClick={() => setCard(false)}><X /></button>
                    </div>
                    <div className="ai-card-body">
                      {pending?.turn === last.id ? (
                        <Thinking partial={partial} />
                      ) : last.status ? (
                        <div role="alert">
                          {last.status}
                          {last.status !== LIMIT_MESSAGE && <button disabled={busy} onClick={() => send(last.prompt, last)}>{tr("Retry")}</button>}
                        </div>
                      ) : last.reply && (
                        <Response
                          reply={last.reply}
                          answer={(answer) => update(last.id, { reply: { ...last.reply!, answer } })}
                          inspect={inspect}
                          busy={busy}
                          retry={() => send(last.prompt, last, last.context)}
                          act={(s) => show(s)}
                        />
                      )}
                      {pending?.turn !== last.id && <SiteButtons ctx={last.context} />}
                    </div>
                  </section>
                )}
              </Reader>
              <div
                className="study-divider"
                role="separator"
                aria-orientation="vertical"
                aria-label={tr("Resize book and chat")}
                aria-valuemin={25}
                aria-valuemax={75}
                aria-valuenow={layout.width}
                tabIndex={0}
                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && resize(e.clientX)}
                onKeyDown={(e) => {
                  const d = (e.key === "ArrowLeft" ? -2 : e.key === "ArrowRight" ? 2 : 0) * (layout.side === "left" ? 1 : -1);
                  if (d) { e.preventDefault(); arrange({ width: Math.min(75, Math.max(25, layout.width + d)) }); }
                }}
              />
            </>
          )}
          <section className={"conversation " + (panel ? "panel-open" : "")}>
            <div className="row toolbar">
              <button
                title={tr("Conversation history")}
                aria-expanded={panel === "history"}
                onClick={() => toggle("history")}
              >
                <PanelLeft />
              </button>
              <button title={tr("New conversation")} onClick={() => start()}>
                <Plus />
              </button>
              <b dir="auto">
                {c.archived ? "Archived · " : ""}
                {c.title}
              </b>
              <button
                aria-expanded={panel === "sources"}
                onClick={() => toggle("sources")}
              >
                <Files />
                Sources ({c.selected.length})
              </button>
              <button
                title={layout.open ? tr("Hide book") : tr("Show book")}
                aria-pressed={layout.open}
                onClick={() => arrange({ open: !layout.open })}
              >
                <BookOpen />
              </button>
              <select className="level" aria-label={tr("Explanation level")} value={level} onChange={(e) => setLevel(e.target.value as Level)}>
                {levels.map((l) => <option key={l}>{l}</option>)}
              </select>
              <button
                title={tr("Learning preferences")}
                onClick={() => show("Preferences")}
              >
                <SlidersHorizontal />
              </button>
            </div>
            <div className="feed" ref={feed}>
              <div className="reading">
                {!c.turns.length && (
                  <div className="intro">
                    <TutorAvatar />
                    <h2>{tr("What would you like to study?")}</h2>
                    <p>
                      {tr("Explore a scripted lecture or try the composer. No live AI is connected.")}
                    </p>
                    <button className="primary" onClick={() => send(question)}>
                      {tr("Try Cardiac Cycle")}
                    </button>
                  </div>
                )}
                {c.turns.map((t) => (
                  <div id={t.id} key={t.id}>
                    <div className="student" dir="auto">
                      {t.prompt}
                    </div>
                    {pending?.turn === t.id ? (
                      <Thinking partial={partial} />
                    ) : (
                      <>
                        {t.status && (
                          <div role="alert">
                            {t.status}
                            {t.status === LIMIT_MESSAGE && t.context ? (
                              <SiteButtons ctx={t.context} />
                            ) : (
                              <button
                                disabled={busy}
                                onClick={() => send(t.prompt, t)}
                              >
                                {tr("Retry")}
                              </button>
                            )}
                          </div>
                        )}
                        {t.reply && (
                          <Response
                            reply={t.reply}
                            answer={(answer) =>
                              update(t.id, { reply: { ...t.reply!, answer } })
                            }
                            inspect={inspect}
                            busy={busy}
                            retry={() => send(t.prompt, t)}
                            act={(s) =>
                              s === "Try sample lecture"
                                ? send(question)
                                : s === "Quiz me"
                                  ? send(s)
                                  : show(s)
                            }
                          />
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="dock">
              <div className="composer">
                <textarea
                  ref={input}
                  aria-label={tr("Message")}
                  dir="auto"
                  rows={big ? 7 : 1}
                  placeholder={tr("Write a demo message…")}
                  value={c.draft}
                  onChange={(e) => patch({ draft: e.target.value })}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <div className="row">
                  <button title={tr("Attach files")} onClick={() => pane("sources")}>
                    <Paperclip />
                  </button>
                  <DeepToggle />
                  <button
                    className="mode"
                    title={modes[c.mode]}
                    onClick={() => show("Tutor mode")}
                  >
                    <GraduationCap />
                    {c.mode} ▾
                  </button>
                  <select
                    className="tool-pick"
                    aria-label={tr("AI tool for the topic in the message box")}
                    title={tr("Type a topic, then pick a tool")}
                    value=""
                    disabled={busy || !c.draft.trim()}
                    onChange={(e) => {
                      ask({ fileName: layout.open ? book : "General", scope: "topic", page: 1, quotes: [], topic: c.draft.trim(), tool: e.target.value as Tool, level });
                      patch({ draft: "" });
                    }}
                  >
                    <option value="" disabled>{tr("Tools")}</option>
                    {tools.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <button
                    title={tr("Resize composer")}
                    aria-expanded={big}
                    onClick={() => expand(!big)}
                  >
                    {big ? <Minimize2 /> : <Maximize2 />}
                  </button>
                  {busy ? (
                    <button
                      className="primary"
                      title={tr("Stop generation")}
                      onClick={stop}
                    >
                      <Square />
                    </button>
                  ) : (
                    <button
                      className="primary"
                      title={tr("Send")}
                      disabled={!c.draft.trim()}
                      onClick={() => send()}
                    >
                      <ArrowUp />
                    </button>
                  )}
                </div>
              </div>
              <p>{tr("Scripted simulation · For study only · No clinical guidance")}</p>
            </div>
          </section>
          </div>
          {panel === "sources" && (
            <Sources
              items={items}
              selected={c.selected}
              inspect={inspect}
              close={() => pane("")}
              add={(files) => {
                add([...items, ...files]);
                patch({ selected: [...c.selected, ...files] });
              }}
              toggle={(s) =>
                patch({
                  selected: c.selected.includes(s)
                    ? c.selected.filter((x) => x !== s)
                    : [...c.selected, s],
                })
              }
            />
          )}
        </div>
        {modal === "Preferences" ? (
          <PreferencePanel prefs={prefs} save={save} close={close} />
        ) : (
          modal && (
            <Modal title={modal} close={close}>
              {modal === "Tutor mode" ? (
                <>
                  <p>{tr("Modes preview future tutoring. Demo text stays fixed.")}</p>
                  {Object.entries(modes).map(([name, description]) => (
                    <button
                      key={name}
                      className="mode-option"
                      aria-pressed={name === c.mode}
                      onClick={() => {
                        patch({ mode: name as Mode });
                        close();
                      }}
                    >
                      <b>{name}</b>
                      <span>{description}</span>
                    </button>
                  ))}
                </>
              ) : modal === "Sample page" ? (
                <>
                  <h3>
                    {ref.name} · p. {ref.page}
                  </h3>
                  <p>{ref.text}</p>
                </>
              ) : modal === "Manage conversation" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = String(
                      new FormData(e.currentTarget).get("name"),
                    ).trim();
                    if (title) {
                      patch({ title }, target.id);
                      close();
                    }
                  }}
                >
                  <input
                    aria-label={tr("Conversation name")}
                    required
                    pattern=".*\S.*"
                    name="name"
                    defaultValue={target.title}
                  />
                  <div className="chips">
                    <button>{tr("Rename")}</button>
                    <button
                      type="button"
                      onClick={() => {
                        remove(target, true);
                        close();
                      }}
                    >
                      {target.archived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      onClick={() => show("Delete conversation?")}
                    >
                      {tr("Delete")}
                    </button>
                  </div>
                </form>
              ) : modal === "Delete conversation?" ? (
                <>
                  <p>Remove “{target.title}” from this session?</p>
                  <button
                    className="danger"
                    onClick={() => {
                      remove(target, false);
                      close();
                    }}
                  >
                    {tr("Confirm delete")}
                  </button>
                </>
              ) : (
                <p>
                  This learning tool is planned for a future phase. MCQs and
                  flashcards will require selected lecture content.
                </p>
              )}
            </Modal>
          )
        )}
      </div>
    </div>
  );
}

/** The answer while it is being written, or the waiting line before the first words arrive. */
function Thinking({ partial }: { partial: string }) {
  return partial ? <div className="partial" role="status" dir="auto"><Markdown>{partial}</Markdown></div> : <p role="status">{tr("Professor AI is thinking…")}</p>;
}

/** "Think deeper": harder questions get a slower, smarter answer from the same free AI. */
function DeepToggle() {
  const [on, set] = useState(deepOn);
  return (
    <button className={"deep" + (on ? " on" : "")} aria-pressed={on} title={on ? "Think deeper is on: slower, smarter answers" : "Think deeper: slower, smarter answers for hard questions"}
      onClick={() => { setDeep(!on); set(!on); }}>
      <Brain /> {on ? "Deep" : "Fast"}
    </button>
  );
}
