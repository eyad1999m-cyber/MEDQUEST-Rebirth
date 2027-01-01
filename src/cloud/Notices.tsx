import { useState, type ReactNode } from "react";
import { CalendarDays, CalendarX, DoorOpen, Layers, Swords, UserPlus, Users, X, type LucideIcon } from "lucide-react";
import { openCards } from "../practice/reminders";
import { SEP } from "../practice/cards";
import { href } from "../navigation";
import { trf } from "../hospital/words";
import { newsText } from "../notify/words";
import type { News } from "../notify/social";
import type { PlanDue } from "../notify/plan";
import { openFriendsTab, type DeckShare, type RoomInvite, type TeamInvite } from "./requests";
import { tr } from "../i18n";
import { cardKey, friendKeys, missedKey, movedKey, planKey } from "../notify/hidden";

const kinds = { study: "Study", review: "Review", revision: "Revision" } as const;

// The bell in three parts, each with its own number: friends, flashcards (one line per deck) and the Study Plan.
export function Notices({ requests, invites, duels, rooms, decks, news, cards, plans, hidden, hide, close }: { requests: number; invites: TeamInvite[]; duels: string[]; rooms: RoomInvite[]; decks: DeckShare[]; news: News[]; cards: { deck: string; count: number }[]; plans: PlanDue[]; hidden: string[]; hide: (key: string) => void; close: () => void }) {
  // The whole line is the link; `go` is the button drawn at its end.
  const line = (key: string, kind: string, Icon: LucideIcon, to: string, title: ReactNode, body: ReactNode, go: string, before?: () => void) => hidden.includes(key) ? [] : [
    <li key={key} className="notice-row">
      <a className={`notice ${kind}`} href={href(to)} onClick={() => { before?.(); close(); }}>
        <span className="notice-icon"><Icon /></span>
        <span className="notice-text"><b>{title}</b><small>{body}</small></span>
        <span className="notice-go">{go}</span>
      </a>
      <button className="notice-x" aria-label={tr("Dismiss")} title={tr("Dismiss")} onClick={() => hide(key)}><X /></button>
    </li>,
  ];
  const friendKey = friendKeys({ requests, invites, duels, rooms, decks, news });
  const friendsTab = (tab: Parameters<typeof openFriendsTab>[0]) => () => openFriendsTab(tab);
  const social = [
    ...(requests ? line(friendKey.requests[0], "request", UserPlus, "Friends", requests === 1 ? tr("New friend request") : trf("New friend requests: {n}", { n: requests }), tr("A classmate wants to add you"), tr("View"), friendsTab("add")) : []),
    ...invites.flatMap((t, i) => line(friendKey.invites[i], "team", Users, "Friends", tr("Team invitation"), trf("{who} invited you to {name}", { who: t.invited_by ?? tr("A friend"), name: t.name }), tr("Open"), friendsTab("ranking"))),
    ...rooms.flatMap((r, i) => line(friendKey.rooms[i], "invite", DoorOpen, "Study Room", tr("Study room invitation"), trf("{who} invited you to {name}", { who: r.invited_by, name: r.room_name }), tr("Open"))),
    ...duels.flatMap((who, i) => line(friendKey.duels[i], "race", Swords, "Friends", tr("New challenge"), trf("{who} challenged you to a study duel", { who }), tr("Respond"), friendsTab("duels"))),
    ...news.flatMap((n, i) => { const [title, body] = newsText(n); return line(friendKey.news[i], "race", n.team ? Users : Swords, "Friends", title, body, tr("Open"), friendsTab(n.team ? "ranking" : "duels")); }),
  ];
  const study = [
    ...cards.flatMap(({ deck, count }) => {
      const path = deck.split(SEP), group = path.slice(0, -1).join(" › ");
      return line(cardKey(deck), "cards", Layers, "Practice", <span data-own dir="auto">{path.at(-1)}</span>, <>{group && <><span data-own dir="auto">{group}</span> · </>}<span>{count === 1 ? tr("1 card to review") : trf("{n} cards to review", { n: count })}</span></>, tr("Review"), () => openCards(deck));
    }),
    ...decks.flatMap((d, i) => line(friendKey.decks[i], "cards", Layers, "Practice", trf("{who} sent you a deck", { who: d.sender_name }), <><span data-own dir="auto">{d.deck_name}</span> · <span>{d.card_count}</span></>, tr("Open"), () => openCards())),
  ];
  const plan = plans.flatMap((p) => [
    ...(p.moved ? line(movedKey(p.id), "plan", CalendarDays, "Study Plan", trf("Moved {n} unfinished tasks to the coming days", { n: p.moved }), <span data-own dir="auto">{p.exam}</span>, tr("Open")) : []),
    ...(p.missed ? line(missedKey(p.id), "missed", CalendarX, "Study Plan", p.missedDays === 1 ? tr("You left a day unfinished") : trf("You left {n} days unfinished", { n: p.missedDays }), <><span data-own dir="auto">{p.exam}</span> · <span>{trf("Tasks waiting: {n}", { n: p.missed })}</span></>, tr("Catch up")) : []),
    ...(p.tasks.length ? line(planKey(p.id), "plan", CalendarDays, "Study Plan", <span data-own dir="auto">{p.exam}</span>, <>
      <span>{trf("Today: {n} min", { n: p.minutes })} · {p.daysLeft ? trf("Days to the exam: {n}", { n: p.daysLeft }) : tr("The exam is today")}</span>
      {p.tasks.slice(0, 5).map((t, i) => <span key={i} className="notice-task"><span>{tr(kinds[t.kind])}</span> · <span data-own dir="auto">{t.title}</span> · <span>{trf("{n} min", { n: t.minutes })}</span></span>)}
      {p.tasks.length > 5 && <span className="notice-task">+{p.tasks.length - 5}</span>}
    </>, tr("Start")) : []),
  ]);
  const tabs = [
    { name: "Friends", Icon: Users, list: social, empty: "No requests or invitations." },
    { name: "Flashcards", Icon: Layers, list: study, empty: "No cards to review right now." },
    { name: "Study Plan", Icon: CalendarDays, list: plan, empty: "Nothing left in your plan today." },
  ];
  const [open, setOpen] = useState(() => Math.max(0, tabs.findIndex((t) => t.list.length)));
  return (
    <>
      <div className="notice-tabs" role="tablist" aria-label={tr("Notifications")}>
        {tabs.map(({ name, Icon, list }, i) => (
          <button key={name} role="tab" aria-selected={i === open} onClick={() => setOpen(i)}><Icon /><span>{tr(name)}</span>{list.length > 0 && <b className="nav-badge">{list.length}</b>}</button>
        ))}
      </div>
      {tabs[open].list.length ? <ul className="notice-list" role="tabpanel">{tabs[open].list}</ul> : <p className="notice-empty" role="tabpanel">{tr(tabs[open].empty)}</p>}
    </>
  );
}

/** What the red number on Friends is about: who passed whom, on top of the Friends page until the student closes it. */
export function FriendNews({ news, seen }: { news: News[]; seen: () => void }) {
  if (!news.length) return null;
  return (
    <section className="friend-news" aria-label={tr("News from your challenges and teams")}>
      <ul className="notice-list">
        {news.map((n) => { const [title, body] = newsText(n); return <li key={n.id} className="notice race"><span className="notice-icon">{n.team ? <Users /> : <Swords />}</span><span className="notice-text"><b>{title}</b><small>{body}</small></span></li>; })}
      </ul>
      <button className="action" onClick={seen}>{tr("Got it")}</button>
    </section>
  );
}
