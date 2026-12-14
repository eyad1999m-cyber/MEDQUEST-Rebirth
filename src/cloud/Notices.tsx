import { UserPlus, Users } from "lucide-react";
import { href } from "../navigation";
import { friendsTabKey, type TeamInvite } from "./requests";

// Notification cards for the bell: friend requests and team invitations.
export function Notices({ requests, invites, close }: { requests: number; invites: TeamInvite[]; close: () => void }) {
  if (!requests && !invites.length) return <p className="notice-empty">You are all caught up. 🎉</p>;
  return (
    <ul className="notice-list">
      {requests > 0 && (
        <li className="notice friend">
          <span className="notice-icon"><UserPlus /></span>
          <span className="notice-text"><b>{requests === 1 ? "New friend request" : `${requests} new friend requests`}</b><small>A classmate wants to add you</small></span>
          <a className="notice-go" href={href("Friends")} onClick={close}>View</a>
        </li>
      )}
      {invites.map((t) => (
        <li key={t.name} className="notice team">
          <span className="notice-icon"><Users /></span>
          <span className="notice-text"><b>Team invitation</b><small>{t.invited_by ?? "A friend"} invited you to <b>{t.name}</b></small></span>
          <a className="notice-go" href={href("Friends")} onClick={() => { sessionStorage.setItem(friendsTabKey, "ranking"); close(); }}>Open</a>
        </li>
      ))}
    </ul>
  );
}
