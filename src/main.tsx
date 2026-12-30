import Tutor from "./tutor/Tutor";
import { useState, useEffect, useRef, useContext } from "react";
import { CardContext } from "./cloud/card";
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
  LogOut,
  X,
  Skull,
  Bomb,
  Gem,
  UsersRound,
  BookOpenText,
} from "lucide-react";
import { menu, menuGroups, pages, href } from "./navigation";
import { saveLayout, toggle, useLayout } from "./menuLayout";
import { FocusSound } from "./cloud/FocusSound";
import { HeaderAvatar } from "./avatar/Portrait";
import { level } from "./wallet";
import { useGiftClock } from "./dailyGift";
import MissionsPage from "./missions/Missions.tsx";
import Inventory, { CoinGain, DrinkChip, PillChip } from "./missions/Drinks";
import ShopPage, { WornFrame } from "./shop/ShopPage";
import { useDemo, useTimer } from "./demo";
import { XP, Coins, Modal, Empty, Action, Skeleton } from "./ui";
import Dashboard from "./Dashboard";
import { LevelJourney, LevelUp } from "./LevelTrack";
import { Prizes } from "./Prize";
import { openFriendsTab, RequestsContext } from "./cloud/requests";
import { today } from "./planner/plan";
import { friendKeys, studyKeys, useHidden } from "./notify/hidden";
import { FriendNews, Notices } from "./cloud/Notices";
import { Arrival } from "./notify/Arrival";
import { Toasts, toast } from "./notify/toast";
import { useMore, usePlanDue, useReady } from "./notify/useNotify";
import { usePush } from "./notify/push";
import { useCardReminder } from "./practice/useCardReminder";
import { Profile } from "./avatar/Profile";
import { RoomShop } from "./shop/Shop";
import Achievements from "./achievements/Page";
import Library from "./library/Library";
import Infographics from "./infographics/Infographics";
import Practice from "./practice/Practice";
import Hospital from "./hospital/Hospital";
import Planner from "./planner/Planner";
import Studies from "./studies/Studies";
import { Statistics } from "./avatar/Statistics";
import { LazyBoundary, LoadFailure, lazyFeature } from "./LazyBoundary";
import "@fontsource-variable/manrope";
import "./tokens.css";
import "./style.css";
import "./premium.css";
import "./keepImages";
import { Settings } from "./Settings";
import { keepOffline, useOnline } from "./offline";
import { DailyBackup } from "./backup/DailyBackup";
import { guideUnseen } from "./guide/tips";
import { Tour } from "./guide/TourOverlay";
import { hasQuran } from "./quran/plan";
import { QuranFirst } from "./quran/QuranCard";
import { Noor } from "./noor/Noor";
import { READER_EVENT } from "./guide/tour";
import { LegalGate } from "./Legal";
import { t, useLang, tr } from "./i18n";
import { SidebarFeedback } from "./feedback";

// Desk Rush and Focus Lab load as separate chunks so the dashboard paints first.
// LazyBoundary retries failed downloads and keeps the rest of the app usable.
const arena = lazyFeature(
  () => import("./rush/Game"),
  (m) => m.default,
);
const guide = lazyFeature(() => import("./guide/Guide"), (m) => m.default);
const admin = lazyFeature(() => import("./Admin"), (m) => m.default);
const quran = lazyFeature(() => import("./quran/Quran"), (m) => m.default);
const defuse = lazyFeature(() => import("./defuse/Defuse"), (m) => m.default);
const revenge = lazyFeature(() => import("./revenge/Revenge.tsx"), (m) => m.default);
const battle = lazyFeature(
  () => import("./battle/Battle"),
  (m) => m.default,
);
// Friends shares the account chunk, so supabase-js stays in one lazy chunk.
const friends = lazyFeature(
  () => import("./cloud/Account"),
  (m) => m.Friends,
);
const studyRoom = lazyFeature(
  () => import("./cloud/Account"),
  (m) => m.StudyRoom,
);
const leaderboard = lazyFeature(
  () => import("./cloud/Account"),
  (m) => m.GlobalLeaderboard,
);
const focusLab = lazyFeature(
  () => import("./focus/FocusLaboratory"),
  (m) => m.FocusLaboratory,
);

