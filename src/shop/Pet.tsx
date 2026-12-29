import { useEffect, useState } from "react";
import { petArt, pets, useCosmetics, type Mood, type Pet } from "./cosmetics";

// A pet that reacts: idle and blinking while you study, asleep in breaks, happy when a session ends (happyAt),
// waves when you point at it and hops with a heart when you click it. pet defaults to the one I wear.
export function PetBuddy({ pet: shown, sleeping, happyAt = 0, className = "pet-buddy" }: { pet?: Pet | null; sleeping: boolean; happyAt?: number; className?: string }) {
  const worn = useCosmetics().pet, pet = shown === undefined ? worn : shown,
    [now, setNow] = useState(Date.now), [near, setNear] = useState(false), [petted, setPetted] = useState(0);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  if (!pet) return null;
  const hop = now - petted < 1500 || now - happyAt < 6000;
  // Blinks for a quarter second every four seconds while awake; pointing at a sleeping pet wakes it.
  const mood: Mood = hop || near ? "happy" : sleeping ? "sleep" : now % 4000 < 250 ? "blink" : "idle";
  return (
    <button type="button" className={`${className} ${mood}${hop ? " hop" : ""}`} title={pets[pet].name} aria-label={`Pet ${pets[pet].name}`}
      onClick={() => setPetted(Date.now())} onMouseEnter={() => setNear(true)} onMouseLeave={() => setNear(false)}>
      <img decoding="async" src={petArt(pet, mood)} alt="" />
      {now - petted < 1500 && <i className="pet-heart" aria-hidden="true">♥</i>}
    </button>
  );
}
