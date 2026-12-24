// NOOR: every ayah, hadith and du'a the app can show. Pure data, so it can be reviewed and extended without touching the screens.
// Rules for adding an entry:
//  - an ayah carries its surah and number, and its wording must match the mushaf (tests/noor.mjs holds the text it is compared with);
//  - a hadith carries its book and number, and only hadiths of Sahih al-Bukhari or Sahih Muslim are used, so the grade is always "sahih";
//  - a du'a that is not from the Qur'an or a hadith has kind "general" and is labelled so on screen;
//  - `why` says what the words mean for this moment, from the text itself;
//  - no wording may promise focus, success or memorising.
import type { Say } from "../guide/tips";

export type Moment = "open" | "before" | "break";
export type Mood = "lazy" | "anxious" | "motivation" | "knowledge";
export type Hadith = { book: "bukhari" | "muslim"; no: string };
export type Item = {
  id: string;
  /** dua and dhikr: the words are from the hadith itself. general: ordinary du'a, not attributed to the Prophet ﷺ. */
  kind: "ayah" | "hadith" | "dua" | "dhikr" | "general";
  text: string;
  /** For an ayah: surah number, its name, first and last ayah. */
  surah?: { no: number; name: Say; from: number; to?: number };
  hadith?: Hadith[];
  /** The hadith is longer than the words shown. */
  part?: true;
  meaning: Say;
  /** Why these words, and what they are said for. Never a promised result. */
  why: Say;
  message: Say;
  moments: Moment[];
  moods: Mood[];
};

