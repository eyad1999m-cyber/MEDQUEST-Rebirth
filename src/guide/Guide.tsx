import { useContext, useEffect } from "react";
import { ArrowRight, ChevronDown, Compass, Lightbulb, Sparkles } from "lucide-react";
import { CardContext } from "../cloud/card";
import { t, tr } from "../i18n";
import { groups, href, menu, pages } from "../navigation";
import { news, sections } from "./tips";
import { saveTour } from "./tour";
import "./guide.css";

/** The menu shows "New" beside Guide until the newest item in the list was seen. */
const seenKey = "medquest.guide.seen";
export const guideUnseen = () => { try { return localStorage.getItem(seenKey) !== news[0].text[0]; } catch { return false; } };

const icon = Object.fromEntries(pages);
const Go = ({ page }: { page: string }) => <a className="guide-go row" href={href(page)}>{tr("Open this section")} <ArrowRight /></a>;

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
      <h3 className="row"><Sparkles /> {tr("What's new")}</h3>
      <ul className="guide-news">
        {news.map(({ page, text }) => {
          const Icon = icon[page];
          return <li key={text[0]}><a href={href(page)}><b className="row"><Icon /> {t(page)}</b><p>{tr(text[0])}</p></a></li>;
        })}
      </ul>
      <h3 className="row"><Lightbulb /> {tr("Tips for every section")}</h3>
      {[...Object.entries(groups), ["Your account", menu] as const].map(([group, items]) => (
        <section key={group} className="guide-group">
          <small>{t(group)}</small>
          {sections.filter((s) => s.page in items).map(({ page, what, tips }) => {
            const Icon = icon[page];
            return (
              <details key={page}>
                <summary><Icon /><span><b>{t(page)}</b><span>{tr(what[0])}</span></span><ChevronDown /></summary>
                <ul>{tips.map(([en]) => <li key={en}>{tr(en)}</li>)}</ul>
                <Go page={page} />
              </details>
            );
          })}
        </section>
      ))}
    </div>
  );
}
