import Tutor from "./tutor/Tutor";
import { useState, useEffect, useContext } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  PanelLeft,
  Bell,
  Play,
  Pause,
  RotateCcw,
  Timer,
  Zap,
  ChevronDown,
  X,
} from "lucide-react";
import { groups, pages, href } from "./navigation";
import { useDemo, useTimer } from "./demo";
import { XP, Coins, Modal, Empty, Action } from "./ui";
import Dashboard from "./Dashboard";
import { friendsTabKey, RequestsContext } from "./cloud/requests";
import { Profile } from "./avatar/Profile";
import { LazyBoundary, LoadFailure, lazyFeature } from "./LazyBoundary";
import "@fontsource-variable/manrope";
import "./tokens.css";
import "./style.css";

// Desk Rush and Focus Lab load as separate chunks so the dashboard paints first.
// LazyBoundary retries failed downloads and keeps the rest of the app usable.
const arena = lazyFeature(
  () => import("./rush/Game"),
  (m) => m.default,
);
// Loads supabase-js only when a student opens Profile.
const account = lazyFeature(
  () => import("./cloud/Account"),
  (m) => m.Account,
);
// Friends shares the account chunk, so supabase-js stays in one lazy chunk.
const friends = lazyFeature(
  () => import("./cloud/Account"),
  (m) => m.Friends,
);
const leaderboard = lazyFeature(
  () => import("./cloud/Account"),
  (m) => m.GlobalLeaderboard,
);
const focusLab = lazyFeature(
  () => import("./focus/FocusLaboratory"),
  (m) => m.FocusLaboratory,
);

