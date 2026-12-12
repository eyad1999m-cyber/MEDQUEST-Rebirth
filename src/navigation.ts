import {FlaskConical} from "lucide-react";import {
  LayoutGrid,
  CalendarDays,
  BrainCircuit,
  BookOpen,
  Library,
  Target,
  Shapes,
  Gamepad2,
  Hospital,
  Armchair,
  Flag,
  Trophy,
  Store,
  Backpack,
  ChartNoAxesColumn,
  Users,
  ChartPie,
  User,
  Settings,
  type LucideIcon,
} from "lucide-react";
export const groups: Record<string, Record<string, LucideIcon>> = {
  Home: { Dashboard: LayoutGrid },
  Learning: {"Focus Lab":FlaskConical,
    "Professor AI": BrainCircuit,
    "Study Plan": CalendarDays,
    "My Studies": BookOpen,
    Library,
    Practice: Target,
    Infographics: Shapes,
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
  Personal: { Statistics: ChartPie, Profile: User, Settings },
};
export const pages = Object.values(groups).flatMap(Object.entries);
export const href = (page: string) =>
  "#" + page.toLowerCase().replaceAll(" ", "-");

