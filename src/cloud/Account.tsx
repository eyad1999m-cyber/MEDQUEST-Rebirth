import { creditAwards, month, titleText, type Award } from "./awards";
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { LogOut, UserRound } from "lucide-react";
import { Empty } from "../ui";
import { supabase } from "./client";
import { CardSetup } from "./CardSetup";
import { Brand, GoogleLogo } from "./Brand";
import { RequestsContext, type TeamInvite } from "./requests";
import { snapshot } from "./statsSync";
import "./account.css";
import { tr } from "../i18n";
export { Friends } from "./Friends";
export { GlobalLeaderboard } from "./GlobalLeaderboard";

type Mode = "sign-in" | "sign-up" | "reset" | "new-password";
// No hash here: Supabase appends #access_token=…, and a second "#" breaks session detection.
const back = () => location.origin + location.pathname;

type Auth = { session: Session | null; mode: Mode; setMode: (mode: Mode) => void };
const AuthContext = createContext<Auth | null>(null);

// Required sign-in: wraps the whole app when Supabase is configured. The app (and Profile's
// Account panel) only renders for a signed-in student; a password-reset link shows the form.
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [mode, setMode] = useState<Mode>("sign-in");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setMode("new-password");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) return children;
  return (
    <AuthContext.Provider value={{ session, mode, setMode }}>
      {!ready ? (
        <main className="auth-gate">
          <Empty>{tr("Loading MEDQUEST…")}</Empty>
        </main>
      ) : session && mode !== "new-password" ? (
        <Requests key={session.user.id} userId={session.user.id}>
          <CardSetup key={session.user.id} userId={session.user.id} email={session.user.email ?? ""}>{children}</CardSetup>
        </Requests>
      ) : (
        <main className="auth-gate">
          <Brand />
          <Account />
        </main>
      )}
    </AuthContext.Provider>
  );
}

// Counts incoming friend requests (migration 0004) and saves today's stats + last active (0006)
// on sign-in, every minute and when the tab regains focus.
// shortcut: polls instead of Supabase Realtime; switch when friends get live presence.
function Requests({ userId, children }: { userId: string; children: ReactNode }) {
  const [count, setCount] = useState(0),
    [won, setWon] = useState<Award[]>([]),
    [invites, setInvites] = useState<TeamInvite[]>([]),
    [duels, setDuels] = useState<string[]>([]);
  const refresh = useCallback(() => {
    supabase?.rpc("friends").then(({ data }) => {
      if (Array.isArray(data)) setCount(data.filter((f: { state: string }) => f.state === "incoming").length);
    });
    supabase?.rpc("my_teams").then(({ data }) => {
      if (Array.isArray(data)) setInvites(data.filter((t: { joined: boolean }) => !t.joined));
    });
    supabase?.rpc("my_challenges").then(({ data }) => {
      if (Array.isArray(data)) setDuels(data.filter((c: { state: string }) => c.state === "incoming").map((c: { other_name: string }) => c.other_name));
    });
  }, []);
  useEffect(() => {
    const tick = () => {
      refresh();
      if (!supabase) return;
      supabase.from("player_daily").upsert(snapshot(localStorage), { onConflict: "user_id,day" }).then(() => {});
      supabase.from("profiles").update({ last_active: new Date().toISOString() }).eq("id", userId).then(() => {});
    };
    tick();
    // Prizes of the last finished week and month, once per app open (migration 0011).
    supabase?.rpc("claim_leaderboard_awards").then(({ data }) => {
      const won = (data ?? []) as Award[];
      if (won.length) { creditAwards(localStorage, won); setWon(won); }
    });
    const timer = setInterval(tick, 60_000);
    addEventListener("focus", tick);
    return () => { clearInterval(timer); removeEventListener("focus", tick); };
  }, [refresh, userId]);
  return (
    <RequestsContext.Provider value={{ count, invites, duels, refresh }}>
      {children}
      {won.length > 0 && (
        <div className="award-pop" role="dialog" aria-label={tr("Leaderboard prize")}>
          <div className="award-card">
            <span className="award-trophy">🏆</span>
            {won.map((a) => (
              <p key={a.kind}>
                <b>#{a.rank} {a.kind === "week" ? "last week" : `in ${month(a.period_start)}`}</b>
                {a.coins > 0 && <span> +{a.coins.toLocaleString()} coins</span>}
                {a.pills > 0 && <span> +{a.pills} pills</span>}
                {a.title && <span className="award-title">New title: {titleText(a.title, a.period_start)}</span>}
              </p>
            ))}
            <button className="account-primary" onClick={() => setWon([])}>{tr("Collect")}</button>
          </div>
        </div>
      )}
    </RequestsContext.Provider>
  );
}

