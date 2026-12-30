import type { Say } from "./tips.ts";
import { readerLesson, stop, top } from "./readerLesson.ts";
import type { Step } from "./tour.ts";
// Every section explained from zero: read in the Guide, or shown step by step on the section itself (TourOverlay).
// Every text is [English, Egyptian Arabic]. The numbers repeat rules in the code; tests/guide.mjs checks the ones that would mislead.

const hs = (n: number) => `.hs-tabs [role="tab"]:nth-child(${n})`;

const CARDS_TAB = '.pr-modes button:nth-child(2)[aria-pressed="false"]', QUESTIONS_TAB = '.pr-modes button:nth-child(1)[aria-pressed="false"]';
const FIRST_BOOK = '.pr-sources:not(:has([aria-checked="true"]:nth-child(n+2))) > button:nth-child(2)';
const ALL_DECKS = ".fc-table-foot button:nth-child(3)", BACK_TO_DECKS = ".fc-deckbar > button:first-child";
const RUSH_DOOR = [".arena button.action"];

export const lessons: Record<string, Step[]> = {
  Dashboard: [
    stop("Dashboard", [".hero"], ["Your doctor and your level", "شخصيتك ومستواك"], [
      ["XP raises your level: level 1 needs 200 XP, and each level after it needs 40 more than the one before.", "الـ XP بيرفع مستواك: المستوى الأول محتاج 200 XP، وكل مستوى بعده بيزيد 40 عن اللي قبله."],
      ["Coins are money: you spend them in the Shop and on your hospital.", "الكوينز فلوس: بتصرفها في المتجر وعلى المستشفى."],
      ["The streak counts the days in a row you studied.", "السلسلة بتعد الأيام اللي ذاكرتها ورا بعض."]]),
    stop("Dashboard", [".gift"], ["The daily gift", "الهدية اليومية"], [
      ["Stay 5 minutes on the site and the gift opens: 15 coins, and sometimes 10 more.", "اقعد 5 دقايق على الموقع والهدية تفتح: 15 كوين، وساعات 10 زيادة."],
      ["One gift a day.", "هدية واحدة كل يوم."]]),
    stop("Dashboard", [".question"], ["The question of the day", "سؤال اليوم"], [
      ["One question a day from your own question books, with one try.", "سؤال واحد كل يوم من كتب الأسئلة بتاعتك، ومحاولة واحدة."],
      ["Right answer: 10 coins and 4 XP.", "الإجابة الصح: 10 كوينز و4 XP."],
      ["Every 10 days you answer right, you get a free drink. The days do not have to be in a row.", "كل 10 أيام تجاوب فيهم صح بتاخد مشروب هدية، ومش لازم يكونوا ورا بعض."]]),
    stop("Dashboard", [".care, .planner"], ["Your patient and your plan", "المريض والخطة"], [
      ["The patient's blood level shows here, so you know if they need you today.", "مستوى دم المريض بيظهر هنا، فتعرف لو محتاجك النهارده."],
      ["Today's tasks from your study plan show beside it.", "وجنبه مهام النهارده من خطة المذاكرة."]]),
    stop("Dashboard", [".missions"], ["Today's missions", "مهام النهارده"], [
      ["A quick look at your missions and the time left. Press it to open them all and claim the rewards.", "نظرة سريعة على مهامك والوقت الباقي. اضغط عليها تفتحهم كلهم وتستلم المكافآت."]]),
  ],
  Library: [
    stop("Library", [".lib-tabs"], ["Two kinds of books, and why it matters", "نوعين كتب، وليه الفرق مهم"], [
      ["Study books: the ones you read. They open in Professor AI, My Studies, Focus Lab and Study Plan.", "كتب المذاكرة: اللي بتقرا منها. بتفتح في الأستاذ الذكي ودراستي والمعمل وخطة المذاكرة."],
      ["Question books: MCQ books. Their questions go to Practice, the games and the question of the day.", "كتب الأسئلة: كتب الـ MCQ. أسئلتها بتروح للتدريب والألعاب وسؤال اليوم."]]),
    stop("Library", [".lib-add"], ["Adding a book", "إضافة كتاب"], [
      ["First choose the kind on top, then write the subject, such as Cardiology.", "الأول اختار النوع من فوق، وبعدين اكتب المادة، زي Cardiology."],
      ["Pick one PDF or many together, then press Add.", "اختار ملف PDF واحد أو كذا ملف مع بعض، واضغط إضافة."],
      ["For a question book, the site reads the questions by itself. A question can be played in the games only if it has 4 choices or more and an answer.", "لو كتاب أسئلة، الموقع بيقرا الأسئلة لوحده. والسؤال بيدخل الألعاب لو ليه 4 اختيارات أو أكتر وليه إجابة."]]),
    stop("Library", [".lib-shelf", ".article"], ["Your shelf", "الرف بتاعك"], [
      ["Books are grouped by subject. Press a study book's name to open it in Professor AI.", "الكتب مترتبة بالمادة. اضغط على اسم كتاب المذاكرة يفتح في الأستاذ الذكي."],
      ["Press a question book's name to pick a chapter and practise it. Open the row under it to see how many questions each chapter has.", "اضغط على اسم كتاب الأسئلة تختار فصل وتتدرب عليه. وافتح السطر اللي تحته تشوف كل فصل فيه كام سؤال."],
      ["Books live on this device only. On another phone or computer, upload them again.", "الكتب محفوظة على الجهاز ده بس. على موبايل أو كمبيوتر تاني ارفعها من جديد."]]),
  ],
  "Professor AI": [
    stop("Professor AI", [".study-split"], ["A book and a professor side by side", "الكتاب والأستاذ جنب بعض"], [
      ["Your study book opens here, with the chat beside it.", "كتاب المذاكرة بيفتح هنا، والشات جنبه."],
      ["No book yet? Upload one from the Library first.", "لسه مفيش كتاب؟ ارفع واحد من المكتبة الأول."],
      ["A page counts as read after you stay on it for 30 seconds. My Studies uses that.", "الصفحة بتتحسب إنك قريتها بعد ما تقعد عليها 30 ثانية. ودراستي بتبني على كده."]]),
    ...readerLesson,
    stop("Professor AI", [".dock", ".study-split"], ["The chat", "الشات"], [
      ["Type a word, a question or a whole paragraph. A short question gets a short answer.", "اكتب كلمة أو سؤال أو فقرة كاملة. السؤال القصير رده قصير."],
      ["Fast is for quick answers, Deep is for hard topics.", "سريع للردود السريعة، وعميق للمواضيع الصعبة."],
      ["You have 20 free questions a day. After that, continue in your own ChatGPT, Claude or Gemini from the buttons under the answer.", "ليك 20 سؤال مجاني في اليوم. بعدها كمّل على حسابك في ChatGPT أو Claude أو Gemini من الأزرار اللي تحت الرد."],
      ["It can be wrong, so check what matters in your book.", "ممكن يغلط، فراجع المهم من كتابك."]], ['[data-tour="chat"][aria-pressed="false"]']),
  ],
  "My Studies": [
    stop("My Studies", [".my-studies"], ["What this section is for", "القسم ده بيعمل إيه"], [
      ["It shows how far you got in every study book, lecture by lecture.", "بيوريك وصلت لفين في كل كتاب مذاكرة، محاضرة محاضرة."],
      ["Open a book's row to see its lectures and the pages you read, and press one to continue from where you stopped.", "افتح سطر الكتاب تشوف محاضراته وقريت كام صفحة، واضغط على أي محاضرة تكمّل من مكان ما وقفت."],
      ["The lectures come from the book index in Professor AI. No lectures? Read the index there first.", "المحاضرات بتيجي من فهرس الكتاب في الأستاذ الذكي. مفيش محاضرات؟ اقرا الفهرس من هناك الأول."],
      ["Beside each lecture say how well you know it: I know it, So-so or It's hard. The Study Plan then suggests reviewing the hard ones first.", "جنب كل محاضرة قول فاهمها قد إيه: فاهمها، نص نص، أو صعبة. وخطة المذاكرة هتقترح تراجع الصعب الأول."]]),
    stop("My Studies", [".uv:has(.uv-map)", ".my-studies"], ["Galaxies and planets", "المجرات والكواكب"], [
      ["Every book is a galaxy, every chapter a sun, and every lecture a planet around it. A lecture of 1 or 2 pages is a star.", "كل كتاب مجرة، وكل فصل شمس، وكل محاضرة كوكب بيلف حواليها. والمحاضرة اللي صفحة أو اتنين نجمة."],
      ["Bigger planet means more pages.", "الكوكب الأكبر يعني صفحات أكتر."],
      ["Tap a galaxy, or Discover planets on a book, to fly in.", "اضغط على المجرة، أو اكتشف الكواكب على أي كتاب، عشان تدخل."]], [".uv-back"]),
    stop("My Studies", [".uv:has(.uv-inside), .ms-book > .km", ".my-studies"], ["What a planet's colour means", "لون الكوكب معناه إيه"], [
      ["Viewed: you read one page of it or more. This one happens by itself.", "اتشاف: قريت منه صفحة أو أكتر. ودي بتحصل لوحدها."],
      ["Studied: you press it yourself when you finish. It pays 2 coins and 1 XP for every page.", "ذاكرت: بتضغطها بنفسك لما تخلص. بتديك 2 كوين و1 XP على كل صفحة."],
      ["Mastered: when you really know it. It pays 4 coins and 2 XP more for every page.", "متقن: لما تبقى حافظه بجد. بتديك 4 كوينز و2 XP زيادة على كل صفحة."],
      ["For example, a 10 page lecture pays 20 coins when studied and 40 more when mastered. Each pays once.", "مثلا محاضرة 10 صفحات: 20 كوين لما تذاكرها، و40 كمان لما تتقنها. وكل واحدة بتتدفع مرة واحدة."]], [".uv-galaxy", ".ms-galaxy-btn:not(.on)"]),
    stop("My Studies", [".uv:has(.uv-inside), .ms-book > .km", ".my-studies"], ["Inside a planet", "جوه الكوكب"], [
      ["Tap a planet to open its pages, mark it, or see its study plan exam.", "اضغط على الكوكب تفتح صفحاته، أو تعلّم عليه، أو تشوف امتحانه في الخطة."],
      ["Link it to a related lecture, and a line joins the two planets.", "اربطه بمحاضرة قريبة منه، وخط هيوصل بين الكوكبين."],
      ["A planet with flashcards due asks you to review it.", "الكوكب اللي عليه بطاقات ميعادها جه بيطلب منك تراجعه."]], [".uv-galaxy", ".ms-galaxy-btn:not(.on)"]),
  ],
  Practice: [
    stop("Practice", [".pr-modes"], ["Two things here", "هنا حاجتين"], [
      ["Questions: solve MCQs calmly, with no timer and no hearts.", "الأسئلة: حل MCQ براحتك، من غير وقت ولا قلوب."],
      ["Flashcards: cards that come back to you just before you forget them.", "البطاقات: كروت بترجعلك قبل ما تنساها."],
      ["Practice is for learning only: no XP and no coins. Those come from the games.", "التدريب للتعلّم بس: من غير XP ولا كوينز. دول من الألعاب."]]),
    stop("Practice", [".pr-sources"], ["Where the questions come from", "الأسئلة بتيجي منين"], [
      ["Press the question book you want, then tick one chapter, more than one, or all of them.", "اضغط على كتاب الأسئلة اللي عايزه، وبعدين علّم على فصل أو أكتر أو كلهم."],
      ["My questions holds the ones you write yourself with Add question.", "أسئلتي فيها اللي بتكتبها بنفسك من أضف سؤال."]], [QUESTIONS_TAB]),
    stop("Practice", [".pr-tabs:has(~ .pr-nav), .pr-nav", ".pr-tabs"], ["Solving", "الحل"], [
      ["Solve questions: answer one and you see at once if it is right, and why. The numbers on top turn green or red, and any number takes you to its question.", "حل الأسئلة: جاوب وهتعرف على طول صح ولا غلط وليه. الأرقام اللي فوق بتخضر أو تحمر، وأي رقم بيوديك لسؤاله."],
      ["Shuffle mixes the order. Finish now shows your score early.", "عشوائي بيلخبط الترتيب. وتقدر تخلّص بدري وتشوف نتيجتك."],
      ["Solved questions: every question with its answer, for quick revision. If a book's answer is wrong or missing, press Edit there.", "الأسئلة المحلولة: كل سؤال بإجابته، للمراجعة السريعة. ولو إجابة في الكتاب غلط أو ناقصة، اضغط تعديل من هناك."]], [QUESTIONS_TAB, FIRST_BOOK]),
    stop("Practice", [".fc-table-wrap"], ["Flashcards: your decks", "البطاقات: المجموعات"], [
      ["A deck is a group of cards, such as Cardiology. New deck makes one, and New group puts decks together.", "المجموعة شوية كروت مع بعض، زي Cardiology. مجموعة جديدة بتعمل واحدة، ومجلد جديد بيلم المجموعات."],
      ["New: cards you never answered. Learn: cards you are still learning today. Due: cards whose time has come.", "العمود الأول: كروت عمرك ما جاوبتها. التاني: كروت لسه بتتعلمها النهارده. التالت: كروت ميعادها جه."],
      ["Press a deck's name to study it, or study every deck together.", "اضغط على اسم المجموعة تذاكرها، أو ذاكر كل المجموعات مع بعض."]], [CARDS_TAB, BACK_TO_DECKS]),
    stop("Practice", [".fc-grades", ".fc-table-wrap"], ["When does a card come back?", "الكارت بيرجع إمتى؟"], [
      ["Read the question, try to answer in your head, then press Show answer. Now say how it went:", "اقرا السؤال، وحاول تجاوب في دماغك، وبعدين اضغط اعرض الإجابة. دلوقتي قول عملت إيه:"],
      ["Flashcards follow Anki. A new card: Again 1 minute, Hard about 6 minutes, Good 10 minutes, Easy 3 days.", "الكروت ماشية بنظام أنكي. الكارت الجديد: تاني دقيقة، صعب حوالي 6 دقايق، كويس 10 دقايق، سهل 3 أيام."],
      ["Good a second time, after those 10 minutes: it comes back tomorrow.", "لو ضغطت كويس تاني مرة بعد الـ10 دقايق، بيرجعلك بكرة."],
      ["The time is written on each button before you press it.", "والوقت مكتوب على كل زرار قبل ما تضغطه."]], [CARDS_TAB, ".fc-show", ALL_DECKS]),
    stop("Practice", [".fc-grades", ".fc-table-wrap"], ["The time grows with you", "الوقت بيكبر معاك"], [
      ["After that every Good makes the gap about two and a half times longer: 1 day, 3 days, about a week, about 3 weeks.", "بعد كده كل مرة كويس المدة بتكبر حوالي مرتين ونص: يوم، 3 أيام، حوالي أسبوع، حوالي 3 أسابيع."],
      ["Easy makes it longer still, and makes that card grow faster from then on.", "سهل بيبعده أكتر، وبيخلي الكارت ده يكبر أسرع بعد كده."],
      ["Hard makes it only a little longer, and makes that card grow slower.", "صعب بتزوّدها حاجة بسيطة، وبتخلي الكارت يكبر أبطأ."],
      ["Again on an old card: it comes back after 10 minutes, then tomorrow, and grows again from there.", "تاني على كارت قديم: بيرجع بعد 10 دقايق، وبعدين بكرة، ويبدأ يكبر من هناك."],
      ["So be honest: what you know goes far away, and what you forget stays close.", "فخليك صريح: اللي حافظه بيبعد، واللي بتنساه بيفضل قريب."]], [CARDS_TAB, ".fc-show", ALL_DECKS]),
    stop("Practice", [".pr-modes"], ["Making cards, and the bell", "عمل البطاقات، والجرس"], [
      ["The easiest way: in Professor AI, select the question and press Flashcard then Front, then select the answer and save it as the back.", "أسهل طريقة: في الأستاذ الذكي حدد السؤال واضغط بطاقة وبعدين الأمام، وبعدها حدد الإجابة واحفظها في الضهر."],
      ["Or open a deck and press Add card. You can add pictures and colour the important words.", "أو افتح مجموعة واضغط أضف بطاقة. وتقدر تحط صور وتلوّن الكلام المهم."],
      ["The bell on top rings when cards are due. Inside a deck, choose a fixed time for it if you like.", "الجرس اللي فوق بيرن لما ييجي ميعاد الكروت. ومن جوه المجموعة تقدر تختارله وقت ثابت."],
      ["You can send a deck to a friend from inside it.", "وتقدر تبعت المجموعة لصاحبك من جواها."]]),
  ],
  "Focus Lab": [
    stop("Focus Lab", [".bl-machine"], ["What is the Focus Lab?", "إيه هو المعمل؟"], [
      ["It is your study tracker. Every session you finish becomes a blood sample with the lecture's name and time on it.", "ده التراكر بتاع مذاكرتك. كل جلسة تخلصها بتبقى عينة دم مكتوب عليها اسم المحاضرة والوقت."],
      ["Every minute you focus gives you 1 coin and 1 XP. A 90 minute session gives 90 coins and 90 XP.", "كل دقيقة تركيز بتديك 1 كوين و1 XP. يعني جلسة 90 دقيقة بـ 90 كوين و90 XP."],
      ["The machine spins while you study, and the blood separates until the time ends.", "الجهاز بيلف وأنت بتذاكر، والدم بينفصل لحد ما الوقت يخلص."]]),
    stop("Focus Lab", [".fl-panel"], ["Say what you are studying", "اكتب بتذاكر إيه"], [
      ["Choose your book, and its lectures appear in Topic. Pick the one you are studying.", "اختار كتابك، ومحاضراته هتظهر في الموضوع. اختار اللي بتذاكرها."],
      ["Studying from paper? Leave the book on Other and type the subject and the topic.", "بتذاكر من ورق؟ خلي الكتاب على أخرى واكتب المادة والموضوع بإيدك."],
      ["You can write a note about the session too.", "وتقدر تكتب ملاحظة على الجلسة كمان."]]),
    stop("Focus Lab", [".fl-panel"], ["The time and the break", "الوقت والراحة"], [
      ["Duration is how long you focus, from 1 to 720 minutes. Break is your rest after it.", "المدة هي هتركز قد إيه، من 1 لـ 720 دقيقة. والاستراحة بعدها."],
      ["Tick the boxes and the break, then the next session, start by themselves.", "علّم على المربعات والاستراحة والجلسة اللي بعدها هيبدأوا لوحدهم."]]),
    stop("Focus Lab", ["header .clock"], ["Start, pause and stop", "ابدأ ووقف"], [
      ["Start from the machine, or from this timer. It stays on top of every page, so start it and go read.", "ابدأ من الجهاز، أو من التايمر ده. بيفضل فوق في كل الصفحات، فشغّله وروح ذاكر."],
      ["Pause keeps your time.", "الإيقاف المؤقت بيحفظ وقتك."],
      ["Stop ends the session without a sample or coins, so press it only if you really want to cancel.", "الإنهاء بيلغي الجلسة من غير عينة ولا كوينز، فاضغطه لو عايز تلغي بجد."]]),
    stop("Focus Lab", [".bl-store"], ["The sample cabinet", "خزانة العينات"], [
      ["Your samples are kept here: 6 on each page. Open the door and tap a tube to see its lecture, its time and its note.", "عيناتك بتتحفظ هنا: 6 في كل صفحة. افتح الباب واضغط على أي أنبوبة تشوف المحاضرة والوقت والملاحظة."],
      ["You can move a tube or edit its label.", "تقدر تنقل الأنبوبة أو تعدّل الملصق."],
      ["The numbers beside the title show your total hours.", "والأرقام اللي جنب العنوان بتوريك مجموع ساعاتك."]]),
    stop("Focus Lab", [".bl-machine"], ["What else a session gives you", "الجلسة بتفيدك في إيه كمان"], [
      ["The day counts as a care day for your patient, so they get closer to going home.", "اليوم بيتحسب يوم علاج للمريض، فبيقرّب يروّح."],
      ["It moves your missions, your streak and your Statistics.", "وبتحرّك مهامك وسلسلة أيامك وإحصائياتك."],
      ["2 hours of samples in one day can save a sick patient with a blood transfusion.", "وساعتين عينات في يوم واحد ممكن ينقذوا مريض تعبان بنقل دم."]]),
  ],
  "Study Plan": [
    stop("Study Plan", [".pl-setup .pl-card:nth-of-type(1)", ".planner"], ["1. The exam", "1. الامتحان"], [
      ["Write the exam's name and date, and how many hours you can study a day.", "اكتب اسم الامتحان وتاريخه، وهتقدر تذاكر كام ساعة في اليوم."],
      ["Choose your speed: fast, normal or slow. Later the plan learns your real speed from the pages you read.", "اختار سرعتك: سريع أو عادي أو بطيء. وبعد كده الخطة بتتعلم سرعتك الحقيقية من الصفحات اللي بتقراها."],
      ["Revision before the exam is the part of the time kept for revising at the end.", "المراجعة قبل الامتحان هي نسبة الوقت المحجوز للمراجعة في الآخر."],
      ["Each lecture is reviewed 3 days after you study it. You can write more than one, such as 3, 7.", "كل محاضرة بتتراجع بعد 3 أيام من مذاكرتها. وتقدر تكتب أكتر من ميعاد، زي 3, 7."],
      ["Tick the days off, and nothing is planned on them.", "علّم على أيام الإجازة، ومش هيتحط فيها حاجة."],
      ["Your reading speed: the reader times every page you read by itself, with no test button needed. In the reader, a green dot beside the book name means the page is being timed; grey means it paused. It counts only while you move, scroll, write or highlight, and after 4 minutes with no movement that page's time is wiped (so a forgotten open book never counts). Opening another tab or app beside it (a chat, notes) does not stop it, only stillness does: it waits 10 minutes then. It stops when you leave Professor AI for another page of the site.", "سرعة قراءتك: القارئ بيحسب وقت كل صفحة لوحده، من غير ما تدوس على اختبار. في القارئ نقطة خضرا جنب اسم الكتاب معناها إن الصفحة بتتحسب، ورمادي معناها واقف. بيحسب بس وانت بتتحرك أو بتسكرول أو بتكتب أو بتعمل هايلايت، وبعد 4 دقايق من غير حركة بيمسح وقت الصفحة دي (فكتاب مفتوح ومنسي عمره ما يتحسب). وفتح تبويب أو تطبيق تاني جنبه (شات، ملاحظات) ما بيوقفوش، السكون بس هو اللي بيوقفه: وساعتها بيستنى 10 دقايق. وبيقف لما تخرج من الأستاذ الذكي لصفحة تانية في الموقع أو الأستاذ الذكي."],
      ["Want it exact? Press Start the test, read 3 pages (30 seconds or more each), then Check my result. Later, the Your reading speed tile in the plan shows it and Use my speed replans.", "عايزها بالظبط؟ اضغط ابدأ الاختبار، اقرأ 3 صفحات (30 ثانية أو أكتر لكل صفحة)، وبعدين تحقق من نتيجتي. وبعد كده مربع سرعة قراءتك في الخطة بيعرضها وزرار استخدم سرعتي بيعيد التخطيط."]]),
    stop("Study Plan", [".pl-setup .pl-card:nth-of-type(2)", ".planner"], ["2. What is in the exam", "2. الامتحان فيه إيه"], [
      ["Choose a book from your Library and tick only the lectures in the exam.", "اختار كتاب من مكتبتك وعلّم على المحاضرات اللي في الامتحان بس."],
      ["In the book, every lecture of your plan gets a START line on its first page and a FINISH line on its last page, and each day in the plan lists the pages to read.", "في الكتاب، كل محاضرة في خطتك ليها خط ابدأ في أول صفحة وخط نهاية في آخر صفحة، وكل يوم في الخطة بيكتب لك الصفحات اللي تقراها."],
      ["Missed a day? Turn on Move unfinished tasks for me and the plan moves them into the coming days by itself, with the reviews, and tells you in the bell. Off: press Spread it for me.", "فاتك يوم؟ شغّل انقل لي المهام اللي ما خلصتش والخطة تنقلها للأيام الجاية لوحدها مع الريفيو وتبلغك في الجرس. مقفول: اضغط وزّعها لي."],
      ["The time is counted from the pages: 3 minutes a page, and you can change it.", "الوقت بيتحسب من الصفحات: 3 دقايق للصفحة، وتقدر تغيّرها."],
      ["Question books work too, counted by question. Or paste a table of contents, or type a topic by hand.", "وكتب الأسئلة كمان، بتتحسب بالسؤال. أو الصق فهرس المحتويات، أو اكتب الموضوع بإيدك."]]),
    stop("Study Plan", [".pl-actions", ".planner"], ["3. Make the plan", "3. اعمل الخطة"], [
      ["Make the best plan for me: the site spreads everything over your days.", "اعمل لي أحسن خطة: الموقع بيوزّع كل حاجة على أيامك."],
      ["I'll build it myself: you put each lecture on the day you want.", "هعملها بنفسي: أنت بتحط كل محاضرة في اليوم اللي يعجبك."]]),
    stop("Study Plan", [".planner"], ["4. Every day", "4. كل يوم"], [
      ["Open today, start a task in Focus Lab from its button, and tick it when you finish.", "افتح النهارده، وابدأ المهمة في المعمل من زرارها، وعلّم عليها لما تخلص."],
      ["Drag a task to move it to another day.", "اسحب أي مهمة عشان تنقلها ليوم تاني."],
      ["Review these next: lectures you rated hard or so-so, and ones not opened for 14 days. Press Add review and it goes on a day.", "راجع دول الأول: المحاضرات اللي قلت عليها صعبة أو نص نص، واللي متفتحتش من 14 يوم. اضغط ضيف مراجعة وهتتحط في يوم."],
      ["Missed a day? Press Replan and the rest is spread again from today.", "فاتك يوم؟ اضغط أعد التخطيط والباقي هيتوزع من النهارده."]]),
    stop("Study Plan", [".planner"], ["Why the plan learns your speed", "ليه الخطة بتتعلم سرعتك"], [
      ["1. Guess: when you make the plan, the site guesses 3 minutes a page and spreads your lectures over the days.", "1. تخمين: لما بتعمل الخطة، الموقع بيخمّن 3 دقايق للصفحة وبيوزع محاضراتك على الأيام."],
      ["2. Measure: while you read in Professor AI, it times each page (only while you move, scroll or write). Example: 8 pages in one hour is 7.5 minutes a page, slower than the guess.", "2. قياس: وانت بتقرا في الأستاذ الذكي، بيحسب وقت كل صفحة (وانت بتتحرك أو بتسكرول أو بتكتب بس). مثلا 8 صفحات في ساعة يعني 7.5 دقيقة للصفحة، أبطأ من التخمين."],
      ["3. Fix: press Use my speed in the Your reading speed tile and the plan is spread again, so no day asks for more than you can do and the exam does not surprise you.", "3. تصحيح: اضغط استخدم سرعتي في مربع سرعة قراءتك والخطة بتتوزع تاني، فمفيش يوم يطلب أكتر من طاقتك والامتحان ما يفاجئكش."],
      ["Exactness: if you leave a book open and do nothing for 4 minutes, that page's time is erased, so only real study counts. When your real speed differs from the guess, one press of Use my speed spreads the whole plan again (ticked and pinned tasks stay). Nothing changes behind your back.", "الدقة: لو سبت الكتاب مفتوح ومعملتش أي حاجة 4 دقايق، وقت الصفحة دي بيتمسح، فالمذاكرة الحقيقية بس هي اللي بتتحسب. ولما سرعتك الحقيقية تختلف عن التخمين، ضغطة واحدة على استخدم سرعتي بتوزع الخطة كلها تاني (المهام المعلّم عليها والمثبتة بتفضل). ومفيش حاجة بتتغير من ورا ضهرك."],
      ["Studied longer than the plan said? Starting from a plan task, Focus Lab keeps going past the planned time until you press Finish, and stores the minutes you really studied. Finish opens only after 3 real minutes for each page of the lecture, so a quick finish cannot be recorded (you can also untick that box and set a fixed time).", "ذاكرت أكتر من وقت الخطة؟ لما تبدأ من مهمة في الخطة، المختبر بيكمل بعد الوقت المخطط لحد ما تضغط إنهاء، وبيسجل الدقايق اللي ذاكرتها فعلاً. وإنهاء بيتفتح بعد 3 دقايق حقيقية لكل صفحة في المحاضرة، فمفيش إنهاء سريع تتسجل (وتقدر تشيل العلامة وتحدد وقت ثابت)."],
      ["Remind me at: pick a time and the bell tells you about the day's tasks then, while the site is open. Under each lecture the plan also shows your reading history: time in the reader, pages and minutes a page.", "فكّرني الساعة: اختار وقت والجرس يقولك على مهام اليوم فيه، والموقع مفتوح. وتحت كل محاضرة الخطة بتعرض سجل قراءتك: الوقت في القارئ والصفحات والدقايق للصفحة."],
      ["You do not need to finish many pages together: every page counts on its own. 3 pages are enough to measure, and after 10 the plan offers to fit itself.", "مش لازم تخلص صفحات كتير مع بعض: كل صفحة بتتحسب لوحدها. 3 صفحات تكفي للقياس، وبعد 10 الخطة بتقترح تظبط نفسها."]]),
    stop("Study Plan", [".planner"], ["The drink at the end of the day", "مشروب آخر اليوم"], [
      ["Finish every task of a day and you get a drink.", "خلّص كل مهام اليوم وخد مشروب."],
      ["The longer the day, the better the chance of a rare one: less than 2 hours, then 2, then 4, and the best from 6 hours.", "كل ما اليوم أطول، فرصة المشروب النادر أحسن: أقل من ساعتين، وبعدين ساعتين، وبعدين 4، وأحسن فرصة من 6 ساعات."],
      ["For example, the strongest drink is 0.5% on a short day and 7% on a 6 hour day.", "مثلا أقوى مشروب فرصته 0.5% في اليوم القصير، و7% في يوم الـ 6 ساعات."]]),
  ],
  Infographics: [
    stop("Infographics", [".ig-step:nth-of-type(1), .ig-step:nth-of-type(2)"], ["1. The topic and the style", "1. الموضوع والشكل"], [
      ["Choose the book and the lecture, or type a topic.", "اختار الكتاب والمحاضرة، أو اكتب موضوع."],
      ["Then choose the picture you want: a poster, a one page summary, a flowchart, a comparison, a diagram or a mnemonic.", "وبعدين اختار الصورة اللي عايزها: بوستر، أو ملخص في صفحة، أو مخطط، أو مقارنة، أو رسم، أو حيلة حفظ."]]),
    stop("Infographics", [".ig-step:nth-of-type(3)"], ["2. Make it in your AI", "2. اعملها في الذكاء الاصطناعي بتاعك"], [
      ["Copy the prompt: a ready text that asks the AI for the picture.", "انسخ الطلب: كلام جاهز بيطلب الصورة من الذكاء الاصطناعي."],
      ["Open ChatGPT, Claude or Gemini from the buttons, paste it, and add the text or a photo of the pages.", "افتح ChatGPT أو Claude أو Gemini من الأزرار، والصقه، وحط معاه الكلام أو صورة الصفحات."]]),
    stop("Infographics", [".ig-editor"], ["3. Mark it up", "3. علّم عليها"], [
      ["Put the picture on the board, then highlight, write on it or zoom in.", "حط الصورة على اللوحة، وبعدين علّم أو اكتب عليها أو كبّرها."],
      ["Cover hides a part, so you can test yourself on it.", "الغطا بيخبي جزء، عشان تختبر نفسك فيه."]]),
    stop("Infographics", [".ig-save, .ig-gallery"], ["4. Save it", "4. احفظها"], [
      ["Drop the image, paste it or choose a file, link it to its lecture and save.", "اسحب الصورة أو الصقها أو اختار ملف، واربطها بمحاضرتها واحفظ."],
      ["All your pictures wait below, on this device only.", "وكل صورك مستنياك تحت، على الجهاز ده بس."]]),
  ],
  "Game Arena": [
    stop("Game Arena", [".arena"], ["Before you play", "قبل ما تلعب"], [
      ["The games ask you from your own question books. Upload one in the Library first.", "الألعاب بتسألك من كتب الأسئلة بتاعتك. ارفع كتاب من المكتبة الأول."],
      ["In every game, a question pays 4 XP and 2 coins the first time you get it right. The same question again pays nothing.", "في كل الألعاب، السؤال بيديك 4 XP و2 كوين أول مرة تجاوبه صح. ونفس السؤال تاني مش بيدي حاجة."],
      ["They reach your account at once, so you keep them even if you lose the round.", "وبيتضافوا لحسابك على طول، فبيفضلوا معاك حتى لو خسرت الجولة."],
      ["A drink from your Inventory before you play multiplies these.", "واشرب مشروب من المخزن قبل ما تلعب عشان تضاعفهم."]]),
    stop("Game Arena", [".rush .setup-body > :nth-child(1)", ".arena"], ["Desk Rush: how many questions", "لعبة Desk Rush: كام سؤال"], [
      ["Your doctor runs across the desk, and questions stop the way.", "شخصيتك بتجري على المكتب، والأسئلة بتقطع الطريق."],
      ["Choose 1 to 100 questions: drag the bar, or press a ready number.", "اختار من 1 لـ 100 سؤال: اسحب الشريط، أو اضغط على رقم جاهز."],
      ["Under it, tick the lectures you want to be asked about.", "وتحته علّم على المحاضرات اللي عايز تتسأل فيها."]], RUSH_DOOR),
    stop("Game Arena", [".rush .setup-body > :nth-child(3), .rush .setup-body > :nth-child(4)", ".arena"], ["Desk Rush: how you answer", "لعبة Desk Rush: بتجاوب إزاي"], [
      ["Run into it: the answers are lanes, and you steer into the right one while running.", "اجري على الإجابة: الإجابات حارات، وبتدخل في الصح وأنت بتجري."],
      ["Stop and solve: the run stops until you answer, with no time limit.", "اقف وحل: الجري بيقف لحد ما تجاوب، من غير وقت."],
      ["Both: a mix of the two.", "الاتنين: شوية كده وشوية كده."],
      ["Questions come in the book's order or random.", "والأسئلة بترتيب الكتاب أو عشوائي."]], RUSH_DOOR),
    stop("Game Arena", [".rush .setup-foot", ".arena"], ["Desk Rush: the run", "لعبة Desk Rush: الجري"], [
      ["Move with the arrows, A and D, or by swiping. Dodge the obstacles.", "اتحرك بالأسهم أو A وD أو اسحب بصباعك. وابعد عن العوائق."],
      ["You have 3 hearts. A wrong answer or an obstacle costs one, and a shield saves you from one hit.", "معاك 3 قلوب. الإجابة الغلط أو العائق بياخد قلب، والدرع بيحميك من خبطة."],
      ["The coins you pick up while running are just for fun and are not added to your account. Your real coins and XP come from new right answers, which count in missions and achievements too.", "الكوينز اللي بتلمها وأنت بتجري للعب بس ومش بتتضاف لحسابك. الكوينز الحقيقية والـ XP بييجوا من الإجابات الصح الجديدة، وهي بتتحسب في المهام والإنجازات كمان."]], RUSH_DOOR),
    stop("Monster Battle", [".setup-count", ".no-questions"], ["Monster Battle: the bar on top", "معركة الوحوش: الشريط اللي فوق"], [
      ["Drag this bar, or type a number, to choose 1 to 100 questions.", "اسحب الشريط ده، أو اكتب رقم، عشان تختار من 1 لـ 100 سؤال."],
      ["The number is also the monster's health: every right answer takes one away. 10 questions means 10 right answers to win.", "والرقم ده هو صحة الوحش كمان: كل إجابة صح بتنقصها واحد. يعني 10 أسئلة محتاجة 10 إجابات صح عشان تكسب."]]),
    stop("Monster Battle", [".setup-monsters", ".no-questions"], ["The number chooses the monster", "العدد هو اللي بيختار الوحش"], [
      ["1 to 20 questions: Staph Slime.", "من 1 لـ 20 سؤال: Staph Slime."],
      ["21 to 40: Phage Titan.", "من 21 لـ 40: Phage Titan."],
      ["41 to 60: Arrhythmia Wraith, a mini boss.", "من 41 لـ 60: Arrhythmia Wraith، ميني بوس."],
      ["61 to 80: Tubercle Knight, a mini boss.", "من 61 لـ 80: Tubercle Knight، ميني بوس."],
      ["81 to 100: Cerebral Cyst Lord, the boss.", "من 81 لـ 100: Cerebral Cyst Lord، البوس الكبير."],
      ["Move the bar and watch the monster change.", "حرّك الشريط وشوف الوحش بيتغير."]]),
    stop("Monster Battle", [".setup-lectures", ".no-questions"], ["The lectures and the hearts", "المحاضرات والقلوب"], [
      ["Tick only the lectures you want. If they have fewer questions than you chose, some come again.", "علّم على المحاضرات اللي عايزها بس. ولو أسئلتها أقل من العدد، بعضها هيتكرر."],
      ["You always have 3 hearts, whatever the number. Each wrong answer costs one, and the third ends the fight.", "معاك دايما 3 قلوب، مهما كان العدد. كل غلطة بقلب، والتالتة بتنهي المعركة."],
      ["Win with no mistake for 3 stars, one mistake for 2, two mistakes for 1.", "اكسب من غير ولا غلطة تاخد 3 نجوم، غلطة واحدة نجمتين، غلطتين نجمة."],
      ["A win counts in missions and achievements from 5 questions up.", "والفوز بيتحسب في المهام والإنجازات من 5 أسئلة وطالع."]]),
    stop("Monster Battle", [".setup-weapon", ".no-questions"], ["Weapons and helpers", "الأسلحة والمساعدات"], [
      ["The weapon changes how you look and strike. It does not make you stronger.", "السلاح بيغيّر شكلك وضربتك. مش بيخليك أقوى."],
      ["Helpers do help: Hint removes one wrong answer, Remove two removes two, Shield saves a heart, and Extra heart adds one.", "المساعدات هي اللي بتفرق: تلميح بيشيل إجابة غلط، واحذف اتنين بيشيل اتنين، والدرع بيحمي قلب، والقلب الإضافي بيزوّد واحد."],
      ["Buy them from the Shop, and press them during the fight.", "اشتريهم من المتجر، واضغط عليهم وأنت بتحارب."]]),
    stop("Bomb Defusal", [".defuse-modes", ".no-questions"], ["Bomb Defusal: choose the time", "تفكيك القنبلة: اختار الوقت"], [
      ["2 minutes: 6 right answers defuse it.", "دقيقتين: 6 إجابات صح تفكها."],
      ["4 minutes: 12 right answers.", "4 دقايق: 12 إجابة صح."],
      ["5 minutes: 15 right answers.", "5 دقايق: 15 إجابة صح."]]),
    stop("Bomb Defusal", [".defuse-setup .setup-note", ".no-questions"], ["What makes it blow", "بتنفجر ليه"], [
      ["Every question has 45 seconds. If they run out, it blows.", "كل سؤال ليه 45 ثانية. لو خلصوا بتنفجر."],
      ["A wrong answer takes 45 seconds off the bomb's time.", "الإجابة الغلط بتاكل 45 ثانية من وقت القنبلة."],
      ["Great training for exam speed.", "تدريب ممتاز على سرعة الامتحان."]]),
    stop("Revenge Mode", [".revenge-paths", ".revenge-setup", ".no-questions"], ["Revenge Mode: your mistakes", "وضع الانتقام: أغلاطك"], [
      ["Every question you miss in any game waits here. Get it right in any game and it leaves the list.", "كل سؤال تغلط فيه في أي لعبة بيستناك هنا. جاوبه صح في أي لعبة وهيخرج من القايمة."],
      ["Review the answers: read each one with its answer and the reason.", "راجع الإجابات: اقرا كل سؤال بإجابته والسبب."],
      ["Memory Fragments: 15 right answers put the broken picture back together. You have 3 hearts, and the third mistake shatters it.", "شظايا الذاكرة: 15 إجابة صح بيرجّعوا الصورة المكسورة. معاك 3 قلوب، والغلطة التالتة بتكسرها."]]),
  ],
  "My Hospital": [
    stop("My Hospital", [".hs-outside", ".hs-stage"], ["What is the hospital?", "إيه هي المستشفى؟"], [
      ["Your studying does two things here: it treats a patient, and its coins build the hospital.", "مذاكرتك بتعمل هنا حاجتين: بتعالج مريض، وكوينزها بتبني المستشفى."],
      ["Press the entrance to go in, and the buttons on top to move between places.", "اضغط على المدخل تدخل، والأزرار اللي فوق بتنقلك بين الأماكن."],
      ["Change the sky from the buttons on the building's picture: sunset 300 coins, rain 400, night 600.", "وتقدر تغيّر الجو من الأزرار اللي على صورة المبنى: غروب 300 كوين، ومطر 400، وليل 600."]], [".hs-go-out", hs(2)]),
    stop("My Hospital", [".hs-stage", ".hs-outside"], ["The departments and their prices", "الأقسام وأسعارها"], [
      ["You start with Reception and the Patient Room. Each department has 3 levels.", "بتبدأ بالاستقبال وأوضة المريض. وكل قسم ليه 3 مستويات."],
      ["Opening prices: Pharmacy 300 coins, Laboratory 450, Ultrasound 600, Emergency 800, Ambulance Garage 1000, Operating Theater 1200, ICU 1500.", "أسعار الفتح: الصيدلية 300 كوين، المعمل 450، السونار 600، الطوارئ 800، جراش الإسعاف 1000، أوضة العمليات 1200، العناية المركزة 1500."],
      ["Level 2 costs double the opening price, and level 3 costs three times.", "المستوى التاني بضعف سعر الفتح، والتالت بـ 3 أضعاف."],
      ["Some need another department first. Tap a room and it tells you.", "وبعضهم محتاج قسم تاني قبله. اضغط على الأوضة وهي تقولك."]], [".hs-door", hs(2)]),
    stop("My Hospital", [".hospital > .hs-scene", ".hs-stage"], ["Your patient", "المريض بتاعك"], [
      ["The patient goes home after 7 care days. A care day is a day you finish a focus session in.", "المريض بيروّح بعد 7 أيام علاج. يوم العلاج هو يوم تخلص فيه جلسة تركيز."],
      ["Building the hospital makes it faster: 30% built means 6 days, 60% means 5, 90% means 4.", "وكل ما تبني المستشفى المدة بتقل: 30% يعني 6 أيام، و60% يعني 5، و90% يعني 4."],
      ["Can't study today? At least come in and tap the patient: it counts as a visit, so they do not get worse.", "مش هتذاكر النهارده؟ على الأقل ادخل واضغط على المريض: بتتحسب زيارة ومش هيتعب."]], [".hs-visit", ".hs-tile:has(.hs-scene) > button", hs(1)]),
    stop("My Hospital", [".hs-card"], ["The blood level", "مستوى الدم"], [
      ["It starts at 100%. A day with no session and no visit takes 25% away.", "بيبدأ 100%. واليوم من غير جلسة ولا زيارة بينقّص 25%."],
      ["75% tired, 50% weak, 25% critical. The 4th missed day in a row and you lose them.", "75% تعبان، 50% ضعيف، 25% حالة حرجة. ورابع يوم غياب ورا بعض بيضيع منك."],
      ["A day with a focus session gives 25% back.", "ويوم فيه جلسة تركيز بيرجّع 25%."]], [hs(1)]),
    stop("My Hospital", [".hs-card"], ["Saving a sick patient", "تنقذ المريض التعبان"], [
      ["Blood transfusion: when you come back after a missed day, samples of 2 hours studied today give 25% back. Once for each patient.", "نقل الدم: لما ترجع بعد غياب، عينات ساعتين ذاكرتهم النهارده بترجّع 25%. مرة واحدة لكل مريض."],
      ["Potion: fills the blood to 100%. You win it from the potion timer in the Study Room.", "العقار: بيملا الدم لـ 100%. بتكسبه من تايمر العقار في غرفة المذاكرة."]], [hs(1)]),
    stop("My Hospital", [".hs-tabs"], ["The room, the archive and your friends", "الأوضة والأرشيف وأصحابك"], [
      ["Change the room: buy better walls, floor and devices with coins.", "غيّر الأوضة: اشتري حيطان وأرض وأجهزة أحسن بالكوينز."],
      ["Archive: a book of every patient you treated.", "الأرشيف: كتاب فيه كل المرضى اللي عالجتهم."],
      ["Friends' hospitals: visit them and see what they built.", "مستشفيات أصحابك: زورهم وشوف بنوا إيه."]]),
  ],
  "Study Room": [
    stop("Study Room", [".room-lobby-hero", ".room"], ["What is a study room?", "إيه هي غرفة المذاكرة؟"], [
      ["One desk and one timer for up to 4 students. Everyone sees who is studying and who is resting.", "مكتب واحد وتايمر واحد لحد 4 طلاب. وكل واحد شايف مين بيذاكر ومين مستريح."],
      ["The one who opened the room is the host, and starts the timer.", "اللي فتح الغرفة هو صاحبها، وهو اللي بيشغّل التايمر."]]),
    stop("Study Room", [".room-lobby-cards", ".room"], ["Open or join", "افتح أو ادخل"], [
      ["Open a room and choose who can come in: friends only, or anyone with the code.", "افتح غرفة واختار مين يدخل: الأصحاب بس، أو أي حد معاه الكود."],
      ["Send them the code, or invite from inside. To join a friend, type their room's code.", "ابعتلهم الكود، أو اعزمهم من جوه. ولو هتدخل عند صاحبك اكتب كود غرفته."]]),
    stop("Study Room", [".room-lobby", ".room"], ["The daily chance", "فرصة كل يوم"], [
      ["Study 60 minutes in a room and you get one chance that day to win a special timer.", "ذاكر 60 دقيقة في غرفة وليك فرصة واحدة في اليوم ده تكسب تايمر خاص."],
      ["The chance starts at 10% alone, and each friend beside you adds 5%.", "الفرصة بتبدأ 10% لوحدك، وكل صاحب معاك بيزوّد 5%."],
      ["Every day in a row adds 2%, up to 10%. Every 5 hours in the last 7 days add 1%, up to 10%.", "كل يوم ورا بعض بيزوّد 2%، لحد 10%. وكل 5 ساعات في آخر 7 أيام بيزوّدوا 1%، لحد 10%."]]),
    stop("Study Room", [".room-lobby", ".room"], ["The special timers", "التايمرات الخاصة"], [
      ["Ice: 90 minutes, 1.5 times the coins. Potion: 90 minutes, a potion for your patient. Anyone can run these.", "التلج: 90 دقيقة، كوينز مرة ونص. العقار: 90 دقيقة، وتاخد عقار للمريض. أي حد يقدر يشغّلهم."],
      ["Candle: 90 minutes, 1.5 times the XP. Hourglass: 120 minutes, double XP. These need 2 students.", "الشمعة: 90 دقيقة، XP مرة ونص. الساعة الرملية: 120 دقيقة، ضعف الـ XP. دول محتاجين طالبين."],
      ["Fireplace: 180 minutes, double XP and coins, needs 3 students.", "الدفاية: 180 دقيقة، ضعف الـ XP والكوينز، ومحتاجة 3 طلاب."],
      ["Tree: 300 minutes, 900 coins for each student, needs 4.", "الشجرة: 300 دقيقة، و900 كوين لكل طالب، ومحتاجة 4."],
      ["Tree and Fireplace can be finished over many days. The others vanish if you do not finish within twice their time.", "الشجرة والدفاية ممكن تخلصهم على كذا يوم. والباقي بيختفي لو مخلصتوش في ضعف وقته."]]),
  ],
  Missions: [
    stop("Missions", [".mp-set.daily"], ["The daily missions", "المهام اليومية"], [
      ["3 missions that change every midnight, such as focusing 30 minutes or answering 15 questions right.", "3 مهام بتتغير كل يوم الساعة 12 بالليل، زي تركّز 30 دقيقة أو تجاوب 15 سؤال صح."],
      ["Each one pays 30 XP and 15 coins.", "كل واحدة بـ 30 XP و15 كوين."],
      ["All 3 pay 20 coins more and a drink.", "والـ 3 مع بعض بـ 20 كوين زيادة ومشروب."]]),
    stop("Missions", [".mp-set.weekly"], ["The weekly missions", "المهام الأسبوعية"], [
      ["5 bigger missions that change every Saturday.", "5 مهام أكبر بتتغير كل سبت."],
      ["Each one pays 150 XP and 75 coins. All 5 pay 100 XP and 50 coins more, and a better drink.", "كل واحدة بـ 150 XP و75 كوين. والـ 5 مع بعض بـ 100 XP و50 كوين زيادة، ومشروب أحسن."]]),
    stop("Missions", [".mp-set.daily"], ["Claim it yourself", "استلم بنفسك"], [
      ["You do not start a mission: just study and play, and it fills up.", "مش محتاج تبدأ المهمة: ذاكر والعب بس وهي بتتملي."],
      ["When it is full, come and press Claim. The set changes when its time ends, and what you did not claim is gone.", "لما تتملي تعالى اضغط استلام. المهام بتتغير لما وقتها يخلص، واللي مستلمتوش بيضيع."],
      ["Drink chances. Daily: tea 80%, coffee 12%, Nescafé 5%, and the two strongest 2% and 1%. Weekly: coffee 80%, Nescafé 10%, then 6% and 4%.", "فرص المشاريب. اليومي: شاي 80%، قهوة 12%، نسكافيه 5%، وأقوى اتنين 2% و1%. الأسبوعي: قهوة 80%، نسكافيه 10%، وبعدين 6% و4%."]]),
  ],
  Achievements: [
    stop("Achievements", [".ap-tabs"], ["Goals for every section", "أهداف لكل قسم"], [
      ["Unlike missions, these never end. Pick a section on top to see its goals.", "عكس المهام، دي مش بتخلص وقتها. اختار قسم من فوق تشوف أهدافه."],
      ["Each goal has 3 stars, and each star asks for more. For example, finishing 1 focus sample, then 100, then 500.", "كل هدف ليه 3 نجوم، وكل نجمة أصعب من اللي قبلها. مثلا عينة تركيز واحدة، وبعدين 100، وبعدين 500."]]),
    stop("Achievements", [".ap-grid"], ["What each star pays", "كل نجمة بكام"], [
      ["First star: 50 XP, 25 coins and 2 pills.", "أول نجمة: 50 XP و25 كوين و2 حبوب."],
      ["Second: 150 XP, 75 coins and 5 pills.", "التانية: 150 XP و75 كوين و5 حبوب."],
      ["Third: 400 XP, 200 coins, 12 pills and double XP for 30 minutes. Go play right after it.", "التالتة: 400 XP و200 كوين و12 حبة، وضعف الـ XP لمدة 30 دقيقة. فالعب بعدها على طول."],
      ["Press the star yourself to claim it.", "اضغط على النجمة بنفسك عشان تستلمها."]]),
    stop("Achievements", [".ap-hero"], ["Titles", "الألقاب"], [
      ["The hardest goals give a title at the third star, and you can wear it on your card.", "أصعب الأهداف بتديك لقب مع النجمة التالتة، وتقدر تحطه على الكارنيه."]]),
  ],
  Shop: [
    stop("Shop", [".shop-hero-bar"], ["Two kinds of money", "نوعين فلوس"], [
      ["Coins: from focusing, winning games, missions and gifts. They buy almost everything.", "الكوينز: من التركيز والفوز في الألعاب والمهام والهدايا. وبتشتري تقريبا كل حاجة."],
      ["Pills: from achievement stars only. They buy drinks.", "الحبوب: من نجوم الإنجازات بس. وبتشتري المشاريب."]]),
    stop("Shop", [".shop-tabs"], ["What is sold here", "بيتباع إيه هنا"], [
      ["Battle helpers: Hint 40 coins, Remove two 60, Shield 80, Extra heart 120.", "مساعدات المعارك: تلميح 40 كوين، احذف اتنين 60، درع 80، قلب إضافي 120."],
      ["Looks: skins, weapons, frames, backgrounds, pets, and your name's colour and font.", "الشكل: لبس، وأسلحة، وإطارات، وخلفيات، وحيوانات، ولون وخط اسمك."],
      ["Things for your hospital and your study room.", "وحاجات للمستشفى ولغرفة المذاكرة."],
      ["A lock with a level means you can buy it when you reach that level.", "القفل اللي عليه مستوى يعني تقدر تشتريه لما توصل للمستوى ده."]]),
    stop("Shop", [".drink-grid", ".shop-page"], ["The drinks", "المشاريب"], [
      ["Tea, 4 pills: 1.5 times the XP for 60 minutes.", "شاي بـ 4 حبوب: XP مرة ونص لمدة 60 دقيقة."],
      ["Coffee, 8 pills: double XP for 60 minutes.", "قهوة بـ 8 حبوب: ضعف الـ XP لمدة 60 دقيقة."],
      ["Nescafé, 20 pills: 3 times the XP and coins for 30 minutes.", "نسكافيه بـ 20 حبة: 3 أضعاف XP وكوينز لمدة 30 دقيقة."],
      ["Red Cell, 45 pills: 4 times the coins for 30 minutes.", "كرية حمراء بـ 45 حبة: 4 أضعاف الكوينز لمدة 30 دقيقة."],
      ["Mito Power, 80 pills: 5 times the XP for 30 minutes.", "قوة الميتوكوندريا بـ 80 حبة: 5 أضعاف الـ XP لمدة 30 دقيقة."]], [".shop-tabs button:first-child"]),
  ],
  Inventory: [
    stop("Inventory", [".shop-tabs"], ["Everything you own", "كل حاجة عندك"], [
      ["What you buy or win waits here. Choose a tab, then wear it or use it.", "اللي بتشتريه أو تكسبه بيستناك هنا. اختار تبويب، وبعدين البسه أو استخدمه."]]),
    stop("Inventory", [".drinks-page", ".shop-page"], ["Using a drink", "تشرب المشروب إمتى"], [
      ["The time starts the moment you drink it, so drink just before you play.", "الوقت بيبدأ أول ما تشربه، فاشربه قبل ما تلعب على طول."],
      ["It multiplies the XP of new right answers and the coins of game wins. Missions and achievements stay the same.", "بيضاعف XP الإجابات الصح الجديدة وكوينز الفوز في الألعاب. المهام والإنجازات بتفضل زي ما هي."],
      ["One drink at a time.", "مشروب واحد في المرة."]], [".shop-tabs button:first-child"]),
    stop("Inventory", [".drinks-page", ".shop-page"], ["Where drinks come from", "المشاريب بتيجي منين"], [
      ["Claim a full set of daily or weekly missions.", "استلم مجموعة المهام اليومية أو الأسبوعية كاملة."],
      ["Finish every task of a day in Study Plan.", "خلّص كل مهام يوم في خطة المذاكرة."],
      ["Answer the question of the day right on 10 days.", "جاوب سؤال اليوم صح 10 أيام."],
      ["Or buy them with pills from the Shop.", "أو اشتريهم بالحبوب من المتجر."]], [".shop-tabs button:first-child"]),
  ],
  Leaderboard: [
    stop("Leaderboard", [".board-hero", ".board"], ["How the ranking works", "الترتيب ماشي إزاي"], [
      ["All students are ranked by XP. The weekly ranking starts over every Saturday.", "كل الطلاب مترتبين بالـ XP. والترتيب الأسبوعي بيبدأ من الأول كل سبت."]]),
    stop("Leaderboard", [".board-filters", ".board"], ["Change the period", "غيّر الفترة"], [
      ["See the day, the week, the month or all time.", "شوف اليوم أو الأسبوع أو الشهر أو كل الأوقات."],
      ["Tap a student to open their card, their books and their hospital.", "اضغط على أي طالب تفتح الكارنيه بتاعه وكتبه ومستشفاه."]]),
  ],
  Friends: [
    stop("Friends", [".friends-hero", ".friends"], ["Your number", "رقمك"], [
      ["This is your Player ID. Tap it to copy it, and send it to a classmate so they can add you.", "ده رقمك. اضغط عليه يتنسخ، وابعته لزميلك عشان يضيفك."]]),
    stop("Friends", [".friends-tabs", ".friends"], ["The tabs, one by one", "التبويبات واحد واحد"], [
      ["Add friend: write their ID, and they accept your request.", "أضف صديق: اكتب رقمه، وهو يقبل طلبك."],
      ["Activity: what your friends did lately.", "النشاط: أصحابك عملوا إيه قريب."],
      ["Challenges: race a friend for study time over 1, 3 or 7 days.", "التحديات: سابق صاحبك في وقت المذاكرة لمدة يوم أو 3 أو 7 أيام."],
      ["Leaderboard: the ranking between you and your friends.", "الترتيب: ترتيبك بينك وبين أصحابك."],
      ["Privacy: choose who sees your statistics, your activity, your books and your hospital.", "الخصوصية: اختار مين يشوف إحصائياتك ونشاطك وكتبك ومستشفاك."]]),
  ],
  Statistics: [
    stop("Statistics", [".stats-hero"], ["Where the numbers come from", "الأرقام بتيجي منين"], [
      ["Study hours come from your finished Focus Lab sessions. Answers and accuracy come from the games and the question of the day.", "ساعات المذاكرة من جلسات المعمل اللي خلصتها. والإجابات والدقة من الألعاب وسؤال اليوم."],
      ["The streak grows every day you finish a session, and a day without one starts it over.", "السلسلة بتزيد كل يوم تخلص فيه جلسة، ويوم من غير جلسة بيبدأها من الأول."]]),
    stop("Statistics", [".study-stats"], ["How to use them", "تستفيد منها إزاي"], [
      ["Your most productive hour is the best time for your hardest lecture.", "أكتر ساعة بتنتج فيها هي أحسن وقت لأصعب محاضرة."],
      ["Low accuracy? Go to Revenge Mode and win back your mistakes.", "الدقة قليلة؟ روح وضع الانتقام ورجّع أغلاطك."],
      ["The coloured map shows the whole year: a stronger colour is a day with more study.", "الخريطة الملوّنة بتوريك السنة كلها: كل ما اللون أقوى يبقى ذاكرت أكتر في اليوم ده."]]),
  ],
  Profile: [
    stop("Profile", [".student-card"], ["Your student card", "الكارنيه بتاعك"], [
      ["Tap the picture to change your doctor: outfit, hair, skin and eyes.", "اضغط على الصورة تغيّر شخصيتك: اللبس والشعر والبشرة والعين."],
      ["Edit, under the card, changes your name, year, university and specialization.", "التعديل، تحت الكارنيه، بيغيّر اسمك وسنتك وجامعتك وتخصصك."],
      ["The Plus card opens at level 25, and Premium at 75.", "كارنيه بلس بيفتح في المستوى 25، وبريميوم في 75."]]),
    stop("Profile", [".level-badge", ".student-card"], ["Levels and ranks", "المستويات والألقاب"], [
      ["There are 100 levels. Press your level to see the whole road and what opens on it.", "فيه 100 مستوى. اضغط على مستواك تشوف الطريق كله وإيه اللي بيفتح."],
      ["Ranks: Student, then Intern at 10, Resident at 25, Specialist at 50, Consultant at 75 and Professor at 100.", "الرتب: طالب، وبعدين Intern في 10، وResident في 25، وSpecialist في 50، وConsultant في 75، وProfessor في 100."]]),
    stop("Profile", [".bestiary-shelf"], ["Your two books", "الكتابين بتوعك"], [
      ["The Bestiary has a page for every monster you beat, and the Timer book a page for every room timer.", "موسوعة الوحوش فيها صفحة لكل وحش هزمته، وكتاب التايمرات صفحة لكل تايمر من الغرفة."],
      ["Other students can open them from your card, unless you hide them in Friends, under Privacy.", "باقي الطلاب يقدروا يفتحوهم من الكارنيه بتاعك، إلا لو خبيتهم من الأصدقاء، تبويب الخصوصية."]]),
  ],
  Settings: [
    stop("Settings", [".set-backup"], ["Backup", "النسخة الاحتياطية"], [
      ["Make a backup puts your books, highlights, notebooks, flashcards, questions and plans in one file. Save it somewhere safe.", "اعمل نسخة بيحط كتبك وتظليلاتك والنوت بوك والبطاقات والأسئلة والخطط في ملف واحد. احفظه في مكان آمن."],
      ["Restore from a file brings them back, here or on another device. It only adds what is missing.", "رجّع من ملف بيرجعهم، هنا أو على جهاز تاني. وبيضيف الناقص بس."]]),
    stop("Settings", [".set-theme"], ["The look", "الشكل"], [
      ["Three looks: default, dark and light. Tap one to open it. Muted colours are easier on the eyes.", "3 أشكال: افتراضي وداكن وفاتح. اضغط على أي واحد يفتح. والألوان الهادية أريح للعين."]]),
    stop("Settings", [".settings-stack"], ["Language and no internet", "اللغة ومن غير نت"], [
      ["Switch between Arabic and English at any time.", "بدّل بين العربي والإنجليزي في أي وقت."],
      ["Use without internet downloads about 50 MB, and then the site opens with no connection. Friends, rooms and Professor AI's answers still need it.", "استخدام الموقع بدون نت بينزّل حوالي 50 ميجا، وبعدها الموقع يفتح من غير نت. الأصدقاء والغرف وردود الأستاذ الذكي لسه محتاجينه."]]),
    stop("Settings", [".set-noor"], ["NOOR reminders", "تذكيرات NOOR"], [
      ["Short ayat, hadiths and du'as with their sources. Choose if they show when you open the app, before a session or in the break, and how often.", "آيات وأحاديث وأدعية قصيرة بمصادرها. اختار تظهر لما تفتح التطبيق ولا قبل الجلسة ولا في الاستراحة، وكل قد إيه."],
      ["One switch turns them all off.", "ومفتاح واحد بيقفلها كلها."]]),
    stop("Settings", [".settings-grid"], ["Sound and help", "الصوت والمساعدة"], [
      ["Lower the games' sounds and music, each on its own.", "وطّي أصوات الألعاب والموسيقى، كل واحد لوحده."],
      ["Stuck, or have an idea? Message us on WhatsApp from here.", "وقفت في حاجة أو عندك فكرة؟ ابعتلنا على واتساب من هنا."]]),
  ],
};
