import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { LogOut, UserRound } from "lucide-react";
import { Empty } from "../ui";
import { supabase } from "./client";
import "./account.css";

type Mode = "sign-in" | "sign-up" | "reset" | "new-password";
const back = () => location.origin + location.pathname + "#profile";

export function Account() {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [mode, setMode] = useState<Mode>("sign-in"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");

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

  if (!supabase)
    return (
      <article className="account">
        <Empty>Student accounts are not configured in this build. Your progress is saved on this device.</Empty>
      </article>
    );
  const auth = supabase.auth;
  if (!ready) return <Empty>Loading account…</Empty>;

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
        if (!data.session) setNotice("Check your email and open the confirmation link to finish creating your account.");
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
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (session && mode !== "new-password")
    return (
      <article className="account">
        <h2>
          <UserRound />
          Signed in
        </h2>
        <p>{session.user.email}</p>
        {notice && <p role="status">{notice}</p>}
        <button className="account-secondary" onClick={() => auth.signOut()}>
          <LogOut />
          Sign out
        </button>
      </article>
    );

  const titles: Record<Mode, string> = {
    "sign-in": "Sign in",
    "sign-up": "Create your student account",
    reset: "Reset password",
    "new-password": "Choose a new password",
  };
  const actions: Record<Mode, string> = {
    "sign-in": "Sign in",
    "sign-up": "Create account",
    reset: "Send reset link",
    "new-password": "Save password",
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
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
        )}
        {needsPassword && (
          <label>
            Password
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
            Confirm password
            <input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </label>
        )}
        {error && <p role="alert" className="account-error">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="account-primary" disabled={busy}>
          {busy ? "Please wait…" : actions[mode]}
        </button>
      </form>
      <nav className="account-links" aria-label="Account options">
        {mode !== "sign-in" && <button onClick={() => (setMode("sign-in"), setError(""))}>Have an account? Sign in</button>}
        {mode !== "sign-up" && <button onClick={() => (setMode("sign-up"), setError(""))}>New student? Create an account</button>}
        {mode === "sign-in" && <button onClick={() => (setMode("reset"), setError(""))}>Forgot password?</button>}
      </nav>
    </article>
  );
}
