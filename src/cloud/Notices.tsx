import { DoorOpen, Layers, Swords, UserPlus, Users } from "lucide-react";
import { OPEN_CARDS, OPEN_CARDS_KEY } from "../practice/reminders";
import { href } from "../navigation";
import { friendsTabKey, type DeckShare, type RoomInvite, type TeamInvite } from "./requests";
import { tr } from "../i18n";

// Notification cards for the bell: friend requests, team and study room invitations, challenges, shared decks, cards to review.
export function Notices({ requests, invites, duels, rooms, decks = [], cards = { total: 0, groups: [] }, close }: { requests: number; invites: TeamInvite[]; duels: string[]; rooms: RoomInvite[]; decks?: DeckShare[]; cards?: { total: number; groups: { subject: string; lecture: string; count: number }[] }; close: () => void }) {
  if (!requests && !invites.length && !duels.length && !rooms.length && !decks.length && !cards.total) return <p className="notice-empty">{tr("You are all caught up. 🎉")}</p>;
  return (
    <ul className="notice-list">
      {cards.total > 0 && (
        <li className="notice cards">
          <span className="notice-icon"><Layers /></span>
          <span className="notice-text">
            <b>{cards.total === 1 ? "1 flashcard is due" : `${cards.total} flashcards are due`}</b>
            <small>{cards.groups.slice(0, 3).map(g => `${g.lecture || g.subject} (${g.count})`).join(" · ")}{cards.groups.length > 3 ? " …" : ""}</small>
          </span>
          <a className="notice-go" href={href("Practice")} onClick={() => { sessionStorage.setItem(OPEN_CARDS_KEY, "cards"); window.dispatchEvent(new Event(OPEN_CARDS)); close(); }}>{tr("Review")}</a>
        </li>
      )}
      {decks.map((d) => (
        <li key={d.id} className="notice cards">
          <span className="notice-icon"><Layers /></span>
          <span className="notice-text"><b>{d.sender_name} sent you a deck</b><small><b>{d.deck_name}</b> · {d.card_count} {d.card_count === 1 ? "card" : "cards"}</small></span>
          <a className="notice-go" href={href("Practice")} onClick={() => { sessionStorage.setItem(OPEN_CARDS_KEY, "cards"); window.dispatchEvent(new Event(OPEN_CARDS)); close(); }}>{tr("Open")}</a>
        </li>
      ))}
      {requests > 0 && (
        <li className="notice friend">
          <span className="notice-icon"><UserPlus /></span>
          <span className="notice-text"><b>{requests === 1 ? "New friend request" : `${requests} new friend requests`}</b><small>{tr("A classmate wants to add you")}</small></span>
          <a className="notice-go" href={href("Friends")} onClick={close}>{tr("View")}</a>
        </li>
      )}
      {invites.map((t) => (
        <li key={t.name} className="notice team">
          <span className="notice-icon"><Users /></span>
          <span className="notice-text"><b>{tr("Team invitation")}</b><small>{t.invited_by ?? "A friend"} invited you to <b>{t.name}</b></small></span>
          <a className="notice-go" href={href("Friends")} onClick={() => { sessionStorage.setItem(friendsTabKey, "ranking"); close(); }}>{tr("Open")}</a>
        </li>
      ))}
      {rooms.map((r) => (
        <li key={r.code} className="notice room">
          <span className="notice-icon"><DoorOpen /></span>
          <span className="notice-text"><b>{tr("Study room invitation")}</b><small>{r.invited_by} invited you to <b>{r.room_name}</b></small></span>
          <a className="notice-go" href={href("Study Room")} onClick={close}>{tr("Open")}</a>
        </li>
      ))}
      {duels.map((name, i) => (
        <li key={`${name}${i}`} className="notice duel">
          <span className="notice-icon"><Swords /></span>
          <span className="notice-text"><b>{tr("New challenge")}</b><small><b>{name}</b> {tr("challenged you to a study duel")}</small></span>
          <a className="notice-go" href={href("Friends")} onClick={() => { sessionStorage.setItem(friendsTabKey, "duels"); close(); }}>{tr("Answer")}</a>
        </li>
      ))}
    </ul>
  );
}
