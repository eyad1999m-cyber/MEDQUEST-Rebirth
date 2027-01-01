import { sections } from "./tips.ts";
// The first-run tour: what each step says, which part of the screen it lights up, and how it moves on.
// Pure data and geometry, so it also runs in node tests. Every text is [English, Egyptian Arabic].
import type { Say } from "./tips.ts";

/** What the reader opens: a side list, a tool (sheet: with its settings and moving picture), or the choice of side for its bar. */
export type ReaderShow = { panel?: "topics" | "list" | "voice"; tool?: "words" | "pen" | "marker" | "erase" | "translate" | "lasso" | "text" | "cover" | "image" | "shape" | "fill" | "laser"; sheet?: true; side?: true };
export type Step = {
  title: Say; body: Say;
  /** Page the step happens on; the tour opens it. */
  page?: string;
  /** What to light up: the first selector with something visible wins, and all its matches are framed together. None: a card in the middle. */
  at?: string[];
  /** Instead of `at` on a phone, where both columns do not fit. */
  phone?: string[];
  /** Pressed one after another (the first one on screen each time) until `at[0]` shows: the tour walks in by itself. */
  enter?: string[];
  /** What the book reader opens for this step (Reader listens for READER_EVENT). */
  reader?: ReaderShow;
  /** One button to make glow inside the lit area. */
  point?: string;
  /** The student does this step on the real button; Next presses it for them. */
  press?: boolean;
  /** Moves on by itself when the student did it. */
  done?: "editor" | "library" | "book" | "card" | "tap";
  /** Passed over until the student has a study book. */
  book?: true;
  next?: Say;
  /** Draws how to put the site on the Home Screen inside the card. */
  home?: true;
};
export const READER_EVENT = "medquest:tour-reader";
/** Starts one section's lesson; detail: its steps (lessons.ts). */
export const LESSON_EVENT = "medquest:lesson";
const HOSPITAL_TAB = '.hs-tabs [role="tab"]:nth-child(2)';
const game = (page: string) => [`.battle-card:has([href="#${page}"])`];
/** A card of tips shown before the tour leaves a page; [section, tip number] picks from the Guide. */
function tips(page: string, at: string, picks: [section: string, tip: number][]): Step {
  const list = picks.map(([name, i]) => sections.find((x) => x.page === name)!.tips[i]);
  return { page, at: [at], title: ["Tips before we move on", "نصايح قبل ما ننقل"],
    body: [list.map((t) => "• " + t[0]).join("\n"), list.map((t) => "• " + t[1]).join("\n")] };
}
export const steps: Step[] = [
  { page: "Profile", title: ["Welcome to MEDQUEST!", "أهلًا بيك في MEDQUEST!"],
    body: ["A few minutes and you will know your way around: your doctor, your books, and how to study and play with them.", "كام دقيقة وهتبقى عارف كل حاجة: شخصيتك، وكتبك، وإزاي تذاكر وتلعب بيها."],
    next: ["Let's go", "يلا نبدأ"] },
  { page: "Profile", at: [".card-portrait"], press: true, done: "editor", title: ["This is your student card", "ده الكارنيه بتاعك"],
    body: ["It holds your name, your Player ID and your level. Tap the picture to build your doctor.", "عليه اسمك ورقمك ومستواك. اضغط على الصورة عشان تعمل شخصيتك."],
    next: ["Open it for me", "افتحها لي"] },
  { at: [".avatar-stage, .avatar-options", ".student-card"], phone: [".avatar-options", ".student-card"], title: ["Build your doctor", "اعمل شخصيتك"],
    body: ["Pick the outfit, hair, skin and eyes. Every change saves by itself. This is who plays in the games and who your friends see. More outfits open as you level up.", "اختار اللبس والشعر ولون البشرة والعين، وكل حاجة بتتحفظ لوحدها. دي الشخصية اللي هتلعب بيها واللي أصحابك هيشوفوها. ولبس أكتر بيفتح مع المستوى."],
    next: ["My doctor is ready", "شخصيتي جاهزة"] },
  { page: "Profile", at: [".level-badge"], title: ["Your level", "مستواك"],
    body: ["Press your level to see the whole road up to 100, then close it. Studying and playing earn XP, and new levels open new things: ranks, pets, frames, outfits and more.", "اضغط على المستوى عشان تشوف الطريق كله لحد ١٠٠، وبعدين اقفله. المذاكرة واللعب بيدوك XP، ومع المستويات بتفتح حاجات جديدة: ألقاب، وحيوانات، وإطارات، ولبس وغيرهم."] },
  { page: "Profile", at: ['aside a[href="#library"]', ".body > header > button:first-child"], press: true, done: "library", title: ["Now go to the Library", "دلوقتي روح على المكتبة"],
    body: ["Everything in MEDQUEST starts from your own books. Open the Library from the menu.", "كل حاجة في MEDQUEST بتبدأ من كتبك أنت. افتح المكتبة من القايمة."],
    next: ["Take me there", "وديني هناك"] },
  { page: "Library", at: [".lib-tabs"], title: ["Two kinds of books", "عندك نوعين كتب"],
    body: ["Study books: the ones you read and get explained. Question books: MCQs, and they become practice and games.", "كتب المذاكرة: اللي بتقرا منها وتتشرحلك. كتب الأسئلة: الـ MCQ، ودي بتتحول لتدريب وألعاب."] },
  { page: "Library", at: [".lib-tabs, .lib-add"], done: "book", title: ["Upload your first book", "ارفع أول كتاب ليك"],
    body: ["Choose the kind, write the subject, pick the PDF and press Add. The book stays on this device.", "اختار النوع، واكتب اسم المادة، واختار ملف الـ PDF، واضغط إضافة. الكتاب بيفضل على جهازك."],
    next: ["I'll do it later", "هرفعه بعدين"] },
  tips("Library", ".lib-tabs", [["Library", 0], ["Library", 1]]),
  { page: "Professor AI", at: [".dock", ".study-split"], title: ["Study with Professor AI", "ذاكر مع الأستاذ الذكي"],
    body: ["This is where your study book opens. Select any words in it to explain or translate them, or open the chat and type your question. Now let's meet the tools on top, one by one.", "ده المكان اللي كتاب المذاكرة بيفتح فيه. حدد أي كلام فيه عشان تشرحه أو تترجمه، أو افتح الشات واكتب سؤالك. تعالى نعرف الأدوات اللي فوق واحدة واحدة."] },
  { page: "Professor AI", at: [".reader"], reader: { panel: "topics" }, point: '[data-tour="topics"]', title: ["The book index", "فهرس الكتاب"],
    body: ["This button shows the lectures of your book. Tap one to jump to its page. No index found? Read the contents pages, or add a lecture by hand.", "الزرار ده بيعرض محاضرات كتابك. اضغط على أي واحدة تروح لصفحتها. لو الفهرس مظهرش، اقرا صفحات المحتويات أو ضيف المحاضرة بإيدك."] },
  { page: "Professor AI", at: [".reader"], reader: { tool: "cover" }, point: '[data-tour="cover"]', title: ["Cover and test yourself", "غطّي واختبر نفسك"],
    body: ["Drag over an answer or a definition to hide it. Try to remember it, then tap the bar to peek.", "اسحب على إجابة أو تعريف عشان تخبيه. حاول تفتكره، وبعدها اضغط على الشريط تبص."] },
  { page: "Professor AI", at: [".reader"], reader: { tool: "pen" }, point: '[data-tour="pen"]', title: ["The pen", "القلم"],
    body: ["Write and draw on the page like paper. Press the pen again to change its type, colour and thickness. Eraser and Undo are beside it.", "اكتب وارسم على الصفحة كأنها ورقة. اضغط على القلم تاني تغيّر نوعه ولونه وسُمكه. والممحاة والتراجع جنبه."] },
  { page: "Professor AI", at: [".reader"], reader: { panel: "list" }, point: '[data-tour="layers"]', title: ["Highlights: everything you marked", "التظليلات: كل اللي علّمت عليه"],
    body: ["Your highlights, notes, bookmarks and covers are all here, sorted by lecture and page. Choose which kinds show on the page.", "تعليمك وملاحظاتك وعلاماتك وأغطيتك كلها هنا، مترتبة بالمحاضرة والصفحة. واختار أنهي نوع يظهر على الصفحة."] },
  { page: "Professor AI", at: [".reader"], reader: { tool: "pen" }, point: '[data-tour="translate"]', title: ["Translate on the page", "الترجمة على الصفحة"],
    body: ["Press Translate and draw a box around any text: the Arabic appears over the page. You can also select words and press Translate.", "اضغط ترجمة وارسم مربع حوالين أي كلام: العربي بيظهر فوق الصفحة. وممكن كمان تحدد الكلام وتضغط ترجمة."] },
  { page: "Professor AI", at: [".reader"], book: true, done: "card", title: ["Make your first flashcard", "اعمل أول فلاش كارد ليك"],
    body: ["Select a question or a term, press Flashcard then Front. Select its answer and press Save as card back. It waits for you in Practice.", "حدد سؤال أو مصطلح، واضغط بطاقة وبعدين الأمام. حدد إجابته واضغط Save as card back. هتلاقيها مستنياك في التدريب."],
    next: ["Make it later", "هعملها بعدين"] },
  tips("Professor AI", ".reader", [["Professor AI", 0], ["Professor AI", 1]]),
  { page: "Focus Lab", at: ["header .clock"], title: ["Your study timer", "تايمر المذاكرة"],
    body: ["Press play when you start studying. Focus and break take turns, and it keeps counting on every page. Your focus time earns coins and counts as a care day for your patient.", "اضغط تشغيل لما تبدأ تذاكر. التركيز والراحة بالتبادل، والتايمر شغال وإنت في أي صفحة. وقت التركيز بيكسبك كوينز وبيتحسب يوم رعاية للمريض."] },
  { page: "Focus Lab", at: [".fl-panel"], title: ["Your book's headings are here too", "عناوين كتابك هنا كمان"],
    body: ["Choose your book, then the lecture you are studying: the headings found in your uploaded book appear here. No headings yet? Add them from the book index in Professor AI.", "اختار كتابك وبعدين المحاضرة اللي بتذاكرها: العناوين اللي في الكتاب اللي رفعته بتظهر هنا. لو لسه مفيش عناوين، ضيفها من فهرس الكتاب في الأستاذ الذكي."] },
  tips("Focus Lab", ".fl-panel", [["Focus Lab", 0], ["Focus Lab", 1]]),
  { page: "My Studies", at: [".uv:has(.uv-map)", ".my-studies"], enter: [".uv-back"], point: ".ms-galaxy-btn", title: ["Your books are galaxies", "كتبك بقت مجرات"],
    body: ["Every study book is a galaxy, each chapter a solar system and each lecture a planet (a short one is a star). Press Discover planets on a book to fly in. With two books or more, your whole universe shows on top: tap a galaxy to enter it. No planets yet? Add the lectures from the book index first.", "كل كتاب مذاكرة مجرة، وكل فصل مجموعة شمسية، وكل محاضرة كوكب (والقصيرة نجمة). اضغط اكتشف الكواكب على أي كتاب عشان تدخله. ولو عندك كتابين أو أكتر هتلاقي الكون بتاعك كله فوق: اضغط على أي مجرة تدخلها. لسه مفيش كواكب؟ ضيف المحاضرات من فهرس الكتاب الأول."] },
  { page: "My Studies", at: [".uv:has(.uv-inside), .ms-book > .km", ".uv", ".my-studies"], enter: [".uv-galaxy", ".ms-galaxy-btn:not(.on)"], title: ["Light your planets", "نوّر كواكبك"],
    body: ["A planet changes colour as you go: viewed, studied, then mastered. Tap one to open its page, mark it and earn coins and XP, or link it to a related topic. A planet with cards due asks to be reviewed.", "لون الكوكب بيتغير معاك: شفتها، وبعدين ذاكرتها، وبعدين أتقنتها. اضغط على الكوكب تفتح صفحته أو تعلّم عليه وتاخد كوينز وXP، أو تربطه بموضوع قريب منه. والكوكب اللي عليه بطاقات ميعادها جه بيطلب مراجعة."] },
  tips("My Studies", ".my-studies", [["My Studies", 0], ["My Studies", 2]]),
  { page: "Study Plan", at: [".planner"], title: ["Study Plan", "خطة المذاكرة"],
    body: ["You can make your study plan from here whenever you like. It learns your reading speed by itself while you read in Professor AI; open books you forget do not count (4 minutes without movement wipes that page's time), and one press of Use my speed refits the whole plan.", "تقدر تعمل خطة مذاكرتك من هنا في أي وقت. وبتتعلم سرعة قراءتك لوحدها وانت بتقرا في الأستاذ الذكي؛ والكتاب المفتوح المنسي ما بيتحسبش (4 دقايق من غير حركة بتمسح وقت الصفحة)، وضغطة واحدة على استخدم سرعتي بتظبط الخطة كلها."] },
  { page: "Practice", at: [".pr-modes"], title: ["Practice in peace", "اتدرب براحتك"],
    body: ["Solve your question book chapter by chapter, and review your flashcards. Practice is for learning only: no XP and no coins.", "حل كتاب الأسئلة بتاعك فصل فصل، وراجع بطاقاتك. التدريب للتعلّم بس: من غير XP ولا كوينز."] },
  tips("Practice", ".pr-modes", [["Practice", 0], ["Practice", 1]]),
  { page: "Game Arena", at: ["main > .heading + *"], title: ["The first game: Desk Rush", "أول لعبة: Desk Rush"],
    body: ["Run as your doctor and answer questions from your question book on the way. Your right answers count in missions and achievements.", "اجري بشخصيتك وجاوب أسئلة من كتاب الأسئلة بتاعك في الطريق. إجاباتك الصح بتتحسب في المهام والإنجازات."] },
  { page: "Game Arena", at: game("monster-battle"), title: ["Monster Battle", "معركة الوحوش"],
    body: ["A right answer hits the monster, a wrong one hits you. Defeated monsters go into your book.", "الإجابة الصح بتضرب الوحش، والغلط بيضربك. الوحوش اللي تهزمها بتتسجل في كتابك."] },
  { page: "Game Arena", at: game("bomb-defusal"), title: ["Bomb Defusal", "تفكيك القنبلة"],
    body: ["Every question has a 45 second fuse. Great practice for exam speed.", "كل سؤال ليه ٤٥ ثانية قبل ما القنبلة تنفجر. تمرين ممتاز على سرعة الامتحان."] },
  { page: "Game Arena", at: game("revenge-mode"), title: ["Revenge Mode", "وضع الانتقام"],
    body: ["Every question you got wrong comes back here until you win it.", "كل سؤال غلطت فيه بيرجعلك هنا لحد ما تكسبه."] },
  tips("Game Arena", '.battle-card:has([href="#revenge-mode"])', [["Game Arena", 0], ["Game Arena", 1]]),
  { page: "Achievements", at: ["main > .heading + *"], title: ["Achievements", "الإنجازات"],
    body: ["Every section has goals with three stars. Claim each star for XP, coins and pills, and some give you a title for your card.", "كل قسم ليه أهداف بتلات نجوم. استلم كل نجمة وخد XP وكوينز وحبوب، وبعضها بيديك لقب على الكارنيه."] },
  tips("Achievements", "main > .heading + *", [["Achievements", 0], ["Achievements", 1]]),
  { page: "Profile", at: [".bestiary-shelf"], title: ["Your books are on show", "كتبك الناس بتشوفها"],
    body: ["The monsters you defeated and the study room timers you finished are kept in two books. Other students can open them from your card, and see your doctor too.", "الوحوش اللي هزمتها والتايمرات اللي خلصتها في غرفة المذاكرة محفوظين في كتابين. أصحابك وباقي الطلاب يقدروا يفتحوهم من الكارنيه بتاعك ويشوفوا شخصيتك."] },
  { page: "Profile", at: [".tome-dialog[open] .tome", ".bestiary-shelf"], enter: [".bestiary-shelf .tome-closed"], title: ["The monster book", "كتاب الوحوش"],
    body: ["A page for every monster, with three achievements under each. Turn the pages with the arrows below.", "صفحة لكل وحش، وتحت كل واحد تلات إنجازات. قلّب الصفحات من الأسهم اللي تحت."] },
  { page: "My Hospital", at: [".hs-outside", ".hs-stage"], enter: [".hs-go-out", HOSPITAL_TAB], title: ["Your hospital", "المستشفى بتاعتك"],
    body: ["The coins you earn from studying build this hospital, room by room. Let's go inside.", "الكوينز اللي بتكسبها من المذاكرة بتبني المستشفى دي أوضة أوضة. يلا ندخل جوه."],
    next: ["Go inside", "ندخل"] },
  { page: "My Hospital", at: [".hs-stage", ".hs-outside"], enter: [".hs-door", HOSPITAL_TAB], title: ["The departments", "أقسام المستشفى"],
    body: ["Every room is a department. Tap one to see what it needs, then open or upgrade it with coins. One of these rooms is your patient's.", "كل أوضة قسم. اضغط على أي أوضة تشوف محتاجة إيه، وافتحها أو طوّرها بالكوينز. وواحدة من الأوض دي أوضة المريض بتاعك."],
    next: ["To my patient", "وديني للمريض"] },
  { page: "My Hospital", at: [".hospital > .hs-scene", ".hs-stage"], enter: [".hs-visit", ".hs-tile:has(.hs-scene) > button", '.hs-tabs [role="tab"]:first-child'], point: ".hs-patient-button", done: "tap", title: ["Your patient", "المريض بتاعك"],
    body: ["This patient depends on your studying. They go home after 7 care days: days with a finished focus session. Tap the patient to check on them.", "المريض ده معتمد على مذاكرتك. بيروّح بعد ٧ أيام رعاية: يعني أيام خلصت فيها جلسة تركيز. اضغط على المريض عشان تطمن عليه."] },
  { page: "My Hospital", at: [".hs-card"], title: ["Don't leave your patient", "متسيبش المريض"],
    body: ["Miss one day and the patient gets sicker: the blood drops by a quarter. Four days in a row and you lose them. Each focus minute earns a coin and 1 XP: build departments with the coins, and every 30% of the hospital takes a day off the stay, down to 4 days.", "لو غبت يوم واحد المريض بيتعب: الدم بينزل ربع. ولو أربع أيام ورا بعض بيضيع منك. كل دقيقة تركيز بكوين و1 XP: طوّر بالكوينز أقسام المستشفى، وكل ٣٠٪ منها بيقلل يوم من مدة المريض، لحد ٤ أيام."] },
  tips("My Hospital", ".hs-card", [["My Hospital", 0], ["My Hospital", 1]]),
  tips("Study Room", "main > .heading + *", [["Study Room", 1], ["Study Room", 2], ["Study Room", 3], ["Study Room", 4]]),
  tips("Missions", "main > .heading + *", [["Missions", 1], ["Missions", 2], ["Inventory", 1], ["Inventory", 2]]),
  { page: "Guide", at: [".guide-hero"], title: ["You are ready!", "كده أنت جاهز!"],
    body: ["Tips for every section live here in the Guide, with what is new. You can replay this tour from here any time.", "نصايح لكل قسم موجودة هنا في الدليل، ومعاها الجديد. وتقدر تعيد الجولة دي من هنا في أي وقت."],
    next: ["Start studying", "ابدأ المذاكرة"] },
];
/** Said above the student card form, before the app opens. */
export const cardNote: [Say, Say] = [
  ["Step one: your student card", "أول خطوة: الكارنيه بتاعك"],
  ["Write your name, choose your doctor and your year. You get your own Player ID, and then I'll show you around.", "اكتب اسمك واختار الدكتور وسنتك. هتاخد رقم خاص بيك، وبعدها هلففك في المكان."],
];
export const buttons: Say[] = [["Next", "التالي"], ["Skip the tour", "تخطي الجولة"], ["Step", "خطوة"]];

