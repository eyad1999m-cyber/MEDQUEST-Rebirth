import { useState, type ReactNode } from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { Copy, RefreshCw, FileText } from "lucide-react";
import { type Reply, type Source } from "./model";
import { tr } from "../i18n";
// Arabic text often opens with an English term or label, which dir="auto" would read as left to right.
const side = (node: unknown) => (/[\u0600-\u06FF]/.test(JSON.stringify(node)) ? "rtl" : "auto");
export function TutorAvatar({ children }: { children?: ReactNode }) {
  return (
    <span className="tutor-avatar">
      {children ?? <img decoding="async" src="/brain.webp" alt="" />}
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
          p: ({ children, node }) => <p dir={side(node)}>{children}</p>,
          table: ({ children }) => (
            <div className="table-scroll" tabIndex={0}>
              <table>{children}</table>
            </div>
          ),
          h3: ({ children, node }) => <h3 dir={side(node)}>{children}</h3>,
          h4: ({ children, node }) => <h4 dir={side(node)}>{children}</h4>,
          ul: ({ children, node }) => <ul dir={side(node)}>{children}</ul>,
          ol: ({ children, start, node }) => <ol dir={side(node)} start={start}>{children}</ol>,
          blockquote: ({ children, node }) => <blockquote dir={side(node)}>{children}</blockquote>,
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
