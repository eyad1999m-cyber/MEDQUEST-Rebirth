import { useSyncExternalStore } from "react";
import { ar1 } from "./i18n.ar1.ts";
import { ar2 } from "./i18n.ar2.ts";
import { ar3 } from "./i18n.ar3.ts";
import { ar4 } from "./i18n.ar4.ts";
import { ar5 } from "./i18n.ar5.ts";
import { arHospital } from "./i18n.hospital.ts";
import { arShowcase } from "./i18n.showcase.ts";
import { arPlanner } from "./i18n.planner.ts";
import { arStudies } from "./i18n.studies.ts";
import { arNotify } from "./i18n.notify.ts";
import { arOffline } from "./i18n.offline.ts";
import { arBackup } from "./i18n.backup.ts";
import { arNoor } from "./i18n.noor.ts";
import { arMenu } from "./i18n.menu.ts";
import { arGuide } from "./guide/ar.ts";
import { arAdmin } from "./i18n.admin.ts";
import { arPalace } from "./i18n.palace.ts";
import { arQuran } from "./i18n.quran.ts";
import { install } from "./i18n.dom.ts";

// Constants outside components stay in plain English: the DOM pass (i18n.dom.ts) translates them, also after a switch.
// Tiny i18n: t("English text") returns the Arabic text when the language is Arabic, else the English text.
export type Lang = "en" | "ar";
const key = "medquest.lang";
const subs = new Set<() => void>();
const read = (): Lang => { try { return localStorage.getItem(key) === "ar" ? "ar" : "en"; } catch { return "en"; } };
let lang: Lang = read();

