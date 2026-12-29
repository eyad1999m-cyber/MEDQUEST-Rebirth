import { useContext, useEffect } from "react";
import { BookOpenText } from "lucide-react";
import { CardContext } from "../cloud/card";
import { readTour } from "../guide/tour";
import { tr } from "../i18n";
import { href } from "../navigation";
import { today } from "../planner/plan";
import { Action } from "../ui";
import { hasQuran, names, openToday, todaysQuran } from "./plan";
import { useQuran } from "./useQuran";

const HOUR = 3_600_000;
/** Opens the Quran page by itself on the first opening of the day, before anything else. */
export function QuranFirst() {
  const card = useContext(CardContext)?.card, allowed = hasQuran(card), no = card?.student_no ?? null;
  useEffect(() => {
    if (!allowed) return;
    let left = 0;
    const go = () => { if (readTour(localStorage, no) === null /* the first-run tour speaks first */ && openToday(localStorage, today())) location.hash = href("Quran"); };
    // An app left open overnight is opened again without a reload; a short look away past midnight must not interrupt studying.
    const back = () => { if (document.hidden) left = Date.now(); else if (left && Date.now() - left > HOUR) go(); };
    if (!document.hidden) go(); else left = 1;
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [allowed, no]);
  return null;
}

/** Dashboard strip: today's surahs before studying. */
export function QuranCard() {
  const allowed = hasQuran(useContext(CardContext)?.card), [q] = useQuran();
  if (!allowed) return null;
  const { review, next, rest } = todaysQuran(q, today()), todo = [...review.map((n) => [n, "Go over"] as const), ...(next && !rest ? [[next, "New surah"] as const] : [])];
  return (
    <article className="noor-support">
      <h2 className="row"><BookOpenText /> {tr("Quran before studying")}</h2>
      <p>{todo.length ? todo.map(([n, what], i) => <span key={n}>{i > 0 && " · "}{tr(what)}: <bdi lang="ar">سورة {names[n]}</bdi></span>) : tr("Today's Quran is done. Now go and study.")}</p>
      <Action to="Quran">{tr("Open the Quran")}</Action>
    </article>
  );
}
