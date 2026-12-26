// The Guide page: what is new, and tips for every section. Every text is [English, Egyptian Arabic]; i18n.ts reads the Arabic from here.
// When a feature ships, add a line to `news` (newest first) and drop the oldest.
export type Say = [en: string, ar: string];
export type Section = { page: string; what: Say; tips: Say[] };

/** The menu shows "New" beside Guide until the newest item in the list was seen. */
export const seenKey = "medquest.guide.seen";
export const guideUnseen = () => { try { return localStorage.getItem(seenKey) !== news[0].text[0]; } catch { return false; } };

export const news: { page: string; text: Say }[] = [
  { page: "Guide", text: ["Make the side menu yours: the arrow beside a group folds it, and Arrange your menu in the Guide hides pages and changes the order by dragging or with arrows.", "خلي القايمة الجانبية على مزاجك: السهم اللي جنب كل مجموعة بيقفلها ويفتحها، و\"رتّب القايمة بتاعتك\" في الدليل بتشيل صفحات وتغيّر الترتيب بالسحب أو بالأسهم."] },
  { page: "Settings", text: ["NOOR: short ayat, hadiths and du'as with their sources, when you open the app, before you study and in the break. Change or turn it off in Settings.", "NOOR: آيات وأحاديث وأدعية قصيرة بمصادرها، لما تفتح التطبيق وقبل المذاكرة وفي الاستراحة. غيّرها أو اقفلها من الإعدادات."] },
  { page: "Settings", text: ["Keep your study data safe: Settings makes one backup file of your books, highlights, flashcards and plans, and brings it back on any device.", "احفظ مذاكرتك: الإعدادات بتعمل ملف نسخة واحد فيه كتبك وتظليلاتك وبطاقاتك وخططك، وترجّعه على أي جهاز."] },
  { page: "My Studies", text: ["Rate each lecture: I know it, So-so or It's hard. The Study Plan suggests what to review next.", "قيّم كل محاضرة: فاهمها أو نص نص أو صعبة. وخطة المذاكرة تقترح عليك تراجع إيه."] },
  { page: "Study Plan", text: ["The plan learns your reading speed by itself: the reader times each page while you move, scroll or write (a green dot shows it, 4 minutes of stillness wipes that page's time). Open the Your reading speed tile in the plan to use it.", "الخطة بتتعلم سرعة قراءتك لوحدها: القارئ بيحسب وقت كل صفحة وانت بتتحرك أو بتسكرول أو بتكتب (نقطة خضرا بتبينه، و4 دقايق سكون بتمسح وقت الصفحة دي). افتح مربع سرعة قراءتك في الخطة عشان تستخدمها."] },
  { page: "Guide", text: ["On a phone or iPad, put MEDQUEST on your Home Screen and the browser's bars are gone. The steps are drawn at the top of the Guide.", "على الموبايل أو الآيباد، حط MEDQUEST على الشاشة الرئيسية وشريط المتصفح يختفي. الخطوات مرسومة في أول الدليل."] },
  { page: "Professor AI", text: ["The reader has new tools on top: select text with the pen, 16 pens, highlighter colours you name, shapes, laser, voice recordings and more. Press How to use in the reader to see them one by one.", "القارئ بقى فيه أدوات جديدة فوق: حدد كلام بالقلم، و16 نوع قلم، وألوان تظليل تسمّيها بنفسك، وأشكال وليزر وتسجيل صوت وغيرهم. اضغط الشرح جوه القارئ تشوفهم واحدة واحدة."] },
  { page: "Guide", text: ["Every section is now explained from zero: open it below, or press the button to see it step by step on the section itself.", "كل قسم بقى مشروح من الصفر: افتحه من تحت، أو اضغط الزرار وشوف الشرح خطوة خطوة على القسم نفسه."] },
  { page: "Professor AI", text: ["Answers now fit your question: a word gets a line, a page gets a full explanation. Press Fast to switch to Deep for hard topics.", "الشرح بقى على قد سؤالك: الكلمة ليها سطر، والصفحة ليها شرح كامل. اضغط \"سريع\" عشان تحوّل لـ Deep في المواضيع الصعبة."] },
];