export const ar: Record<string, string> = {
  "Weapons": "الأسلحة",
  "Uncommon": "غير شائع",
  "Common": "شائع",
  "Rare": "نادر",
  "Epic": "ملحمي",
  "Legendary": "أسطوري",
  "Equip": "استخدم",
  "Equipped": "مستخدم",
  "Free": "مجاني",
  "Your weapon": "سلاحك",
  "Change weapon": "غيّر السلاح",
  "Get more in the Shop": "هات أكتر من المتجر",
  "Pick the weapon your doctor holds in Monster Battle.": "اختار السلاح اللي دكتورك يمسكه في معركة الوحوش.",
  "Weapons change how your doctor attacks in Monster Battle: the weapon, the shot and the sound. Every weapon hits as hard.": "السلاح بيغيّر شكل هجوم دكتورك في معركة الوحوش: السلاح والضربة والصوت. كل الأسلحة قوتها واحدة.",
  "Glow pen": "القلم المضيء",
  "Reflex hammer": "مطرقة الانعكاس",
  "Sonic stethoscope": "سماعة الصوت",
  "Syringe launcher": "قاذف السرنجات",
  "Saline bag": "كيس المحلول",
  "Scalpel": "المشرط",
  "Blood bag": "كيس الدم",
  "Defibrillator": "جهاز الصدمات",
  // sidebar and header
  Dashboard: "الرئيسية", Library: "المكتبة", "Professor AI": "الأستاذ الذكي", Practice: "التدريب", Infographics: "إنفوجرافيك",
  Statistics: "الإحصائيات", Shop: "المتجر", Friends: "الأصدقاء", Missions: "المهام", Settings: "الإعدادات", Profile: "الملف الشخصي",
  Achievements: "الإنجازات", "My Studies": "دراستي", "Study Plan": "خطة المذاكرة", Planner: "المخطط", Hospital: "المستشفى",
  "My Hospital": "المستشفى", "Discover planets": "اكتشف الكواكب", "Sign out": "تسجيل الخروج", "Toggle navigation": "فتح/إغلاق القائمة", "Back to Dashboard": "الرجوع للرئيسية",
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
  "Support MEDQUEST": "ادعم MEDQUEST", "Donate with InstaPay": "تبرع عن طريق InstaPay",
  "Your support helps us keep improving MEDQUEST. A project that grows without funding may have to stop.": "تقدر تدعمنا علشان نطور المشروع أكتر. المشروع لو كبر من غير راس مال ممكن يقف.",
  "Saved on this device.": "محفوظ على الجهاز ده.", "Sign in to send your rating.": "سجّل دخول عشان تبعت تقييمك.",
  "Applies to Desk Rush, Monster Battle, Bomb Defusal, Revenge Mode and My Hospital. Saved on this device.": "بتتطبق على Desk Rush وMonster Battle وBomb Defusal وRevenge Mode والمستشفى. محفوظة على الجهاز ده.",
  // Bestiary and timer books
  Normal: "عادي",
  "Open book": "افتح الكتاب", "achievements": "إنجازات", "Timer book": "كتاب التايمرات", "More pages coming.": "صفحات تانية جاية.", "win": "فوز", "wins": "انتصارات", "Defeat it": "اهزمه", "Win without taking damage": "اكسب من غير ما تتضرب", "Win without a helper": "اكسب من غير مساعدة", "Finish it once": "خلّصه مرة", "Finish it 5 times": "خلّصه ٥ مرات", "Finish it 15 times": "خلّصه ١٥ مرة", "The last two need a fight of 5 questions or more. Counted on this device.": "آخر اتنين محتاجين معركة ٥ أسئلة أو أكتر. محسوبة على الجهاز ده.", "Finishes are counted on this device, from now on.": "مرات الإنهاء بتتحسب على الجهاز ده من دلوقتي.", "Bronze": "برونزي", "Silver": "فضي", "Gold": "ذهبي", "Mini boss": "ميني بوس", "Boss": "بوس", "Monster": "وحش", "Tree": "الشجرة", "Candle": "الشمعة", "Hourglass": "الساعة الرملية", "Ice": "التلج", "Fireplace": "الدفاية", "4 students": "٤ طلاب", "2+ students": "طالبين أو أكتر", "3+ students": "٣ طلاب أو أكتر", "anyone": "أي حد", "900 coins each": "٩٠٠ كوين لكل واحد", "1.5x XP": "XP ×1.5", "2x XP": "XP ×2", "1.5x coins": "كوينز ×1.5", "a potion for a patient": "بوشن لمريض", "2x XP and 2x coins": "XP وكوينز ×2",
  // Game titles are drawn in two parts; in Arabic the noun comes first
  MONSTER: "معركة", BATTLE: "الوحوش", BOMB: "تفكيك", DEFUSAL: "القنبلة", REVENGE: "وضع", MODE: "الانتقام",
  "Daily ranking": "ترتيب اليوم", "Weekly ranking": "ترتيب الأسبوع", "Monthly ranking": "ترتيب الشهر", "All-Time ranking": "الترتيب العام",
  "Add study books": "أضف كتب مذاكرة", "Add question books": "أضف كتب أسئلة", "No study books yet. Add PDFs under a subject name to start this shelf.": "مفيش كتب مذاكرة لسه. أضف ملفات PDF تحت اسم مادة عشان تبدأ الرف ده.",
  "No question books yet. Add PDFs under a subject name to start this shelf.": "مفيش كتب أسئلة لسه. أضف ملفات PDF تحت اسم مادة عشان تبدأ الرف ده.",
  "MAX LEVEL": "أعلى مستوى", Elite: "النخبة", Season: "الموسم", Forever: "على طول", pill: "حبة", Monthly: "شهري", "All-Time": "كل الأوقات",
  "Paid to your account when the week ends": "بتوصل حسابك لما الأسبوع يخلص", "Paid to your account when the month ends": "بتوصل حسابك لما الشهر يخلص",
  "Hidden from the leaderboard or no points yet. Change it in Friends › Privacy.": "مخفي من الترتيب أو لسه مفيش نقط. غيّرها من الأصدقاء › الخصوصية.",
  // Female doctor
  "Women's skins": "سكنات البنات", "Men's skins": "سكنات الولاد", "Look only: these are for women students.": "للفرجة بس: دي للطالبات.", "Look only: these are for men students.": "للفرجة بس: دي للطلاب الولاد.",
  Ponytail: "ديل حصان", "Long straight": "طويل ناعم", "Long wavy": "طويل مموج", Bob: "كاريه", Curly: "كيرلي", Hair: "الشعر", "Two braids": "ضفيرتين", "High bun": "كحكة عالية", Hijab: "حجاب",
  "Face style": "ستايل الوش", "Women's face style": "ستايل وش للبنات", Glasses: "نضارة", Makeup: "ميكب", "Round glasses": "نضارة مدورة", "Square glasses": "نضارة مربعة", Eyeliner: "آيلاينر", Lipstick: "روج",
  "Preview only: it opens at that level, with no coins.": "معاينة بس: بيتفتح لما توصل للمستوى ده، من غير كوينز.", "Face styles open by level, with no coins.": "ستايل الوش بيتفتح بالمستوى، من غير كوينز.",
  "Even I knew that one, and I'm a germ.": "حتى أنا عارفها، وأنا ميكروب أصلاً.", "Did you study, or just highlight?": "انت ذاكرت ولا لونت بالهايلايتر بس؟", "Your patient just asked for another doctor.": "العيان بتاعك طلب دكتور تاني.", "Bold answer. Wrong, but bold.": "إجابة جريئة. غلط، بس جريئة.", "Go back to the book, doctor.": "ارجع للكتاب يا دكتور.", 
  "{n} right answers to defuse": "{n} إجابة صح عشان تفكها", "Every question has a {q} s fuse: run out and it blows. A wrong answer burns {p} s off the bomb. Questions come in random order.": "كل سؤال ليه فتيل {q} ثانية: لو خلص القنبلة تنفجر. الإجابة الغلط بتاكل {p} ثانية من وقت القنبلة. الأسئلة بتيجي بترتيب عشوائي.", "Leave this round? Your progress in it is lost.": "تخرج من الجولة؟ تقدمك فيها هيضيع.", "Defused wires": "أسلاك اتفكت", "You took longer than {q} s on one question.": "خدت أكتر من {q} ثانية في سؤال واحد.", "+{n} coins": "+{n} كوينز", "No XP: you solved all these questions before": "مفيش XP: حليت الأسئلة دي قبل كده", "No XP: you solved these questions before": "مفيش XP: حليت الأسئلة دي قبل كده", "{n} s": "{n} ث", "Battle with {name}": "معركة مع {name}", "{n} of {max} hearts left": "فاضل {n} من {max} قلوب", ", shield on": "، الدرع شغال", "{name} defeated!": "هزمت {name}!", "{n} of 3 stars": "{n} من 3 نجوم", "{medal} medal": "ميدالية {medal}", "{n} win": "{n} فوز", "{n} wins": "{n} فوز", "{n} more for {medal}": "فاضل {n} على {medal}", "Buy it in the Shop.": "اشتريه من المتجر.", "Solve them yourself. Every right answer puts one of {n} glass shards back. {h} hearts.": "حلهم بنفسك. كل إجابة صح بترجع حتة من {n} حتة إزاز. معاك {h} قلوب.", "The memory shattered. Your shards are gone.": "الذكرى اتكسرت والشظايا راحت.", "All of {name}": "كل {name}", "Reduce motion": "قلل الحركة", "Could not preload artwork. Reopen to retry.": "الرسومات ما حملتش. افتحها تاني.", "{n} lives": "{n} أرواح", "{n}× Combo · Best {best}": "كومبو {n}× · أحسن {best}", "{d} m · {i}/{count} answered · {c} correct": "{d} م · جاوبت {i}/{count} · صح {c}", "Shield active": "الدرع شغال", "Boost {n}s": "سرعة {n} ث", "Question {i} / {count} · steer into the right answer": "سؤال {i} من {count} · ادخل على الإجابة الصح", "GO!": "يلا!", "End run & return to Game Arena": "انهي الجري وارجع لساحة الألعاب", "Desk Rush · {count} gates": "Desk Rush · {count} بوابة", "Three hearts · One shield absorbs one hit · Esc to pause": "3 قلوب · الدرع بيصد خبطة · Esc للإيقاف", "Question gate {i} / {count}": "بوابة سؤال {i} من {count}", "Take your time": "خد وقتك", "Correct · {n}× combo": "صح · كومبو {n}×", "Review the explanations and try another run.": "راجع الشرح وجرب تاني.", "Score": "النقاط", "Answered": "جاوبت", "Incorrect": "غلط", "Distance": "المسافة", "XP": "XP", "Coins": "كوينز", "Duration": "الوقت", "Hide mistakes ({n})": "اخفي الغلطات ({n})", "Review mistakes ({n})": "راجع الغلطات ({n})", "Your answer": "إجابتك", "{n} questions you got wrong. Answer one right anywhere and it leaves this list.": "عندك {n} سؤال غلطت فيهم. حل السؤال صح في أي لعبة ويتشال من القايمة.", "Doctors of Knowledge": "دكاترة المعرفة", "Three players fight over a world map of 12 lands, 4 each.": "3 لاعبين بيتحاربوا على خريطة العالم: 12 أرض، كل واحد ليه 4.", "Attack a rival's land and they get a question: a right answer keeps it, a wrong one makes it yours.": "اهجم على أرض خصمك فيتسأل سؤال: لو جاوب صح يحتفظ بيها، ولو غلط تبقى بتاعتك.", "A hospital has 3 hearts: it falls after three wrong answers.": "المستشفى ليها 3 قلوب: بتقع بعد 3 إجابات غلط.", "Take the whole map to win.": "اللي يستولي على الخريطة كلها يكسب.", "It takes 3 players. Bots fill any empty seat.": "اللعبة بتتلعب بـ3 لاعبين، ولو مفيش 3 بيدخل معاك بوتات.", "Whoever creates the room adds the questions.": "اللي بيعمل الروم هو اللي بيضيف الأسئلة.", "{a}–{b} questions": "{a}–{b} سؤال", Fight: "حارب", Hits: "ضربات",
  "Correct answer:": "الإجابة الصح:", "Leave this battle? Your progress in it is lost.": "تخرج من المعركة؟ تقدمك فيها هيضيع.",
  Soon: "قريبًا", "For next update": "في التحديث الجاي",
  "Women only": "للبنات بس", "Men only": "للولاد بس", "Burgundy scrubs": "سكراب نبيتي", "Only the front view is drawn for the female doctor so far.": "الدكتورة مرسومة من قدام بس لحد دلوقتي.",
  // Desk Rush setup
  "How you answer": "طريقة الإجابة", "Run into it": "اجري على الإجابة", "Stop and solve": "اقف وحل", Both: "الاتنين", "Question order": "ترتيب الأسئلة", "Book order": "بترتيب الكتاب", Random: "عشوائي",
  "The question shows while you run: steer into the lane with the right answer.": "السؤال بيظهر وانت بتجري: روح ناحية الإجابة الصح.",
  "The run stops at each question. Take your time, then run on.": "الجري بيقف عند كل سؤال. حل براحتك وبعدها كمّل.",
  "A mix: some questions stop the run, others you answer by running into a lane.": "خليط: أسئلة بتقف تحلها، وأسئلة بتجري ناحية إجابتها.",
  "Use A / D, arrow keys or swipe to collect items. Dodge desk obstacles and follow the coin trails. Gates marked ? bring a medical question.": "اتحرك بـ A / D أو الأسهم أو السحب عشان تجمع الحاجات. ابعد عن العقبات وامشي ورا الكوينز. البوابات اللي عليها ? فيها سؤال طبي.",
  picked: "مختارة", "Sound & motion": "الصوت والحركة",
  "Set up your run": "إعدادات الجولة", "You run as your own doctor": "بتجري بشخصيتك أنت", "Fewer questions": "أسئلة أقل", "More questions": "أسئلة أكتر",
  "No time limit. Questions repeat if the lectures have fewer.": "من غير وقت محدد. الأسئلة بتتكرر لو المحاضرات فيها أقل.",
};

const all = { ...ar1, ...ar2, ...ar3, ...ar4, ...ar5, ...arHospital, ...arShowcase, ...arPlanner, ...arStudies, ...arNotify, ...arGuide, ...arOffline, ...arBackup, ...arNoor, ...arMenu, ...arAdmin, ...arPalace, ...arQuran, ...ar };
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
