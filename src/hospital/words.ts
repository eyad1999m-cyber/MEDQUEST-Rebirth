import { getLang, tr } from "../i18n";
import { arNames } from "../i18n.hospital";
import type { Person } from "./people";

/** Translates `en` and fills its {name} slots; in Arabic {a|b} picks the wording for a male | female patient. */
export const trf = (en: string, vars: Record<string, string | number> = {}, p?: Person) =>
  tr(en).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, male, female) => p?.sex === "female" ? female : male)
    .replace(/\{(\w+)\}/g, (_, key) => String(vars[key]));
/** The patient as shown on screen: name and illness in the chosen language. */
export const shown = (p: Person): Person => getLang() !== "ar" ? p : {
  ...p, name: p.name.split(" ").map(n => arNames[n] ?? n).join(" "), first: arNames[p.first] ?? p.first, illness: tr(p.illness),
};
export const shortDate = (t: number) =>
  new Date(t).toLocaleDateString(getLang() === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
