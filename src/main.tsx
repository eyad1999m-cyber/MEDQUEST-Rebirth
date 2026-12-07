import Arena from "./rush/Game"; import Tutor from "./tutor/Tutor";
import { useState, useEffect } from "react";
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
import "@fontsource-variable/manrope";
import "./tokens.css";
import "./style.css";

function Clock() {
  const t = useTimer();
  return (
    <div className="clock row">
      <Timer />
      <select
        aria-label="Timer mode (changing resets timer)"
        value={t.phase}
        onChange={(e) => t.reset(+e.target.value)}
      >
        <option value="0">Focus</option>
        <option value="1">Break</option>
      </select>
      <b role="timer">{t.time}</b>
      <button
        className="play"
        title={t.running ? "Pause" : "Start"}
        onClick={t.toggle}
      >
        {t.running ? <Pause /> : <Play />}
      </button>
      <button title="Reset timer" onClick={() => t.reset()}>
        <RotateCcw />
      </button>
    </div>
  );
}
function App() {
  const demo = useDemo();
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
          <Clock />
          <button
            className="bell"
            title="Notifications"
            onClick={() => show("Notifications")}
          >
            <Bell />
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
              page==="Game Arena"?<Arena/>:<article className="placeholder">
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
              ? "No new notifications."
              : modal === "XP booster"
                ? "Active in the sample profile only. No multiplier is applied."
                : modal === "About this demo"
                  ? "All statistics, rewards and unlocks are illustrative. Both portraits are temporary. Only the question response is saved in this browser."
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
} else root.render(<App />);
import "./dashboard.css";

