import { useContext } from "react";
import { BookOpenText } from "lucide-react";
import { CardContext } from "../cloud/card";
import { tr } from "../i18n";
import { today } from "../planner/plan";
import { Action } from "../ui";
import { names, todaysQuran } from "./plan";
import { useQuran } from "./useQuran";

/** Dashboard strip on the owner's account: today's surahs before studying. */
export function QuranCard() {
  const owner = useContext(CardContext)?.card.is_admin, [q] = useQuran();
  if (!owner) return null;
  const { review, next, rest } = todaysQuran(q, today()), todo = [...review.map((n) => [n, "Go over"] as const), ...(next && !rest ? [[next, "New surah"] as const] : [])];
  return (
    <article className="noor-support">
      <h2 className="row"><BookOpenText /> {tr("Quran before studying")}</h2>
      <p>{todo.length ? todo.map(([n, what], i) => <span key={n}>{i > 0 && " · "}{tr(what)}: <bdi lang="ar">سورة {names[n]}</bdi></span>) : tr("Today's Quran is done. Now go and study.")}</p>
      <Action to="Quran">{tr("Open the Quran")}</Action>
    </article>
  );
}