const icons = Object.fromEntries(pages);
const needsNet = ["Friends", "Study Room", "Leaderboard"];
function OfflineNote({ page }: { page: string }) {
  if (useOnline()) return null;
  return <p className="offline-note" role="status">{needsNet.includes(page) ? t("This page needs the internet.") : page === "Professor AI" ? t("No internet. Your books still open, but Professor AI's answers need the internet.") : t("No internet. Your progress is saved on this device and goes to your account when the internet is back.")}</p>;
}

function App() { useLang(); useGiftClock(); const [labTarget,setLabTarget]=useState<HTMLDivElement|null>(null);
  const demo = useDemo();
  usePush();
  const { count: friendRequests, invites, duels, rooms, decks, news, ready: loaded, seen } = useContext(RequestsContext);
  const [ring, setRing] = useState(false), ringBell = () => { setRing(true); setTimeout(() => setRing(false), 1200); };
  useMore("friend", friendRequests + invites.length + duels.length + rooms.length, loaded, () => { ringBell(); toast({ kind: "friend", title: friendRequests ? tr("New friend request") : invites.length ? tr("Team invitation") : duels.length ? tr("New challenge") : tr("Study room invitation"), body: tr("Open the bell to answer."), href: href(friendRequests || invites.length || duels.length ? "Friends" : "Study Room"), before: () => { if (friendRequests || invites.length || duels.length) openFriendsTab(friendRequests ? "add" : invites.length ? "ranking" : "duels"); } }); });
  useMore("cards", decks.length, loaded, () => { ringBell(); toast({ kind: "cards", title: tr("A friend sent you a deck"), body: tr("Open the bell to see it."), href: href("Practice") }); });
  const cardsDue = useCardReminder(ringBell), plans = usePlanDue(ringBell), waiting = useReady(), [rankNew, setRankNew] = useState(false);
  const friendLines = friendKeys({ requests: friendRequests, invites, duels, rooms, decks, news }), { hidden, hide } = useHidden(Object.values(friendLines).flat(), loaded, today());
  const left = (keys: string[]) => keys.filter((k) => !hidden.includes(k)).length;
  const social = left([...friendLines.requests, ...friendLines.invites, ...friendLines.duels, ...friendLines.news]), roomsLeft = left(friendLines.rooms), decksLeft = left(friendLines.decks), studyLeft = left(studyKeys(cardsDue.groups, plans));
  const bell = social + roomsLeft + decksLeft + studyLeft;
  const [entry, enter] = useState("");
  const [hash, route] = useState(location.pathname==="/desk-rush"||location.search.includes("play=desk-rush")?"#game-arena":location.hash),
    [compact, collapse] = useState(false),
    [drawer, open] = useState(false),
    [modal, show] = useState(""),
    userMenu = useRef<HTMLDetailsElement>(null),
    signedIn = useContext(CardContext);
  const [page, Icon] = pages.find(([name]) => href(name) === hash) || pages[0];
  const layout = useLayout(menuGroups);
  const badge = (name: string) =>
    name === "Guide" && page !== "Guide" && guideUnseen() ? <b className="nav-badge">{t("New")}</b>
    : name === "Friends" && social > 0 ? <b className="nav-badge" aria-label={`${social} friend requests, invitations and challenges`}>{social}</b>
    : waiting[name] > 0 ? <b className="nav-badge" aria-label={`${waiting[name]} rewards to collect`}>{waiting[name]}</b>
    : name === "Leaderboard" && rankNew && page !== "Leaderboard" ? <b className="nav-badge" aria-label={tr("News about your place")}>1</b>
    : name === "Study Room" && roomsLeft > 0 ? <b className="nav-badge" aria-label={`${roomsLeft} study room invitations`}>{roomsLeft}</b>
    : null;
  // Tells the study room what I am doing (read by the room heartbeat, see cloud/roomBeat.ts).
  useEffect(() => {
    const write = () => { localStorage.setItem("medquest.room.page", JSON.stringify({ page, hidden: document.hidden })); dispatchEvent(new Event("medquest.room.page")); };
    if (page === "Leaderboard") setRankNew(false);
    write(); document.addEventListener("visibilitychange", write);
    return () => document.removeEventListener("visibilitychange", write);
  }, [page]);
  useEffect(() => {
    function change() {
      if (location.hash !== "#professor-ai") enter("");
      route(location.hash);
      open(false);
      show("");
      scrollTo(0, 0);
    }
    window.onhashchange = change;
    // The avatar menu closes on any click outside it.
    addEventListener("pointerdown", (e) => { if (!userMenu.current?.contains(e.target as Node)) userMenu.current?.removeAttribute("open"); });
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
          aria-label={tr("Close menu")}
          onClick={() => open(false)}
        />
      )}
      <LevelUp />
      <Prizes />
      <Arrival cards={cardsDue.total} decks={cardsDue.groups.length} plans={plans} social={social + roomsLeft + decksLeft} open={() => show("Notifications")} />
      <Toasts onShow={(m) => { if (m.kind === "rank" && page !== "Leaderboard") setRankNew(true); }} />
      <DailyBackup />
      <Noor />
      <QuranFirst />
      <Tour />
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
            {tr("MED")}<em>{tr("QUEST")}</em>
          </span>
          {drawer && (
            <button
              autoFocus
              aria-label={tr("Close navigation")}
              onClick={() => open(false)}
            >
              <X />
            </button>
          )}
        </div>
        <nav>
          {layout.groups.map(([group, items]) => {
            const folded = layout.folded.includes(group);
            return (
              <section key={group} className={folded ? "folded" : ""}>
                <button className="nav-group" aria-expanded={!folded} onClick={() => saveLayout({ ...layout, folded: toggle(layout.folded, group) })}>
                  <small>{t(group)}</small>
                  {folded && items.some((name) => !layout.hidden.includes(name) && badge(name)) && <b className="nav-badge" aria-label={tr("News inside")} />}
                  <ChevronDown />
                </button>
                {items.map((name) => {
                  const Glyph = icons[name];
                  return (
                    <a
                      key={name}
                      className={layout.hidden.includes(name) ? "row off" : "row"}
                      href={href(name)}
                      title={t(name)}
                      aria-current={name === page ? "page" : undefined}
                      onClick={() => open(false)}
                    >
                      <Glyph />
                      <span>{t(name)}</span>
                      {badge(name)}
                    </a>
                  );
                })}
              </section>
            );
          })}
        </nav>
        <SidebarFeedback />
      </aside>
      <div className="body" inert={drawer}>
        <header className="row">
          <button
            title={tr("Toggle navigation")}
            onClick={() => {
              if (innerWidth > 900) return collapse(!compact);
              dispatchEvent(new CustomEvent(READER_EVENT, { detail: {} })); // the side menu closes Professor AI's own panels
              open(true);
            }}
          >
            <PanelLeft />
          </button>
          <div className="resources row">
            <LevelJourney xp={demo.xp} className="badge level-badge">LVL {level(demo.xp)}</LevelJourney>
            <XP xp={demo.xp} />
            <Coins />
            <PillChip />
            <CoinGain />
            {demo.boostLeft > 0 && (
              <button className="boost" title={tr("Double XP is active")} onClick={() => show("XP booster")}>
                <Zap />
                2× XP · {demo.boostLeft}m
              </button>
            )}
            <DrinkChip />
          </div>
          <div className="bar-end row">
            <LazyBoundary
              label="Focus Laboratory"
              feature={focusLab}
              render={() => <focusLab.current target={labTarget} />}
              failure={(retry) => (
                <span className="row lazy-error" role="alert">
                  {tr("Timer unavailable")}
                  <button onClick={retry}>{tr("Retry")}</button>
                  {labTarget &&
                    createPortal(
                      <LoadFailure label="Focus Laboratory" retry={retry} />,
                      labTarget,
                    )}
                </span>
              )}
            />
            <FocusSound />
            <button
              className={`bell${ring ? " ring" : ""}`}
              title={tr("Notifications")}
              onClick={() => show("Notifications")}
            >
              <Bell />
              {bell > 0 && <i className="bell-dot">{bell}</i>}
            </button>
            <details className="user-menu" ref={userMenu}>
              <summary className="row" aria-label={tr("Your menu")}>
                <WornFrame><HeaderAvatar /></WornFrame>
                <ChevronDown />
              </summary>
              <nav>
                {Object.entries({ ...menu, ...(hasQuran(signedIn?.card) && { Quran: BookOpenText }), ...(signedIn?.card.is_admin && { Students: UsersRound }) }).map(([name, Item]) => (
                  <a key={name} className="row" href={href(name)} aria-current={name === page ? "page" : undefined} onClick={() => userMenu.current!.removeAttribute("open")}>
                    <Item />
                    {t(name)}
                  </a>
                ))}
                {signedIn && (
                  <>
                    <hr />
                    <small title={signedIn.email}>{signedIn.email}</small>
                    <button className="row" onClick={signedIn.signOut}>
                      <LogOut />
                      {t("Sign out")}
                    </button>
                  </>
                )}
              </nav>
            </details>
          </div>
        </header>
        <OfflineNote page={page} />
        <Tutor active={page === "Professor AI"} entry={entry} />
        {page !== "Professor AI" && (
          <main>
            <div className="split heading">
              <h1>{t(page)}</h1>
              {!signedIn && <button className="demo" onClick={() => show("About this demo")}>
                ● &nbsp; Demo data
              </button>}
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
              page==="Guide"?<LazyBoundary label="Guide" feature={guide} fallback={<Skeleton label={tr("Guide")} />} render={() => <guide.current />} />:page==="Focus Lab"?<div ref={setLabTarget}/>:page==="Achievements"?<Achievements />:page==="Library"?<Library />:page==="My Hospital"?<Hospital />:page==="Study Plan"?<Planner />:page==="Infographics"?<Infographics />:page==="Monster Battle"?<LazyBoundary label="Monster Battle" feature={battle} fallback={<Skeleton label={tr("Loading the battle…")} />} render={() => <battle.current />} />:page==="Practice"?<Practice />:page==="Settings"?<Settings />:page==="Students"?<LazyBoundary label="Students" feature={admin} fallback={<Skeleton label={tr("Loading students…")} />} render={() => <admin.current />} />:page==="Quran"?<LazyBoundary label="Quran" feature={quran} fallback={<Skeleton label={tr("Loading the Quran…")} />} render={() => <quran.current />} />:page==="Revenge Mode"?<LazyBoundary label="Revenge Mode" feature={revenge} fallback={<Skeleton label={tr("Loading your memories…")} />} render={() => <revenge.current />} />:page==="Bomb Defusal"?<LazyBoundary label="Bomb Defusal" feature={defuse} fallback={<Skeleton label={tr("Loading the bomb…")} />} render={() => <defuse.current />} />:page==="Missions"?<MissionsPage />:page==="Inventory"?<Inventory />:page==="Shop"?<ShopPage room={<RoomShop />} />:page==="My Studies"?<Studies />:page==="Friends"?<><FriendNews news={news} seen={seen} /><LazyBoundary label="Friends" feature={friends} fallback={<Skeleton label={tr("Loading friends…")} />} render={() => <friends.current />} /></>:page==="Study Room"?<LazyBoundary label="Study Room" feature={studyRoom} fallback={<Skeleton label={"Loading study rooms…"} />} render={() => <studyRoom.current />} />:page==="Leaderboard"?<LazyBoundary label="Leaderboard" feature={leaderboard} fallback={<Skeleton label={tr("Loading leaderboard…")} />} render={() => <leaderboard.current />} />:page==="Game Arena"?<><LazyBoundary label="Desk Rush" feature={arena} fallback={<Skeleton label={tr("Loading Desk Rush…")} />} render={() => <arena.current />} /><article className="battle-card" style={{ backgroundImage: "linear-gradient(90deg, #1a0710f5, #1a071020), url(./battle/bg-staph.webp)" }}><small className="cyan">{tr("Question battle · New")}</small><h2>{tr("MONSTER")} <em>{tr("BATTLE")}</em></h2><p>{tr("Answer right to strike with your pen. Answer wrong and the monster strikes back.")}</p><a className="action" href="#monster-battle"><Skull />{tr("Fight a monster")}</a></article><article className="battle-card" style={{ backgroundImage: "linear-gradient(90deg, #0b1030f5, #0b103020), url(./defuse/bomb.webp)" }}><small className="cyan">{tr("Timed quiz · New")}</small><h2>{tr("BOMB")} <em className="red">{tr("DEFUSAL")}</em></h2><p>{tr("Every question has a 45 second fuse. Answer fast and right before the bomb blows.")}</p><a className="action" href="#bomb-defusal"><Bomb />{tr("Defuse the bomb")}</a></article><article className="battle-card" style={{ backgroundImage: "linear-gradient(90deg, #04070df7, #04070d10), url(./revenge/card.webp)" }}><small className="cyan">{tr("Your wrong answers · New")}</small><h2>{tr("REVENGE")} <em className="glass">{tr("MODE")}</em></h2><p>{tr("Every question you missed comes back. Review the answers, or win them back shard by shard to restore a memory.")}</p><a className="action" href="#revenge-mode"><Gem />{tr("Take revenge")}</a></article><article className="doctors-card" aria-labelledby="doctors-title"><img decoding="async" className="doctors-banner" src="./arena/doctors.webp" alt="" loading="lazy" /><div><img decoding="async" className="doctors-logo" src="./arena/doctors-logo.webp" alt="" loading="lazy" /><h2 id="doctors-title">{tr("Doctors of Knowledge")}</h2><span className="doctors-soon">{tr("Soon")}</span><p>{tr("Three players fight over a world map of 12 lands, 4 each.")}</p><ul><li>{tr("It takes 3 players. Bots fill any empty seat.")}</li><li>{tr("Whoever creates the room adds the questions.")}</li><li>{tr("Attack a rival's land and they get a question: a right answer keeps it, a wrong one makes it yours.")}</li><li>{tr("A hospital has 3 hearts: it falls after three wrong answers.")}</li><li>{tr("Take the whole map to win.")}</li></ul></div></article></>:page==="Statistics"?<Statistics/>:page==="Profile"?<Profile/>:<article className="placeholder">
                <Icon />
                <h2>{tr("In development")}</h2>
                <Empty>{page} is planned for a future phase.</Empty>
                <Action to="Dashboard">{t("Back to Dashboard")}</Action>
              </article>
            )}
          </main>
        )}
      </div>
      {modal && (
        <Modal title={modal} close={() => show("")}>
          {modal === "Notifications" ? <Notices requests={friendRequests} invites={invites} duels={duels} rooms={rooms} decks={decks} news={news} cards={cardsDue.groups} plans={plans} hidden={hidden} hide={hide} close={() => show("")} /> : <Empty>
            {modal === "XP booster"
                ? `Questions answered right for the first time pay double XP for ${demo.boostLeft} more minutes. Earned from a third achievement star.`
                : modal === "About this demo"
                  ? "All statistics, rewards and unlocks are illustrative. Both portraits are temporary. Completed focus samples and the daily answer are saved in this browser."
                  : tr("Local demo")}
          </Empty>}
        </Modal>
      )}
    </div>
  );
}
if (import.meta.env.PROD) void keepOffline();
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.DEV && location.pathname === "/character-lab") {
  import("./lab/Lab").then(({ default: Lab }) => root.render(<Lab />));
} else if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
  // Accounts are required whenever Supabase is configured; without it (local dev) the app opens as before.
  import("./cloud/Account").then(
    ({ AuthGate }) => { root.render(<LegalGate><AuthGate><App /></AuthGate></LegalGate>); void import("./cloud/studySync").then(m => m.startSync()).catch(() => {}); },
    () => root.render(<LoadFailure label="MEDQUEST" retry={() => location.reload()} />),
  );
} else root.render(<LegalGate><App /></LegalGate>);
if (localStorage.getItem("medquest.qbank.v5")) setTimeout(() => void import("./library/ourBooks").then(m => m.updateOurBooks()).catch(() => {}), 3000); // new editions of MEDQUEST books, once the page is up
import "./dashboard.css";
import "./rewardPop"; // small and shared by the four games: kept in the page's own chunk, not a fifth lazy file



