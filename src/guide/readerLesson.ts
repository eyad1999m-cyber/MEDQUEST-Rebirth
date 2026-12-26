import type { Say } from "./tips.ts";
import type { Step } from "./tour.ts";
// The book reader's tools, one by one: part of the Professor AI lesson, and started from the reader's own "How to use" button.
// Apart from lessons.ts because that one is loaded later, and a lazy file may not be shared with the page (tests/lazy-chunks.mjs).

export const top = "main > .heading + *";
/** One stop: what to light up (first match wins, the page's first block when nothing matches) and its lines, one idea each. */
export const stop = (page: string, at: string[], title: Say, lines: Say[], enter?: string[]): Step => ({
  page, at: [...at, top], title, ...(enter ? { enter } : {}),
  body: [lines.map((l) => "• " + l[0]).join("\n"), lines.map((l) => "• " + l[1]).join("\n")],
});

export const readerLesson: Step[] = [
  { ...stop("Professor AI", [".reader", ".study-split"], ["The book index", "فهرس الكتاب"], [
    ["The glowing button shows your book's lectures. Tap one to jump to it.", "الزرار المنوّر بيعرض محاضرات كتابك. اضغط على أي واحدة تروح لها."],
    ["Nothing there? Read the contents pages from the same list, or add a lecture by hand with its first and last page.", "مفيش حاجة؟ اقرا صفحات المحتويات من نفس القايمة، أو ضيف المحاضرة بإيدك بأول وآخر صفحة ليها."],
    ["Do this once: the same lectures then appear in Focus Lab, My Studies and Study Plan.", "اعملها مرة واحدة: نفس المحاضرات هتظهر في المعمل ودراستي وخطة المذاكرة."]]), reader: { panel: "topics" }, point: '[data-tour="topics"]' },
  stop("Professor AI", [".reader", ".study-split"], ["Select text and choose", "حدد الكلام واختار"], [
    ["Select a word or a paragraph in the book and a small menu opens.", "حدد كلمة أو فقرة في الكتاب وهتفتحلك قايمة صغيرة."],
    ["Explain or translate it, listen to it, highlight it, write a note on it, or make a flashcard.", "اشرحها أو ترجمها، أو اسمعها، أو علّم عليها، أو اكتب عليها ملاحظة، أو اعمل منها بطاقة."],
    ["Flashcard: select the question and press Front, then select its answer and save it as the back.", "البطاقة: حدد السؤال واضغط الأمام، وبعدين حدد إجابته واحفظها في الضهر."]]),
  { ...stop("Professor AI", [".reader", ".study-split"], ["Select text with the pen", "حدد كلام بالقلم"], [
    ["On an iPad, press Select text and drag the pen over the words. One tap takes one word.", "على الآيباد اضغط حدد كلام ومرّر القلم على الكلام. ولمسة واحدة بتاخد كلمة."],
    ["The same small menu opens: explain, translate, listen, highlight, note or flashcard.", "هتفتحلك نفس القايمة الصغيرة: اشرح، ترجم، اسمع، تعليم، ملاحظة أو بطاقة."],
    ["To write again, press Pen.", "عشان ترجع تكتب اضغط قلم."], ["To write with your finger, turn Finger on. The page then stays still; two fingers still move it.", "عشان تكتب بصباعك شغّل زرار الصباع. الصفحة ساعتها بتثبت، وتحركها بصباعين."]]), reader: { tool: "words", sheet: true }, point: '[data-tour="words"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["The pen", "القلم"], [
    ["16 kinds of pen. Press the pen again to choose the kind, colour and width.", "16 نوع قلم. اضغط على القلم تاني تختار النوع واللون والعرض."],
    ["With a stylus the line gets thicker as you press. One finger scrolls, two fingers zoom in and out, and your resting hand draws nothing.", "مع قلم الآيباد الخط بيتخن لما تضغط. صباع واحد بينزّل الصفحة، وصباعين بيقرّبوا ويبعّدوا، وإيدك المسنودة مش بترسم."],
    ["Press the star to keep a pen you like in the favourites beside the page.", "اضغط على النجمة تحفظ القلم اللي عجبك في المفضلة جنب الصفحة."]]), reader: { tool: "pen", sheet: true }, point: '[data-tour="pen"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["The highlighter", "الهايلايتر"], [
    ["Drag over the words. Freehand, real marker, or a line that is always straight.", "اسحب على الكلام. حر، أو ماركر حقيقي، أو خط مستقيم على طول."],
    ["Every stroke is listed in Highlights with the words under it.", "كل خط بيظهر في التظليلات بالكلام اللي تحته."]]), reader: { tool: "marker", sheet: true }, point: '[data-tour="marker"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["The eraser", "الممحاة"], [
    ["Whole removes the stroke you touch. Partial cuts out only the part you touch.", "كامل بيمسح الخط اللي تلمسه كله. وجزئي بيمسح الحتة اللي لمستها بس."],
    ["When you lift it, the pen comes back by itself.", "أول ما ترفعها القلم بيرجع لوحده."],
    ["Quicker still: scribble over a word with the pen and it disappears. Undo is at the top.", "وأسرع كمان: شخبط على الكلمة بالقلم وهتتمسح. وزرار التراجع فوق."]]), reader: { tool: "erase", sheet: true }, point: '[data-tour="erase"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Translate", "الترجمة"], [
    ["Draw a box around any text and the Arabic appears over it.", "ارسم مربع حوالين أي كلام والعربي يظهر فوقه."],
    ["It works on scanned pages too.", "وبتشتغل على الصفحات المصورة كمان."]]), reader: { tool: "translate", sheet: true }, point: '[data-tour="translate"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["The lasso", "التحديد"], [
    ["Draw around your writing to pick it up, then move it, copy it or delete it.", "ارسم حوالين اللي كتبته عشان تمسكه، وبعدها حرّكه أو انسخه أو امسحه."],
    ["It is for what you wrote. For the book's own words use Select text.", "ده للي أنت كتبته. أما كلام الكتاب نفسه فليه حدد كلام."]]), reader: { tool: "lasso", sheet: true }, point: '[data-tour="lasso"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Type on the page", "اكتب بالكيبورد"], [
    ["Tap anywhere on the page and type. Tap your text again to edit it.", "اضغط في أي مكان في الصفحة واكتب. واضغط على كلامك تاني تعدله."]]), reader: { tool: "text", sheet: true }, point: '[data-tour="text"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Cover and test yourself", "غطّي واختبر نفسك"], [
    ["Drag over an answer to hide it. Try to remember it, then tap the cover to check.", "اسحب على الإجابة تخبيها. حاول تفتكرها، وبعدين اضغط على الغلاف تتأكد."]]), reader: { tool: "cover", sheet: true }, point: '[data-tour="cover"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Add a picture", "ضيف صورة"], [
    ["Put a picture from your device on the page, then move it and change its size.", "حط صورة من جهازك على الصفحة، وبعدها حرّكها وغيّر حجمها."]]), reader: { tool: "image", sheet: true }, point: '[data-tour="image"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Shapes", "الأشكال"], [
    ["Choose a shape and drag on the page: line, arrow, rectangle, circle or triangle.", "اختار شكل واسحب على الصفحة: خط أو سهم أو مستطيل أو دايرة أو مثلث."]]), reader: { tool: "shape", sheet: true }, point: '[data-tour="shape"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Fill with colour", "لوّن المساحات"], [
    ["Tap inside a closed area to paint it. If it does not work, the line around it is open.", "اضغط جوه مساحة مقفولة تلوّنها. لو منفعش يبقى الخط اللي حواليها مفتوح."]]), reader: { tool: "fill", sheet: true }, point: '[data-tour="fill"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["The laser", "الليزر"], [
    ["Point at something while you explain to a friend beside you. The line fades and is not saved.", "شاور على حاجة وأنت بتشرح لصاحبك اللي جنبك. الخط بيختفي ومش بيتحفظ."]]), reader: { tool: "laser", sheet: true }, point: '[data-tour="laser"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Highlights: all your marks", "التظليلات: كل علاماتك"], [
    ["Highlights, notes, bookmarks and covers in one list, by lecture and page. The eye hides a kind from the page, your drawings too.", "التظليلات والملاحظات والعلامات والأغلفة في قايمة واحدة، بالمحاضرة والصفحة. والعين بتخفي أي نوع من الصفحة، ورسوماتك كمان."],
    ["Press a colour to see only its highlights. You can press more than one.", "اضغط على لون تشوف تظليلاته بس. وتقدر تختار أكتر من لون."],
    ["Customise colours: add a colour of your own and name it.", "خصّص الألوان: ضيف لون من عندك وسمّيه."]]), reader: { panel: "list" }, point: '[data-tour="layers"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["A notebook for every page", "نوت بوك لكل صفحة"], [
    ["Lined pages beside the book. Write on them with the pen, a finger or the mouse.", "صفحات مسطرة جنب الكتاب. اكتب فيها بالقلم أو بصباعك أو بالماوس."],
    ["Each page of the book has its own notebook. Open it on page 310 and you write in the notebook of page 310; turn the book and the notebook turns with it.", "كل صفحة في الكتاب ليها النوت بوك بتاعها. افتحه وأنت على صفحة 310 تكتب في نوت بوك صفحة 310، ولما تقلب الكتاب بيقلب معاه."]]), reader: {}, point: '[data-tour="notebook"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Record while you write", "سجّل وأنت بتكتب"], [
    ["Press the microphone and keep writing. When you play it, your writing comes back with the voice.", "اضغط على المايك وكمّل كتابة. لما تشغّل التسجيل، كتابتك بترجع مع الصوت."],
    ["The recording stays on this device.", "التسجيل بيفضل على جهازك."]]), reader: { panel: "voice" }, point: '[data-tour="voice"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Left or right?", "يمين ولا شمال؟"], [
    ["Choose the side of this bar. Professor AI always opens on the other side.", "اختار ناحية الشريط ده. والأستاذ الذكي بيفتح دايمًا في الناحية التانية."],
    ["The button under it closes the bar when you want more room.", "والزرار اللي تحته بيقفل الشريط لما تحب مساحة أكبر."]]), reader: { side: true }, point: '[data-tour="side"]' },
  { ...stop("Professor AI", [".reader", ".study-split"], ["Full screen", "ملء الشاشة"], [
    ["The glowing button makes the book fill the screen. Press it again to come back.", "الزرار المنوّر بيخلّي الكتاب يملا الشاشة. اضغطه تاني عشان ترجع."],
    ["The small arrow beside it then hides the tools too, for reading only.", "والسهم الصغير اللي جنبه ساعتها بيخفي الأدوات كمان، للقراية بس."]]), reader: {}, point: '[data-tour="full"]' },
  { page: "Professor AI", home: true, title: ["Hide the browser's bars too", "اخفي شريط المتصفح كمان"],
    body: ["The browser's own bars go only when MEDQUEST opens from your Home Screen. Do this once:", "شريط المتصفح نفسه بيختفي بس لما تفتح MEDQUEST من الشاشة الرئيسية. اعملها مرة واحدة:"] },
];
