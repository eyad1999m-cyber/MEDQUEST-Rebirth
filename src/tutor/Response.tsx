import { useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { Copy, RefreshCw, FileText } from "lucide-react";
import { type Reply, type Source } from "./model";
import { tr } from "../i18n";
export function TutorAvatar({ children }: { children?: ReactNode }) {
  return (
    <span className="tutor-avatar">
      {children ?? <img src="/brain.webp" alt="" />}
    </span>
  );
}
export function Response({
  reply: r,
  inspect,
  retry,
  busy,
}: {
  reply: Reply;
  inspect: (s: Source) => void;
  retry: () => void;
  busy: boolean;
}) {
  const [copy, set] = useState("Copy");
  async function clipboard() {
    try {
      await navigator.clipboard.writeText(
        [
          ...(r.live ? [] : ["Scripted demo"]),
          r.text,
          ...r.refs.map(
            (s, i) => "[" + (i + 1) + "] " + s.name + " p. " + s.page,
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
          h3: ({ children }) => <h3 dir="auto">{children}</h3>,
          h4: ({ children }) => <h4 dir="auto">{children}</h4>,
          ul: ({ children }) => <ul dir="auto">{children}</ul>,
          ol: ({ children, start }) => <ol dir="auto" start={start}>{children}</ol>,
          blockquote: ({ children }) => <blockquote dir="auto">{children}</blockquote>,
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
    </div>
  );
}
