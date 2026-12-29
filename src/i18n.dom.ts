// Arabic safety net: translates any text the t() calls missed (strings in arrays, objects, template literals).
// It only rewrites whole text nodes / attributes that match the dictionary or a pattern, so code values are never touched.
type Rule = [RegExp, (...m: string[]) => string];
const days = (n: string) => `${n} ${+n >= 3 && +n <= 10 ? "أيام" : "يوم"}`;
const rules: Rule[] = [
  [/^(\d+) added by you$/, (_, n) => `${n} أضفتها أنت`],
  [/^(\d+) day streak$/, (_, n) => `${n} يوم متتالي`],
  [/^(\d+):(\d\d) of studying here · (\d+) coins$/, (_, m, s, c) => `${m}:${s} مذاكرة هنا · ${c} كوين`],
  [/^\+(\d+) coins$/, (_, n) => `+${n} كوين`],
  [/^(.+) question book\.\s*Learning only: no XP or coins\.$/, (_, s) => `كتاب أسئلة ${s}. للتعلّم فقط: من غير XP أو كوينز.`],
  [/^Your own questions, or a question book from the Library\.\s*Learning only: no XP or coins\.$/, () => "أسئلتك أنت، أو كتاب أسئلة من المكتبة. للتعلّم فقط: من غير XP أو كوينز."],
  [/^Upload a question book in the Library \(Question books\) and it shows up here\.$/, () => "ارفع كتاب أسئلة في المكتبة (كتب الأسئلة) وهيظهر هنا."],
  [/^Daily (\d+)% · Weekly (\d+)%$/, (_, d, w) => `يومي ${d}% · أسبوعي ${w}%`],
  [/^#(\d+) place$/i, (_, n) => `المركز ${n}`],
  [/^(\d+)h (\d+)m studied$/i, (_, h, m) => (+h ? `${+h} س ` : "") + `${+m} د مذاكرة`],
  [/^(⏱ )(\d+)h (\d+)m( studied)?$/i, (_, c, h, m, s) => c + (+h ? `${+h} س ` : "") + `${+m} د` + (s ? " مذاكرة" : "")],
  [/^(\d+)d (\d+)h$/, (_, d, h) => `${d} يوم ${h} ساعة`],
  [/^(\d+)h$/, (_, h) => `${h} ساعة`],
  [/^([\d,]+) XP behind #(\d+) (.+)$/, (_, x, n, who) => `فاضلك ${x} XP على رقم ${n}: ${who}`],
  [/^Top (\d+)$/, (_, n) => `أول ${n}`],
  [/^Level (\d+)$/, (_, n) => `المستوى ${n}`],
  [/^(\d+) XP · (\d+) coins$/, (_, x, c) => `${x} XP · ${c} كوين`],
  [/^Finish all (\d+): (?:(\d+) XP · )?(\d+) coins \+ a surprise drink$/, (_, n, x, c) => `خلّص الـ ${n}: ${x ? `${x} XP · ` : ""}${c} كوين + مشروب مفاجأة`],
  [/^You own (\d+) drinks\. They wait in the Inventory until you drink them\.$/, (_, n) => `عندك ${n} مشروب. مستنيينك في المخزن لحد ما تشربهم.`],
  [/^([\d.]+) h this week$/, (_, h) => `${h} ساعة الأسبوع ده`],
  [/^([\u0600-\u06ff ]+) ranking$/, (_, p) => `ترتيب ${p}`],
  [/^Each lecture is reviewed ([\d, ]+) days? after it is studied\. A review is only planned when that day has time left\.$/, (_, d) => `كل محاضرة بتتراجع بعد ${d} يوم من مذاكرتها. المراجعة بتتحط بس لو اليوم ده فيه وقت فاضي.`],
  [/^Add friend$/, () => "أضف صديق"],
  [/^From a (study|question) book in your Library$/, (_, k) => `من كتاب ${k === "study" ? "مذاكرة" : "أسئلة"} في مكتبتك`],
  [/^Active (\d+) (min|h|d) ago$/, (_, n, u) => `نشط من ${n} ${({ min: "دقيقة", h: "ساعة", d: "يوم" } as Record<string, string>)[u]}`],
  [/^Challenges$/, () => "التحديات"],
  // Statistics, Dashboard, Shop, Friends activity
  [/^(\d+) days?$/, (_, n) => days(n)],
  [/^(\d+) h (\d+) min$/, (_, h, m) => `${h} س ${m} د`],
  [/^(\d+) h$/, (_, h) => `${h} س`],
  [/^(\d+) min$/, (_, m) => `${m} د`],
  [/^New record: (\d+) days in a row!$/, (_, n) => `رقم قياسي: ${days(n)} ورا بعض!`],
  [/^(\d+) days in a row\. Keep the chain alive!$/, (_, n) => `${days(n)} ورا بعض. حافظ على السلسلة!`],
  [/^Your (\d+)-day streak needs you today$/, (_, n) => `سلسلة الـ ${days(n)} محتاجاك النهارده`],
  [/^You studied (\d+)% more than last week\.$/, (_, n) => `ذاكرت ${n}% أكتر من الأسبوع اللي فات.`],
  [/^(\d+)% accuracy\. Your answers are sharp\.$/, (_, n) => `دقتك ${n}%. إجاباتك ممتازة.`],
  [/^Reach Level (\d+) · ([\d,]+) XP to go$/, (_, n, x) => `وصل للمستوى ${n} · فاضل ${x} XP`],
  [/^(\d+) more pills$/, (_, n) => `فاضل ${n} حبة`],
  [/^(?:Opens|Unlocks) at level (\d+)$/, (_, n) => `بيفتح عند المستوى ${n}`],
  [/^Your level is (\d+)\. Each outfit opens at a level, then you buy it with coins and wear it from your Inventory\.?$/, (_, n) => `مستواك ${n}. كل زي بيفتح عند مستوى، وبعدين تشتريه بالكوينز وتلبسه من المخزن.`],
  [/^(\d+) books? added to (.+)\.$/, (_, n, s) => `اتضاف ${n} كتاب في ${s}.`],
  [/^Year (\d)( · .+)?$/, (_, n, rest = "") => `سنة ${n}${rest}`],
  [/^reached Level (\d+)$/, (_, n) => `وصل للمستوى ${n}`],
  [/^(?:are|is) on a (\d+)-day study streak$/, (_, n) => `مكمّل ${days(n)} مذاكرة ورا بعض`],
  [/^defeated (\d+) monsters$/, (_, n) => `هزم ${n} وحش`],
  [/^studied (\d+) hours in total$/, (_, n) => `ذاكر ${n} ساعة في المجموع`],
  [/^finished #(\d+) on the (weekly|monthly) leaderboard$/, (_, n, p) => `طلع رقم ${n} في الترتيب ${p === "weekly" ? "الأسبوعي" : "الشهري"}`],
  [/^(\d+)([mhd]) ago$/, (_, n, u) => `من ${n} ${({ m: "د", h: "س", d: "يوم" } as Record<string, string>)[u]}`],
];
export function install(lookup: (s: string) => string | undefined, active: () => boolean) {
  const tx = (s: string) => {
    const k = s.replace(/\s+/g, " ").trim();
    if (!active() || !k || !/[A-Za-z]/.test(k)) return s;
    const hit = lookup(k) ?? lookup(k[0] + k.slice(1).toLowerCase()) ?? rules.reduce<string | undefined>((a, [re, f]) => a ?? (re.test(k) ? k.replace(re, f) : undefined), undefined);
    return hit ? s.replace(k, hit) : s;
  };
  // React keeps writing its own text into these nodes, so remember what it wrote (en) beside what is shown (out).
  const seen = new WeakMap<Node, { en: string; out: string }>();
  const named = new WeakMap<Element, Record<string, { en: string; out: string }>>(); // the same for titles and labels
  const source = (n: Node) => { const s = seen.get(n), v = n.nodeValue ?? ""; return s && s.out === v ? s.en : v; };
  const show = (n: Node, en: string, out: string) => { seen.set(n, { en, out }); if (n.nodeValue !== out) n.nodeValue = out; };
  const text = (n: Node) => { const en = source(n); show(n, en, tx(en)); };
  const skip = /^(SCRIPT|STYLE|TEXTAREA|CODE)$/;
  // An element holding only text. React splits "{n} added by you" into two nodes, so the parts are read as one sentence.
  const sentence = (el: Element, kids: Node[]) => {
    const parts = kids.map(source), whole = parts.join(""), out = tx(whole);
    if (kids.length > 1 && out !== whole) kids.forEach((n, i) => show(n, parts[i], i ? "" : out));
    // Not a known sentence: half Arabic, half English reads worse than all English.
    else if (parts.filter((s) => /[A-Za-z]{2}/.test(s)).length > 1) kids.forEach((n, i) => show(n, parts[i], parts[i]));
    else kids.forEach(text);
    // Text still in English, and numbers such as "0 / 30" or "11 h 30 min", keep their own left-to-right order (style in style.css).
    const s = el.textContent ?? "";
    el.toggleAttribute("data-ltr", /[A-Za-z0-9][^A-Za-z0-9]|[^A-Za-z0-9][A-Za-z0-9]/.test(s) && !/[\u0600-\u06ff]/.test(s));
  };
  const changed = (n: Node) => {
    const el = n.parentElement;
    if (!el || skip.test(el.tagName) || el.closest(own)) return;
    const kids = [...el.childNodes];
    if (kids.every((k) => k.nodeType === 3)) sentence(el, kids); else text(n);
  };
  const own = ".textLayer, [contenteditable], [data-own], .km-label, .km-sun-name"; // words of the student's book or notes, not ours
  const walk = (root: Node) => {
    if (root.nodeType !== 1) return;
    const el = root as Element;
    if (skip.test(el.tagName) || el.matches(own)) return;
    for (const a of ["title", "aria-label", "placeholder"]) {
      const v = el.getAttribute(a), was = named.get(el)?.[a];
      if (!v) continue;
      const en = was?.out === v ? was.en : v, out = tx(en);
      named.set(el, { ...named.get(el), [a]: { en, out } });
      if (out !== v) el.setAttribute(a, out);
    }
    const kids = [...el.childNodes];
    if (kids.length && kids.every((n) => n.nodeType === 3)) return sentence(el, kids);
    kids.forEach((n) => (n.nodeType === 3 ? text(n) : walk(n)));
  };
  new MutationObserver((ms) => {
    if (!active()) return;
    for (const m of ms) {
      if (m.type === "characterData") changed(m.target);
      else m.addedNodes.forEach((n) => { if (n.nodeType === 3) changed(n); else if (!n.parentElement?.closest(own)) walk(n); });
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => walk(document.body); // back in English, this puts the English text back
}
