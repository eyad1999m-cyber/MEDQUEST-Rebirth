// Arabic safety net: translates any text the t() calls missed (strings in arrays, objects, template literals).
// It only rewrites whole text nodes / attributes that match the dictionary or a pattern, so code values are never touched.
type Rule = [RegExp, (...m: string[]) => string];
const rules: Rule[] = [
  [/^(\d+) added by you$/, (_, n) => `${n} أضفتها أنت`],
  [/^(\d+) day streak$/, (_, n) => `${n} يوم متتالي`],
  [/^(\d+):(\d\d) of studying here · (\d+) coins$/, (_, m, s, c) => `${m}:${s} مذاكرة هنا · ${c} كوين`],
  [/^\+(\d+) coins$/, (_, n) => `+${n} كوين`],
  [/^(.+) question book\.\s*Learning only: no XP or coins\.$/, (_, s) => `كتاب أسئلة ${s}. للتعلّم فقط: من غير XP أو كوينز.`],
  [/^Your own questions, or a question book from the Library\.\s*Learning only: no XP or coins\.$/, () => "أسئلتك أنت، أو كتاب أسئلة من المكتبة. للتعلّم فقط: من غير XP أو كوينز."],
  [/^Upload a question book in the Library \(Question books\) and it shows up here\.$/, () => "ارفع كتاب أسئلة في المكتبة (كتب الأسئلة) وهيظهر هنا."],
  [/^Daily (\d+)% · Weekly (\d+)%$/, (_, d, w) => `يومي ${d}% · أسبوعي ${w}%`],
  [/^Level (\d+)$/, (_, n) => `المستوى ${n}`],
];
export function install(lookup: (s: string) => string | undefined, active: () => boolean) {
  const tx = (s: string) => {
    const k = s.replace(/\s+/g, " ").trim();
    if (!k || !/[A-Za-z]/.test(k)) return s;
    const hit = lookup(k) ?? lookup(k[0] + k.slice(1).toLowerCase()) ?? rules.reduce<string | undefined>((a, [re, f]) => a ?? (re.test(k) ? k.replace(re, f) : undefined), undefined);
    return hit ? s.replace(k, hit) : s;
  };
  const text = (n: Node) => { const v = n.nodeValue; if (v) { const o = tx(v); if (o !== v) n.nodeValue = o; } };
  const walk = (root: Node) => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    const el = root as Element;
    if (/^(SCRIPT|STYLE|TEXTAREA|CODE)$/.test(el.tagName)) return;
    for (const a of ["title", "aria-label", "placeholder"]) { const v = el.getAttribute?.(a); if (v) { const o = tx(v); if (o !== v) el.setAttribute(a, o); } }
    const kids = [...el.childNodes];
    // React splits "{n} added by you" into two text nodes; join them so patterns can match.
    if (kids.length > 1 && kids.every((n) => n.nodeType === 3)) {
      const joined = kids.map((n) => n.nodeValue).join(""), o = tx(joined);
      if (o !== joined) { kids[0].nodeValue = o; kids.slice(1).forEach((n) => (n.nodeValue = "")); return; }
    }
    kids.forEach(walk);
  };
  new MutationObserver((ms) => {
    if (!active()) return;
    for (const m of ms) { if (m.type === "characterData") text(m.target); else m.addedNodes.forEach(walk); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => active() && walk(document.body);
}
