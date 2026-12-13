import { useCallback, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Check, UserPlus, X } from "lucide-react";
import { Empty } from "../ui";
import { supabase } from "./client";
import { CardContext, playerId } from "./card";
import { useBust } from "../avatar/StudentCard";
import { loadLook } from "../avatar/colors";
import "./friends.css";

// Row returned by public.friends() (migration 0004). Name and card fields are null on a request I sent.
type Friend = {
  id: string;
  student_no: number;
  full_name: string | null;
  avatar: Record<string, unknown> | null;
  academic_year: number | null;
  university: string | null;
  state: "friend" | "incoming" | "outgoing";
  since: string;
};

const results: Record<string, string> = {
  sent: "Request sent.",
  accepted: "They had already asked you, so you are now friends.",
  exists: "You are already friends or a request is waiting.",
  not_found: "No student has that Player ID.",
  self: "That is your own Player ID.",
  limit: "You have 20 requests waiting. Wait for answers or cancel some first.",
};

export function Friends() {
  const account = useContext(CardContext),
    [list, setList] = useState<Friend[] | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc("friends");
    if (error) setError("Could not load your friends. Check your connection and try again.");
    else setList(data as Friend[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!supabase || !account)
    return <Empty>Friends need a student account. Sign in to add friends by Player ID.</Empty>;
  const db = supabase;

  async function act(run: () => PromiseLike<{ data: unknown; error: unknown }>, done?: (data: unknown) => string) {
    setBusy(true);
    setError("");
    setNotice("");
    const { data, error } = await run();
    if (error) setError("That did not go through. Try again.");
    else if (done) setNotice(done(data));
    await load();
    setBusy(false);
  }

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, text = String(new FormData(form).get("code") ?? "");
    // Accepts MQ-000123, mq000123 or 123.
    const match = /^\s*(?:mq-?)?0*(\d{1,12})\s*$/i.exec(text);
    if (!match) return setError("Enter a Player ID like MQ-000123.");
    act(() => db.rpc("friend_request", { code: Number(match[1]) }), (r) => {
      form.reset();
      return results[r as string] ?? "Done.";
    });
  }

  const group = (state: Friend["state"]) => list?.filter((f) => f.state === state) ?? [];
  const friends = group("friend"), incoming = group("incoming"), outgoing = group("outgoing");
  const row = (f: Friend) => (
    <FriendRow key={f.id} friend={f}>
      {f.state === "incoming" && (
        <button className="friend-yes" disabled={busy} onClick={() => act(() => db.rpc("friend_accept", { other: f.id }))}>
          <Check /> Accept
        </button>
      )}
      <button disabled={busy} onClick={() => act(() => db.rpc("friend_remove", { other: f.id }))}
        title={f.state === "friend" ? "Remove friend" : f.state === "incoming" ? "Decline request" : "Cancel request"}>
        <X /> {f.state === "friend" ? "Remove" : f.state === "incoming" ? "Decline" : "Cancel"}
      </button>
    </FriendRow>
  );

  return (
    <div className="friends">
      <section className="friends-add">
        <h2><UserPlus /> Add a friend</h2>
        <p>Your Player ID is <b className="friend-id">{playerId(account.card.student_no)}</b>. Share it so friends can add you.</p>
        <form onSubmit={add}>
          <input name="code" placeholder="Friend's Player ID, e.g. MQ-000123" aria-label="Friend's Player ID" autoComplete="off" required />
          <button disabled={busy}>Send request</button>
        </form>
        {notice && <p role="status">{notice}</p>}
        {error && <p className="account-error" role="alert">{error}</p>}
      </section>
      {!list ? (
        !error && <Empty>Loading friends…</Empty>
      ) : (
        <>
          {incoming.length > 0 && <section><h3>Requests for you ({incoming.length})</h3>{incoming.map(row)}</section>}
          <section>
            <h3>Friends ({friends.length})</h3>
            {friends.length ? friends.map(row) : <Empty>No friends yet. Add one with their Player ID.</Empty>}
          </section>
          {outgoing.length > 0 && <section><h3>Sent requests ({outgoing.length})</h3>{outgoing.map(row)}</section>}
        </>
      )}
    </div>
  );
}

function FriendRow({ friend: f, children }: { friend: Friend; children: ReactNode }) {
  const look = useMemo(() => loadLook({ getItem: () => JSON.stringify(f.avatar ?? {}) }), [f.avatar]);
  const portrait = useBust(look);
  const details = [f.academic_year && `Year ${f.academic_year}`, f.university].filter(Boolean).join(" · ");
  return (
    <article className="friend">
      {f.full_name ? <canvas ref={portrait} role="img" aria-label="" /> : <span className="friend-unknown">?</span>}
      <div>
        <b>{f.full_name ?? "Waiting for answer"}</b>
        <small>
          <span className="friend-id">{playerId(f.student_no)}</span>
          {details && ` · ${details}`}
          {f.state === "friend" && ` · Friends since ${new Date(f.since).toLocaleDateString()}`}
        </small>
      </div>
      <div className="friend-actions">{children}</div>
    </article>
  );
}
