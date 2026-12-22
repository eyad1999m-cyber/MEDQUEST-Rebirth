import { useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { Copy, RefreshCw, FileText, ChevronDown } from "lucide-react";
import { actions, type Reply, type Source } from "./model";
import { tr } from "../i18n";
export function TutorAvatar({ children }: { children?: ReactNode }) {
  return (
    <span className="tutor-avatar">
      {children ?? <img src="/brain.webp" alt="" />}
    </span>
  );
}
const options = [
  "Filling",
  "Isovolumetric contraction",
  "Ejection",
  "Isovolumetric relaxation",
];
export function Response({
  reply: r,
  answer,
  inspect,
  retry,
  act,
  busy,
}: {
  reply: Reply;
  answer: (i: number) => void;
  inspect: (s: Source) => void;
  retry: () => void;
  act: (s: string) => void;
  busy: boolean;
}) {
  const [copy, set] = useState("Copy"),
    [more, expand] = useState(false);
  async function clipboard() {
    try {
      await navigator.clipboard.writeText(
        [
          "Scripted demo",
          r.text,
          ...r.refs.map(
            (s, i) => "[" + (i + 1) + "] Sample " + s.name + " p. " + s.page,
          ),
        ].join("\n"),
      );
      set("Copied");
    } catch {
      set("Copy failed");
    }
    setTimeout(() => set("Copy"), 2000);
  }
  return (
    <div className="response">
      <div className="row">
        <TutorAvatar />
        <b>{tr("Professor AI")}</b>
        <span className="sample">{r.live ? "AI answer · check against your notes" : "Scripted demo"}</span>
      </div>
      <Markdown
        remarkPlugins={[gfm]}
        skipHtml
        components={{
          p: ({ children }) => <p dir="auto">{children}</p>,
          table: ({ children }) => (
            <div className="table-scroll" tabIndex={0}>
              <table>{children}</table>
            </div>
          ),
          img: () => null,
        }}
      >
        {r.text}
      </Markdown>
      <div className="chips">
        {r.refs.map((s, i) => (
          <button key={s.id} onClick={() => inspect(s)}>
            <FileText />[{i + 1}] {s.name} · p. {s.page}
          </button>
        ))}
      </div>
      {r.quiz && (
        <section className="checkpoint">
          <small>{tr("Knowledge check · Sample [1]")}</small>
          <h4>
            {tr("Both left ventricular valves are closed and pressure is rising. Which phase is this?")}
          </h4>
          <div className="answers">
            {options.map((s, i) => (
              <button
                key={s}
                disabled={r.answer !== undefined || busy}
                className={
                  r.answer !== undefined && i === 1
                    ? "right"
                    : i === r.answer
                      ? "wrong"
                      : ""
                }
                onClick={() => answer(i)}
              >
                <b>{"ABCD"[i]}</b>
                {s}
              </button>
            ))}
          </div>
          {r.answer !== undefined && (
            <p role="status">
              {r.answer === 1 ? "Correct." : "Incorrect. The answer is B."}{" "}
              Pressure rises during contraction. Closed valves prevent flow, so
              volume stays constant.
            </p>
          )}
        </section>
      )}
      <div className="chips tools">
        <button onClick={clipboard}>
          <Copy />
          {copy}
        </button>
        <button disabled={busy} onClick={retry}>
          <RefreshCw />
          {tr("Regenerate")}
        </button>
      </div>
      <div className="chips">
        {(r.quiz
          ? more
            ? actions
            : [actions[0], actions[1], actions[5]]
          : ["Try sample lecture"]
        ).map((s) => (
          <button key={s} disabled={busy} onClick={() => act(s)}>
            {s}
          </button>
        ))}
        {r.quiz && (
          <button onClick={() => expand(!more)} aria-expanded={more}>
            {more ? tr("Fewer") : tr("More")} tools
            <ChevronDown />
          </button>
        )}
      </div>
    </div>
  );
}
