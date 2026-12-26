import { useContext, useEffect } from "react";
import { ArrowRight, BookOpen, ChevronDown, Compass, Lightbulb, Sparkles } from "lucide-react";
import { CardContext } from "../cloud/card";
import { getLang, t, tr } from "../i18n";
import { groups, href, menu, pages } from "../navigation";
import { HomeScreen } from "./HomeScreen";
import { MenuEditor } from "./MenuEditor";
import { lessons } from "./lessons";
import { news, sections, seenKey, type Say } from "./tips";
import { LESSON_EVENT, saveTour } from "./tour";
import "./guide.css";

const icon = Object.fromEntries(pages);
const say = (s: Say) => s[getLang() === "ar" ? 1 : 0];

export default function Guide() {
  const no = useContext(CardContext)?.card.student_no ?? null;
  useEffect(() => { try { localStorage.setItem(seenKey, news[0].text[0]); } catch { /* storage blocked */ } }, []);
  return (
    <div className="guide">
      <article className="guide-hero">
        <div>
          <h2><Compass /> {tr("How MEDQUEST works")}</h2>
          <p>{tr("Short tips for every section, and what changed lately. New here? Take the tour.")}</p>
        </div>
        <button className="action" onClick={() => saveTour(localStorage, no, 0)}>{tr("Start the tour")}</button>
      </article>
      <HomeScreen />
      <MenuEditor />
      <h3 className="row"><Sparkles /> {tr("What's new")}</h3>
      <ul className="guide-news">
        {news.map(({ page, text }) => {
          const Icon = icon[page];
          return <li key={text[0]}><a href={href(page)}><b className="row"><Icon /> {t(page)}</b><p>{tr(text[0])}</p></a></li>;
        })}
      </ul>
      <h3 className="row"><BookOpen /> {tr("Every section, explained from zero")}</h3>
      {[...Object.entries(groups), ["Your account", menu] as const].map(([group, items]) => (
        <section key={group} className="guide-group">
          <small>{t(group)}</small>
          {sections.filter((s) => s.page in items).map(({ page, what, tips }) => {
            const Icon = icon[page];
            return (
              <details key={page}>
                <summary><Icon /><span><b>{t(page)}</b><span>{tr(what[0])}</span></span><ChevronDown /></summary>
                <button className="guide-go action" onClick={() => dispatchEvent(new CustomEvent(LESSON_EVENT, { detail: lessons[page] }))}>{tr("Take me there and explain it")} <ArrowRight /></button>
                <ol>{lessons[page].map(({ title, body }) => (
                  <li key={title[0]}>
                    <h4>{say(title)}</h4>
                    <ul>{say(body).split("\n").map((l) => <li key={l}>{l.replace("• ", "")}</li>)}</ul>
                  </li>
                ))}</ol>
                <h4 className="row"><Lightbulb /> {tr("Tips")}</h4>
                <ul>{tips.map(([en]) => <li key={en}>{tr(en)}</li>)}</ul>
              </details>
            );
          })}
        </section>
      ))}
    </div>
  );
}
