import { trf } from "../hospital/words";
import { tr } from "../i18n";
import type { News, RankNews } from "./social";

export const amount = (n: number, metric: News["metric"]) => (metric === "xp" ? `${n.toLocaleString("en-US")} XP` : trf("{n} min", { n }));
/** Title and line of one piece of news about friends. */
export function newsText(n: News): [title: string, body: string] {
  const v = { who: n.who, by: amount(n.by, n.metric), team: n.team ?? "", rank: n.rank ?? 0, of: n.of ?? 0 };
  if (n.kind === "team") return [trf("Team {team}: you are #{rank} of {of}", v), n.who ? trf("{by} to catch {who}", v) : tr("You lead the team. Keep it up.")];
  if (n.kind === "passed-me") return [trf("{who} is ahead of you now", v), n.team ? trf("In team {team}, by {by}", v) : trf("In your challenge, by {by}", v)];
  if (n.kind === "passed-them") return [trf("You are ahead of {who} now", v), n.team ? trf("In team {team}, by {by}", v) : trf("In your challenge, by {by}", v)];
  if (n.kind === "won") return [trf("You won the challenge against {who} 🏆", v), trf("By {by}", v)];
  if (n.kind === "lost") return [trf("The challenge with {who} is over", v), trf("They won by {by}. Ask for a rematch.", v)];
  return [trf("Your challenge with {who} ended in a draw", v), tr("Start another one to settle it.")];
}
export function rankText(r: RankNews): [title: string, body: string] {
  return r.rank === 1 ? [tr("You are at the top 👑"), tr("Nobody is ahead of you this week. Hold the lead.")]
    : [trf("You are #{rank} this week", { rank: r.rank }), trf("{gap} XP to reach {who}", { gap: r.gap.toLocaleString("en-US"), who: r.who })];
}
