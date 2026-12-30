import {FlaskConical} from "lucide-react";import {
  LayoutGrid,
  Compass,
  CalendarDays,
  BrainCircuit,
  BookOpen,
  BookOpenText,
  Library,
  Target,
  Shapes,
  Gamepad2,
  Skull,
  Bomb,
  Gem,
  Hospital,
  Armchair,
  Flag,
  Trophy,
  Store,
  Backpack,
  ChartNoAxesColumn,
  Users,
  UsersRound,
  ChartPie,
  User,
  Settings,
  type LucideIcon,
} from "lucide-react";
export const groups: Record<string, Record<string, LucideIcon>> = {
  Home: { Dashboard: LayoutGrid, Guide: Compass },
  Learning: {"Focus Lab":FlaskConical,
    "Professor AI": BrainCircuit,
    "My Studies": BookOpen,
    Library,
    Practice: Target,
    Infographics: Shapes,
    "Study Plan": CalendarDays,
  },
  Gaming: {
    "Game Arena": Gamepad2,
    "My Hospital": Hospital,
    "Study Room": Armchair,
  },
  Progression: {
    Missions: Flag,
    Achievements: Trophy,
    Shop: Store,
    Inventory: Backpack,
  },
  Social: { Leaderboard: ChartNoAxesColumn, Friends: Users },
};
/** The menu as it comes, before the student arranges it (src/menuLayout.ts). */
export const menuGroups = Object.entries(groups).map(([group, items]): [string, string[]] => [group, Object.keys(items)]);
// Personal pages live in the header's avatar menu.
export const menu: Record<string, LucideIcon> = { Statistics: ChartPie, Profile: User, Settings };
// Pages reached from inside another page, not from the sidebar. Students is the admin's (src/Admin.tsx); Quran is for two accounts (src/quran/plan.ts).
const nested = { Students: UsersRound, Quran: BookOpenText, "Monster Battle": Skull, "Bomb Defusal": Bomb, "Revenge Mode": Gem };
export const pages = [...Object.values(groups).flatMap(Object.entries), ...Object.entries(menu), ...Object.entries(nested)];
export const href = (page: string) =>
  "#" + page.toLowerCase().replaceAll(" ", "-");

/** Session key: set to a tab name before opening the Inventory to land on that tab. */
export const INVENTORY_TAB = "medquest:inventorytab";
/** Session key: set to "questions" before opening the Library to land on Question books. */
export const LIBRARY_SHELF = "medquest:libraryshelf";
/** Session key: set to a question book's file id before opening Practice to land on its chapters. */
export const PRACTICE_BOOK = "medquest:practicebook";