function App() { const [labTarget,setLabTarget]=useState<HTMLDivElement|null>(null);
  const demo = useDemo();
  const { count: friendRequests, invites } = useContext(RequestsContext), requests = friendRequests + invites.length;
  const [entry, enter] = useState("");
  const [hash, route] = useState(location.pathname==="/desk-rush"||location.search.includes("play=desk-rush")?"#game-arena":location.hash),
    [compact, collapse] = useState(false),
    [drawer, open] = useState(false),
    [modal, show] = useState("");
  const [page, Icon] = pages.find(([name]) => href(name) === hash) || pages[0];
  useEffect(() => {
    function change() {
      if (location.hash !== "#professor-ai") enter("");
      route(location.hash);
      open(false);
      show("");
      scrollTo(0, 0);
    }
    window.onhashchange = change;
    const m = matchMedia("(max-width:900px)");
    m.onchange = () => open(false);
  }, []);
  return (
    <div
      className={compact ? "app compact" : "app"}
      onKeyDown={(e) => {
        if (e.key === "Escape") open(false);
      }}
    >
      {drawer && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => open(false)}
        />
      )}
      <aside className={drawer ? "opened" : ""}>
        <div className="brand row">
          <svg viewBox="0 0 40 42" aria-label="Medquest">
            <path fill="#29dfec" d="M2 7 20 1 38 7 35 27 20 41 5 27Z" />
            <path fill="#101c33" d="M6 10 20 5 34 10 31 25 20 35 9 25Z" />
            <path
              fill="none"
              stroke="#29dfec"
              strokeWidth="3"
              d="M4 21h10l4-9 5 16 4-7h9"
            />
          </svg>
          <span>
            MED<em>QUEST</em>
          </span>
          {drawer && (
            <button
              autoFocus
              aria-label="Close navigation"
              onClick={() => open(false)}
            >
              <X />
            </button>
          )}
        </div>
        <nav>
          {Object.entries(groups).map(([group, items]) => (
            <section key={group}>
              <small>{group}</small>
              {Object.entries(items).map(([name, Glyph]) => (
                <a
                  key={name}
                  className="row"
                  href={href(name)}
                  title={name}
                  aria-current={name === page ? "page" : undefined}
                  onClick={() => open(false)}
                >
                  <Glyph />
                  <span>{name}</span>
                  {name === "Friends" && requests > 0 && <b className="nav-badge" aria-label={`${requests} friend requests and team invitations`}>{requests}</b>}
                </a>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <div className="body" inert={drawer}>
        <header className="row">
          <button
            title="Toggle navigation"
            onClick={() =>
              innerWidth <= 900 ? open(true) : collapse(!compact)
            }
          >
            <PanelLeft />
          </button>
          <div className="resources row">
            <b className="badge">LVL 12</b>
            <XP xp={demo.xp} />
            <Coins />
            <button
              className="boost"
              title="Active booster preview"
              onClick={() => show("XP booster")}
            >
              <Zap />
              2× XP
            </button>
          </div>
          <LazyBoundary
            label="Focus Laboratory"
            feature={focusLab}
            render={() => <focusLab.current target={labTarget} />}
            failure={(retry) => (
              <span className="row lazy-error" role="alert">
                Timer unavailable
                <button onClick={retry}>Retry</button>
                {labTarget &&
                  createPortal(
                    <LoadFailure label="Focus Laboratory" retry={retry} />,
                    labTarget,
                  )}
              </span>
            )}
          />
          <button
            className="bell"
            title="Notifications"
            onClick={() => show("Notifications")}
          >
            <Bell />
            {requests > 0 && <i className="bell-dot" />}
          </button>
          <a className="row" href="#profile" aria-label="Profile">
            <img className="avatar" src="/doctor.webp" alt="" />
            <ChevronDown />
          </a>
        </header>
        <Tutor active={page === "Professor AI"} entry={entry} />
        {page !== "Professor AI" && (
          <main>
            <div className="split heading">
              <h1>{page}</h1>
              <button className="demo" onClick={() => show("About this demo")}>
                ● &nbsp; Demo data
              </button>
            </div>
            {page === "Dashboard" ? (
              <Dashboard
                demo={demo}
                show={(action) => {
                  enter(action);
                  location.hash = href("Professor AI");
                }}
              />
            ) : (
              page==="Focus Lab"?<div ref={setLabTarget}/>:page==="Game Arena"?<LazyBoundary label="Desk Rush" feature={arena} fallback={<Empty>Loading Desk Rush…</Empty>} render={() => <arena.current />} />:page==="Profile"?<>{<LazyBoundary label="Account" feature={account} fallback={<Empty>Loading account…</Empty>} render={() => <account.current />} />}<Profile/></>:page==="Friends"?<LazyBoundary label="Friends" feature={friends} fallback={<Empty>Loading friends…</Empty>} render={() => <friends.current />} />:page==="Leaderboard"?<LazyBoundary label="Leaderboard" feature={leaderboard} fallback={<Empty>Loading leaderboard…</Empty>} render={() => <leaderboard.current />} />:<article className="placeholder">
                <Icon />
                <h2>In development</h2>
                <Empty>{page} is planned for a future phase.</Empty>
                <Action to="Dashboard">Back to Dashboard</Action>
              </article>
            )}
          </main>
        )}
      </div>
      {modal && (
        <Modal title={modal} close={() => show("")}>
          <Empty>
            {modal === "Notifications"
              ? requests > 0
                ? <span className="notice-list">
                    {friendRequests > 0 && <a href={href("Friends")}>{friendRequests === 1 ? "1 new friend request." : `${friendRequests} new friend requests.`} Open Friends →</a>}
                    {invites.map((t) => (
                      <a key={t.name} href={href("Friends")} onClick={() => sessionStorage.setItem(friendsTabKey, "ranking")}>
                        {t.invited_by ?? "A friend"} invited you to the team {t.name}. Open →
                      </a>
                    ))}
                  </span>
                : "No new notifications."
              : modal === "XP booster"
                ? "Active in the sample profile only. No multiplier is applied."
                : modal === "About this demo"
                  ? "All statistics, rewards and unlocks are illustrative. Both portraits are temporary. Completed focus samples and the daily answer are saved in this browser."
                  : "Local demo"}
          </Empty>
        </Modal>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.DEV && location.pathname === "/character-lab") {
  import("./lab/Lab").then(({ default: Lab }) => root.render(<Lab />));
} else if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  // Accounts are required whenever Supabase is configured; without it (local dev) the app opens as before.
  import("./cloud/Account").then(
    ({ AuthGate }) => root.render(<AuthGate><App /></AuthGate>),
    () => root.render(<LoadFailure label="MEDQUEST" retry={() => location.reload()} />),
  );
} else root.render(<App />);
import "./dashboard.css";



