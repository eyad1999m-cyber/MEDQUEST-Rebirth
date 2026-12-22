import { useSyncExternalStore } from "react";
import { ar1 } from "./i18n.ar1.ts";
import { ar2 } from "./i18n.ar2.ts";
import { ar3 } from "./i18n.ar3.ts";
import { arHospital } from "./i18n.hospital.ts";
import { install } from "./i18n.dom.ts";

// Constants outside components stay in plain English: the DOM pass (i18n.dom.ts) translates them, also after a switch.
// Tiny i18n: t("English text") returns the Arabic text when the language is Arabic, else the English text.
export type Lang = "en" | "ar";
const key = "medquest.lang";
const subs = new Set<() => void>();
const read = (): Lang => { try { return localStorage.getItem(key) === "ar" ? "ar" : "en"; } catch { return "en"; } };
let lang: Lang = read();

export const ar: Record<string, string> = {
  // sidebar and header
  Dashboard: "الرئيسية", Library: "المكتبة", "Professor AI": "الأستاذ الذكي", Practice: "التدريب", Infographics: "إنفوجرافيك",
  Statistics: "الإحصائيات", Shop: "المتجر", Friends: "الأصدقاء", Missions: "المهام", Settings: "الإعدادات", Profile: "الملف الشخصي",
  Achievements: "الإنجازات", "My Studies": "دراستي", "Study Plan": "خطة المذاكرة", Planner: "المخطط", Hospital: "المستشفى",
  "My Hospital": "مستشفاي", "Sign out": "تسجيل الخروج", "Toggle navigation": "فتح/إغلاق القائمة", "Back to Dashboard": "الرجوع للرئيسية",
  HOME: "الرئيسية", LEARNING: "التعلّم", GAMING: "الألعاب", PROGRESSION: "التقدّم", "Focus Lab": "معمل التركيز", "Game Arena": "ساحة الألعاب", "Study Room": "غرفة المذاكرة", "Demo data": "بيانات تجريبية",
  // gift
  "Your daily gift": "هديتك اليومية", Accept: "قبول", "Not now": "مش دلوقتي", Continue: "كمّل", "Your gift is ready": "هديتك جاهزة",
  "Tap to open it": "اضغط لفتحها", "Almost there": "قربت", "Halfway to your gift": "نص الطريق للهدية", "A gift is waiting for you": "في هدية مستنياك",
  "A new gift is waiting tomorrow": "هدية جديدة بكرة", "Gift opened": "الهدية اتفتحت", "Added to your coins. A new gift is waiting tomorrow.": "اتضافت لكوينزك. هدية جديدة بكرة.",
  "You studied here for 5 minutes. Take 15 coins.": "ذاكرت هنا ٥ دقايق. خد ١٥ كوين.",
  // file checks and limits
  "Choose a PDF file.": "اختار ملف PDF.", "This file is not a PDF.": "الملف ده مش PDF.", "This file is over 300 MB.": "الملف أكبر من 300 ميجا.",
  "Too many requests for now. Wait a few minutes, or cancel some that are waiting.": "طلبات كتير دلوقتي. استنى كام دقيقة، أو الغي طلبات لسه مستنية.",
  // settings and feedback
  Sound: "الصوت", "Sound effects": "المؤثرات الصوتية", "Background music": "موسيقى الخلفية", "Contact us": "تواصل معنا", Language: "اللغة",
  "Questions, ideas or a problem? Message us on WhatsApp.": "عندك سؤال أو فكرة أو مشكلة؟ ابعتلنا على واتساب.", Send: "إرسال",
  "Saved on this device.": "محفوظ على الجهاز ده.", "Sign in to send your rating.": "سجّل دخول عشان تبعت تقييمك.",
  "Applies to Desk Rush, Monster Battle, Bomb Defusal, Revenge Mode and My Hospital. Saved on this device.": "بتتطبق على Desk Rush وMonster Battle وBomb Defusal وRevenge Mode ومستشفاي. محفوظة على الجهاز ده.",
  // Game titles are drawn in two parts; in Arabic the noun comes first
  MONSTER: "معركة", BATTLE: "الوحوش", BOMB: "تفكيك", DEFUSAL: "القنبلة", REVENGE: "وضع", MODE: "الانتقام",
  "Daily ranking": "ترتيب اليوم", "Weekly ranking": "ترتيب الأسبوع", "Monthly ranking": "ترتيب الشهر", "All-Time ranking": "الترتيب العام",
  "Add study books": "أضف كتب مذاكرة", "Add question books": "أضف كتب أسئلة", "No study books yet. Add PDFs under a subject name to start this shelf.": "مفيش كتب مذاكرة لسه. أضف ملفات PDF تحت اسم مادة عشان تبدأ الرف ده.",
  "No question books yet. Add PDFs under a subject name to start this shelf.": "مفيش كتب أسئلة لسه. أضف ملفات PDF تحت اسم مادة عشان تبدأ الرف ده.",
  "MAX LEVEL": "أعلى مستوى", Elite: "النخبة", Season: "الموسم", Forever: "على طول", pill: "حبة", Monthly: "شهري", "All-Time": "كل الأوقات",
  "Paid to your account when the week ends": "بتوصل حسابك لما الأسبوع يخلص", "Paid to your account when the month ends": "بتوصل حسابك لما الشهر يخلص",
  "Hidden from the leaderboard or no points yet. Change it in Friends › Privacy.": "مخفي من الترتيب أو لسه مفيش نقط. غيّرها من الأصدقاء › الخصوصية.",
};

const all = { ...ar1, ...ar2, ...ar3, ...arHospital, ...ar };
export const t = (en: string) => (lang === "ar" && all[en]) || en;
// Same as t; used by generated code because many components have a local variable called t.
export const tr = t;
export const getLang = () => lang;
export function applyLang(l: Lang) {
  lang = l;
  try { localStorage.setItem(key, l); } catch { /* private mode */ }
  document.documentElement.lang = l;
  document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  subs.forEach((f) => f());
}
applyLang(lang);
if (typeof document !== "undefined") {
  const rescan = install((k) => all[k]?.includes("{") ? undefined : all[k], /* wording with slots is filled in by trf() */ () => lang === "ar");
  addEventListener("DOMContentLoaded", rescan);
  subs.add(() => setTimeout(rescan, 0));
}
// Re-renders the calling component (use it at the app root) when the language changes.
export const useLang = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => lang);
