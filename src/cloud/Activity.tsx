import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Award, Clock, Crown, Flame, Skull, Sparkles } from "lucide-react";
import { Empty, Skeleton } from "../ui";
import { supabase } from "./client";
import { useBust } from "../avatar/StudentCard";
import { loadLook } from "../avatar/colors";
import { tr } from "../i18n";

// Friends' milestones (migration 0014), written by the database when stats or prizes change.
type Item = { id: number; user_id: string; full_name: string; avatar: Record<string, unknown>; me: boolean;
  kind: "level" | "streak" | "bosses" | "hours" | "prize" | "title"; value: number; label: string | null; created_at: string };

const kinds = {
  level: [Sparkles, "#38dfef", (i: Item) => `reached Level ${i.value}`],
  streak: [Flame, "#ff9f43", (i: Item) => `${i.me ? "are" : "is"} on a ${i.value}-day study streak`],
  bosses: [Skull, "#ff5f7a", (i: Item) => (i.value === 1 ? "defeated a first monster" : `defeated ${i.value} monsters`)],
  hours: [Clock, "#7ee2a8", (i: Item) => `studied ${i.value} hours in total`],
  prize: [Award, "#ffcf5e", (i: Item) => `finished #${i.value} on the ${i.label === "month" ? "monthly" : "weekly"} leaderboard`],
  title: [Crown, "#ffcf5e", (i: Item) => `earned the title “${i.label}”`],
} as const;

function ago(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : m < 2880 ? "yesterday" : `${Math.floor(m / 1440)}d ago`;
}

export function Activity() {
  const [items, setItems] = useState<Item[] | null>(null), [error, setError] = useState("");
  useEffect(() => {
    supabase?.rpc("friends_feed").then(({ data, error }) => {
      if (error) setError("Could not load activity. Try again.");
      else setItems((data ?? []) as Item[]);
    });
  }, []);
  if (error) return <p className="account-error" role="alert">{error}</p>;
  if (!items) return <Skeleton label={tr("Loading activity…")} />;
  if (!items.length) return <Empty>{tr("No milestones yet. Level ups, streaks, monster wins, study hours and prizes from you and your friends show here.")}</Empty>;
  return (
    <ol className="feed" role="tabpanel" aria-label={tr("Friends activity")}>
      {items.map((i) => <Entry key={i.id} item={i} />)}
    </ol>
  );
}

function Entry({ item: i }: { item: Item }) {
  const look = useMemo(() => loadLook({ getItem: () => JSON.stringify(i.avatar ?? {}) }), [i.avatar]);
  const [Icon, color, text] = kinds[i.kind];
  return (
    <li className={`feed-item${i.me ? " me" : ""}`} style={{ "--k": color } as CSSProperties}>
      <canvas className="friend-portrait" ref={useBust(look)} role="img" aria-label="" />
      <span className="feed-text">
        <span><b>{i.me ? tr("You") : i.full_name}</b> {text(i)}</span>
        <small>{ago(i.created_at)}</small>
      </span>
      <span className="feed-icon"><Icon /></span>
    </li>
  );
}
