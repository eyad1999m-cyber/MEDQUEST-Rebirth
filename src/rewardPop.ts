import { playCoins } from "./battle/sfx";
import "./rewardPop.css";

const span = (className: string, text = "") => Object.assign(document.createElement("span"), { className, textContent: text });
/** Floats the XP and coins of a new right answer up from where it was answered, over any open game window. */
export function popReward(paid: { xp: number; coins: number }, at: { left: number; width: number; top: number }, sound: () => void = playCoins) {
  const pop = span("reward-pop"), rise = span("reward-rise");
  pop.setAttribute("aria-hidden", "true"); // the result card says the same in words
  pop.dir = "ltr";
  pop.style.left = `${Math.min(innerWidth - 100, Math.max(100, at.left + at.width / 2))}px`;
  pop.style.top = `${Math.max(130, at.top)}px`; // room to rise without leaving the screen
  for (let i = 0; i < 12; i++) {
    const bit = span(i % 3 ? "reward-bit" : "reward-bit coin-bit");
    bit.style.setProperty("--a", `${i * 30 + Math.random() * 20}deg`);
    bit.style.setProperty("--far", `${60 + Math.random() * 50}px`);
    pop.append(bit);
  }
  rise.append(span("reward-xp", `+${paid.xp} XP`), span("reward-coins", `+${paid.coins}`));
  pop.append(span("reward-ring"), rise);
  (document.querySelector("dialog[open]") ?? document.body).append(pop);
  setTimeout(() => pop.remove(), 2000);
  sound();
}
