import { useEffect, useState } from "react";
import { petArt, pets, useCosmetics, type Mood } from "./cosmetics";

// The worn pet beside the focus timer. phase 1 is a break; happyAt is when the last focus session ended.
export function PetBuddy({ phase, happyAt }: { phase: number; happyAt: number }) {
  const pet = useCosmetics().pet, [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  if (!pet) return null;
  // Blinks for a quarter second every four seconds while awake.
  const mood: Mood = now - happyAt < 6000 ? "happy" : phase === 1 ? "sleep" : now % 4000 < 250 ? "blink" : "idle";
  return <img className={`pet-buddy ${mood}`} src={petArt(pet, mood)} alt={`${pets[pet].name}, ${mood === "sleep" ? "asleep" : mood}`} title={pets[pet].name} />;
}