export const sections: Section[] = [
  { page: "Dashboard", what: ["Your day at a glance.", "يومك كله في نظرة."], tips: [
    ["Answer the daily question: it comes from your own question books and pays coins and XP.", "جاوب سؤال اليوم: بييجي من كتب الأسئلة بتاعتك وبيديك كوينز وXP."],
    ["Stay five minutes and open your daily gift.", "اقعد خمس دقايق وافتح هديتك اليومية."],
    ["Tap your level at the top to see what opens next.", "اضغط على مستواك فوق عشان تشوف إيه اللي هيفتح بعد كده."] ] },
  { page: "Library", what: ["The home of your books. Start here.", "بيت كتبك. ابدأ من هنا."], tips: [
    ["Put reading books in Study books and MCQ books in Question books: each kind opens different things.", "حط كتب القراية في كتب المذاكرة، وكتب الـ MCQ في كتب الأسئلة: كل نوع بيفتحلك حاجات مختلفة."],
    ["Open a question book's row to see its chapters and how many questions are ready to play.", "افتح سطر كتاب الأسئلة عشان تشوف فصوله وكام سؤال جاهز للعب."],
    ["Books are saved on this device only. On another phone or computer, upload them again.", "الكتب محفوظة على الجهاز ده بس. على موبايل أو كمبيوتر تاني ارفعها من جديد."] ] },
  { page: "Professor AI", what: ["Read your book with a professor beside you.", "اقرا كتابك والأستاذ جنبك."], tips: [
    ["Select text in the book, then choose: explain, translate, listen, highlight, note or flashcard.", "حدد كلام في الكتاب وبعدها اختار: شرح، ترجمة، استماع، تعليم، ملاحظة أو بطاقة."],
    ["Select only what you did not understand. A short selection gets a short, clear answer.", "حدد اللي مفهمتوش بس. التحديد القصير بييجيله رد قصير وواضح."],
    ["The free AI has a daily limit. After it ends, continue in your own ChatGPT, Claude or Gemini account from the buttons under the answer.", "الذكاء الاصطناعي المجاني ليه حد يومي. لما يخلص كمّل على حسابك في ChatGPT أو Claude أو Gemini من الأزرار اللي تحت الرد."],
    ["Professor AI can be wrong. Check important facts in your book.", "الأستاذ الذكي ممكن يغلط. راجع المعلومات المهمة من كتابك."] ] },
  { page: "My Studies", what: ["How far you got in every book and lecture.", "وصلت لفين في كل كتاب ومحاضرة."], tips: [
    ["Press Continue to go back to the page where you stopped.", "اضغط متابعة عشان ترجع للصفحة اللي وقفت عندها."],
    ["Open Discover planets in a book: every lecture is a planet that lights up as you study it.", "افتح اكتشف الكواكب في أي كتاب: كل محاضرة كوكب بينوّر لما تذاكرها."],
    ["Mark a lecture as studied, then mastered, to earn coins and XP once for each.", "علّم على المحاضرة إنك ذاكرتها وبعدها إنك أتقنتها، وخد كوينز وXP مرة على كل واحدة."] ] },
  { page: "Practice", what: ["Questions and flashcards for learning only: no XP and no coins.", "أسئلة وبطاقات للتعلّم بس: من غير XP ولا كوينز."], tips: [
    ["Choose your question book, then a chapter, and solve. Solved questions shows them all with their answers.", "اختار كتاب الأسئلة وبعده الفصل وحل. والأسئلة المحلولة بتعرضهم كلهم بإجاباتهم."],
    ["If a book's answer is wrong or missing, press Edit in Solved questions and set it yourself.", "لو إجابة في الكتاب غلط أو ناقصة، اضغط تعديل في الأسئلة المحلولة وحطها بنفسك."],
    ["Rate each flashcard honestly: Again comes back in a minute, Easy after three days.", "قيّم كل بطاقة بصراحة: Again بترجع بعد دقيقة، وEasy بعد تلات أيام."],
    ["The bell at the top has a line for each deck with cards due. Press it to open that deck.", "الجرس اللي فوق فيه إشعار لكل مجموعة بطاقات عليها مراجعة. اضغط عليه تفتح المجموعة دي."] ] },
  { page: "Focus Lab", what: ["A study timer that turns your time into samples and coins.", "تايمر مذاكرة بيحوّل وقتك لعينات وكوينز."], tips: [
    ["Every minute you focus is a coin and 1 XP.", "كل دقيقة تركيز بكوين و1 XP."],
    ["Write the subject and topic before you start, so your statistics mean something later.", "اكتب المادة والموضوع قبل ما تبدأ عشان إحصائياتك تفيدك بعدين."],
    ["The timer stays at the top of every page: start it and go read.", "التايمر بيفضل فوق في كل الصفحات: شغّله وروح ذاكر."] ] },
  { page: "Study Plan", what: ["Your exam date and lectures become a day-by-day plan.", "ميعاد امتحانك ومحاضراتك بيبقوا خطة يوم بيوم."], tips: [
    ["Pick a book from your Library and tick only the lectures in the exam.", "اختار كتاب من مكتبتك وعلّم على المحاضرات اللي في الامتحان بس."],
    ["Missed a day? Press Replan and the rest is spread again from today.", "فاتك يوم؟ اضغط إعادة التخطيط والباقي هيتوزع من النهارده."],
    ["Drag a task to move it to another day.", "اسحب أي مهمة عشان تنقلها ليوم تاني."],
    ["Finish every task of a day for a drink. A day with 6 hours or more gives the best odds of the rare ones.", "خلّص كل مهام اليوم وخد مشروب. اليوم اللي فيه ٦ ساعات أو أكتر بيديك أحسن فرصة للمشاريب النادرة."] ] },
  { page: "Infographics", what: ["Turn a lecture into one picture.", "حوّل المحاضرة لصورة واحدة."], tips: [
    ["Choose a topic and a style, copy the prompt into your own AI, then save the picture here.", "اختار الموضوع والشكل، وانسخ الـ prompt في الذكاء الاصطناعي بتاعك، وبعدها احفظ الصورة هنا."],
    ["Cover parts of a saved picture and test yourself on them.", "غطّي أجزاء من الصورة المحفوظة واختبر نفسك فيها."] ] },
  { page: "Game Arena", what: ["Four games that run on your question books.", "أربع ألعاب شغالة من كتب الأسئلة بتاعتك."], tips: [
    ["In the setup of any game, pick the lectures you want to be asked about.", "في إعدادات أي لعبة اختار المحاضرات اللي عايز تتسأل فيها."],
    ["A question pays XP only the first time you get it right, so new chapters earn more than replays.", "السؤال بيدي XP أول مرة تجاوبه صح بس، فالفصول الجديدة بتكسّبك أكتر من الإعادة."],
    ["Your mistakes wait in Revenge Mode. Visit it before the exam.", "أغلاطك مستنياك في وضع الانتقام. زوره قبل الامتحان."] ] },
  { page: "My Hospital", what: ["Your studying treats a patient and builds a hospital.", "مذاكرتك بتعالج مريض وبتبني مستشفى."], tips: [
    ["Finish a focus session or visit the patient every day: a missed day lowers the blood, and four in a row lose the patient.", "خلّص جلسة تركيز أو زور المريض كل يوم: اليوم اللي يفوتك بينزّل الدم، وأربع أيام ورا بعض بيضيّعوا المريض."],
    ["Only days with a focus session count toward sending the patient home.", "أيام جلسات التركيز بس هي اللي بتتحسب عشان المريض يروّح."],
    ["Spend coins on departments: a bigger hospital treats patients in fewer days.", "اصرف كوينز على الأقسام: المستشفى الأكبر بتعالج المريض في أيام أقل."] ] },
  { page: "Study Room", what: ["Study with up to three friends, together on one timer.", "ذاكر مع لحد تلات أصحاب على تايمر واحد."], tips: [
    ["Open a room and send the code, or invite from your friends list.", "افتح غرفة وابعت الكود، أو اعزم من قايمة أصحابك."],
    ["Study an hour in a room for a chance at a special timer with a prize. One roll a day.", "ذاكر ساعة في الغرفة وليك فرصة تكسب تايمر خاص بجايزة. فرصة واحدة في اليوم."],
    ["Better odds: study with more friends. Each student in the room adds 5%.", "عشان تزود فرصتك: ذاكر مع أصحاب أكتر. كل طالب في الغرفة بيزود ٥٪."],
    ["Keep a streak: every day in a row you reach the hour adds 2%, up to 10%.", "حافظ على أيامك المتتالية: كل يوم ورا بعض توصل فيه للساعة بيزود ٢٪، لحد ١٠٪."],
    ["Study more in the week: every 5 hours in the last 7 days adds 1%, up to 10%.", "ذاكر أكتر في الأسبوع: كل ٥ ساعات في آخر ٧ أيام بتزود ١٪، لحد ١٠٪."],
    ["Fireplace needs 3 students in the room and Tree needs 4, so bring your friends.", "تايمر الدفاية محتاج ٣ طلاب والشجرة ٤، فهات أصحابك."] ] },
  { page: "Missions", what: ["Three missions a day and five a week.", "تلات مهام كل يوم وخمسة كل أسبوع."], tips: [
    ["Come back and claim: the reward is not added by itself, and the set is replaced when its time ends.", "ارجع واستلم: المكافأة مش بتتضاف لوحدها، والمهام بتتغير لما وقتها يخلص."],
    ["Finish the whole set for extra coins and a drink.", "خلّص المجموعة كلها وخد كوينز زيادة ومشروب."],
    ["The weekly set drops better drinks than the daily one: coffee at least, never tea.", "مجموعة الأسبوع بتديك مشاريب أحسن من اليومية: قهوة على الأقل، مش شاي."] ] },
  { page: "Achievements", what: ["Long goals for every section, three stars each.", "أهداف طويلة لكل قسم، وكل هدف ليه تلات نجوم."], tips: [
    ["Claim every star yourself: the third one also starts double XP.", "استلم كل نجمة بنفسك: التالتة كمان بتشغّل ضعف الـ XP."],
    ["Start playing right after you claim double XP, because its time runs at once.", "العب على طول بعد ما تستلم ضعف الـ XP، لأن وقته بيبدأ فورًا."] ] },
  { page: "Shop", what: ["Where your coins go.", "المكان اللي بتصرف فيه الكوينز."], tips: [
    ["Something locked shows the level it needs. Keep your coins until then.", "الحاجة المقفولة مكتوب عليها المستوى اللي محتاجاه. حوّش كوينزك لحد ما توصله."],
    ["What you buy waits in the Inventory. Wear it or use it from there.", "اللي بتشتريه بيستناك في المخزن. البسه أو استخدمه من هناك."] ] },
  { page: "Inventory", what: ["Everything you own.", "كل حاجة عندك."], tips: [
    ["Take a drink just before you play: it boosts XP and coins for a short time, one drink at a time.", "اشرب مشروب قبل ما تلعب على طول: بيزوّد الـ XP والكوينز لوقت قصير، ومشروب واحد في المرة."],
    ["More drinks: claim full mission sets, finish Study Plan days, and answer the daily question right on 10 days.", "عايز مشاريب أكتر: استلم مجموعات المهام كاملة، وخلّص أيام خطة المذاكرة، وجاوب سؤال اليوم صح ١٠ أيام."],
    ["Achievement stars give pills, and pills buy the exact drink you want from the Shop.", "نجوم الإنجازات بتديك حبوب، والحبوب تشتري بيها المشروب اللي عايزه من المتجر."] ] },
  { page: "Friends", what: ["Add classmates, compare and challenge.", "ضيف زمايلك وقارن وتحدّى."], tips: [
    ["Send your Player ID (MQ-…) to a friend, or search with theirs.", "ابعت رقمك (MQ-…) لصاحبك، أو دوّر برقمه."],
    ["Choose what others can see from the Privacy tab.", "اختار الناس تشوف إيه عنك من تبويب الخصوصية."] ] },
  { page: "Leaderboard", what: ["The ranking of all students: day, week, month and all time.", "ترتيب كل الطلاب: اليوم والأسبوع والشهر وكل الأوقات."], tips: [
    ["Tap a student to open their card.", "اضغط على أي طالب عشان تفتح الكارنيه بتاعه."] ] },
  { page: "Statistics", what: ["Your streaks, best hours and accuracy.", "أيامك المتتالية، وأحسن ساعاتك، ودقة إجاباتك."], tips: [
    ["Look for the hour you study best in, and put your hardest lecture there.", "شوف الساعة اللي بتذاكر فيها أحسن، وحط فيها أصعب محاضرة."] ] },
  { page: "Profile", what: ["Your student card and your doctor.", "الكارنيه بتاعك وشخصيتك."], tips: [
    ["Tap the picture on the card to change your doctor.", "اضغط على الصورة في الكارنيه عشان تغيّر شخصيتك."],
    ["Add your university and specialization from Edit under the card.", "ضيف جامعتك وتخصصك من زرار التعديل تحت الكارنيه."] ] },
  { page: "Settings", what: ["Language, colors and sound.", "اللغة والألوان والصوت."], tips: [
    ["Switch between Arabic and English, and dark or light, any time.", "بدّل بين العربي والإنجليزي، والغامق والفاتح، في أي وقت."],
    ["Turn on “Use without internet” to open the site with no connection.", "شغّل «استخدام الموقع بدون نت» عشان الموقع يفتح من غير نت."],
    ["Choose when the NOOR reminders show, or turn them off.", "اختار تذكيرات NOOR تظهر إمتى، أو اقفلها."],
    ["Stuck? Message us on WhatsApp from here.", "وقفت في حاجة؟ ابعتلنا على واتساب من هنا."] ] },
];
export const words: Say[] = [
  ["Guide", "الدليل"], ["How MEDQUEST works", "إزاي تستخدم MEDQUEST"],
  ["Every section explained from zero, and what changed lately. New here? Take the tour.", "كل قسم مشروح من الصفر، وإيه اللي اتغير قريب. لسه جديد؟ خد الجولة."],
  ["Start the tour", "ابدأ الجولة"], ["What's new", "الجديد"], ["Every section, explained from zero", "كل قسم مشروح من الصفر"], ["Take me there and explain it", "افتح القسم واشرحهولي"], ["Tips", "نصايح"], ["Your account", "حسابك"],
];