// The first entry of each mood is the one it opens with.
export const items: Item[] = [
  { id: "zidni", kind: "ayah", text: "وَقُل رَّبِّ زِدْنِي عِلْمًا", surah: { no: 20, name: ["Ta-Ha", "طه"], from: 114 },
    meaning: ["Ask Allah to give you more knowledge.", "اسأل الله أن يزيدك علمًا."],
    why: ["Allah told His Prophet ﷺ to ask for more of one thing here: knowledge. It is a short du'a you can say before any lecture.", "ربنا أمر نبيه ﷺ في الآية دي إنه يطلب الزيادة من حاجة: العلم. دعاء قصير تقوله قبل أي محاضرة."],
    message: ["Start your day with a good intention, and ask Allah for knowledge that benefits.", "ابدأ يومك بنية طيبة، واطلب من الله العلم النافع."],
    moments: ["open", "before"], moods: ["knowledge"] },
  { id: "kasal", kind: "dua", text: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ", hadith: [{ book: "bukhari", no: "2823" }, { book: "muslim", no: "2706a" }], part: true,
    meaning: ["The Prophet ﷺ used to seek refuge in Allah from helplessness and laziness.", "كان النبي ﷺ يستعيذ بالله من العجز والكسل."],
    why: ["Helplessness is not being able to act, and laziness is not wanting to while you can. This du'a asks for help with both, right when starting feels heavy.", "العجز إنك مش قادر تعمل، والكسل إنك قادر ومش عايز. الدعاء ده بتطلب بيه العون على الاتنين، وقت ما البداية تبقى تقيلة."],
    message: ["Don't wait to feel motivated. Take the first step and seek Allah's help.", "لا تنتظر الحماس، ابدأ بأول خطوة واستعن بالله."],
    moments: ["before"], moods: ["lazy"] },
  { id: "usr", kind: "ayah", text: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", surah: { no: 94, name: ["Ash-Sharh", "الشرح"], from: 5 },
    meaning: ["With hardship comes ease.", "مع الشدة يأتي التيسير."],
    why: ["It was revealed to comfort the Prophet ﷺ, and the next ayah says it again. Read it to remember that a hard stretch is not the whole story.", "نزلت تطمّن النبي ﷺ، والآية اللي بعدها كررت المعنى. افتكر بيها إن الوقت الصعب مش هو كل الحكاية."],
    message: ["A hard lecture gets lighter in parts. Study one part now.", "المحاضرة الصعبة تخف لما تقسمها. ذاكر جزءًا واحدًا الآن."],
    moments: ["open", "break"], moods: ["motivation"] },
  { id: "hasbuna", kind: "ayah", text: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ", surah: { no: 3, name: ["Aal Imran", "آل عمران"], from: 173 },
    meaning: ["Allah is enough for us, and He is the best to rely on.", "الله يكفينا، وهو خير من نعتمد عليه."],
    why: ["Ibn Abbas said Ibrahim said it when he was thrown into the fire, and Muhammad ﷺ said it when people tried to frighten him (Sahih al-Bukhari 4563). It is said in moments of fear.", "ابن عباس قال إن إبراهيم قالها لما أُلقي في النار، ومحمد ﷺ قالها لما الناس خوّفوه (البخاري 4563). كلمة بتتقال وقت الخوف."],
    message: ["Take a slow breath, then solve one question only.", "خذ نفسًا هادئًا، ثم حل سؤالًا واحدًا فقط."],
    moments: [], moods: ["anxious"] },
  { id: "tariq", kind: "hadith", text: "مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ", hadith: [{ book: "muslim", no: "2699a" }], part: true,
    meaning: ["Whoever takes a path seeking knowledge, Allah makes a path to Paradise easy for them.", "من سار في طريق يطلب فيه العلم، سهّل الله له به طريقًا إلى الجنة."],
    why: ["It shows that the road of learning has a worth of its own, not only its exam result.", "بيبيّن إن طريق التعلم نفسه ليه قيمة، مش بس نتيجة الامتحان."],
    message: ["Make your intention to learn so you can help people.", "انوِ أن تتعلم لتنفع الناس."],
    moments: ["open"], moods: ["knowledge"] },
  { id: "ihris", kind: "hadith", text: "احْرِصْ عَلَى مَا يَنْفَعُكَ وَاسْتَعِنْ بِاللَّهِ وَلاَ تَعْجِزْ", hadith: [{ book: "muslim", no: "2664" }], part: true,
    meaning: ["Be keen on what benefits you, seek Allah's help and do not give up.", "احرص على ما يفيدك، واطلب العون من الله، ولا تستسلم."],
    why: ["The hadith joins three things: effort on what helps you, asking Allah, and not giving up.", "الحديث جمع 3 حاجات: الحرص على اللي ينفعك، والاستعانة بالله، وإنك ما تعجزش."],
    message: ["Pick the one topic that helps you most today and begin with it.", "اختر أهم موضوع يفيدك اليوم وابدأ به."],
    moments: ["open", "before"], moods: ["lazy", "motivation"] },
  { id: "sadri", kind: "ayah", text: "رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي", surah: { no: 20, name: ["Ta-Ha", "طه"], from: 25, to: 26 },
    meaning: ["The du'a of Musa, peace be upon him: open my heart and make my task easy.", "دعاء موسى عليه السلام: وسّع صدري وسهّل أمري."],
    why: ["Musa said it before a task that was heavy on him. It suits the moment before something you are nervous about.", "موسى قالها قبل مهمة تقيلة عليه. مناسبة قبل أي حاجة قلقان منها."],
    message: ["Write down the first small thing you will do, then do it.", "اكتب أول خطوة صغيرة ستعملها، ثم نفذها."],
    moments: ["before"], moods: ["anxious"] },
  { id: "tawakkul", kind: "ayah", text: "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", surah: { no: 65, name: ["At-Talaq", "الطلاق"], from: 3 },
    meaning: ["Whoever relies on Allah, He is enough for them.", "من اعتمد على الله فهو كافيه."],
    why: ["Relying on Allah goes with doing your part. It takes the weight of the result off your mind while you work.", "التوكل بييجي مع الأخذ بالأسباب. بيفكرك إن شغلك إنك تعمل اللي عليك، والنتيجة عند الله."],
    message: ["Do your part, and leave the result to Allah.", "افعل ما عليك، واترك النتيجة لله."],
    moments: ["open"], moods: ["anxious"] },
  { id: "tatmain", kind: "ayah", text: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", surah: { no: 13, name: ["Ar-Ra'd", "الرعد"], from: 28 },
    meaning: ["Hearts find rest in remembering Allah.", "القلوب تسكن وترتاح بذكر الله."],
    why: ["The ayah tells where the heart finds rest. A minute of remembrance is a calm way to use a pause.", "الآية بتقول القلب بيطمن بإيه. دقيقة ذكر طريقة هادية تستغل بيها الراحة."],
    message: ["Put the book down for a minute and rest.", "اترك الكتاب دقيقة واسترح."],
    moments: ["break"], moods: ["anxious"] },
  { id: "dawam", kind: "hadith", text: "أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ تَعَالَى أَدْوَمُهَا وَإِنْ قَلَّ", hadith: [{ book: "muslim", no: "783b" }],
    meaning: ["The deeds Allah loves most are the steady ones, even if they are few.", "أحب الأعمال إلى الله ما يستمر عليه صاحبه وإن كان قليلًا."],
    why: ["It is a reminder to keep a small daily portion you can hold, not a huge one you drop after two days.", "تذكير إنك تثبت على ورد صغير تقدر عليه، أحسن من كتير تسيبه بعد يومين."],
    message: ["A little every day is better than a lot once.", "القليل كل يوم أفضل من الكثير مرة واحدة."],
    moments: ["open"], moods: ["motivation", "lazy"] },
  { id: "ilm-nafi", kind: "dua", text: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عِلْمٍ لاَ يَنْفَعُ", hadith: [{ book: "muslim", no: "2722" }], part: true,
    meaning: ["The Prophet ﷺ used to seek refuge in Allah from knowledge that does not benefit.", "كان النبي ﷺ يستعيذ بالله من علم لا ينفع."],
    why: ["It asks that what you learn be useful, to you and to others, not just stored for an exam.", "بتطلب إن العلم اللي بتتعلمه ينفعك وينفع غيرك، مش يتحفظ للامتحان وخلاص."],
    message: ["Ask yourself: how will this lecture help a patient?", "اسأل نفسك: كيف ستفيد هذه المحاضرة مريضًا؟"],
    moments: ["before"], moods: ["knowledge"] },
  { id: "hamm", kind: "dua", text: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ", hadith: [{ book: "bukhari", no: "6369" }], part: true,
    meaning: ["The Prophet ﷺ used to seek refuge in Allah from worry, grief, helplessness and laziness.", "كان النبي ﷺ يستعيذ بالله من الهم والحزن والعجز والكسل."],
    why: ["It names what often stops a student: worry, sadness, inability and laziness, and seeks refuge from them.", "بيسمّي الحاجات اللي بتوقف الطالب: الهم والحزن والعجز والكسل، وبتستعيذ بالله منها."],
    message: ["Write what worries you on paper, then go back to one small task.", "اكتب ما يقلقك على ورقة، ثم ارجع لمهمة واحدة صغيرة."],
    moments: ["before"], moods: ["anxious", "lazy"] },
  { id: "wusaha", kind: "ayah", text: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", surah: { no: 2, name: ["Al-Baqarah", "البقرة"], from: 286 },
    meaning: ["Allah does not ask of anyone more than they can bear.", "لا يطلب الله من أحد فوق طاقته."],
    why: ["It reminds you that you are asked for what you can do, so plan with what you can really give today.", "بتفكرك إن المطلوب منك على قد طاقتك، فخطط باللي تقدر عليه النهارده."],
    message: ["Set a goal for today that you can really reach.", "ضع لنفسك هدفًا اليوم تقدر عليه فعلًا."],
    moments: ["open"], moods: ["motivation"] },
  { id: "darajat", kind: "ayah", text: "يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ", surah: { no: 58, name: ["Al-Mujadila", "المجادلة"], from: 11 },
    meaning: ["Allah raises by degrees those who believe and those given knowledge.", "يرفع الله أهل الإيمان وأهل العلم درجات."],
    why: ["It names the people of knowledge among those Allah raises.", "الآية ذكرت أهل العلم ضمن اللي ربنا بيرفعهم."],
    message: ["What you study today is worth your time.", "ما تذاكره اليوم يستحق وقتك."],
    moments: ["open"], moods: ["knowledge"] },
  { id: "iqra", kind: "ayah", text: "اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ", surah: { no: 96, name: ["Al-Alaq", "العلق"], from: 1 },
    meaning: ["Read, beginning with the name of your Lord who created.", "اقرأ مبتدئًا باسم ربك الذي خلق."],
    why: ["These are among the first words revealed, and they begin with reading.", "من أول ما نزل من القرآن، وبدايتها أمر بالقراءة."],
    message: ["Say Bismillah and open the first page.", "قل بسم الله وافتح أول صفحة."],
    moments: ["open", "before"], moods: [] },
  { id: "niyyah", kind: "hadith", text: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى", hadith: [{ book: "bukhari", no: "1" }], part: true,
    meaning: ["Deeds are judged by intentions, and each person gets what they intended.", "الأعمال بحسب النية، ولكل إنسان ما نواه."],
    why: ["A good intention can turn study into something you do for Allah and for your future patients.", "النية الصالحة ممكن تخلي المذاكرة عمل لله ولمرضاك في المستقبل."],
    message: ["Before you begin, remember why you chose medicine.", "قبل أن تبدأ، تذكر لماذا اخترت الطب."],
    moments: ["before", "open"], moods: [] },
  { id: "nimatan", kind: "hadith", text: "نِعْمَتَانِ مَغْبُونٌ فِيهِمَا كَثِيرٌ مِنَ النَّاسِ، الصِّحَّةُ وَالْفَرَاغُ", hadith: [{ book: "bukhari", no: "6412" }],
    meaning: ["Health and free time are two blessings many people do not make use of.", "الصحة والفراغ نعمتان لا يستفيد منهما كثير من الناس."],
    why: ["It warns that health and free time are easy to waste without noticing.", "بينبّه إن الصحة والفراغ سهل يضيعوا من غير ما تحس."],
    message: ["Use the time you have now, even ten minutes.", "استفد من وقتك الآن، حتى لو عشر دقائق."],
    moments: ["open"], moods: ["lazy"] },
  { id: "sabr", kind: "ayah", text: "وَاصْبِرْ فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ", surah: { no: 11, name: ["Hud", "هود"], from: 115 },
    meaning: ["Be patient: Allah does not let the reward of those who do good be lost.", "اصبر، فالله لا يضيع أجر من أحسن."],
    why: ["It comes after the command to be patient: effort done well is not lost.", "أمر بالصبر ومعاه طمأنة: اللي بيحسن تعبه مش بيضيع."],
    message: ["You finished a part. Rest, then carry on.", "أنهيت جزءًا. استرح ثم أكمل."],
    moments: ["break"], moods: ["motivation"] },
  // Breaks: short ones only.
  { id: "kalimatan", kind: "dhikr", text: "سُبْحَانَ اللَّهِ الْعَظِيمِ، سُبْحَانَ اللَّهِ وَبِحَمْدِهِ", hadith: [{ book: "bukhari", no: "6406" }, { book: "muslim", no: "2694" }], part: true,
    meaning: ["Two phrases light on the tongue and heavy on the scale.", "كلمتان خفيفتان على اللسان ثقيلتان في الميزان."],
    why: ["The hadith describes these two phrases as light to say, heavy on the scale and loved by the Most Merciful. They take seconds.", "الحديث وصفهم إنهم خفاف على اللسان، تقال في الميزان، وحبايب للرحمن. بياخدوا ثواني."],
    message: ["Say them while you stretch.", "رددهما وأنت تحرك جسمك."],
    moments: ["break"], moods: [] },
  { id: "jasad", kind: "hadith", text: "فَإِنَّ لِجَسَدِكَ عَلَيْكَ حَقًّا", hadith: [{ book: "bukhari", no: "5199" }], part: true,
    meaning: ["Your body has a right over you.", "لجسمك حق عليك."],
    why: ["The Prophet ﷺ said it to Abdullah ibn Amr, who was exhausting himself in worship. If worship leaves room for rest, so should study.", "النبي ﷺ قالها لعبد الله بن عمرو لما كان بيتعب نفسه في العبادة. لو العبادة فيها راحة، فالمذاكرة كمان."],
    message: ["Rest is part of managing your time. Drink some water.", "الراحة جزء من تنظيم الوقت. اشرب ماء."],
    moments: ["break"], moods: [] },
  { id: "arba", kind: "dhikr", text: "سُبْحَانَ اللهِ، وَالْحَمْدُ لِلهِ، وَلَا إِلَهَ إِلَّا اللهُ، وَاللهُ أَكْبَرُ", hadith: [{ book: "muslim", no: "2137a" }], part: true,
    meaning: ["The words Allah loves most are these four.", "أحب الكلام إلى الله هذه الأربع."],
    why: ["The hadith calls these the words Allah loves most, and you may start with any of them.", "الحديث بيقول إن دول أحب الكلام إلى الله، وتبدأ بأي واحدة فيهم."],
    message: ["Rest your eyes and look at something far away.", "أرح عينيك وانظر إلى شيء بعيد."],
    moments: ["break"], moods: [] },
  { id: "subat", kind: "ayah", text: "وَجَعَلْنَا نَوْمَكُمْ سُبَاتًا", surah: { no: 78, name: ["An-Naba", "النبأ"], from: 9 },
    meaning: ["Allah made sleep a rest for you.", "جعل الله النوم راحة لكم."],
    why: ["Sleep is named here as a blessing. Memory also needs it.", "النوم اتذكر هنا كنعمة. والذاكرة كمان محتاجاه."],
    message: ["If it is late, sleep is better than one more page.", "لو الوقت متأخر، فالنوم أفضل من صفحة زيادة."],
    moments: ["break"], moods: [] },
  { id: "sabirin", kind: "ayah", text: "إِنَّ اللَّهَ مَعَ الصَّابِرِينَ", surah: { no: 2, name: ["Al-Baqarah", "البقرة"], from: 153 },
    meaning: ["Allah is with those who are patient.", "الله مع الصابرين."],
    why: ["It comes in an ayah that says to seek help through patience and prayer.", "جاية في آية بتقول استعينوا بالصبر والصلاة."],
    message: ["Walk for a minute, then come back.", "تمشَّ دقيقة ثم ارجع."],
    moments: ["break"], moods: ["motivation"] },
  { id: "general-time", kind: "general", text: "اللَّهُمَّ يَسِّرْ لِي مُذَاكَرَتِي، وَبَارِكْ لِي فِي وَقْتِي",
    meaning: ["O Allah, make my studying easy and bless my time.", "طلب التيسير والبركة في الوقت."],
    why: ["An ordinary du'a in everyday words, asking for ease and blessing. It is not a text from the Prophet ﷺ.", "دعاء عادي بكلامنا، بتطلب فيه التيسير والبركة. مش نص مأثور عن النبي ﷺ."],
    message: ["Put the phone away and begin.", "أبعد الهاتف وابدأ."],
    moments: ["before"], moods: [] },
  { id: "general-finish", kind: "general", text: "اللَّهُمَّ أَعِنِّي عَلَى إِتْمَامِ مَا بَدَأْتُ",
    meaning: ["O Allah, help me finish what I started.", "طلب العون على إكمال العمل."],
    why: ["An ordinary du'a for finishing what you began. It is not a text from the Prophet ﷺ.", "دعاء عادي عشان تكمل اللي بدأته. مش نص مأثور عن النبي ﷺ."],
    message: ["Enjoy your break. You will come back fresher.", "استمتع براحتك، وارجع بنشاط."],
    moments: ["break"], moods: [] },
];

const books: Record<Hadith["book"], Say> = { bukhari: ["Sahih al-Bukhari", "صحيح البخاري"], muslim: ["Sahih Muslim", "صحيح مسلم"] };
/** Where the words are from, with links to read them there. Empty for a general du'a. */
export function sources(i: Item): { label: Say; url: string }[] {
  if (i.surah) {
    const { no, name, from, to } = i.surah, n = to ? `${from}-${to}` : `${from}`;
    return [{ label: [`Surah ${name[0]} – ${n}`, `سورة ${name[1]} – ${n}`], url: `https://quran.com/${no}/${n}` }];
  }
  return (i.hadith ?? []).map((h) => { const n = h.no.replace(/\D/g, ""); return { label: [`${books[h.book][0]} ${n}`, `${books[h.book][1]} ${n}`] as Say, url: `https://sunnah.com/${h.book}:${h.no}` }; });
}