export function Account() {
  const auth0 = useContext(AuthContext),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");

  if (!supabase || !auth0)
    return (
      <article className="account">
        <Empty>{tr("Student accounts are not configured in this build. Your progress is saved on this device.")}</Empty>
      </article>
    );
  const auth = supabase.auth,
    { session, mode, setMode } = auth0;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim(),
      password = String(form.get("password") ?? ""),
      confirm = String(form.get("confirm") ?? "");
    setError("");
    setNotice("");
    if ((mode === "sign-up" || mode === "new-password") && password !== confirm)
      return setError("Passwords do not match.");
    setBusy(true);
    try {
      if (mode === "sign-in") {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "sign-up") {
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: back() } });
        if (error) throw error;
        if (!data.session) {
          setMode("sign-in");
          setNotice("Account created. Open the confirmation link we emailed you, then sign in here.");
        }
      } else if (mode === "reset") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: back() });
        if (error) throw error;
        setNotice("If an account exists for this email, a reset link is on its way.");
      } else {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        setMode("sign-in");
        setNotice("Password updated.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  }

  if (session && mode !== "new-password")
    return (
      <article className="account">
        <h2>
          <UserRound />
          {tr("Signed in")}
        </h2>
        <p>{session.user.email}</p>
        {notice && <p role="status">{notice}</p>}
        <button className="account-secondary" onClick={() =>
            // Offline, the server sign-out fails; still end the session on this device.
            auth.signOut().then(({ error }) => error && auth.signOut({ scope: "local" }))
          }>
          <LogOut />
          {tr("Sign out")}
        </button>
      </article>
    );

  const titles: Record<Mode, string> = {
    "sign-in": tr("Sign in"),
    "sign-up": tr("Create your student account"),
    reset: tr("Reset password"),
    "new-password": tr("Choose a new password"),
  };
  const actions: Record<Mode, string> = {
    "sign-in": tr("Sign in"),
    "sign-up": tr("Create account"),
    reset: tr("Send reset link"),
    "new-password": tr("Save password"),
  };
  const needsEmail = mode !== "new-password",
    needsPassword = mode !== "reset",
    newPassword = mode === "sign-up" || mode === "new-password";
  return (
    <article className="account">
      <h2>
        <UserRound />
        {titles[mode]}
      </h2>
      <form onSubmit={submit} key={mode}>
        {needsEmail && (
          <label>
            {tr("Email")}
            <input name="email" type="email" autoComplete="email" required />
          </label>
        )}
        {needsPassword && (
          <label>
            {tr("Password")}
            <input
              name="password"
              type="password"
              autoComplete={newPassword ? "new-password" : "current-password"}
              minLength={newPassword ? 8 : undefined}
              required
            />
          </label>
        )}
        {newPassword && (
          <label>
            {tr("Confirm password")}
            <input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </label>
        )}
        {error && <p role="alert" className="account-error">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="account-primary" disabled={busy}>
          {busy ? tr("Please wait…") : actions[mode]}
        </button>
      </form>
      {(mode === "sign-in" || mode === "sign-up") && <p className="account-or">{tr("or")}</p>}
      {(mode === "sign-in" || mode === "sign-up") && (
        <button
          className="account-google"
          disabled={busy}
          onClick={async () => {
            setError("");
            const { error } = await auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
            if (error) setError(error.message);
          }}
        >
          <GoogleLogo />
          {tr("Continue with Google")}
        </button>
      )}
      <nav className="account-links" aria-label={tr("Account options")}>
        {mode !== "sign-in" && <button onClick={() => (setMode("sign-in"), setError(""))}>{tr("Have an account? Sign in")}</button>}
        {mode !== "sign-up" && <button onClick={() => (setMode("sign-up"), setError(""))}>{tr("New student? Create an account")}</button>}
        {mode === "sign-in" && <button onClick={() => (setMode("reset"), setError(""))}>{tr("Forgot password?")}</button>}
      </nav>
    </article>
  );
}