export type Box = { x: number; y: number; w: number; h: number };
/** Where the card goes: below what is lit up, else above, beside, or at the bottom of the screen (centred on `dock`). Never off screen. */
export function place(hole: Box | null, card: { w: number; h: number }, view: { w: number; h: number }, dock = hole ? hole.x + hole.w / 2 : 0, gap = 14): { x: number; y: number } {
  const fit = (n: number, size: number, max: number) => Math.max(gap, Math.min(n, max - size - gap));
  if (!hole) return { x: fit((view.w - card.w) / 2, card.w, view.w), y: fit((view.h - card.h) / 2, card.h, view.h) };
  const x = fit(hole.x + hole.w / 2 - card.w / 2, card.w, view.w), y = fit(hole.y + hole.h / 2 - card.h / 2, card.h, view.h);
  if (hole.y + hole.h + card.h + 2 * gap <= view.h) return { x, y: hole.y + hole.h + gap };
  if (hole.y - card.h - 2 * gap >= 0) return { x, y: hole.y - card.h - gap };
  if (hole.x - card.w - 2 * gap >= 0) return { x: hole.x - card.w - gap, y };
  if (hole.x + hole.w + card.w + 2 * gap <= view.w) return { x: hole.x + hole.w + gap, y };
  // No side has room: keep away from a small target near the bottom, else sit at the bottom.
  const low = hole.h < view.h / 3 && hole.y + hole.h / 2 > view.h / 2;
  return { x: fit(dock - card.w / 2, card.w, view.w), y: low ? gap : view.h - card.h - gap };
}

/** The running tour: its step, and the student it is for (null in the signed-out demo). */
export type Run = { step: number; no: number | null };
const KEY = "medquest.tour.v1";
export const TOUR_EVENT = "medquest:tour";
export function readTour(storage: Pick<Storage, "getItem">, no: number | null): number | null {
  try {
    const r = JSON.parse(storage.getItem(KEY) ?? "null") as Run | null;
    return r && r.no === no && Number.isInteger(r.step) && r.step >= 0 && r.step < steps.length ? r.step : null;
  } catch { return null; }
}
/** Saves the step, so a reload continues the tour; past the last step (or null) ends it. */
export function saveTour(storage: Pick<Storage, "setItem">, no: number | null, step: number | null) {
  try { storage.setItem(KEY, JSON.stringify(step === null || step >= steps.length ? null : { step, no })); } catch { /* storage blocked: no tour */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(TOUR_EVENT));
}
