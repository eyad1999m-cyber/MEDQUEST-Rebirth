import { bump } from "../achievements/engine.ts";
import { spend } from "../economy/wallet.ts";
import { readSamples } from "../focus/samples.ts";
import { readItems, type Item } from "../battle/fight.ts";
import { unlocked } from "../wallet.ts";

// Battle helpers for coins, from the same balance as the header, hospital and study room shop.
// shortcut: prices are a first guess until the owner sets the economy.
export const helperPrices: Record<Item, number> = { hint: 40, fifty: 60, shield: 80, heart: 120 };

// Adds one helper to the battle bag (medquest.items.v1, read by src/battle/fight.ts); false when coins are short.
export function buyHelper(s: Storage, id: Item) {
  if (!Object.hasOwn(helperPrices, id) || !unlocked(s, "helper", id) || !spend(s, readSamples(s), helperPrices[id])) return false;
  const bag = readItems(s);
  s.setItem("medquest.items.v1", JSON.stringify({ ...bag, [id]: bag[id] + 1 }));
  bump(s, "shop.bought");
  return true;
}
