import { news, sections, words } from "./tips.ts";
import { buttons, cardNote, steps } from "./tour.ts";
/** Every Guide and tour text; the Arabic sits beside the English where it is written. */
export const says = [...words, ...buttons, ...cardNote, ...news.map((n) => n.text), ...sections.flatMap((s) => [s.what, ...s.tips]), ...steps.flatMap((s) => [s.title, s.body, ...(s.next ? [s.next] : [])])];
export const arGuide: Record<string, string> = Object.fromEntries(says);
