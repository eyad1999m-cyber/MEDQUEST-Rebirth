import { useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import { Modal } from "../ui";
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
import "./tutor.css";

export default function Tutor({
  active,
  entry,
}: {
  active: boolean;
  entry: string;
}) {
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
    stop,
  } = useChats();
  const [panel, pane] = useState(innerWidth >= 1160 ? "history" : ""),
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
            Professor AI
          </h1>
          <span className="sample">Local demo</span>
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
          <section className={"conversation " + (panel ? "panel-open" : "")}>
            <div className="row toolbar">
              <button
                title="Conversation history"
                aria-expanded={panel === "history"}
                onClick={() => toggle("history")}
              >
                <PanelLeft />
              </button>
              <button title="New conversation" onClick={() => start()}>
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
                title="Learning preferences"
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
                    <h2>What would you like to study?</h2>
                    <p>
                      Explore a scripted lecture or try the composer. No live AI
                      is connected.
                    </p>
                    <button className="primary" onClick={() => send(question)}>
                      Try Cardiac Cycle
                    </button>
                  </div>
                )}
                {c.turns.map((t) => (
                  <div id={t.id} key={t.id}>
                    <div className="student" dir="auto">
                      {t.prompt}
                    </div>
                    {pending?.turn === t.id ? (
                      <p role="status">Preparing scripted response…</p>
                    ) : (
                      <>
                        {t.status && (
                          <div role="alert">
                            {t.status}
                            <button
                              disabled={busy}
                              onClick={() => send(t.prompt, t)}
                            >
                              Retry
                            </button>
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
                  aria-label="Message"
                  dir="auto"
                  rows={big ? 7 : 1}
                  placeholder="Write a demo message…"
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
                  <button title="Attach files" onClick={() => pane("sources")}>
                    <Paperclip />
                  </button>
                  <button
                    className="mode"
                    title={modes[c.mode]}
                    onClick={() => show("Tutor mode")}
                  >
                    <GraduationCap />
                    {c.mode} ▾
                  </button>
                  <button
                    title="Resize composer"
                    aria-expanded={big}
                    onClick={() => expand(!big)}
                  >
                    {big ? <Minimize2 /> : <Maximize2 />}
                  </button>
                  {busy ? (
                    <button
                      className="primary"
                      title="Stop generation"
                      onClick={stop}
                    >
                      <Square />
                    </button>
                  ) : (
                    <button
                      className="primary"
                      title="Send"
                      disabled={!c.draft.trim()}
                      onClick={() => send()}
                    >
                      <ArrowUp />
                    </button>
                  )}
                </div>
              </div>
              <p>Scripted simulation · For study only · No clinical guidance</p>
            </div>
          </section>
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
                  <p>Modes preview future tutoring. Demo text stays fixed.</p>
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
                    aria-label="Conversation name"
                    required
                    pattern=".*\S.*"
                    name="name"
                    defaultValue={target.title}
                  />
                  <div className="chips">
                    <button>Rename</button>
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
                      Delete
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
                    Confirm delete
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
