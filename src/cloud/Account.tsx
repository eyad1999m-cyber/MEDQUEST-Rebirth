import { creditAwards, month, titleText, type Award } from "./awards";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Eye, EyeOff, LogOut, MailCheck, UserRound } from "lucide-react";
import { Empty, Modal, Skeleton } from "../ui";
import { supabase } from "./client";
import { Captcha, captchaKey } from "./captcha";
import { leaked } from "./leaked";
import { strength } from "./strength";
import { keptSession } from "./kept";
import { CardSetup } from "./CardSetup";
import { Brand, GoogleLogo } from "./Brand";
import { roomItems } from "./roomArt";
import { leaveBeat, roomBeat } from "./roomBeat";
import { readWallet } from "../wallet";
import { duelNews, rankNews, readSocial, teamNews, writeSocial, type Duel, type Member, type News, type Social } from "../notify/social";
import { newsText, rankText } from "../notify/words";
import { toast } from "../notify/toast";
import { dayKey, weekStart } from "../missions/missions";
import { dropPush } from "../notify/push";
import { openFriendsTab, RequestsContext, roomStatusKey, SESSION_DONE, type DeckShare, type RoomInvite, type TeamInvite } from "./requests";
import { snapshot } from "./statsSync";
import { applyReset, isResetKey, resetApplied } from "./progressReset";
import { packBooks, SHARE_BOOKS } from "./sharedBooks";
import { listenPokes, SOCIAL_EVENT } from "./poke";
import { BOARDS, PULSE } from "./pace";
import { packTrophies } from "../battle/trophies";
import { keepWard, mergeCare, mergeHospital, packCare, packHospital, switchHospital, type CareState, type HospitalState } from "../hospital/share";
import { finishCoins, linkedUser, prepareCoins } from "../economy/accountCoins";
import { WALLET_EVENT } from "../economy/wallet";
import { readSamples } from "../focus/samples";
import "./account.css";
import { tr } from "../i18n";
export { FriendHospitals } from "./FriendHospitals";
export { Friends } from "./Friends";
export { SendDeck, IncomingDecks } from "./DeckShare";
export { GlobalLeaderboard } from "./GlobalLeaderboard";
export { StudyRoom } from "./StudyRoom";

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
    // Without internet an old token can't be renewed and supabase-js answers "no session", after up to 30 s of trying.
    // The session saved here opens the app then; a real sign-out removes it from storage first.
    const open = (next: Session | null) => { setSession(next); setReady(true); };
    const wait = setTimeout(() => {
      const kept = location.search.includes("code=") ? null : keptSession(); // an email link signs in on its own
      if (kept) open(kept);
    }, navigator.onLine ? 5000 : 0);
    supabase.auth.getSession().then(({ data }) => { clearTimeout(wait); open(data.session ?? keptSession()); });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "SIGNED_OUT") void dropPush(); // the next student on this device must not get these reminders
      setSession(event === "SIGNED_OUT" ? null : next ?? keptSession());
      if (event === "PASSWORD_RECOVERY") setMode("new-password");
    });
    return () => { clearTimeout(wait); data.subscription.unsubscribe(); };
  }, []);

  if (!supabase) return children;
  return (
    <AuthContext.Provider value={{ session, mode, setMode }}>
      {!ready ? (
        <main className="auth-gate">
          <Skeleton label={tr("Loading MEDQUEST…")} />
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

/** Everything behind the bell in one answer; asking also marks the student as active (migration 0036). */
type Pulse = { requests: number; teams: (TeamInvite & { id: string; joined: boolean; members: number })[]; duels: Duel[]; rooms: RoomInvite[]; decks: DeckShare[] };

// Asks for news on a timer (pace.ts; a friend's action shows at once through cloud/poke.ts) and saves progress within a minute,
// but only what changed: every request costs about 1 KB of the free plan's 5 GB a month, even an empty one.
function Requests({ userId, children }: { userId: string; children: ReactNode }) {
  const [count, setCount] = useState(0),
    [won, setWon] = useState<Award[]>([]),
    [invites, setInvites] = useState<TeamInvite[]>([]),
    [duels, setDuels] = useState<string[]>([]),
    [rooms, setRooms] = useState<RoomInvite[]>([]),
    [decks, setDecks] = useState<DeckShare[]>([]),
    [news, setNews] = useState<News[]>(() => readSocial(localStorage, userId).news),
    [ready, setReady] = useState(false),
    teamsAt = useRef(0), pulsed = useRef(0);
  // Compares with the last check, keeps the result and tells the student about anything new.
  const tell = useCallback((next: (s: Social) => Social) => {
    const before = readSocial(localStorage, userId), after = next(before), old = new Set(before.news.map((n) => n.id));
    writeSocial(localStorage, userId, after);
    setNews(after.news);
    after.news.filter((n) => !old.has(n.id)).slice(0, 3).forEach((n) => { const [title, body] = newsText(n); toast({ kind: "race", title, body, href: "#friends", before: () => openFriendsTab(n.team ? "ranking" : "duels") }); });
  }, [userId]);
  const seen = useCallback(() => {
    writeSocial(localStorage, userId, { ...readSocial(localStorage, userId), news: [] });
    setNews([]);
  }, [userId]);
  const refresh = useCallback(() => {
    if (!supabase) return;
    pulsed.current = Date.now();
    supabase.rpc("pulse").then(({ data, error }) => {
      if (!error && data) {
        const { requests, teams, duels, rooms, decks } = data as Pulse;
        setCount(requests);
        setInvites(teams.filter((t) => !t.joined));
        setDuels(duels.filter((c) => c.state === "incoming").map((c) => c.other_name));
        setRooms(rooms);
        setDecks(decks);
        tell((s) => duelNews(s, duels, Date.now()));
        // Team boards cost one request per team, so they are read less often.
        const mine = teams.filter((t) => t.joined && t.members > 1);
        if (mine.length && Date.now() - teamsAt.current >= BOARDS - 5000) {
          teamsAt.current = Date.now();
          Promise.all(mine.map((t) => supabase!.rpc("team_leaderboard", { team: t.id, period: "week" }).then(({ data }) => (Array.isArray(data) ? { id: t.id, name: t.name, rows: data as Member[] } : null))))
            .then((boards) => { if (boards.every((b) => b !== null)) { const now = new Date(); tell((s) => teamNews(s, boards, dayKey(weekStart(now)), dayKey(now), now.getTime())); } });
        }
      }
      setReady(true);
    });
  }, [tell]);
  useEffect(() => {
    // Hospital (migration 0026) and coins (0027) live on the account. Another student's things on this device are put aside first.
    let sent: string | null = null, live = true, soon = 0;
    const before = linkedUser(localStorage);
    if (before && before !== userId) switchHospital(localStorage, before, userId);
    // Always merge the saved hospital in before saving, so an upgrade made on another device is never overwritten.
    const syncHospital = (force = false) => {
      if (!force && JSON.stringify(packHospital(localStorage)) === sent) return;
      supabase?.from("hospitals").select("state").eq("user_id", userId).maybeSingle<{ state: HospitalState }>().then(({ data, error }) => {
        if (error || !live) return; // not loaded: do not overwrite it
        const here = JSON.stringify(packHospital(localStorage));
        if (data) mergeHospital(localStorage, data.state);
        const state = packHospital(localStorage), text = JSON.stringify(state);
        if (text !== here) window.dispatchEvent(new Event("storage")); // open pages read it again
        if (text === sent) return;
        supabase!.from("hospitals").upsert({ state }, { onConflict: "user_id" }).then(({ error }) => { if (!error) sent = text; });
      });
    };
    // The patient and the archive (migration 0030), saved apart from what friends can see.
    let sentCare = "";
    const syncCare = (force = false) => {
      if (!force && JSON.stringify(packCare(localStorage)) === sentCare) return;
      supabase?.from("hospitals").select("care").eq("user_id", userId).maybeSingle<{ care: CareState | null }>().then(({ data, error }) => {
        if (error || !live || !data) return; // not loaded, or the hospital itself is not saved yet
        const here = JSON.stringify(packCare(localStorage));
        if (data.care) mergeCare(localStorage, data.care);
        keepWard(localStorage, readSamples(localStorage).map((s) => s.completedAt), Date.now());
        const saved = packCare(localStorage), text = JSON.stringify(saved);
        if (text !== here) window.dispatchEvent(new Event("storage"));
        if (text === sentCare) return;
        supabase!.from("hospitals").update({ care: saved }).eq("user_id", userId).then(({ error }) => { if (!error) sentCare = text; });
      });
    };
    let sentCoins = "";
    const coins = () => {
      try { const mine = prepareCoins(localStorage, readSamples(localStorage), userId); return { mine, text: JSON.stringify(mine) }; } catch { return null; } // storage full or blocked: try again later
    };
    const syncCoins = (force = false) => {
      const now = coins();
      if (!now || (!force && now.text === sentCoins)) return;
      const { mine, text } = now;
      supabase?.rpc("coins_sync", { my_device: mine.device, my_earned: mine.earned, my_spent: mine.spent }).then(({ data, error }) => {
        if (!error && live) { sentCoins = text; finishCoins(localStorage, userId, mine, Number(data)); }
      });
    };
    // A progress reset (progress_epoch, migration 0028) clears this device before anything is saved, so old progress is not uploaded again.
    // Asked before every save, because a reset can run while this tab is open. No answer: save nothing, try again next time.
    const ifCurrent = (save: () => void) => {
      supabase?.rpc("progress_epoch").then(async ({ data, error }) => {
        if (error && error.code !== "PGRST202") return; // PGRST202: the function is not there yet, so there was no reset
        if (await applyReset(localStorage, data).catch(() => null)) return location.reload();
        if (data && !resetApplied(localStorage, data)) return; // the clear failed: save nothing, try again next time
        if (live) save();
      });
    };
    const spentOrWon = () => { clearTimeout(soon); soon = window.setTimeout(() => ifCurrent(() => { syncCoins(); syncHospital(); syncCare(); }), 5000); };
    addEventListener(WALLET_EVENT, spentOrWon);
    let sentDaily = "", sentBooks = "", sentTrophies = "";
    const saveDaily = async () => {
      const today = snapshot(localStorage), { error } = await supabase!.from("player_daily").upsert(today, { onConflict: "user_id,day" });
      if (!error) sentDaily = JSON.stringify(today);
    };
    // Shared book titles follow the Library unless the student hid them (0031; on by default since 0035).
    const books = () => (localStorage.getItem(SHARE_BOOKS) !== "me" ? JSON.stringify(packBooks(localStorage)) : "");
    const changed = () => coins()?.text !== sentCoins || JSON.stringify(snapshot(localStorage)) !== sentDaily || JSON.stringify(packHospital(localStorage)) !== sent
      || JSON.stringify(packCare(localStorage)) !== sentCare || (books() && books() !== sentBooks) || JSON.stringify(packTrophies(localStorage)) !== sentTrophies;
    // all: also read what other devices saved, not only send what changed here.
    const save = (all: boolean) => {
      if (!supabase) return;
      syncCoins(all);
      syncHospital(all);
      syncCare(all);
      if (JSON.stringify(snapshot(localStorage)) !== sentDaily) saveDaily();
      const titles = books();
      if (titles && titles !== sentBooks) supabase.from("profiles").update({ books: JSON.parse(titles) }).eq("id", userId).then(({ error }) => { if (!error) sentBooks = titles; });
      // Bestiary and Timer book for other students (migration 0032).
      const trophies = JSON.stringify(packTrophies(localStorage));
      if (trophies !== sentTrophies) supabase.from("profiles").update({ trophies: JSON.parse(trophies) }).eq("id", userId).then(({ error }) => { if (!error) sentTrophies = trophies; });
    };
    // After a focus session, or on leaving a page where XP was earned (a game, missions): save the day, then say where the student stands this week.
    let xp = readWallet(localStorage).xp, ranked = 0;
    const standing = () => {
      xp = readWallet(localStorage).xp;
      if (Date.now() - ranked < 60_000) return;
      ranked = Date.now();
      ifCurrent(() => saveDaily().then(() => supabase!.rpc("global_leaderboard", { period: "week" })).then(({ data }) => {
        const r = live && Array.isArray(data) ? rankNews(data) : null;
        if (r) { const [title, body] = rankText(r); toast({ kind: "rank", title, body, href: "#leaderboard" }); }
      }));
    };
    const moved = () => { if (readWallet(localStorage).xp > xp) standing(); };
    addEventListener(SESSION_DONE, standing);
    addEventListener("hashchange", moved);
    // Prizes of the last finished week and month, once per app open (migration 0011); asked again if the app opened without internet.
    let claimed = false;
    const claim = () => {
      if (claimed) return;
      claimed = true;
      supabase?.rpc("claim_leaderboard_awards").then(({ data, error }) => {
        if (error) { claimed = false; return; }
        const won = (data ?? []) as Award[];
        if (won.length) { creditAwards(localStorage, won); setWon(won); }
      });
    };
    let synced = 0; // the last full save, which also reads what other devices saved
    const tick = () => { synced = Date.now(); refresh(); ifCurrent(() => save(true)); claim(); };
    tick();
    const timer = setInterval(() => {
      if (Date.now() - pulsed.current >= PULSE - 5000) { // timers drift a little
        if (!document.hidden && Date.now() - synced >= 15 * 60_000 - 5000) return tick();
        refresh();
        claim();
      }
      if (changed()) ifCurrent(() => save(false));
    }, 60_000);
    // Back on this tab: another device may have changed something meanwhile.
    const back = () => { if (Date.now() - synced > 120_000) tick(); };
    // Keeps my study room seat while I study on other pages (seats free after 2 minutes unseen).
    const beat = () => {
      const s = localStorage.getItem(roomStatusKey);
      if (!s || !supabase) return;
      roomBeat(supabase, s, roomItems(localStorage));
    };
    beat();
    // Every 30 s (the server counts at most 45 s of study per beat), and at once when I change page or tab, so my room sees what I'm doing within seconds.
    const seat = setInterval(beat, 30_000);
    addEventListener("medquest.room.page", beat);
    const left = () => leaveBeat();
    addEventListener("pagehide", left);
    addEventListener("focus", back);
    addEventListener("online", tick);
    // Another tab of this browser applied a reset: this one still holds the old student in memory.
    const resetElsewhere = (e: StorageEvent) => { if (isResetKey(e.key)) location.reload(); };
    addEventListener("storage", resetElsewhere);
    // A friend's request, accept, challenge or room invite shows at once (cloud/poke.ts).
    const stopPokes = listenPokes(userId);
    addEventListener(SOCIAL_EVENT, refresh);
    return () => { live = false; clearTimeout(soon); removeEventListener(WALLET_EVENT, spentOrWon); clearInterval(timer); clearInterval(seat); removeEventListener("focus", back); removeEventListener("online", tick); removeEventListener("storage", resetElsewhere); removeEventListener(SESSION_DONE, standing); removeEventListener("hashchange", moved); removeEventListener("medquest.room.page", beat); removeEventListener("pagehide", left); stopPokes(); removeEventListener(SOCIAL_EVENT, refresh); };
  }, [refresh, userId]);
  return (
    <RequestsContext.Provider value={{ count, invites, duels, rooms, decks, news, ready, seen, refresh }}>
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

function PasswordField({ label, name, isNew, meter }: { label: string; name: string; isNew: boolean; meter?: boolean }) {
  const [shown, setShown] = useState(false),
    [score, setScore] = useState(0);
  return (
    <div>
      <div className="account-pass">
        <label>
          {label}
          <input
            name={name}
            type={shown ? "text" : "password"}
            autoComplete={isNew ? "new-password" : "current-password"}
            autoCapitalize="none"
            spellCheck={false}
            minLength={isNew ? 8 : undefined}
            required
            onChange={meter ? (e) => setScore(strength(e.target.value)) : undefined}
          />
        </label>
        <button type="button" aria-label={shown ? tr("Hide password") : tr("Show password")} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {meter && (
        <div className="account-meter" data-score={score}>
          <i /><i /><i /><i />
          <p role="status">{["", tr("Weak password"), tr("Fair password"), tr("Good password"), tr("Strong password")][score]}</p>
          {score < 3 && <small>{tr("Use 8 or more characters. Mix capital letters, numbers and symbols.")}</small>}
        </div>
      )}
    </div>
  );
}

export function Account() {
  const auth0 = useContext(AuthContext),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [sentTo, setSentTo] = useState(""),
    [captcha, setCaptcha] = useState({ token: "", tries: 0 });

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
    const captchaToken = captcha.token || undefined;
    if (captchaKey && mode !== "new-password" && !captchaToken)
      return setError("Wait for the security check to finish, then try again.");
    setBusy(true);
    try {
      if ((mode === "sign-up" || mode === "new-password") && (await leaked(password)))
        throw new Error("This password appeared in a public data leak. Choose a different one.");
      if (mode === "sign-in") {
        const { error } = await auth.signInWithPassword({ email, password, options: { captchaToken } });
        if (error) throw error;
      } else if (mode === "sign-up") {
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: back(), captchaToken } });
        if (error) throw error;
        if (!data.session) {
          setMode("sign-in");
          setSentTo(email);
        }
      } else if (mode === "reset") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: back(), captchaToken });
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
      setCaptcha((c) => ({ token: "", tries: c.tries + 1 })); // a token works once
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
        <button className="account-secondary" onClick={() => void auth.signOut({ scope: "local" }) /* this device only, see CardSetup */}>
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
          <PasswordField label={tr("Password")} name="password" isNew={newPassword} meter={newPassword} />
        )}
        {newPassword && <PasswordField label={tr("Confirm password")} name="confirm" isNew />}
        {captchaKey && needsEmail && (
          <Captcha
            key={captcha.tries}
            onToken={(token) => setCaptcha((c) => ({ ...c, token }))}
            onFail={() => setError("The security check could not load. Turn off your ad blocker or check your internet, then reload.")}
          />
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
      <p className="account-legal"><a href="#privacy-policy">{tr("Privacy Policy")}</a><a href="#terms">{tr("Terms of Service")}</a></p>
      {sentTo && (
        <Modal title={tr("Check your email")} close={() => setSentTo("")}>
          <div className="sent-mail">
            <span className="sent-icon"><MailCheck /></span>
            <p>{tr("We sent a confirmation link to")}<b dir="ltr">{sentTo}</b></p>
            <p>{tr("Open it to activate your account, then sign in.")}</p>
            <small>{tr("Nothing there? Look in the spam folder. If you already have an account with this email, just sign in.")}</small>
            <button className="account-primary" autoFocus onClick={() => setSentTo("")}>{tr("Got it")}</button>
          </div>
        </Modal>
      )}
    </article>
  );
}
